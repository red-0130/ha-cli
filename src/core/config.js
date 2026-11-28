import Conf from "conf";

export function createConfigStore(options = {}) {
  const config = new Conf({
    projectName: "homeassistant-cli",
    projectSuffix: "",
    defaults: { aliases: {} },
    ...options,
  });

  return {
    getConfig: () => config.store,
    setToken: (token) => config.set("token", token),
    setBaseUrl: (url) => config.set("baseUrl", url),
    setAlias: (alias, entityId) => {
      const aliases = config.get("aliases") ?? {};
      config.set("aliases", { ...aliases, [alias]: entityId });
    },
    deleteAlias: (alias) => {
      const aliases = { ...(config.get("aliases") ?? {}) };
      delete aliases[alias];
      config.set("aliases", aliases);
    },
    initAliases: () => config.set("aliases", {}),
  };
}

export const {
  getConfig,
  setToken,
  setBaseUrl,
  setAlias,
  deleteAlias,
  initAliases,
} = createConfigStore();

export function resolveDeviceId(config, { positional, deviceFlag, aliasFlag } = {}) {
  const candidate = positional ?? deviceFlag ?? config?.aliases?.[aliasFlag];
  if (candidate && config?.aliases?.[candidate]) {
    return config.aliases[candidate];
  }
  return candidate;
}
