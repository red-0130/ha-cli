#!/usr/bin/env bun

import { runAliasCommand } from "@/commands/alias";
import { changeState } from "@/commands/change";
import { showHelp } from "@/commands/help";
import { showDevices } from "@/commands/list";
import { showServices } from "@/commands/services";
import { showDeviceState } from "@/commands/show";
import { authenticate } from "@/core/authentication";
import {
  deleteAlias,
  getConfig,
  resolveDeviceId,
  setAlias,
} from "@/core/config";
import Logger from "@/utils/logger";
import parseArguments from "@/utils/parseArgs";

async function main() {
  const [values, positionals] = parseArguments(process.argv);
  const command = positionals[2];
  const argument = positionals[3];

  if (values.help || !command || command === "help") {
    return showHelp();
  }

  const [authenticated, config] = await authenticate();
  if (!authenticated) {
    return 1;
  }

  const log = new Logger();
  const deviceId = resolveDeviceId(config, {
    positional: argument,
    deviceFlag: values.device,
    aliasFlag: values.alias,
  });

  switch (command) {
    case "list":
      return await showDevices(config);

    case "show":
      if (!deviceId) {
        log.error("Device ID not provided.");
        return 1;
      }
      return await showDeviceState(config, deviceId);

    case "change":
      if (!deviceId) {
        log.error("Device ID not provided.");
        return 1;
      }
      if (!values.state) {
        return await showServices(config, deviceId);
      }
      return await changeState(config, deviceId, values.state);

    case "alias": {
      const entityId = values.device;
      const alias = positionals[4] ?? values.alias;
      return runAliasCommand(
        { getConfig, setAlias, deleteAlias },
        argument,
        alias,
        entityId,
      );
    }

    default:
      return showHelp();
  }
}

const code = await main();
if (code) {
  process.exit(code);
}
