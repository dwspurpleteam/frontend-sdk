# Call context and errors

[Contents](../../README.en.md) · [Русский](../ru/reference.md)

`init({ timeoutMs: 5000 })` creates a client. Tests can pass a custom `window`. Each `getLaunchParams()` returns a new `Promise<LaunchParams>`. Call `destroy()` in `finally` for one request or on component unmount for repeated requests. It removes the listener and rejects pending requests

## LaunchParams

* Meet sends the LiveKit room SID as `call.id`. Match it to the server's `callId`. Use `call.name` for display
* `user.id` identifies the user. For guests Meet may fall back to a member or session ID. `user.displayName` holds the name, `user.isGuest` is a boolean and `user.photoUrl` is optional
* `session.id` matches the LiveKit participant identity. All fields except `isGuest` must be nonempty strings when present

## PluginSdkError

* `INVALID_OPTIONS` Check that the page runs inside an iframe and the timeout is a finite positive number in milliseconds
* `HOST_RESPONSE_TIMEOUT` No matching reply arrived within the default five seconds. Check the message type and `requestId`
* `HOST_ERROR` Inspect `hostCode` and `hostMessage`. For `LAUNCH_CONTEXT_NOT_READY`, retry after joining the call. For `INVALID_REQUEST`, check the request format
* `INVALID_RESPONSE` Compare the response with the [types](../../src/types.ts)
* `SDK_DESTROYED` Create another client with `init()`

## postMessage

The SDK sends the first message to the parent. The parent replies with the second or third using the same `requestId`

```js
{ type: 'PluginGetLaunchParams', requestId }
{ type: 'PluginGetLaunchParamsResult', requestId, data: launchParams }
{ type: 'PluginGetLaunchParamsError', requestId, error: { code, message } }
```

This build checks `event.source === window.parent` but does not check `origin`. It sends with `targetOrigin: '*'` and ignores unrelated IDs and unknown messages. Use the data for display only. It cannot prove identity

---

[Quick start](start.md) · [Registration](register.md) · **Reference**
