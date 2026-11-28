import { describe, expect, test } from "bun:test";
import {
  getApiStatus,
  getDeviceList,
  getDeviceState,
  getServicesList,
  postStateChange,
} from "@/services/haClient";

const config = {
  baseUrl: "http://ha.local:8123",
  token: "secret-token",
};

function stubFetch({ ok = true, status = 200, jsonData = {}, error } = {}) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url: url.toString(), options });
    if (error) {
      throw error;
    }
    return {
      ok,
      status,
      json: async () => jsonData,
    };
  };
  return { fetchImpl, calls };
}

describe("haClient", () => {
  test("getApiStatus succeeds and sends auth headers", async () => {
    const { fetchImpl, calls } = stubFetch({ jsonData: { message: "API running." } });

    const [hasError, data] = await getApiStatus(config, fetchImpl);

    expect(hasError).toBe(false);
    expect(data).toEqual({ message: "API running." });
    expect(calls).toEqual([
      {
        url: "http://ha.local:8123/api/",
        options: {
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer secret-token",
          },
          method: "GET",
        },
      },
    ]);
  });

  test("handles trailing and non-trailing baseUrl identically", async () => {
    const noSlash = stubFetch({ jsonData: [] });
    const withSlash = stubFetch({ jsonData: [] });

    await getDeviceList({ baseUrl: "http://ha.local:8123", token: "t" }, noSlash.fetchImpl);
    await getDeviceList({ baseUrl: "http://ha.local:8123/", token: "t" }, withSlash.fetchImpl);

    expect(noSlash.calls[0].url).toBe("http://ha.local:8123/api/states");
    expect(withSlash.calls[0].url).toBe("http://ha.local:8123/api/states");
  });

  test("getDeviceState and getServicesList hit expected endpoints", async () => {
    const stateStub = stubFetch({ jsonData: { entity_id: "light.kitchen", state: "on" } });
    const servicesStub = stubFetch({ jsonData: [{ domain: "light", services: {} }] });

    const [stateErr, stateData] = await getDeviceState(config, "light.kitchen", stateStub.fetchImpl);
    const [svcErr, svcData] = await getServicesList(config, servicesStub.fetchImpl);

    expect(stateErr).toBe(false);
    expect(stateData.entity_id).toBe("light.kitchen");
    expect(stateStub.calls[0].url).toBe("http://ha.local:8123/api/states/light.kitchen");

    expect(svcErr).toBe(false);
    expect(svcData).toEqual([{ domain: "light", services: {} }]);
    expect(servicesStub.calls[0].url).toBe("http://ha.local:8123/api/services");
  });

  test("returns error tuple on HTTP error response", async () => {
    const { fetchImpl } = stubFetch({ ok: false, status: 401 });

    const [hasError, err] = await getApiStatus(config, fetchImpl);

    expect(hasError).toBe(true);
    expect(err).toEqual({ status: 401, message: "HTTP 401 for /api/" });
  });

  test("returns error tuple on network/thrown error", async () => {
    const networkErr = Object.assign(new Error("ECONNREFUSED"), { status: 503 });
    const { fetchImpl } = stubFetch({ error: networkErr });

    const [hasError, err] = await getDeviceList(config, fetchImpl);

    expect(hasError).toBe(true);
    expect(err).toEqual({ status: 503, message: "ECONNREFUSED" });
  });

  test("postStateChange validates entityId before calling fetch", async () => {
    const { fetchImpl, calls } = stubFetch();

    for (const invalid of ["light", ".kitchen", "light.", "", undefined]) {
      const [hasError, err] = await postStateChange(config, invalid, "toggle", fetchImpl);
      expect(hasError).toBe(true);
      expect(err).toEqual({ message: `Invalid entity_id: ${invalid}` });
    }

    expect(calls).toHaveLength(0);
  });

  test("postStateChange sends POST with JSON body", async () => {
    const { fetchImpl, calls } = stubFetch({ jsonData: [{ entity_id: "switch.fan", state: "on" }] });

    const [hasError, data] = await postStateChange(config, "switch.fan", "turn_on", fetchImpl);

    expect(hasError).toBe(false);
    expect(data).toEqual([{ entity_id: "switch.fan", state: "on" }]);
    expect(calls).toEqual([
      {
        url: "http://ha.local:8123/api/services/switch/turn_on",
        options: {
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer secret-token",
          },
          method: "POST",
          body: JSON.stringify({ entity_id: "switch.fan" }),
        },
      },
    ]);
  });
});
