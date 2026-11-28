async function request(
  config,
  path,
  { method = "GET", body, fetchImpl = globalThis.fetch } = {},
) {
  try {
    const url = new URL(path, config.baseUrl);
    const options = {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.token}`,
      },
      method: method.toUpperCase(),
    };
    if (body !== undefined) {
      options.body = JSON.stringify(body);
    }

    const res = await fetchImpl(url, options);
    if (!res.ok) {
      return [true, { status: res.status, message: `HTTP ${res.status} for ${path}` }];
    }

    return [false, await res.json()];
  } catch (error) {
    return [true, { status: error?.status, message: error?.message ?? String(error) }];
  }
}

export function getApiStatus(config, fetchImpl) {
  return request(config, "/api/", { fetchImpl });
}

export function getDeviceList(config, fetchImpl) {
  return request(config, "/api/states", { fetchImpl });
}

export function getDeviceState(config, entityId, fetchImpl) {
  return request(config, `/api/states/${entityId}`, { fetchImpl });
}

export function getServicesList(config, fetchImpl) {
  return request(config, "/api/services", { fetchImpl });
}

export function postStateChange(config, entityId, state, fetchImpl) {
  const dot = typeof entityId === "string" ? entityId.indexOf(".") : -1;
  if (dot <= 0 || dot === entityId.length - 1) {
    return Promise.resolve([true, { message: `Invalid entity_id: ${entityId}` }]);
  }
  const domain = entityId.slice(0, dot);
  return request(config, `/api/services/${domain}/${state}`, {
    method: "POST",
    body: { entity_id: entityId },
    fetchImpl,
  });
}
