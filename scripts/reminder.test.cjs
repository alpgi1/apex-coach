const { test } = require('node:test');
const assert = require('node:assert/strict');
const { fixtures, storage } = require('./catalog-fixture.cjs');
const pending = new Map();
let permission = { granted: true };
let requests = 0;
const notifications = (fixtures['expo-notifications'] = {
    AndroidImportance: { DEFAULT: 3 },
    SchedulableTriggerInputTypes: { WEEKLY: 'weekly' },
    setNotificationChannelAsync: async (id) => assert.equal(id, 'training'),
    getPermissionsAsync: async () => permission,
    requestPermissionsAsync: async () => {
        requests++;
        return { granted: true };
    },
    cancelScheduledNotificationAsync: async (id) => pending.delete(id),
    scheduleNotificationAsync: async (entry) => pending.set(entry.identifier, entry.trigger),
});
fixtures['react-native'] = { Platform: { OS: 'android' } };
const {
    setReminder,
    cancelReminders,
    restoreReminders,
    readReminder,
    reminderPlan,
} = require('../src/services/notifications/workoutReminder.ts');
const plan = { days: [2, 5, 1], hour: 18, quietStart: 22, quietEnd: 8 };

test('migration, invalid values and overnight quiet hours use inclusive start and exclusive end', () => {
    assert.deepEqual(reminderPlan({ day: 2, hour: 0 }), { days: [2], hour: 0, quietStart: 0, quietEnd: 0 });
    for (const hour of [22, 23, 0, 7, 24, NaN, 1.5]) assert.equal(reminderPlan({ ...plan, hour }), null);
    for (const days of [[], [0], [2, 9], ['3']]) assert.equal(reminderPlan({ ...plan, days }), null);
    assert.equal(reminderPlan({ ...plan, hour: 8 }).hour, 8);
    assert.equal(reminderPlan({ ...plan, quietStart: 17, quietEnd: 19 }), null);
});
test('multiple weekdays, serialized edits, stable identifiers and legacy id cleanup', async () => {
    storage.selectDatabase('days');
    pending.set('workout-reminder', {});
    await Promise.all([setReminder({ ...plan, days: [7] }), setReminder({ ...plan, days: [1, 5, 2, 2] })]);
    assert.deepEqual([...pending.keys()], ['workout-reminder-2', 'workout-reminder-5', 'workout-reminder-1']);
    assert.deepEqual(readReminder(), plan);
    await restoreReminders();
    assert.equal(pending.size, 3);
    assert.equal(requests, 0);
    await setReminder(null);
    assert.equal(pending.size, 0);
    assert.equal(readReminder(), null);
});
test('no repeated permission prompts, rollback after partial failure and account change', async () => {
    storage.selectDatabase('denied');
    permission = { granted: false, status: 'denied', canAskAgain: true };
    await assert.rejects(setReminder(plan));
    assert.equal(requests, 0);
    permission = { granted: false, status: 'undetermined', canAskAgain: true };
    await setReminder(plan);
    assert.equal(requests, 1);
    await restoreReminders();
    assert.equal(requests, 1);
    assert.equal(readReminder(), null);
    permission = { granted: true };
    const schedule = notifications.scheduleNotificationAsync;
    notifications.scheduleNotificationAsync = async (e) => {
        if (pending.size) throw Error('native');
        await schedule(e);
    };
    await assert.rejects(setReminder(plan));
    assert.equal(pending.size, 0);
    assert.equal(readReminder(), null);
    notifications.scheduleNotificationAsync = async (e) => {
        await schedule(e);
        storage.selectDatabase('new_account');
    };
    await setReminder(plan);
    assert.equal(pending.size, 0);
    assert.equal(readReminder(), null);
    await cancelReminders();
});
