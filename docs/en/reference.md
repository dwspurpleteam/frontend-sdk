# Call context and errors

[Contents](../../README.en.md) · [Русский](../ru/reference.md)

`init({ timeoutMs: 5000 })` creates a client. Tests can pass a custom `window`. Each `getLaunchParams()` returns a new `Promise<LaunchParams>`. Call `destroy()` in `finally` for one request or on component unmount for repeated requests. It closes ports and rejects pending requests

## LaunchParams

* Meet sends the LiveKit room SID as `call.id`. Match it to the server's `callId`. Use `call.name` for display
* `user.id` identifies the user. For guests Meet may fall back to a member or session ID. `user.displayName` holds the name, `user.isGuest` is a boolean and `user.photoUrl` is optional
* `session.id` matches the LiveKit participant identity. All fields except `isGuest` must be nonempty strings when present

## PluginSdkError

* `INVALID_OPTIONS` Check that the page runs inside an iframe and the timeout is a finite positive number in milliseconds
* `HOST_RESPONSE_TIMEOUT` No matching reply arrived within the default five seconds. Check the message type and `requestId`
* `HOST_ERROR` Inspect `hostCode` and `hostMessage`. For `CONTEXT_NOT_READY`, retry after joining the call. For `INVALID_REQUEST`, check the request format
* `INVALID_RESPONSE` Compare the response with the [types](../../src/types.ts)
* `SDK_DESTROYED` Create another client with `init()`

## MessageChannel v2

Use `init()` for basic launch or `init({ hostOrigin, activationId, pluginId })` with the exact trusted HTTPS parent origin for API access. Each `getLaunchParams()` returns the basic fields. Extended mode also includes SecureLaunchContext fields and a fresh accessToken. Keep the token in memory and send it only in the trusted API Authorization header. An extended request never falls back to basic mode.

The SDK transfers a port via postMessage and accepts only port replies with matching requestId and nonce. Upgrade the host and plugins together.

[Launch v2](https://github.com/dwspurpleteam/specs/blob/feature/42/secure-launch-spec/specs/plugin-frontend-sdk/launch-v2.md)

---

[Quick start](start.md) · [Registration](register.md) · **Reference**
