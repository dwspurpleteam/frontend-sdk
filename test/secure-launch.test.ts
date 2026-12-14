import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PluginSdkError,
  parseSecureLaunchContext,
  parseGetLaunchContextMessage,
  parseLaunchContextResponseMessage,
  SECURE_LAUNCH_MESSAGE_TYPES,
  type SecureLaunchContext,
  type GetLaunchContextMessage,
} from '../src/index.js';
import { isHostResponseMessage } from '../src/messages.js';

const activationId = '799f032c-0260-4b80-b9ad-7b05ab39a2cb';
const context: SecureLaunchContext = {
  schemaVersion: 2,
  pluginId: 'probe',
  activationId,
  roomId: 'room',
  runtimeCallId: 'RM_call',
  subjectId: 'subject',
  session: { id: 'participant' },
  identity: { kind: 'account', identified: true },
  platformRole: 'speaker',
  platformPermissions: { meetingJoin: true },
  apiBaseUrl: 'https://host.example/apps/probe/api/v1',
  accessToken: 'a'.repeat(43),
  expiresAt: '2026-12-11T12:00:00.000Z',
};
const request: GetLaunchContextMessage = {
  type: SECURE_LAUNCH_MESSAGE_TYPES.request,
  schemaVersion: 2,
  requestId: 'b'.repeat(43),
  nonce: 'c'.repeat(43),
  activationId,
};
const result = {
  type: SECURE_LAUNCH_MESSAGE_TYPES.result,
  schemaVersion: 2,
  requestId: request.requestId,
  nonce: request.nonce,
  data: context
};
const error = {
  type: SECURE_LAUNCH_MESSAGE_TYPES.error,
  schemaVersion: 2,
  requestId: request.requestId,
  nonce: request.nonce,
  error: { code: 'HOST_UNAVAILABLE' }
};
const invalid = (run: () => unknown) =>
  assert.throws(
    run,
    (error: unknown) =>
      error instanceof PluginSdkError &&
      error.code === 'INVALID_RESPONSE' &&
      !error.message.includes(context.accessToken)
  );

test('generic facts accept two plugins and API prefixes, returning isolated permissions', () => {
  assert.deepEqual(parseSecureLaunchContext(context), context);
  const guest: SecureLaunchContext = {
    ...context,
    pluginId: 'second',
    apiBaseUrl: 'https://host.example/second/api',
    identity: { kind: 'personal-member', identified: true }
  };
  const parsed = parseSecureLaunchContext(guest);
  assert.deepEqual(parsed, guest);
  (parsed.platformPermissions as Record<string, boolean>).meetingJoin = false;
  parsed.session.id = 'changed';
  assert.equal(guest.platformPermissions.meetingJoin, true);
  assert.equal(guest.session.id, 'participant');
});

test('secure payload rejects wrong/missing/extra fields at each level and malformed credentials', () => {
  for (const key of Object.keys(context)) {
    const data = { ...context } as Record<string, unknown>;
    delete data[key];
    invalid(() => parseSecureLaunchContext(data));
  }
  for (const patch of [
    { schemaVersion: '2' },
    { schemaVersion: 1 },
    { roomId: '' },
    { subjectId: 'x'.repeat(257) },
    { activationId: 'not-uuid' },
    { platformPermissions: { meetingJoin: 'true' } },
    { permissions: ['quiz:read'] },
    { platformPermissions: [] },
    { session: { id: '' } },
    { identity: { kind: 'session', identified: true } },
    { identity: { kind: 'unknown', identified: true } },
    { apiBaseUrl: 'http://host.example/api' },
    { apiBaseUrl: 'https://host.example/a/../api' },
    { apiBaseUrl: 'https://user@host.example/api' },
    { apiBaseUrl: 'https://host.example/api?key=value' },
    { apiBaseUrl: 'https://host.example/api#fragment' },
    { apiBaseUrl: 'https://host.example/%2fapi' },
    { accessToken: 'jwt.value.signature' },
    { accessToken: 'a'.repeat(42) },
    { accessToken: '+'.repeat(43) },
    { expiresAt: 'tomorrow' },
    { expiresAt: '2026-02-30T12:00:00Z' },
    { expiresAt: '2026-12-11T12:00:00' },
    { roomMemberToken: 'secret' },
  ])
    invalid(() => parseSecureLaunchContext({ ...context, ...patch }));
  for (const value of [null, [], 1]) invalid(() => parseSecureLaunchContext(value));
});

test('secure request and correlated result/error envelopes validate through public exports', () => {
  assert.deepEqual(parseGetLaunchContextMessage(request), request);
  assert.deepEqual(parseLaunchContextResponseMessage(result, request), result);
  for (const code of ['INVALID_REQUEST',
    'CONTEXT_NOT_READY',
    'UNSUPPORTED_PROTOCOL',
    'ACCESS_DENIED',
    'HOST_UNAVAILABLE']) {
    const message = { ...error, error: { code } };
    assert.deepEqual(parseLaunchContextResponseMessage(message, request), message);
  }
  for (const patch of [
    { schemaVersion: 0 },
    { nonce: 'short' },
    { requestId: '' },
    { type: 'PluginGetLaunchParams' },
    { activationId: 'foreign' },
    { extra: 'secret' }
  ]) {
    invalid(() => parseGetLaunchContextMessage({ ...request, ...patch }));
  }
});

test('rejects mismatched correlation/version/activation, mixed envelopes and unsafe errors', () => {
  for (const response of [result, error]) {
    for (const patch of [
      { nonce: 'd'.repeat(43) },
      { requestId: 'e'.repeat(43) },
      { schemaVersion: 1 },
      { type: 'unknown' },
      { extra: context.accessToken }
    ]) {
      invalid(() => parseLaunchContextResponseMessage({ ...response, ...patch }, request));
    }
  }
  for (const value of [
    null,
    [],
    { ...result, data: { ...context, activationId: '899f032c-0260-4b80-b9ad-7b05ab39a2cb' } },
    { ...result, error: { code: 'INVALID_REQUEST' } },
    { ...error, data: context },
    { ...error, error: { code: context.accessToken } },
    { ...error, error: { code: 'INVALID_REQUEST', message: context.accessToken } },
  ])
    invalid(() => parseLaunchContextResponseMessage(value, request));
});

test('legacy transport does not recognize secure envelopes or receive credentials via the new parsers', () => {
  assert.equal(isHostResponseMessage(result), false);
  assert.equal(isHostResponseMessage(error), false);
  invalid(() =>
    parseLaunchContextResponseMessage(
      { type: 'PluginGetLaunchParamsResult', requestId: request.requestId, data: context },
      request
    )
  );
});
