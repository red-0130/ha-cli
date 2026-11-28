import {
  deleteAlias as defaultDeleteAlias,
  getConfig as defaultGetConfig,
  setAlias as defaultSetAlias,
} from "@/core/config";
import Logger from "@/utils/logger";

const defaultStore = {
  getConfig: defaultGetConfig,
  setAlias: defaultSetAlias,
  deleteAlias: defaultDeleteAlias,
};

export function runAliasCommand(
  store = defaultStore,
  argument,
  alias,
  entityId,
) {
  const resolvedStore = store ?? defaultStore;
  const log = new Logger();

  switch (argument) {
    case "add":
      if (!alias) {
        log.error("No alias argument provided.");
        return 1;
      }
      if (!entityId) {
        log.error("No entity_id provided.");
        return 1;
      }
      resolvedStore.setAlias(alias, entityId);
      log.success("Alias has been added");
      return 0;

    case "remove":
      if (!alias) {
        log.error("No alias argument provided.");
        return 1;
      }
      resolvedStore.deleteAlias(alias);
      log.success("Alias has been removed.");
      return 0;

    case "show": {
      const allAliases = resolvedStore.getConfig().aliases ?? {};
      const aliases = Object.entries(allAliases).map(([name, entity]) => ({
        ALIAS: name,
        ENTITY_ID: entity,
      }));
      console.table(aliases);
      return 0;
    }

    default:
      console.log("No argument passed.");
      return 1;
  }
}
