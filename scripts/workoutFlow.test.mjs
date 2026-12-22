import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readClock, toggleClock, editEntry, intervalProgram, clearClock } from '../src/utils/workoutClock.ts';
import { applyConfirmation, settleRest, remainingRest, finalizeWorkout } from '../src/utils/finalizeWorkout.ts';
import { parseMeasuredSet, kindOf, canUsePair, measurementSummary } from '../src/utils/setEntry.ts';

const draft = { weight: '', reps: '', rpe: '' };
const set = { id: 's', setNumber: 2, isCompleted: false, setType: 'WORKING', weightKg: 0, reps: 0 };
const session = {
    startTime: new Date(0).toISOString(),
    logs: [
        { id: 'l', sets: [{ ...set, id: 'empty' }, set] },
        { id: 'miss', sets: [], target: { targetSets: 3, skipReason: 'Dolu' } },
    ],
};
const value = { weightKg: 8, reps: 5, metric: { kind: 'strength' } };
const restore = (s) => JSON.parse(JSON.stringify(s));
test('active time uses unrounded milliseconds across manual pauses and restores', () => {
    let row = toggleClock(set, draft, true, 100);
    row = toggleClock(row, draft, true, 950);
    row = toggleClock(restore(row), row.entry, true, 1600);
    row = toggleClock(row, row.entry, true, 2200);
    assert.deepEqual(row.trace, [850, -650, 600]);
    assert.equal(row.entry.seconds, '1');
    assert.equal(editEntry(row, draft, 'seconds', '9').trace, undefined);
    assert.equal(editEntry(row, draft, 'distance', '1').trace.length, 3);
    assert.equal(clearClock(row, row.entry).clockPaused, undefined);
});
test('four rounds, including a manual pause during rest, without background ticks', () => {
    const intervalPlan = { workSec: '30', restSec: '15', cycles: '4' };
    let row = toggleClock({ ...set, intervalPlan }, draft, true, 0);
    assert.equal(readClock(row, draft, true, 30000).rest, true);
    row = toggleClock(row, draft, true, 35000);
    row = toggleClock(restore(row), row.entry, true, 40000);
    row = toggleClock(restore(row), row.entry, true, 300000);
    assert.deepEqual(row.trace, [30000, -20000, 30000, -15000, 30000, -15000, 30000]);
    assert.equal(row.entry.rounds, '4');
    assert.equal(row.entry.minutes, '2');
    const { metric } = parseMeasuredSet(row.entry, { measurement: 'cardio' }, false, 'KG');
    assert.equal(metric.durationSec, 120);
    assert.match(
        measurementSummary({ metric: { ...metric, intervalTimeline: row.trace.join(',') } }),
        /0:50 ara/,
    );
    assert.equal(intervalProgram({ ...intervalPlan, cycles: '1' }), null);
    assert.equal(toggleClock({ ...set, clockStarted: 200 }, draft, true, 100), null);
});
test('atomic confirmation, duplicate tap, actual rest, undo, expired timer', () => {
    let s = applyConfirmation(session, 'l', 's', value, 60, 100);
    assert.equal(applyConfirmation(s, 'l', 's', value, 60, 200), s);
    assert.equal(remainingRest(restore(s).resting, 31300), 29);
    assert.equal(remainingRest(s.resting, 70000), 0);
    assert.equal(settleRest(s, 70000).logs[0].sets[1].restDurationSeconds, 60);
    const saved = finalizeWorkout(s, 15100);
    assert.equal(saved.logs[0].sets[0].restDurationSeconds, 15);
    assert.equal(saved.logs[0].sets[0].setNumber, 1);
    assert.equal(saved.volumeKg, 40);
    assert.equal(saved.skipped[0].skipReason, 'Dolu');
    s = applyConfirmation(s, 'l', 's', null, 60, 70000);
    assert.equal(s.resting, undefined);
    assert.equal(s.logs[0].sets[1].isCompleted, false);
    assert.equal(applyConfirmation(s, 'l', 's', null, 60, 70000), s);
    assert.equal(
        applyConfirmation(s, 'l', 's', { ...value, metric: { kind: 'cardio' } }, 60, 72000).resting,
        undefined,
    );
});
test('custom names do not inherit catalog metrics and stable profile survives rename', () => {
    assert.equal(kindOf({ name: 'Running', isCustom: true }), 'strength');
    assert.equal(
        canUsePair({ name: 'Dumbbell Bench Press', isCustom: true, equipment: 'DUMBBELL', isBilateral: true }),
        false,
    );
    const ex = { name: 'Değişti', measurement: 'strength', loadPattern: 'pairedSides' };
    const d = { ...draft, weight: '12,5', reps: '4', right: '5' };
    assert.equal(parseMeasuredSet(d, ex, true, 'KG').weightKg, 25);
    assert.equal(parseMeasuredSet(d, ex, true, 'KG').reps, 9);
    assert.equal(parseMeasuredSet({ ...d, weight: '250.001' }, ex, true, 'KG'), null);
    assert.equal(parseMeasuredSet({ ...d, rpe: 'NaN' }, ex, true, 'KG'), null);
});

import { DatabaseSync } from 'node:sqlite';
import {
    legacyPairsQuery,
    filterDates,
    parsePreview,
    commitPreview,
    previewTotals,
} from '../src/utils/dumbbellPreview.ts';

test('legacy dumbbell preview preserves explicit modes and noneligible sets', () => {
    const db = new DatabaseSync(':memory:');
    db.exec(`CREATE TABLE exercises(id,name,measurement,loadPattern,equipment,isCustom);
CREATE TABLE workout_sessions(id,name,startTime,endTime);
CREATE TABLE exercise_logs(id,sessionId,exerciseId,"order");
CREATE TABLE workout_sets(id,exerciseLogId,setNumber,reps,weightKg,setType,isCompleted,metric);
INSERT INTO exercises VALUES ('press','Press','strength','paired','DUMBBELL',0),
('lunge','Lunge','strength','pairedSides','DUMBBELL',0),
('row','Row','strength','single','DUMBBELL',0),
('carry','Carry','carry','paired','DUMBBELL',0),
('custom','Press','strength','paired','DUMBBELL',1);
INSERT INTO workout_sessions VALUES ('old','First','2025-01-01','2025-01-02'),('live','Draft','2025-01-02',NULL);
INSERT INTO exercise_logs VALUES ('p','old','press',1),('l','old','lunge',2),('r','old','row',3),
('c','old','carry',4),('x','old','custom',5),('d','live','press',1);
INSERT INTO workout_sets VALUES ('one','p',1,12,10,'WORKING',1,NULL),('two','l',1,8,6,'DROP',1,NULL),
('known','p',2,12,10,'WORKING',1,'{"loadMode":"perHand"}'),
('total','p',3,12,10,'WORKING',1,'{"loadMode":"total"}'),
('warmup','p',4,12,10,'WARMUP',1,NULL),('unchecked','p',5,12,10,'WORKING',0,NULL),
('heavy','p',6,12,251,'WORKING',1,NULL),('single','r',1,12,10,'WORKING',1,NULL),
('carry','c',1,12,10,'WORKING',1,NULL),('other','x',1,12,10,'WORKING',1,NULL),
('active','d',1,12,10,'WORKING',1,NULL);`);
    const rows = db.prepare(legacyPairsQuery).all();
    assert.deepEqual(
        rows.map((r) => r.id),
        ['one', 'two'],
    );
    assert.deepEqual(previewTotals(rows, new Set(['one'])), { before: 168, after: 288, count: 1 });
    assert.equal(db.prepare('SELECT count(*) AS n FROM workout_sets WHERE weightKg=10').get().n, 9);
    db.close();
});
test('local date selection validates leap days and includes the final second, undo preserves other dates', () => {
    const rows = [
        '2024-02-28T23:59:59',
        '2024-02-29T00:00:00',
        '2024-02-29T23:59:59',
        '2024-03-01T00:00:00',
    ].map((startTime, i) => ({ id: String(i), startTime, weightKg: 10, reps: 12 }));
    assert.equal(filterDates(rows, '29.02.2025', '03.03.2025'), null);
    assert.equal(filterDates(rows, '03.03.2024', '29.02.2024'), null);
    const shown = filterDates(rows, '29.02.2024', '29.02.2024');
    assert.deepEqual(
        shown.map((r) => r.id),
        ['1', '2'],
    );
    const original = JSON.stringify(rows);
    const prior = parsePreview('{"selected":["0","missing","2"]}', rows);
    assert.deepEqual(prior.selected, ['0', '2']);
    const next = commitPreview(rows, prior, shown, new Set(['1', '3']));
    assert.deepEqual(next.selected, ['0', '1']);
    assert.deepEqual(parsePreview(JSON.stringify(next), rows).previous, prior.selected);
    assert.equal(JSON.stringify(rows), original);
    assert.throws(() => parsePreview('{"selected":"1"}', rows));
});

import { replacePlannedExercise, targetSummary, activitySummary } from '../src/utils/setEntry.ts';
test('equipment replacement is session-only, resets load, restores originals and never rewrites entered sets', () => {
    const first = { id: 'original', name: 'Barbell Bench Press' },
        next = { id: 'alternative', name: 'Dumbbell Bench Press', loadPattern: 'paired' };
    const target = { exerciseId: first.id, targetWeightKg: 55, targetRepsMin: 8, targetSets: 1 };
    const log = { id: 'originalLog', exerciseId: first.id, target, sets: [{ ...set, weightKg: 55 }] };
    const replacement = replacePlannedExercise(log, first, next, 'Bar', 'Dambıl');
    assert.equal(replacement.exerciseId, next.id);
    assert.equal(replacement.target.exerciseId, first.id);
    assert.equal(replacement.perHand, true);
    assert.equal(replacement.sets[0].weightKg, 0);
    assert.equal(log.sets[0].weightKg, 55);
    assert.deepEqual(Object.keys(target), ['exerciseId', 'targetWeightKg', 'targetRepsMin', 'targetSets']);
    assert.match(targetSummary(replacement, 'KG'), /Ekipman dolu · Bar → Dambıl.*Barbell Bench Press/);
    const restored = replacePlannedExercise(replacement, next, first, 'Dambıl', 'Bar');
    assert.equal(restored.sets[0].weightKg, 55);
    assert.equal(restored.target.replacementReason, undefined);
    for (const setDetails of [{ entry: { ...draft, reps: '4' } }, { isCompleted: true }, { clockStarted: 0 }]) {
        const entered = { ...log, sets: [{ ...set, ...setDetails }] };
        assert.equal(replacePlannedExercise(entered, first, next, 'Bar', 'Dambıl'), entered);
    }
});
test('unit summaries keep pounds for load and carry work, and preserve half-thousandth pair entries', () => {
    const carry = { weightKg: 45.359237, metric: { kind: 'carry', distanceM: 20 } };
    assert.match(measurementSummary(carry, 'LBS'), /100 lb.*2000 lb·m/);
    assert.equal(
        measurementSummary(
            { ...set, reps: 5, weightKg: 23.001, metric: { kind: 'strength', loadMode: 'perHand' } },
            'KG',
        ),
        '11,5005 kg/el · 5 tekrar',
    );
    assert.equal(activitySummary({ logs: [], volumeKg: 45.359237 }, 'LBS'), '100 lb');
});
test('confirming a second set settles the previous timer, undo of another set leaves it intact', () => {
    const second = { ...set, id: 'second' };
    const original = { ...session, logs: [{ id: 'l', sets: [set, second] }] };
    const one = applyConfirmation(original, 'l', 's', value, 90, 3000);
    const two = applyConfirmation(one, 'l', 'second', value, 90, 19550);
    assert.equal(two.logs[0].sets[0].restDurationSeconds, 16);
    assert.equal(two.resting.setId, 'second');
    assert.deepEqual(applyConfirmation(two, 'l', 's', null, 90, 19600).resting, two.resting);
});

test('station labels remain in the draft, trim when saved and clear on equipment changes', () => {
    const target = { exerciseId: 'one', targetSets: 1 };
    const entered = { ...set, isCompleted: true, weightKg: 12, reps: 9 };
    const log = { exerciseId: 'one', target, station: '   Salon A  ', sets: [entered] };
    const saved = finalizeWorkout({ ...session, logs: [log] });
    assert.equal(saved.logs[0].station, 'Salon A');
    assert.equal(log.station, '   Salon A  ');
    const other = replacePlannedExercise(
        { ...log, sets: [set] },
        { id: 'one', name: 'Original' },
        { id: 'two', name: 'Other' },
        'Makine',
        'Kablo',
    );
    assert.equal(other.station, undefined);
});
