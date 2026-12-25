const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const jwt = require('jsonwebtoken');

process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-only';
process.env.JWT_SECRET = 'winter-test-only';

const { createApp } = require('../src/app');
const { WINTER_TASKS, HOUSE_COUNT, TASKS_PER_HOUSE } = require('../src/winterTasks');

test('20 non-project challenges map 5 per house in round-robin order and match SQL migration', () => {
  assert.equal(WINTER_TASKS.length, 20);
  assert.equal(new Set(WINTER_TASKS.map(t => t.id)).size, 20);
  assert.equal(new Set(WINTER_TASKS.map(t => t.order)).size, 20);

  const uuidPattern = /^c0260000-0000-4000-8000-\d{12}$/;
  const validCategories = new Set(['general', 'fun', 'technical', 'social']);
  const bannedProjectTerms = /\b(your project|their project|commit link|hackathon project|team's demo|another team’s demo|another team's demo|fix a bug|repository)\b/i;

  for (let house = 1; house <= HOUSE_COUNT; house++) {
    const chain = WINTER_TASKS.filter(t => t.house === house);
    assert.equal(chain.length, TASKS_PER_HOUSE);
    assert.deepEqual(
      chain.map(t => t.order),
      [house, house + 4, house + 8, house + 12, house + 16]
    );
    assert.deepEqual(chain.map(t => t.slot), [1, 2, 3, 4, 5]);
  }

  const sql = fs.readFileSync(
    path.join(__dirname, '../../migrations/026_winter_20_challenges.sql'),
    'utf8'
  );
  const esc = text => text.replace(/'/g, "''");

  for (const task of WINTER_TASKS) {
    assert.match(task.id, uuidPattern);
    assert.ok(validCategories.has(task.category), `Invalid category: ${task.category}`);
    assert.equal(task.proof_type, 'text');
    assert.equal(task.requires_proof, true);
    assert.doesNotMatch(`${task.title} ${task.description}`, bannedProjectTerms);
    const expectedTuple = `('${task.id}'::uuid, '${esc(task.title)}', '${esc(task.description)}', ${task.points}, '${task.category}')`;
    assert.ok(sql.includes(expectedTuple), `SQL migration out of sync for task ${task.order}`);
  }
});

test('houses unlock sequentially per participant, hide locked prompts, and stay isolated', async t => {
  const request = global.fetch;
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));

  const url = 'http://127.0.0.1:' + server.address().port + '/api/winter';
  const headersFor = (userId, role = 'participant') => ({
    cookie: 'token=' + jwt.sign({ role, userId }, process.env.JWT_SECRET),
    'content-type': 'application/json',
  });
  const p1 = headersFor('demo-1');
  const p2 = headersFor('demo-2');
  const staff = headersFor('vol-1', 'volunteer');
  const participants = {
    'demo-1': { id: 'demo-1', email: 'demo1@example.com', participant_id: 'CR-001' },
    'demo-2': { id: 'demo-2', email: 'demo2@example.com', participant_id: 'CR-002' },
  };

  const ids = WINTER_TASKS.map(task => task.id);
  // Seed only the first three rows in reverse order to verify fallback + stable house ordering.
  const tasks = WINTER_TASKS.slice(0, 3).reverse().map(task => ({
    id: task.id,
    title: task.title,
    description: task.description,
    points: task.points,
    category: task.category,
  }));
  const submissions = [];

  t.mock.method(global, 'fetch', async (input, options = {}) => {
    const endpoint = new URL(input);
    const table = endpoint.pathname.split('/').pop();
    if (options.method === 'POST') {
      const row = JSON.parse(options.body);
      if (table === 'tasks') {
        assert.match(new Headers(options.headers).get('Prefer'), /ignore-duplicates/);
        assert.equal(row.is_active, false);
        assert.ok(ids.includes(row.id));
        if (!tasks.some(task => task.id === row.id)) tasks.push(row);
      } else {
        assert.equal(table, 'winter_submissions');
        assert.ok(tasks.some(task => task.id === row.task_id));
        submissions.push({ ...row, id: 'sub-' + (submissions.length + 1), status: 'pending' });
      }
      return new Response(null, { status: 201 });
    }
    if (table === 'participants') {
      const userIdFilter = endpoint.searchParams.get('id')?.replace(/^eq\./, '');
      const record = participants[userIdFilter] || participants['demo-1'];
      return Response.json([record]);
    }
    if (table === 'volunteers') return Response.json([{ id: 'vol-1' }]);
    if (table === 'events') return Response.json({ code: 'PGRST205', message: 'Events migration not applied in this test' }, { status: 404 });
    if (table === 'winter_event') return Response.json({ id: 1, notice_text: null, notice_until: null });
    if (table === 'winter_submissions') {
      const userIdFilter = endpoint.searchParams.get('user_id')?.replace(/^eq\./, '');
      return Response.json(userIdFilter ? submissions.filter(s => s.user_id === userIdFilter) : submissions);
    }
    assert.equal(table, 'tasks');
    return Response.json(tasks);
  });

  // Initial state: only tasks 1-4 unlocked; 5-20 locked and descriptions hidden from participants.
  const initial = await (await request(url, { headers: p1 })).json();
  assert.equal(initial.tasks.length, 20);
  assert.deepEqual(initial.tasks.map(task => task.order), WINTER_TASKS.map(task => task.order));
  assert.deepEqual(initial.tasks.filter(task => !task.locked).map(task => task.order), [1, 2, 3, 4]);
  assert.deepEqual(initial.tasks.filter(task => task.active).map(task => task.order), [1, 2, 3, 4]);
  for (const lockedTask of initial.tasks.filter(task => task.locked)) {
    assert.equal(lockedTask.description, '');
    assert.equal(lockedTask.title, `Locked challenge #${lockedTask.order}`);
  }

  // Staff can inspect all 20 task titles and descriptions.
  const staffView = await (await request(url, { headers: staff })).json();
  assert.equal(staffView.tasks[4].title, WINTER_TASKS[4].title);
  assert.equal(staffView.tasks[4].description, WINTER_TASKS[4].description);

  // Submitting locked tasks before prerequisites fails with 423 and does not write rows.
  for (const lockedOrder of [5, 9, 13, 17, 6, 8]) {
    const target = WINTER_TASKS[lockedOrder - 1];
    const blocked = await request(url + '/submit', {
      headers: p1,
      method: 'POST',
      body: JSON.stringify({ taskId: target.id, proof: 'Trying early' }),
    });
    assert.equal(blocked.status, 423);
  }
  assert.equal(submissions.length, 0);

  // Bad task id or empty proof fails with 400.
  assert.equal((await request(url + '/submit', { headers: p1, method: 'POST', body: JSON.stringify({ taskId: 'not-a-task', proof: 'hi' }) })).status, 400);
  assert.equal((await request(url + '/submit', { headers: p1, method: 'POST', body: JSON.stringify({ taskId: ids[0], proof: '   ' }) })).status, 400);

  // Submit Task 1 (House 1, slot 1) -> unlocks Task 5 (House 1, slot 2).
  const submit1 = await request(url + '/submit', {
    headers: p1,
    method: 'POST',
    body: JSON.stringify({ taskId: ids[0], proof: 'Met P002 from Pune who loves chess' }),
  });
  assert.equal(submit1.status, 201);
  assert.equal((await submit1.json()).unlockedTaskId, ids[4]);

  // Duplicate submission for Task 1 is rejected with 409.
  assert.equal((await request(url + '/submit', {
    headers: p1,
    method: 'POST',
    body: JSON.stringify({ taskId: ids[0], proof: 'Second try' }),
  })).status, 409);

  // After Task 1, House 1 active task is Task 5 with prompt revealed; 9, 13, 17 remain locked.
  const afterTask1 = await (await request(url, { headers: p1 })).json();
  const h1After1 = afterTask1.tasks.filter(task => task.house === 1);
  assert.deepEqual(h1After1.map(task => [task.order, task.locked, task.active]), [
    [1, false, false],
    [5, false, true],
    [9, true, false],
    [13, true, false],
    [17, true, false],
  ]);
  assert.equal(h1After1[1].title, WINTER_TASKS[4].title);
  assert.equal(h1After1[1].description, WINTER_TASKS[4].description);
  assert.equal(h1After1[2].description, '');

  // Other houses still show tasks 2, 3, 4 as active.
  assert.deepEqual(afterTask1.tasks.filter(task => task.active).map(task => task.order), [2, 3, 4, 5]);

  // Another participant (demo-2) is unaffected and still has only tasks 1-4 unlocked.
  const p2View = await (await request(url, { headers: p2 })).json();
  assert.deepEqual(p2View.tasks.filter(task => !task.locked).map(task => task.order), [1, 2, 3, 4]);

  // Rejecting Task 5 must NOT soft-lock Task 9; submitting Task 5 unlocks Task 9.
  const submit5 = await request(url + '/submit', {
    headers: p1,
    method: 'POST',
    body: JSON.stringify({ taskId: ids[4], proof: 'Birthday twin P010' }),
  });
  assert.equal(submit5.status, 201);
  assert.equal((await submit5.json()).unlockedTaskId, ids[8]);
  submissions.find(s => s.task_id === ids[4]).status = 'rejected';

  const afterReject5 = await (await request(url, { headers: p1 })).json();
  const task9 = afterReject5.tasks.find(task => task.order === 9);
  assert.equal(task9.locked, false);
  assert.equal(task9.active, true);

  // Finish remaining tasks in House 1 (9, 13, 17).
  for (const [idx, expectedNext] of [[8, ids[12]], [12, ids[16]], [16, null]]) {
    const r = await request(url + '/submit', {
      headers: p1,
      method: 'POST',
      body: JSON.stringify({ taskId: ids[idx], proof: `Proof for task ${idx + 1}` }),
    });
    assert.equal(r.status, 201);
    assert.equal((await r.json()).unlockedTaskId, expectedNext);
  }

  // Finish Houses 2, 3, and 4 sequentially as well (15 remaining tasks).
  for (const house of [2, 3, 4]) {
    const chain = WINTER_TASKS.filter(task => task.house === house);
    for (let i = 0; i < chain.length; i++) {
      const r = await request(url + '/submit', {
        headers: p1,
        method: 'POST',
        body: JSON.stringify({ taskId: chain[i].id, proof: `Proof for task ${chain[i].order}` }),
      });
      assert.equal(r.status, 201);
      assert.equal((await r.json()).unlockedTaskId, chain[i + 1]?.id || null);
    }
  }

  const finalView = await (await request(url, { headers: p1 })).json();
  assert.equal(finalView.tasks.filter(task => task.submission).length, 20);
  assert.equal(finalView.tasks.filter(task => task.active).length, 0);
  assert.equal(finalView.tasks.filter(task => task.locked).length, 0);
});

test('timer notices save and clear in the database without touching the countdown or Storage', async t => {
  const request = global.fetch;
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = 'http://127.0.0.1:' + server.address().port + '/api/winter';
  const token = jwt.sign({ role: 'admin', userId: 'organizer' }, process.env.JWT_SECRET);
  const headers = { cookie: 'token=' + token, 'content-type': 'application/json' };
  const countdown = { started_at: new Date(Date.now() - 1000).toISOString(), ends_at: new Date(Date.now() + 86400000).toISOString(), finalized_at: null };
  const event = { id: 1, ...countdown, notice_text: null, notice_until: null };
  t.mock.method(global, 'fetch', async (input, options) => {
    const endpoint = new URL(input);
    assert.ok(endpoint.pathname.startsWith('/rest/v1/'), 'Storage should not be called');
    const table = endpoint.pathname.split('/').pop();
    if (table === 'events') return Response.json({ code: 'PGRST205' }, { status: 404 });
    if (table === 'winter_submissions') return Response.json([]);
    assert.equal(table, 'winter_event');
    if (options.method === 'PATCH') {
      const patch = JSON.parse(options.body);
      assert.deepEqual(Object.keys(patch).sort(), ['notice_text', 'notice_until']);
      Object.assign(event, patch);
      return Response.json([{ id: 1 }]);
    }
    return Response.json(event);
  });
  const post = body => request(url + '/action', { method: 'POST', headers, body: JSON.stringify(body) });
  const read = async () => { const r = await request(url + '/public'); assert.equal(r.status, 200); return r.json(); };
  assert.equal((await post({ action: 'notice', message: 'Dinner is ready', minutes: 1, seconds: 0 })).status, 200);
  const current = await read();
  assert.equal(current.notice.text, 'Dinner is ready');
  assert.deepEqual(current.event, { id: 1, ...countdown });
  assert.equal((await post({ action: 'clear-notice' })).status, 200);
  const cleared = await read();
  assert.equal(cleared.notice, null);
  assert.deepEqual(cleared.event, current.event);
});
