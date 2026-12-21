import { init, PluginSdkError } from '@dwspurpleteam/plugin-frontend-sdk';

const activationId = new URL(document.baseURI).searchParams.get('activationId');
if (!activationId) throw new Error('Missing activationId');

const sdk = init({
  hostOrigin: 'https://host.example.com',
  pluginId: 'poll',
  activationId
});

async function loadState() {
  const { apiBaseUrl, accessToken } = await sdk.getLaunchParams();
  if (apiBaseUrl !== 'https://plugins.example.com/poll/api/v1') {
    throw new Error('Unexpected API destination');
  }

  return fetch(`${apiBaseUrl}/state`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    credentials: 'omit',
    redirect: 'error'
  });
}

try {
  let response = await loadState();
  if (response.status === 401) response = await loadState();
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const state = await response.json();
  document.title = state.title;
} catch (error) {
  if (!(error instanceof PluginSdkError)) throw error;
  console.error(error.hostCode ?? error.code);
} finally {
  sdk.destroy();
}
