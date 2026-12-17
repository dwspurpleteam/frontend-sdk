# Display the participant's name

[Contents](../../README.en.md) · [Русский](../ru/start.md)

Meet opens your page in an iframe. The SDK asks the parent window for the current call and user. This example assumes a TypeScript project with a bundler such as Vite

## Install the package

Add these lines to the project's `.npmrc`. Set `NODE_AUTH_TOKEN` in your environment to a GitHub token with `read:packages` and package access. Keep the variable reference in the file

```ini
@dwspurpleteam:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

Install this build from `dev` under a stable import name

```sh
npm install --save-exact '@dwspurpleteam/plugin-frontend-sdk@npm:@dwspurpleteam/plugin-frontend-sdk-dev-0.1.0@0.1.0-build.19.1'
```

## Render the launch data

Add `<p id="welcome"></p>` to your HTML. Call the SDK from your entry module once the element exists

```ts
import { init, PluginSdkError } from '@dwspurpleteam/plugin-frontend-sdk';

async function showWelcome(output: HTMLElement) {
  const sdk = init();
  try {
    const { call, user } = await sdk.getLaunchParams();
    output.textContent = user.displayName + ' · ' + call.name;
  } catch (error) {
    output.textContent = error instanceof PluginSdkError
      ? error.hostCode ?? error.code
      : 'Unexpected error';
  } finally {
    sdk.destroy();
  }
}

const output = document.getElementById('welcome');
if (output) void showWelcome(output);
```

Build the app and serve it over HTTPS. Put the page URL in `frontend.url-web`. Check asset paths if you serve it under a subdirectory. Opening the page directly produces `INVALID_OPTIONS`. Launch it inside Meet to see the greeting

Meet allows scripts and downloads in the iframe. Its sandbox omits `allow-same-origin`, which affects browser storage and CORS. Keep `activationSecret` on your server. Authorize requests independently of the SDK data

---

**Quick start** · [Registration](register.md) · [Reference](reference.md)
