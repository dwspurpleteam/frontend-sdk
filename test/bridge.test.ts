import assert from 'node:assert/strict';
import test from 'node:test';
import { init } from '../src/index.js';
import { FakeWindow, validParams } from './helpers.js';

test('basic mode ignores window responses and accepts only the transferred port', async () => {
  const frame = new FakeWindow();
  frame.parent = { postMessage: (request: any, target, ports?: MessagePort[]) => {
    assert.equal(target, '*');
    assert.equal(request.type, 'PluginGetLaunchParams');
    assert.equal(request.schemaVersion, 2);
    assert.ok(!('activationId' in request));
    const reply = { ...request, type: 'PluginGetLaunchParamsResult' };
    frame.respond({ ...reply, data: null });
    ports![0].postMessage({ ...reply, data: validParams });
  }};
  const sdk = init({ window: frame as unknown as Window });
  assert.deepEqual(await sdk.getLaunchParams(), validParams);
  sdk.destroy();
});

test('partial secure options never fall back to basic launch', async () => {
  const window = new FakeWindow();
  window.parent = { postMessage() { assert.fail(); } };
  const sdk = init({ window: window as unknown as Window, pluginId: 'quiz' });
  await assert.rejects(sdk.getLaunchParams(), { code: 'INVALID_OPTIONS' });
});
