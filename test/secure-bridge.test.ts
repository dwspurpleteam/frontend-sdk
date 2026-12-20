import assert from 'node:assert/strict';
import test from 'node:test';
import { init, PluginSdkError, type SecureLaunchContext } from '../src/index.js';
import { FakeWindow } from './helpers.js';

const activationId = '799f032c-0260-4b80-b9ad-7b05ab39a2cb';
function setup(origin = 'https://host.example', timeoutMs = 100) {
  const window = new FakeWindow();
  const sent: { request: any; origin: string; port: MessagePort }[] = [];
  window.parent = {
    postMessage: ((request: any, origin: string, ports: MessagePort[]) => {
      sent.push({ request, origin, port: ports[0] });
    }) as any
  };
  const sdk = init({
    window: window as unknown as Window,
    hostOrigin: origin,
    activationId,
    pluginId: 'probe',
    timeoutMs
  });
  const reply = (index = 0, patch: Partial<SecureLaunchContext> = {}) => {
    const { request, port } = sent[index];
    port.postMessage({
      type: 'PluginGetLaunchParamsResult',
      schemaVersion: 2,
      requestId: request.requestId,
      nonce: request.nonce,
      data: {
        schemaVersion: 2,
        activationId,
        roomId: 'room',
        runtimeCallId: 'RM_call',
        call: { id: 'RM_call', name: 'Weekly' },
        user: { id: 'member', displayName: 'Ada', isGuest: false },
        subjectId: 'subject',
        pluginId: 'probe',
        session: { id: 'participant' },
        identity: { kind: 'account', identified: true },
        platformRole: 'speaker',
        platformPermissions: { meetingJoin: true },
        apiBaseUrl: 'https://host.example/apps/probe/api/v1',
        accessToken: 'a'.repeat(43),
        expiresAt: new Date(Date.now() + 120000).toISOString(),
        ...patch,
      }
    });
  };
  const cleanup = () => {
    sdk.destroy();
    sent.forEach(item => item.port.close());
  };
  return { window, sent, sdk, reply, cleanup };
}
const code = (expected: string) => (error: unknown) =>
  error instanceof PluginSdkError && error.code === expected;

test('secure launch/refresh uses independent random correlations, exact origin and dedicated ports', async () => {
  const s = setup();
  try {
    const first = s.sdk.getLaunchParams();
    s.reply();
    assert.equal((await first).runtimeCallId, 'RM_call');
    const second = s.sdk.getLaunchParams();
    s.reply(1, { accessToken: 'b'.repeat(43) });
    assert.equal((await second).accessToken, 'b'.repeat(43));
    assert.equal(s.sent[0].origin, 'https://host.example');
    assert.notEqual(s.sent[0].request.nonce, s.sent[1].request.nonce);
    assert.notEqual(s.sent[0].request.nonce, s.sent[0].request.requestId);
    assert.notEqual(s.sent[0].port, s.sent[1].port);
    assert.deepEqual(s.window.sent, []);
  } finally {
    s.cleanup();
  }
});

test('window replies from parent or foreign windows are ignored, including valid-looking replay', async () => {
  const s = setup();
  try {
    const result = s.sdk.getLaunchParams();
    let resolved = false;
    void result.then(() => {
      resolved = true;
    });
    s.window.respond(
      { type: 'PluginGetLaunchParamsResult', ...s.sent[0].request },
      'https://evil.example',
      {}
    );
    s.window.respond({
      type: 'PluginGetLaunchParamsResult',
      requestId: s.sent[0].request.requestId,
      nonce: s.sent[0].request.nonce
    });
    await new Promise(resolve => setTimeout(resolve, 5));
    assert.equal(resolved, false);
    s.reply();
    s.reply();
    await result;
  } finally {
    s.cleanup();
  }
});

test('rejects nonce/request/version/activation mismatch and stale context without exposing grant', async () => {
  for (const patch of [
    { nonce: 'b'.repeat(43) },
    { requestId: 'b'.repeat(43) },
    { schemaVersion: 1 }
  ]) {
    const s = setup();
    try {
      const result = s.sdk.getLaunchParams();
      s.sent[0].port.postMessage({
        ...s.sent[0].request,
        type: 'PluginGetLaunchParamsResult',
        ...patch
      });
      await assert.rejects(result, code('INVALID_RESPONSE'));
    } finally {
      s.cleanup();
    }
  }
  for (const patch of [
    { activationId: '899f032c-0260-4b80-b9ad-7b05ab39a2cb' },
    { expiresAt: new Date(0).toISOString() },
    { platformPermissions: { meetingJoin: undefined } }
  ]) {
    const s = setup();
    try {
      const result = s.sdk.getLaunchParams();
      s.reply(0, patch as unknown as Partial<SecureLaunchContext>);
      await assert.rejects(result, code('INVALID_RESPONSE'));
    }
    finally {
      s.cleanup();
    }
  }
});

test('refresh rejects changes to plugin, destination, session, room, call and subject', async () => {
  for (const patch of [
    { pluginId: 'other' },
    { apiBaseUrl: 'https://host.example/other/api' },
    { session: { id: 'other' } },
    { roomId: 'other' },
    { runtimeCallId: 'RM_other' },
    { subjectId: 'other' }
  ]) {
    const s = setup();
    try {
      const first = s.sdk.getLaunchParams();
      s.reply();
      await first;
      const second = s.sdk.getLaunchParams();
      s.reply(1, patch);
      await assert.rejects(second, code('INVALID_RESPONSE'));
    } finally {
      s.cleanup();
    }
  }
});

test('expected pluginId rejects a foreign first context', async () => {
  const s = setup();
  try {
    const first = s.sdk.getLaunchParams();
    s.reply(0, { pluginId: 'foreign' });
    await assert.rejects(first, code('INVALID_RESPONSE'));
  }
  finally {
    s.cleanup();
  }
});

test('timeout, host errors, invalid configured origins and destroy fail closed', async () => {
  for (const origin of ['*',
    'null',
    'http://host.example',
    'https://host.example/path',
    'https://user@host.example']) {
    const s = setup(origin);
    try {
      await assert.rejects(s.sdk.getLaunchParams(), code('INVALID_OPTIONS'));
      assert.equal(s.sent.length, 0);
    }
    finally {
      s.cleanup();
    }
  }
  const s = setup('https://host.example', 15);
  try {
    await assert.rejects(s.sdk.getLaunchParams(), code('HOST_RESPONSE_TIMEOUT'));
    const denied = s.sdk.getLaunchParams();
    const item = s.sent[1];
    item.port.postMessage({
      type: 'PluginGetLaunchParamsError',
      schemaVersion: 2,
      requestId: item.request.requestId,
      nonce: item.request.nonce,
      error: { code: 'ACCESS_DENIED' }
    });
    await assert.rejects(denied, code('HOST_ERROR'));
    const pending = s.sdk.getLaunchParams();
    s.sdk.destroy();
    s.reply(2);
    await assert.rejects(pending, code('SDK_DESTROYED'));
    await assert.rejects(s.sdk.getLaunchParams(), code('SDK_DESTROYED'));
    s.sdk.destroy();
  } finally {
    s.cleanup();
  }
});

test('carries document proof from host-installed metadata without changing correlation nonce', async () => {
  const s = setup();
  Object.assign(s.window, {
    document: { querySelector: () => ({ getAttribute: () => 'z'.repeat(43) }) }
  });
  try {
    const first = s.sdk.getLaunchParams();
    assert.equal(s.sent[0].request.documentNonce, 'z'.repeat(43));
    assert.notEqual(s.sent[0].request.nonce, 'z'.repeat(43));
    s.reply();
    await first;
  } finally {
    s.cleanup();
  }
});
