import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PluginSdkError, parseSecureLaunchContext, parseGetLaunchContextMessage,
  parseLaunchContextResponseMessage, SECURE_LAUNCH_MESSAGE_TYPES,
  type SecureLaunchContext, type GetLaunchContextMessage,
} from '../src/index.js';
import { isHostResponseMessage } from '../src/messages.js';

const activationId = '799f032c-0260-4b80-b9ad-7b05ab39a2cb';
const context: SecureLaunchContext = {
  schemaVersion: 1,
  launchParams: { call: { id: 'RM_call' }, user: { id: 'subject', displayName: 'Ada', isGuest: false }, session: { id: 'participant' } },
  activationId, roomId: 'room', runtimeCallId: 'RM_call', subjectId: 'subject',
  permissions: ['quiz:read', 'quiz:answer'], apiBaseUrl: '/apps/plugin-quiz/api/v1',
  accessToken: 'a'.repeat(43), expiresAt: '2026-12-11T12:00:00.000Z',
};
const request: GetLaunchContextMessage = {
  type: SECURE_LAUNCH_MESSAGE_TYPES.request, schemaVersion: 1,
  requestId: 'b'.repeat(43), nonce: 'c'.repeat(43), activationId,
};
const result = { type: SECURE_LAUNCH_MESSAGE_TYPES.result, schemaVersion: 1, requestId: request.requestId, nonce: request.nonce, data: context };
const error = { type: SECURE_LAUNCH_MESSAGE_TYPES.error, schemaVersion: 1, requestId: request.requestId, nonce: request.nonce, error: { code: 'HOST_UNAVAILABLE' } };
const invalid = (run: () => unknown) => assert.throws(run,
  (error: unknown) => error instanceof PluginSdkError && error.code === 'INVALID_RESPONSE' && !error.message.includes(context.accessToken));

test('secure host payload accepts account/guest, optional call name and returns an isolated copy', () => {
  assert.deepEqual(parseSecureLaunchContext(context), context);
  const guest = structuredClone(context);
  guest.launchParams.user.isGuest = true;
  guest.launchParams.call.name = 'Call';
  guest.apiBaseUrl += '/'; guest.permissions = ['quiz:manage'];
  const parsed = parseSecureLaunchContext(guest);
  assert.deepEqual(parsed, guest);
  parsed.permissions.push('quiz:answer'); parsed.launchParams.call.id = 'changed';
  assert.equal(guest.permissions.length, 1);
  assert.equal(guest.launchParams.call.id, 'RM_call');
});

test('secure payload rejects wrong/missing/extra fields at each level and malformed credentials', () => {
  for (const key of Object.keys(context)) {
    const data = { ...context } as Record<string, unknown>;
    delete data[key]; invalid(() => parseSecureLaunchContext(data));
  }
  for (const patch of [
    { schemaVersion: '1' }, { schemaVersion: 2 }, { roomId: '' }, { subjectId: 'x'.repeat(257) },
    { activationId: 'not-uuid' }, { runtimeCallId: 'other-call' }, { permissions: ['admin'] },
    { permissions: ['quiz:read', 'quiz:read', 'quiz:read', 'quiz:read'] },
    { permissions: 'quiz:read' }, { apiBaseUrl: 'https://evil.test/api' },
    { apiBaseUrl: '/apps/plugin-quiz/api/v1/../../admin' },
    { accessToken: 'jwt.value.signature' }, { accessToken: 'a'.repeat(42) }, { accessToken: '+'.repeat(43) },
    { expiresAt: 'tomorrow' }, { expiresAt: '2026-02-30T12:00:00Z' }, { expiresAt: '2026-12-11T12:00:00' },
    { roomMemberToken: 'secret' },
  ]) invalid(() => parseSecureLaunchContext({ ...context, ...patch }));
  for (const value of [null, [], 1, { ...context, launchParams: [] },
    { ...context, launchParams: { ...context.launchParams, secret: 'hidden' } },
    { ...context, launchParams: { ...context.launchParams, call: { id: 'RM_call', name: '' } } },
    { ...context, launchParams: { ...context.launchParams, user: { ...context.launchParams.user, photoUrl: 'legacy-only' } } },
    { ...context, launchParams: { ...context.launchParams, session: { id: '' } } },
    { ...context, launchParams: { ...context.launchParams, user: { ...context.launchParams.user, isGuest: 'false' } } },
  ]) invalid(() => parseSecureLaunchContext(value));
});

test('secure request and correlated result/error envelopes validate through public exports', () => {
  assert.deepEqual(parseGetLaunchContextMessage(request), request);
  assert.deepEqual(parseLaunchContextResponseMessage(result, request), result);
  for (const code of ['INVALID_REQUEST', 'LAUNCH_CONTEXT_NOT_READY', 'QUIZ_IDENTIFICATION_REQUIRED', 'ACCESS_DENIED', 'HOST_UNAVAILABLE']) {
    const message = { ...error, error: { code } };
    assert.deepEqual(parseLaunchContextResponseMessage(message, request), message);
  }
  for (const patch of [{ schemaVersion: 0 }, { nonce: 'short' }, { requestId: '' }, { type: 'PluginGetLaunchParams' }, { activationId: 'foreign' }, { extra: 'secret' }]) {
    invalid(() => parseGetLaunchContextMessage({ ...request, ...patch }));
  }
});

test('rejects mismatched correlation/version/activation, mixed envelopes and unsafe errors', () => {
  for (const response of [result, error]) {
    for (const patch of [{ nonce: 'd'.repeat(43) }, { requestId: 'e'.repeat(43) }, { schemaVersion: 2 }, { type: 'unknown' }, { extra: context.accessToken }]) {
      invalid(() => parseLaunchContextResponseMessage({ ...response, ...patch }, request));
    }
  }
  for (const value of [null, [], { ...result, data: { ...context, activationId: '899f032c-0260-4b80-b9ad-7b05ab39a2cb' } },
    { ...result, error: { code: 'INVALID_REQUEST' } }, { ...error, data: context },
    { ...error, error: { code: context.accessToken } }, { ...error, error: { code: 'INVALID_REQUEST', message: context.accessToken } },
  ]) invalid(() => parseLaunchContextResponseMessage(value, request));
});

test('legacy transport does not recognize secure envelopes or receive credentials via the new parsers', () => {
  assert.equal(isHostResponseMessage(result), false);
  assert.equal(isHostResponseMessage(error), false);
  invalid(() => parseLaunchContextResponseMessage({ type: 'PluginGetLaunchParamsResult', requestId: request.requestId, data: context }, request));
});
