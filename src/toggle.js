#!/usr/bin/env bun

import { changeState } from "@/commands/change";
import { authenticate } from "@/core/authentication";
import { resolveDeviceId } from "@/core/config";
import Logger from "@/utils/logger";
import parseArguments from "@/utils/parseArgs";

async function toggle() {
  const [authenticated, config] = await authenticate();
  if (!authenticated) {
    process.exit(1);
  }

  const [_, positionals] = parseArguments(process.argv);
  const device = resolveDeviceId(config, { positional: positionals[2] });
  if (!device) {
    new Logger().error("Device ID not provided.");
    process.exit(1);
  }

  const code = await changeState(config, device, "toggle");
  process.exit(code);
}

await toggle();
