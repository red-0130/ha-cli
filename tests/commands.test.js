import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { runAliasCommand } from "@/commands/alias";
import { changeState } from "@/commands/change";
import { showHelp } from "@/commands/help";
import { showDevices } from "@/commands/list";
import { showServices } from "@/commands/services";
import { showDeviceState } from "@/commands/show";
import { createConfigStore } from "@/core/config";
import Logger from "@/utils/logger";

const config = { baseUrl: "http://ha.local:8123", token: "test-token" };
const tempDirs = [];

function makeTempStore() {
  const dir = mkdtempSync(join(tmpdir(), "ha-cli-cmd-test-"));
  tempDirs.push(dir);
  return createConfigStore({ cwd: dir });
}

function stubJsonFetch(status, body) {
  return async () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop(), { recursive: true, force: true });
  }
});

describe("help command", () => {
  test("prints HomeAssistant CLI without exiting and returns 0", () => {
    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const exitSpy = spyOn(process, "exit").mockImplementation(() => {
      throw new Error("process.exit should not be called");
    });

    const code = showHelp();

    expect(code).toBe(0);
    expect(exitSpy).not.toHaveBeenCalled();
    expect(logSpy.mock.calls[0][0]).toContain("HomeAssistant CLI");

    logSpy.mockRestore();
    exitSpy.mockRestore();
  });
});

describe("list command", () => {
  test("logs each entity_id and returns 0 on success", async () => {
    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const fetchImpl = stubJsonFetch(200, [
      { entity_id: "light.kitchen" },
      { entity_id: "switch.fan" },
    ]);

    const code = await showDevices(config, fetchImpl);

    expect(code).toBe(0);
    expect(logSpy.mock.calls).toEqual([["light.kitchen"], ["switch.fan"]]);
    logSpy.mockRestore();
  });

  test("logs error details and returns 1 on API failure", async () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    const fetchImpl = stubJsonFetch(500, {});

    const code = await showDevices(config, fetchImpl);

    expect(code).toBe(1);
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(errSpy.mock.calls[0][0]).toContain("500");
    errSpy.mockRestore();
  });
});

describe("show command", () => {
  test("formats device info and returns 0 on success", async () => {
    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const fetchImpl = stubJsonFetch(200, {
      entity_id: "light.kitchen",
      state: "on",
      last_changed: "2026-01-01T00:00:00Z",
      attributes: { friendly_name: "Kitchen Light" },
    });

    const code = await showDeviceState(config, "light.kitchen", fetchImpl);

    expect(code).toBe(0);
    expect(logSpy).toHaveBeenCalledWith(
      "[2026-01-01T00:00:00Z] | STATE:on | LIGHT:Kitchen Light | DEVICE_ID:light.kitchen",
    );
    logSpy.mockRestore();
  });

  test("returns 1 immediately on error without crashing", async () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const fetchImpl = stubJsonFetch(404, {});

    const code = await showDeviceState(config, "light.missing", fetchImpl);

    expect(code).toBe(1);
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(logSpy).not.toHaveBeenCalled();
    errSpy.mockRestore();
    logSpy.mockRestore();
  });
});

describe("change command", () => {
  test("logs success message and returns 0 on success", async () => {
    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const fetchImpl = stubJsonFetch(200, [{ entity_id: "light.kitchen" }]);

    const code = await changeState(config, "light.kitchen", "turn_on", fetchImpl);

    expect(code).toBe(0);
    expect(logSpy.mock.calls[0][0]).toContain("State successfully changed.");
    logSpy.mockRestore();
  });

  test("logs to stderr and returns 1 on error", async () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    const fetchImpl = stubJsonFetch(400, {});

    const code = await changeState(config, "light.kitchen", "bad_state", fetchImpl);

    expect(code).toBe(1);
    expect(errSpy).toHaveBeenCalledTimes(1);
    errSpy.mockRestore();
  });
});

describe("services command", () => {
  test("logs services for entity domain and returns 0", async () => {
    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const fetchImpl = stubJsonFetch(200, [
      { domain: "light", services: { turn_on: {}, turn_off: {}, toggle: {} } },
      { domain: "switch", services: { turn_on: {} } },
    ]);

    const code = await showServices(config, "light.kitchen", fetchImpl);

    expect(code).toBe(0);
    expect(logSpy.mock.calls).toEqual([["turn_on"], ["turn_off"], ["toggle"]]);
    logSpy.mockRestore();
  });

  test("returns 1 for invalid entityId without dot", async () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});

    const code = await showServices(config, "light", stubJsonFetch(200, []));

    expect(code).toBe(1);
    expect(errSpy).toHaveBeenCalledTimes(1);
    errSpy.mockRestore();
  });

  test("returns 1 for unknown domain", async () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    const fetchImpl = stubJsonFetch(200, [
      { domain: "light", services: { turn_on: {} } },
    ]);

    const code = await showServices(config, "climate.living_room", fetchImpl);

    expect(code).toBe(1);
    expect(errSpy).toHaveBeenCalledTimes(1);
    errSpy.mockRestore();
  });

  test("returns 1 on API error", async () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});

    const code = await showServices(
      config,
      "light.kitchen",
      stubJsonFetch(503, {}),
    );

    expect(code).toBe(1);
    expect(errSpy).toHaveBeenCalledTimes(1);
    errSpy.mockRestore();
  });
});

describe("alias command", () => {
  test("adds, shows, and removes aliases using temp store", () => {
    const store = makeTempStore();
    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const tableSpy = spyOn(console, "table").mockImplementation(() => {});

    expect(runAliasCommand(store, "add", "kitchen", "light.kitchen")).toBe(0);
    expect(store.getConfig().aliases).toEqual({ kitchen: "light.kitchen" });

    expect(runAliasCommand(store, "show")).toBe(0);
    expect(tableSpy).toHaveBeenCalledWith([
      { ALIAS: "kitchen", ENTITY_ID: "light.kitchen" },
    ]);

    expect(runAliasCommand(store, "remove", "kitchen")).toBe(0);
    expect(store.getConfig().aliases).toEqual({});

    logSpy.mockRestore();
    tableSpy.mockRestore();
  });

  test("returns 1 on missing arguments or unknown action", () => {
    const store = makeTempStore();
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    const logSpy = spyOn(console, "log").mockImplementation(() => {});

    expect(runAliasCommand(store, "add", "", "light.kitchen")).toBe(1);
    expect(runAliasCommand(store, "add", "kitchen", "")).toBe(1);
    expect(runAliasCommand(store, "remove", "")).toBe(1);
    expect(runAliasCommand(store, "unknown")).toBe(1);

    errSpy.mockRestore();
    logSpy.mockRestore();
  });
});

describe("Logger", () => {
  test("warn uses [WARN]: and error uses console.error", () => {
    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    const logger = new Logger();

    logger.warn("careful");
    logger.error("boom");

    expect(logSpy.mock.calls[0][0]).toContain("[WARN]:");
    expect(errSpy.mock.calls[0][0]).toContain("[ERROR]:");

    logSpy.mockRestore();
    errSpy.mockRestore();
  });
});
