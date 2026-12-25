import test from 'node:test';
import assert from 'node:assert/strict';
import {
  groupByHouse,
  resolveSelectedHouse,
  resolveSelectedTask,
  taskState,
  taskStateLabel,
} from '../src/winterProgress.js';

function makeTasks(submissions = {}) {
  const names = { 1: 'Social', 2: 'Creative', 3: 'Riddles', 4: 'Explore' };
  const tasks = [];
  for (let order = 1; order <= 20; order++) {
    const house = ((order - 1) % 4) + 1;
    const slot = Math.floor((order - 1) / 4) + 1;
    const prevOrder = slot > 1 ? order - 4 : null;
    const submission = submissions[order] || null;
    const priorDone = slot === 1 || Array.from({ length: slot - 1 }, (_, i) => house + i * 4).every(o => Boolean(submissions[o]));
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

test('groups 20 tasks into 4 houses of 5 in round-robin order', () => {
  const houses = groupByHouse(makeTasks());
  assert.equal(houses.length, 4);
  assert.deepEqual(houses.map(h => h.tasks.map(t => t.order)), [
    [1, 5, 9, 13, 17],
    [2, 6, 10, 14, 18],
    [3, 7, 11, 15, 19],
    [4, 8, 12, 16, 20],
  ]);
  assert.deepEqual(houses.map(h => h.activeTask.order), [1, 2, 3, 4]);
});

test('advances house 1 from task 1 to task 5 and keeps other houses unchanged', () => {
  const houses = groupByHouse(makeTasks({
    1: { status: 'pending' },
  }));
  assert.deepEqual(houses.map(h => h.activeTask.order), [5, 2, 3, 4]);
  assert.equal(houses[0].submitted, 1);
  assert.equal(houses[0].complete, false);
  assert.equal(resolveSelectedTask(houses[0], null).order, 5);
  assert.equal(resolveSelectedTask(houses[0], 'task-1').order, 1);
  assert.equal(taskState(houses[0].tasks[0]), 'pending');
  assert.equal(taskStateLabel(houses[0].tasks[1]), 'Open');
  assert.equal(taskStateLabel(houses[0].tasks[2]), 'Locked');
});

test('handles approved, rejected, completed house, and invalid house params', () => {
  const houses = groupByHouse(makeTasks({
    1: { status: 'approved', points: 50 },
    5: { status: 'rejected', review_note: 'Missing ID' },
    9: { status: 'pending' },
    13: { status: 'approved', points: 90 },
    17: { status: 'approved', points: 110 },
  }));
  assert.equal(houses[0].complete, true);
  assert.equal(houses[0].activeTask, null);
  assert.equal(resolveSelectedTask(houses[0], null).order, 17);
  assert.deepEqual(houses[0].tasks.map(taskStateLabel), ['Approved', 'Rejected', 'Pending', 'Approved', 'Approved']);
  assert.equal(resolveSelectedHouse(houses, '2', 1).house, 2);
  assert.equal(resolveSelectedHouse(houses, '99', 1), null);
  assert.equal(resolveSelectedHouse(houses, 'abc', 1), null);
  assert.equal(resolveSelectedHouse(houses, null, 3).house, 3);
});
