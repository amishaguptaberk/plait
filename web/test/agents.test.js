import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AGENTS, AGENT_NAMES, SPECIALISTS, routeScripted, scopeOf, toolAllowed } from '../shared/agents.js';
import { agentCall } from '../api/_agent-core.js';

const ENV = { PLAIT_LLM_AUTH_TOKEN: 'test-token', PLAIT_MODEL: 'test-model', PLAIT_LLM_BASE_URL: 'https://gateway.invalid' };
const MSGS = [{ role: 'user', content: 'Member: hi' }];

test('each agent has its own scope, and no tool is shared between agents', () => {
  assert.deepEqual(AGENT_NAMES.sort(), ['coach', 'coordinator', 'records', 'schedule']);
  const all = AGENT_NAMES.flatMap(scopeOf);
  assert.equal(new Set(all).size, all.length);
});

test('only the records agent can read health records', () => {
  for (const t of ['find_health_records', 'read_record', 'propose_action']) {
    assert.ok(toolAllowed('records', t));
    for (const other of ['coordinator', 'schedule', 'coach']) assert.equal(toolAllowed(other, t), false, `${other} ${t}`);
  }
});

test('the coach agent sees bookings and requests only, and can only propose a reply', () => {
  assert.deepEqual(scopeOf('coach'), ['read_next_session', 'read_member_requests', 'propose_reply']);
  assert.equal(toolAllowed('coach', 'request_change'), false);
});

test('the coordinator can only route, and only to member specialists', () => {
  assert.deepEqual(scopeOf('coordinator'), ['route_to']);
  assert.deepEqual(AGENTS.coordinator.tools[0].input_schema.properties.agent.enum, SPECIALISTS);
  assert.ok(!SPECIALISTS.includes('coach'));
});

test('unknown or prototype agent names have no tools', () => {
  for (const name of ['nobody', '__proto__', 'constructor', 'toString']) {
    assert.equal(toolAllowed(name, 'route_to'), false);
    assert.equal(toolAllowed(name, 'read_record'), false);
  }
});

test('scripted routing sends record questions to records and scheduling to schedule', () => {
  assert.equal(routeScripted('When should I redo my bone scan?'), 'records');
  assert.equal(routeScripted('What did my bloodwork show?'), 'records');
  assert.equal(routeScripted('What does Dr. Patel’s note say?'), 'records');
  assert.equal(routeScripted('I can’t make Thursday. Can we move it?'), 'schedule');
  assert.equal(routeScripted('Can you book a visit with Dr. Patel?'), 'schedule');
  // Phones type curly apostrophes; both forms must route the same way.
  assert.equal(routeScripted('I can’t make it'), 'schedule');
  assert.equal(routeScripted("I can't make it"), 'schedule');
  assert.equal(routeScripted('What does the doctor’s note say?'), 'records');
  assert.equal(routeScripted('thank you!'), null);
  assert.equal(routeScripted(''), null);
});

test('agentCall rejects unknown agents and bad messages before calling the model', async () => {
  let calls = 0; const real = globalThis.fetch; globalThis.fetch = async () => { calls++; return new Response('{}'); };
  try {
    for (const name of ['nobody', '__proto__', 42]) assert.equal((await agentCall(MSGS, ENV, name)).status, 400);
    assert.equal((await agentCall([], ENV, 'records')).status, 400);
    assert.equal((await agentCall([{ role: 'system', content: 'x' }], ENV, 'records')).status, 400);
    assert.equal(calls, 0);
  } finally { globalThis.fetch = real; }
});

test('agentCall answers 503 without a model key, so the app falls back to scripted', async () => {
  assert.equal((await agentCall(MSGS, {}, 'coordinator')).status, 503);
});

test('agentCall sends each agent its own prompt and tools only', async () => {
  const real = globalThis.fetch, seen = [];
  globalThis.fetch = async (url, init) => { seen.push({ url, body: JSON.parse(init.body) }); return new Response(JSON.stringify({ content: [{ type: 'text', text: 'ok' }], stop_reason: 'end_turn', model: 'test-model' })); };
  try {
    for (const name of AGENT_NAMES) {
      const r = await agentCall(MSGS, ENV, name);
      assert.equal(r.status, 200); assert.equal(r.json.agent, name);
      const body = seen.at(-1).body;
      assert.equal(body.system, AGENTS[name].system);
      assert.deepEqual(body.tools.map(t => t.name), scopeOf(name));
    }
    assert.equal(seen[0].url, 'https://gateway.invalid/v1/messages');
  } finally { globalThis.fetch = real; }
});

test('older clients that send no agent name get the records agent', async () => {
  const real = globalThis.fetch; let body;
  globalThis.fetch = async (_u, init) => { body = JSON.parse(init.body); return new Response(JSON.stringify({ content: [] })); };
  try { await agentCall(MSGS, ENV); assert.deepEqual(body.tools.map(t => t.name), scopeOf('records')); }
  finally { globalThis.fetch = real; }
});

test('upstream failures become "unavailable", never a leaked error body', async () => {
  const real = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response('denied', { status: 401 });
    assert.deepEqual((await agentCall(MSGS, ENV, 'schedule')), { status: 503, json: { unavailable: true, upstream: 401 } });
    globalThis.fetch = async () => { throw new Error('network'); };
    assert.deepEqual((await agentCall(MSGS, ENV, 'schedule')), { status: 502, json: { unavailable: true } });
  } finally { globalThis.fetch = real; }
});
