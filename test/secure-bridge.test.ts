import assert from 'node:assert/strict';
import test from 'node:test';
import { init, PluginSdkError, type SecureLaunchContext } from '../src/index.js';
import { FakeWindow } from './helpers.js';

const activationId = '799f032c-0260-4b80-b9ad-7b05ab39a2cb';
function setup(origin = 'https://host.example', timeoutMs = 100) {
  const window = new FakeWindow();
  const sent: { request: any; origin: string; port: MessagePort }[] = [];
  window.parent = { postMessage: ((request: any, origin: string, ports: MessagePort[]) => {
    sent.push({ request, origin, port: ports[0] });
  }) as any };
  const sdk = init({ window: window as unknown as Window, hostOrigin: origin, activationId, timeoutMs });
  const reply = (index = 0, patch: Partial<SecureLaunchContext> = {}) => {
    const { request, port } = sent[index];
    port.postMessage({ type: 'PluginGetLaunchContextResult', schemaVersion: 1,
      requestId: request.requestId, nonce: request.nonce, data: {
        schemaVersion: 1, activationId, roomId: 'room', runtimeCallId: 'RM_call', subjectId: 'subject',
        launchParams: { call: { id: 'RM_call' }, user: { id: 'subject', displayName: 'Ada', isGuest: false }, session: { id: 'participant' } },
        permissions: ['quiz:read'], apiBaseUrl: '/apps/plugin-quiz/api/v1', accessToken: 'a'.repeat(43),
        expiresAt: new Date(Date.now() + 120000).toISOString(), ...patch,
      } });
  };
  const cleanup = () => { sdk.destroy(); sent.forEach(item => item.port.close()); };
  return { window, sent, sdk, reply, cleanup };
}
const code = (expected: string) => (error: unknown) => error instanceof PluginSdkError && error.code === expected;

test('secure launch/refresh uses independent random correlations, exact origin and dedicated ports', async () => {
  const s = setup();
  try {
    const first = s.sdk.getLaunchContext(); s.reply();
    assert.equal((await first).runtimeCallId, 'RM_call');
    const second = s.sdk.getLaunchContext(); s.reply(1, { accessToken: 'b'.repeat(43) });
    assert.equal((await second).accessToken, 'b'.repeat(43));
    assert.equal(s.sent[0].origin, 'https://host.example');
    assert.notEqual(s.sent[0].request.nonce, s.sent[1].request.nonce);
    assert.notEqual(s.sent[0].request.nonce, s.sent[0].request.requestId);
    assert.notEqual(s.sent[0].port, s.sent[1].port);
    assert.deepEqual(s.window.sent, []);
  } finally { s.cleanup(); }
});

test('window replies from parent or foreign windows are ignored, including valid-looking replay', async () => {
  const s = setup();
  try {
    const result = s.sdk.getLaunchContext();
    let resolved = false; void result.then(() => { resolved = true; });
    s.window.respond({ type: 'PluginGetLaunchContextResult', ...s.sent[0].request }, 'https://evil.example', {});
    s.window.respond({ type: 'PluginGetLaunchContextResult', requestId: s.sent[0].request.requestId, nonce: s.sent[0].request.nonce });
    await new Promise(resolve => setTimeout(resolve, 5)); assert.equal(resolved, false);
    s.reply(); s.reply(); await result;
  } finally { s.cleanup(); }
});

test('rejects nonce/request/version/activation mismatch and stale context without exposing grant', async () => {
  for (const patch of [{ nonce: 'b'.repeat(43) }, { requestId: 'b'.repeat(43) }, { schemaVersion: 2 }]) {
    const s = setup();
    try {
      const result = s.sdk.getLaunchContext();
      s.sent[0].port.postMessage({ type: 'PluginGetLaunchContextResult', ...s.sent[0].request, ...patch });
      await assert.rejects(result, code('INVALID_RESPONSE'));
    } finally { s.cleanup(); }
  }
  for (const patch of [{ activationId: '899f032c-0260-4b80-b9ad-7b05ab39a2cb' }, { expiresAt: new Date(0).toISOString() }, { permissions: new Array(1) }]) {
    const s = setup();
    try { const result = s.sdk.getLaunchContext(); s.reply(0, patch); await assert.rejects(result, code('INVALID_RESPONSE')); }
    finally { s.cleanup(); }
  }
});

test('refresh cannot move an instance to another room, call or subject', async () => {
  const s = setup();
  try {
    const first = s.sdk.getLaunchContext(); s.reply(); await first;
    const second = s.sdk.getLaunchContext(); s.reply(1, { roomId: 'other' });
    await assert.rejects(second, code('INVALID_RESPONSE'));
  } finally { s.cleanup(); }
});

test('timeout, host errors, invalid configured origins and destroy fail closed', async () => {
  for (const origin of ['*', 'null', 'http://host.example', 'https://host.example/path', 'https://user@host.example']) {
    const s = setup(origin);
    try { await assert.rejects(s.sdk.getLaunchContext(), code('INVALID_OPTIONS')); assert.equal(s.sent.length, 0); }
    finally { s.cleanup(); }
  }
  const s = setup('https://host.example', 15);
  try {
    await assert.rejects(s.sdk.getLaunchContext(), code('HOST_RESPONSE_TIMEOUT'));
    const denied = s.sdk.getLaunchContext(); const item = s.sent[1];
    item.port.postMessage({ type: 'PluginGetLaunchContextError', schemaVersion: 1, requestId: item.request.requestId, nonce: item.request.nonce, error: { code: 'ACCESS_DENIED' } });
    await assert.rejects(denied, code('HOST_ERROR'));
    const pending = s.sdk.getLaunchContext(); s.sdk.destroy(); s.reply(2);
    await assert.rejects(pending, code('SDK_DESTROYED'));
    await assert.rejects(s.sdk.getLaunchContext(), code('SDK_DESTROYED'));
    s.sdk.destroy();
  } finally { s.cleanup(); }
});
