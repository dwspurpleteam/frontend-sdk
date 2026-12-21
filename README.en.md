# Frontend Plugin SDK

[Русский](README.ru.md)

Start with the participant's name. Publish the page together with the plugin server endpoints

* [Install the SDK and display a name](docs/en/start.md)
* [Register the plugin and launch it in a call](docs/en/register.md)
* [Look up LaunchParams, messages and errors](docs/en/reference.md)

## Examples and source

* [Java SDK](https://github.com/dwspurpleteam/plugin-sdk-java)
* [PluginSdk](src/types.ts)
* [Authorized request and token refresh](examples/authorized.ts)
* [TypeScript](examples/basic-usage.ts) · [User info](examples/user-info.ts)
* [Attendance](https://github.com/dwspurpleteam/plugins/tree/main/plugin-attendance/frontend)

## Build the SDK from source

```sh
npm ci
npm run build -- --sdk-version=0.2.0
npm test
```

Use Node.js 22. The build requires `--sdk-version`. CI includes the branch in the package name and the build number in the version
