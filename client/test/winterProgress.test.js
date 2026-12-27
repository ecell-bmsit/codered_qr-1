import test from 'node:test';
import assert from 'node:assert/strict';
import {
  earnedPoints,
  groupByHouse,
  resolveSelectedHouse,
  resolveSelectedTask,
  taskState,
  taskStateLabel,
} from '../src/winterProgress.js';

function makeTasks(submissions = {}) {
  const names = { 1: 'Social', 2: 'Creative', 3: 'Action' };
  const tasks = [];
  for (let order = 1; order <= 20; order++) {
    const house = ((order - 1) % 3) + 1;
    const slot = Math.floor((order - 1) / 3) + 1;
    const prevOrder = slot > 1 ? order - 3 : null;
    const submission = submissions[order] || null;
    const priorDone = slot === 1 || Array.from({ length: slot - 1 }, (_, i) => house + i * 3).every(o => Boolean(submissions[o]));
    const locked = !priorDone && !submission;
    const active = !submission && priorDone;
    tasks.push({
      id: `task-${order}`,
      order,
      house,
      houseName: names[house],
      slot,
      locked,
      active,
      prerequisiteOrder: prevOrder,
      submission,
    });
  }
  return tasks;
}

test('groups 20 tasks into 3 houses (7, 7, 6) in round-robin order', () => {
  const houses = groupByHouse(makeTasks());
  assert.equal(houses.length, 3);
  assert.deepEqual(houses.map(h => h.tasks.map(t => t.order)), [
    [1, 4, 7, 10, 13, 16, 19],
    [2, 5, 8, 11, 14, 17, 20],
    [3, 6, 9, 12, 15, 18],
  ]);
  assert.deepEqual(houses.map(h => h.activeTask.order), [1, 2, 3]);
});

test('advances house 1 from task 1 to task 4 and keeps houses 2 and 3 unchanged', () => {
  const houses = groupByHouse(makeTasks({
    1: { status: 'pending' },
  }));
  assert.deepEqual(houses.map(h => h.activeTask.order), [4, 2, 3]);
  assert.equal(houses[0].submitted, 1);
  assert.equal(houses[0].complete, false);
  assert.equal(resolveSelectedTask(houses[0], null).order, 4);
  assert.equal(resolveSelectedTask(houses[0], 'task-1').order, 1);
  assert.equal(taskState(houses[0].tasks[0]), 'pending');
  assert.equal(taskStateLabel(houses[0].tasks[1]), 'Open');
  assert.equal(taskStateLabel(houses[0].tasks[2]), 'Locked');
});

test('handles house 3 completion (6 tasks) and treats house 4 as non-challenge house', () => {
  const houses = groupByHouse(makeTasks({
    3: { status: 'approved', points: 50 },
    6: { status: 'rejected', review_note: 'Blurry photo' },
    9: { status: 'pending' },
    12: { status: 'approved', points: 75 },
    15: { status: 'approved', points: 90 },
    18: { status: 'approved', points: 110 },
  }));
  assert.equal(houses[2].complete, true);
  assert.equal(houses[2].activeTask, null);
  assert.equal(resolveSelectedTask(houses[2], null).order, 18);
  assert.deepEqual(houses[2].tasks.map(taskStateLabel), ['Approved', 'Rejected', 'Pending', 'Approved', 'Approved', 'Approved']);
  assert.equal(resolveSelectedHouse(houses, '2', 1).house, 2);
  assert.equal(resolveSelectedHouse(houses, '4', 1), null);
  assert.equal(resolveSelectedHouse(houses, '99', 1), null);
  assert.equal(resolveSelectedHouse(houses, 'abc', 1), null);
  assert.equal(resolveSelectedHouse(houses, null, 3).house, 3);
});

test('counts points from approved tasks only', () => {
  const tasks = makeTasks({
    1: { status: 'approved', points: 50 },
    4: { status: 'rejected', points: 0 },
    7: { status: 'pending', points: 60 },
    2: { status: 'approved', points: 75 },
  });
  assert.equal(earnedPoints(tasks), 125);
  assert.equal(earnedPoints([]), 0);
});
