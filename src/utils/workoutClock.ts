import type { WorkoutSet } from '../types/workout.types';
import type { Entry } from './setEntry';

const maxMs = 604800000;
const positive = (text: string | undefined, max: number) =>
    text && /^\d+$/.test(text) && +text > 0 && +text <= max ? +text : 0;
const whole = (text?: string) => (!text ? 0 : /^\d+$/.test(text) ? Number(text) : NaN);

export function intervalProgram(plan: WorkoutSet['intervalPlan']) {
    if (!plan) return null;
    const work = positive(plan.workSec, 3600) * 1000;
    const rest = positive(plan.restSec, 3600) * 1000;
    const cycles = positive(plan.cycles, 100);
    if (!work || !rest || cycles < 2) return null;
    return { work, rest, cycles, period: work + rest, end: (work + rest) * cycles - rest };
}

// Retain subsecond precision across arbitrary pauses. Never use the number of JS ticks
// to infer elapsed time, because background tabs and locked screens may skip ticks.
function push(trace: number[], ms: number) {
    if (!ms || (!trace.length && ms < 0)) return;
    const last = trace.length - 1;
    if (last >= 0 && Math.sign(ms) === Math.sign(trace[last])) trace[last] += ms;
    else trace.push(ms);
}

export function readClock(set: WorkoutSet, draft: Entry, cardio: boolean, now: number) {
    const plan = intervalProgram(set.intervalPlan);
    const inputSec = whole(draft.seconds);
    const initial = (inputSec + (cardio ? whole(draft.minutes) * 60 : 0)) * 1000;
    const invalidManual = !Number.isSafeInteger(initial) || initial > maxMs || (cardio && inputSec > 59);
    const base = set.clockElapsedMs ?? (plan || invalidManual ? 0 : initial);
    const trace = set.trace?.slice() ?? (base ? [base] : []);
    const running = set.clockStarted != null;
    const elapsed = running ? now - set.clockStarted! : 0;
    const clockJump = elapsed < 0 || elapsed > maxMs || (set.clockPaused != null && now < set.clockPaused);
    const at = Math.min(plan?.end ?? maxMs, base + Math.max(0, elapsed));
    let t = base;
    while (t < at) {
        if (!plan) {
            push(trace, at - t);
            break;
        }
        const offset = t % plan.period;
        const active = offset < plan.work;
        const span = Math.min((active ? plan.work : plan.period) - offset, at - t);
        push(trace, active ? span : -span);
        t += span;
    }
    const activeMs = trace.reduce((a, b) => a + Math.max(0, b), 0);
    const pauseMs = trace.reduce((a, b) => a + Math.max(0, -b), 0);
    const done = at === (plan?.end ?? maxMs);
    const rest = !!plan && !done && at % plan.period >= plan.work;
    const round = plan ? Math.floor(at / plan.period) + 1 : 1;
    const remaining =
        plan && !done ? Math.ceil(((rest ? plan.period : plan.work) - (at % plan.period)) / 1000) : 0;
    const invalid =
        (!!set.intervalPlan && !plan) || invalidManual || pauseMs > maxMs || trace.join(',').length > 8192;
    return {
        trace,
        at,
        elapsedSec: Math.floor(activeMs / 1000),
        pauseMs,
        done,
        rest,
        round,
        remaining,
        invalid,
        clockJump,
        plan,
    };
}

export function toggleClock(set: WorkoutSet, draft: Entry, cardio: boolean, now: number): WorkoutSet | null {
    const c = readClock(set, draft, cardio, now);
    if (c.invalid || c.clockJump || set.isCompleted) return null;
    if (set.clockStarted == null) {
        if (c.done) return null;
        if (set.clockPaused != null) {
            const pause = now - set.clockPaused;
            if (pause + c.pauseMs > maxMs) return null;
            push(c.trace, -pause);
        }
        return {
            ...set,
            entry: draft,
            clockStarted: now,
            clockPaused: undefined,
            clockElapsedMs: c.at,
            trace: c.trace,
        };
    }
    const entry = {
        ...draft,
        minutes: cardio ? String(Math.floor(c.elapsedSec / 60)) : '',
        seconds: String(cardio ? c.elapsedSec % 60 : c.elapsedSec),
        rounds: c.plan ? String(c.round) : draft.rounds,
    };
    return {
        ...set,
        entry,
        clockStarted: undefined,
        clockPaused: c.done ? undefined : now,
        clockElapsedMs: c.at,
        trace: c.trace,
    };
}

export function editEntry(set: WorkoutSet, fallback: Entry, key: keyof Entry, value: string): WorkoutSet {
    if (set.isCompleted) return set;
    const time = key === 'seconds' || key === 'minutes';
    if (time && set.clockStarted != null) return set;
    const entry = { ...(set.entry ?? fallback), [key]: value };
    if (!time) return { ...set, entry };
    // A manual correction supersedes the measured timeline.
    return {
        ...set,
        entry: { ...entry, rounds: set.intervalPlan ? undefined : entry.rounds },
        intervalPlan: undefined,
        trace: undefined,
        clockElapsedMs: undefined,
        clockPaused: undefined,
    };
}

export function clearClock(set: WorkoutSet, draft: Entry): WorkoutSet {
    return {
        ...set,
        entry: { ...draft, seconds: '', minutes: '', rounds: '' },
        trace: undefined,
        clockStarted: undefined,
        clockElapsedMs: undefined,
        clockPaused: undefined,
    };
}
