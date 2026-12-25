const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const jwt = require('jsonwebtoken');

process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-only';
process.env.JWT_SECRET = 'winter-test-only';

const { createApp } = require('../src/app');
const { WINTER_TASKS, HOUSE_COUNT, CHALLENGE_HOUSES, tasksForHouse } = require('../src/winterTasks');

test('20 un-Googleable challenges map across 3 houses (7/7/6) and match SQL migration', () => {
  assert.equal(HOUSE_COUNT, 3);
  assert.deepEqual(CHALLENGE_HOUSES, [1, 2, 3]);
  assert.equal(WINTER_TASKS.length, 20);
  assert.equal(new Set(WINTER_TASKS.map(t => t.id)).size, 20);
  assert.equal(new Set(WINTER_TASKS.map(t => t.order)).size, 20);
  assert.equal(tasksForHouse(4).length, 0);

  const expectedChains = {
    1: [1, 4, 7, 10, 13, 16, 19],
    2: [2, 5, 8, 11, 14, 17, 20],
    3: [3, 6, 9, 12, 15, 18],
  };

  for (const house of CHALLENGE_HOUSES) {
    const chain = tasksForHouse(house);
    assert.deepEqual(chain.map(t => t.order), expectedChains[house]);
    assert.deepEqual(chain.map(t => t.slot), chain.map((_, i) => i + 1));
  }

  const uuidPattern = /^c0260000-0000-4000-8000-\d{12}$/;
  const validCategories = new Set(['general', 'fun', 'technical', 'social']);
  const validProofTypes = new Set(['text', 'link']);
  const bannedTerms = /\b(silent echo|three light switches|pangram|111221|haiku|six-word|ridiculous holiday|broadcast script|rhyming riddle|paper airplane|paper tower)\b/i;

  const sql = fs.readFileSync(
    path.join(__dirname, '../../migrations/026_winter_20_challenges.sql'),
    'utf8'
  );
  const esc = text => text.replace(/'/g, "''");

  for (const task of WINTER_TASKS) {
    assert.match(task.id, uuidPattern);
    assert.ok(validCategories.has(task.category), `Invalid category: ${task.category}`);
    assert.ok(validProofTypes.has(task.proof_type), `Invalid proof_type: ${task.proof_type}`);
    assert.equal(task.requires_proof, true);
    assert.doesNotMatch(`${task.title} ${task.description}`, bannedTerms);
    const expectedTuple = `('${task.id}'::uuid, '${esc(task.title)}', '${esc(task.description)}', ${task.points}, '${task.category}', '${task.proof_type}')`;
    assert.ok(sql.includes(expectedTuple), `SQL migration out of sync for task ${task.order}`);
  }
});

test('houses 1-3 unlock sequentially per participant, hide locked prompts, and stay isolated', async t => {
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

  // Initial state: only tasks 1-3 unlocked across Houses 1-3; 4-20 locked and hidden.
  const initial = await (await request(url, { headers: p1 })).json();
  assert.equal(initial.tasks.length, 20);
  assert.deepEqual(initial.tasks.map(task => task.order), WINTER_TASKS.map(task => task.order));
  assert.deepEqual(initial.tasks.filter(task => !task.locked).map(task => task.order), [1, 2, 3]);
  assert.deepEqual(initial.tasks.filter(task => task.active).map(task => task.order), [1, 2, 3]);
  assert.ok(initial.tasks.every(task => task.house !== 4));
  for (const lockedTask of initial.tasks.filter(task => task.locked)) {
    assert.equal(lockedTask.description, '');
    assert.equal(lockedTask.title, `Locked challenge #${lockedTask.order}`);
  }

  // Staff can inspect all 20 task titles and descriptions.
  const staffView = await (await request(url, { headers: staff })).json();
  assert.equal(staffView.tasks[3].title, WINTER_TASKS[3].title);
  assert.equal(staffView.tasks[3].description, WINTER_TASKS[3].description);

  // Submitting locked tasks before prerequisites fails with 423.
  for (const lockedOrder of [4, 7, 10, 13, 16, 19, 5, 6]) {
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

  // Submit Task 1 (House 1, slot 1) -> unlocks Task 4 (House 1, slot 2).
  const submit1 = await request(url + '/submit', {
    headers: p1,
    method: 'POST',
    body: JSON.stringify({ taskId: ids[0], proof: 'https://drive.google.com/file/d/demo CR-002' }),
  });
  assert.equal(submit1.status, 201);
  assert.equal((await submit1.json()).unlockedTaskId, ids[3]);

  // Duplicate submission for Task 1 is rejected with 409.
  assert.equal((await request(url + '/submit', {
    headers: p1,
    method: 'POST',
    body: JSON.stringify({ taskId: ids[0], proof: 'Second try' }),
  })).status, 409);

  // After Task 1, House 1 active task is Task 4; Houses 2 and 3 remain on Tasks 2 and 3.
  const afterTask1 = await (await request(url, { headers: p1 })).json();
  const h1After1 = afterTask1.tasks.filter(task => task.house === 1);
  assert.deepEqual(h1After1.map(task => [task.order, task.locked, task.active]), [
    [1, false, false],
    [4, false, true],
    [7, true, false],
    [10, true, false],
    [13, true, false],
    [16, true, false],
    [19, true, false],
  ]);
  assert.equal(h1After1[1].title, WINTER_TASKS[3].title);
  assert.equal(h1After1[1].description, WINTER_TASKS[3].description);
  assert.equal(h1After1[2].description, '');
  assert.deepEqual(afterTask1.tasks.filter(task => task.active).map(task => task.order), [2, 3, 4]);

  // Another participant (demo-2) is unaffected and still has only tasks 1-3 unlocked.
  const p2View = await (await request(url, { headers: p2 })).json();
  assert.deepEqual(p2View.tasks.filter(task => !task.locked).map(task => task.order), [1, 2, 3]);

  // Rejecting Task 4 must NOT soft-lock Task 7.
  const submit4 = await request(url + '/submit', {
    headers: p1,
    method: 'POST',
    body: JSON.stringify({ taskId: ids[3], proof: 'Winter, Doom, Dune; FOR GOODIES ONLY' }),
  });
  assert.equal(submit4.status, 201);
  assert.equal((await submit4.json()).unlockedTaskId, ids[6]);
  submissions.find(s => s.task_id === ids[3]).status = 'rejected';

  const afterReject4 = await (await request(url, { headers: p1 })).json();
  const task7 = afterReject4.tasks.find(task => task.order === 7);
  assert.equal(task7.locked, false);
  assert.equal(task7.active, true);

  // Finish remaining tasks in House 1 (7, 10, 13, 16, 19).
  for (const [idx, expectedNext] of [[6, ids[9]], [9, ids[12]], [12, ids[15]], [15, ids[18]], [18, null]]) {
    const r = await request(url + '/submit', {
      headers: p1,
      method: 'POST',
      body: JSON.stringify({ taskId: ids[idx], proof: `Proof for task ${idx + 1}` }),
    });
    assert.equal(r.status, 201);
    assert.equal((await r.json()).unlockedTaskId, expectedNext);
  }

  // Finish Houses 2 (7 tasks) and 3 (6 tasks) sequentially.
  for (const house of [2, 3]) {
    const chain = tasksForHouse(house);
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
