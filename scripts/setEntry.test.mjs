// Run with Node 22.6+ using node --experimental-strip-types --test scripts/setEntry.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { canUsePair, convertLoad, parseSetEntry } from '../src/utils/setEntry.ts';
import { finalizeWorkout } from '../src/utils/finalizeWorkout.ts';

test('only specifically supported bilateral dumbbell variants offer per-hand entry', () => {
    const press = { equipment: 'DUMBBELL', name: 'Dumbbell Shoulder Press', isBilateral: true };
    assert.equal(canUsePair(press), true);
    assert.equal(canUsePair({ ...press, name: 'One Arm Dumbbell Row' }), false);
    assert.equal(canUsePair({ ...press, name: 'Dumbbell Pullover' }), false);
    assert.equal(canUsePair({ ...press, isBilateral: false }), false);
    assert.equal(canUsePair({ ...press, equipment: 'BARBELL' }), false);
    assert.equal(canUsePair(), false);
});

test('input unit changes do not alter total load', () => {
    for (const total of ['25', '20,25', '0,001', '500']) {
        const each = convertLoad(total, true);
        assert.equal(convertLoad(each, false), total);
        assert.deepEqual(parseSetEntry(each, '10', true, false), parseSetEntry(total, '10', false, false));
    }
    assert.equal(convertLoad('', true), '');
    assert.equal(convertLoad('12,', true), null);
    assert.deepEqual(parseSetEntry('12,5', '10', true, false), { weightKg: 25, reps: 10 });
    assert.deepEqual(parseSetEntry('12.5', '10', false, false), { weightKg: 12.5, reps: 10 });
});

test('bodyweight reps can omit external load or include extra weight', () => {
    assert.deepEqual(parseSetEntry('', '8', false, true), { weightKg: 0, reps: 8 });
    assert.deepEqual(parseSetEntry('5', '8', false, true), { weightKg: 5, reps: 8 });
    assert.equal(parseSetEntry('', '8', false, false), null);
});

test('invalid input and loads above the total limit are rejected', () => {
    for (const load of ['-1', 'two', '1,2.3', '2kg', 'Infinity', '0.00001', '500.1']) {
        assert.equal(parseSetEntry(load, '8', false, false), null);
    }
    for (const reps of ['', '0', '-2', '101', '1.5', '1e1']) {
        assert.equal(parseSetEntry('12,5', reps, true, false), null);
    }
    assert.equal(parseSetEntry('250,1', '10', true, false), null);
});

test('a snapshot excludes drafts, retains warmups and uses working and drop sets for volume', () => {
    const set = { ...parseSetEntry('12,5', '10', true, false), setType: 'WORKING', isCompleted: true };
    const input = { endTime: null, logs: [{ sets: [
        { ...set, setType: 'WARMUP', rpe: 4 },
        { ...set, rpe: 7 },
        { ...set, setType: 'DROP', weightKg: 15, rpe: 8 },
        { ...set, isCompleted: false },
    ] }, { sets: [] }] };
    const snapshot = finalizeWorkout(input);
    assert.equal(snapshot.volumeKg, 400);
    assert.equal(snapshot.averageRPE, 7.5);
    assert.equal(snapshot.logs.length, 1);
    assert.equal(snapshot.logs[0].sets.length, 3);
    assert.equal(input.logs[0].sets.length, 4);
    assert.equal(input.endTime, null);
    assert.equal(finalizeWorkout({ logs: [{ sets: [set] }] }).averageRPE, null);
});
