# Connect a plugin to a call

[Contents](../../README.en.md) · [Русский](../ru/register.md)

Join Log displays the current user's name and receives join events. It needs a web page and a server. The registry stores the addresses and permissions. Deploy your code before publishing

## 1. Prepare three endpoints

* Meet loads `frontend.url-web` in an iframe. Allow `https://calls.vareonix.cc` in the page's `frame-ancestors` policy
* Return HTTP 200 for GET requests to `backend.health-url` without a redirect
* Handle POST requests from Plugin Manager at `backend.control-url` on start and stop. Return a 2xx response after handling each request

## 2. Create the catalog entry and publish a version

Open the [registry](https://calls.vareonix.cc/plugins) and select “Создать плагин” (Create plugin). Choose a unique ID in place of `join-log`. Enter `Join Log` as the name and `Shows who joined` as the description. Save the entry. For an existing plugin select “Добавить версию” (Add version)

Paste the manifest into the JSON editor. Replace the ID and all three URLs. Match the name and description exactly to the catalog entry. Select format 1.1 and click “Опубликовать версию” (Publish version)

```json
{
  "manifest-version": "1.1",
  "plugin-id": "join-log",
  "plugin-version": "1.0.0",
  "name": "Join Log",
  "description": "Shows who joined",
  "frontend": { "url-web": "https://plugins.example.com/join/" },
  "backend": {
    "health-url": "https://plugins.example.com/health",
    "control-url": "https://plugins.example.com/control",
    "events": { "available-event-types": ["participant.joined"] }
  }
}
```

Compare your file with the [attendance manifest](https://github.com/dwspurpleteam/plugins/blob/main/plugin-attendance/manifests/plugin-attendance-1.0.2-manifest-1.1.json)

Use public HTTPS endpoints. The registry rejects localhost and private IP addresses for server endpoints. Published versions are immutable. For a correction increase `plugin-version` to a new value such as `1.0.1`. Keep `manifest-version` at the supported schema version

To automate publication use the [registry API](https://github.com/dwspurpleteam/plugin-registry#http-api) at `https://calls.vareonix.cc`. Send `POST /v1/plugins` with `id`, `name` and `description`, then `POST /v1/plugins/{id}/versions` with the full manifest. Both requests take JSON

## 3. Try it in Meet

1. Join a [Meet](https://calls.vareonix.cc/meet/) call as a moderator. Open the plugins panel, select Join Log and its version, review permissions and activate it
2. Wait for `ACTIVE`. Open the plugin window and check your name. Invite a second participant. The server should receive `participant.joined`
3. Disconnect the plugin in the panel. Check that the server received `deactivate` and closed the subscription. Closing the window alone does not confirm shutdown

If the version is missing, check `GET /v1/plugins/{id}/versions/{version}/manifest`. If activation stalls, inspect the health and control responses. For a blank window, check the page URL and browser console for framing errors

---

[Quick start](start.md) · **Registration** · [Reference](reference.md)
