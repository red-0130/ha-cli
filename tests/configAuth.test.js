import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createConfigStore, resolveDeviceId } from "@/core/config";
import { authenticate, checkServer } from "@/core/authentication";

const tempDirs = [];

function makeTempStore() {
  const cwd = mkdtempSync(join(tmpdir(), "ha-cli-test-"));
  tempDirs.push(cwd);
  return createConfigStore({ cwd });
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop(), { recursive: true, force: true });
  }
});

describe("config store", () => {
  test("defaults aliases to empty object", () => {
    const store = makeTempStore();
    expect(store.getConfig()).toEqual({ aliases: {} });
  });

  test("setAlias and deleteAlias manage aliases", () => {
    const store = makeTempStore();
    store.setAlias("desk", "light.desk");
    store.setAlias("fan", "switch.fan");
    expect(store.getConfig().aliases).toEqual({
      desk: "light.desk",
      fan: "switch.fan",
    });

    store.setAlias("desk", "light.office_desk");
    expect(store.getConfig().aliases.desk).toBe("light.office_desk");

    store.deleteAlias("desk");
    expect(store.getConfig().aliases).toEqual({ fan: "switch.fan" });
  });
});

describe("resolveDeviceId", () => {
  const config = {
    aliases: {
      living: "light.living_room",
      kitchen: "light.kitchen",
      tv: "media_player.tv",
    },
  };

  test("prefers positional over deviceFlag and aliasFlag, resolving aliases", () => {
    expect(
      resolveDeviceId(config, {
        positional: "living",
        deviceFlag: "light.other",
        aliasFlag: "tv",
      })
    ).toBe("light.living_room");

    expect(
      resolveDeviceId(config, {
        positional: "light.raw",
        deviceFlag: "kitchen",
        aliasFlag: "tv",
      })
    ).toBe("light.raw");
  });

  test("falls back to deviceFlag, then aliasFlag", () => {
    expect(
      resolveDeviceId(config, {
        deviceFlag: "kitchen",
        aliasFlag: "tv",
      })
    ).toBe("light.kitchen");

    expect(
      resolveDeviceId(config, {
        aliasFlag: "tv",
      })
    ).toBe("media_player.tv");

    expect(resolveDeviceId(config, { aliasFlag: "missing" })).toBeUndefined();
  });
});

describe("authenticate & checkServer", () => {
  test("prompts for missing credentials and verifies against server", async () => {
    const store = makeTempStore();
    const prompts = [];
    const promptFn = (msg) => {
      prompts.push(msg);
      return msg.includes("URL") ? "http://ha.local:8123" : "secret-token";
    };
    const fetchImpl = async (url, init) => {
      expect(String(url)).toBe("http://ha.local:8123/api/");
      expect(init.headers.Authorization).toBe("Bearer secret-token");
      return new Response(JSON.stringify({ message: "API running." }), {
        status: 200,
      });
    };

    const [isValid, cfg] = await authenticate({ store, fetchImpl, promptFn });
    expect(prompts).toEqual([
      "Home Assistant Server URL:",
      "Access Token:",
    ]);
    expect(isValid).toBe(true);
    expect(cfg).toEqual({
      aliases: {},
      baseUrl: "http://ha.local:8123",
      token: "secret-token",
    });
  });

  test("returns false when server check fails", async () => {
    const store = makeTempStore();
    store.setBaseUrl("http://ha.local:8123");
    store.setToken("bad-token");

    const fetchImpl = async () =>
      new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401 });

    const [isValid, cfg] = await authenticate({
      store,
      fetchImpl,
      promptFn: () => {
        throw new Error("should not prompt");
      },
    });
    expect(isValid).toBe(false);
    expect(cfg.baseUrl).toBe("http://ha.local:8123");
    expect(await checkServer("http://ha.local:8123", "bad-token", fetchImpl)).toBe(false);
  });

  test("returns true when existing credentials pass server check", async () => {
    const store = makeTempStore();
    store.setBaseUrl("http://ha.local:8123");
    store.setToken("good-token");

    const fetchImpl = async () =>
      new Response(JSON.stringify({ message: "API running." }), { status: 200 });

    const [isValid, cfg] = await authenticate({
      store,
      fetchImpl,
      promptFn: () => {
        throw new Error("should not prompt");
      },
    });
    expect(isValid).toBe(true);
    expect(cfg.token).toBe("good-token");
    expect(await checkServer("http://ha.local:8123", "good-token", fetchImpl)).toBe(true);
  });
});
