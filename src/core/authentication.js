import { getApiStatus } from "@/services/haClient";
import {
  getConfig,
  initAliases,
  setBaseUrl,
  setToken,
} from "@/core/config";

const defaultStore = { getConfig, setBaseUrl, setToken, initAliases };

export async function checkServer(url, token, fetchImpl) {
  const [hasError] = await getApiStatus({ baseUrl: url, token }, fetchImpl);
  return !hasError;
}

export async function authenticate({
  store = defaultStore,
  fetchImpl = globalThis.fetch,
  promptFn = globalThis.prompt,
} = {}) {
  const config = store.getConfig();
  if (!config.baseUrl || !config.token) {
    store.setBaseUrl(await promptFn("Home Assistant Server URL:"));
    store.setToken(await promptFn("Access Token:"));
    if (!config.aliases) {
      store.initAliases();
    }
  }

  const updated = store.getConfig();
  const isValid = await checkServer(updated.baseUrl, updated.token, fetchImpl);
  return [isValid, store.getConfig()];
}
