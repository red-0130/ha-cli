import { getDeviceState } from "@/services/haClient";

/**
 * Logs formatted device state information
 *
 * @param {{baseUrl: String, token: String}} config - Config object
 * @param {String} deviceId - entity_id of the device
 * @param {typeof fetch} [fetchImpl] - Optional fetch implementation
 * @returns {Promise<number>} Exit code 0 on success, 1 on error
 */
export async function showDeviceState(config, deviceId, fetchImpl) {
  const [hasError, deviceInfo] = await getDeviceState(
    config,
    deviceId,
    fetchImpl,
  );
  if (hasError) {
    console.error(`[ERROR][API]: ${deviceInfo.status}: ${deviceInfo.message}`);
    return 1;
  }

  const domain = deviceInfo.entity_id.split(".")[0];
  const friendly_name = deviceInfo.attributes?.friendly_name;
  const state = deviceInfo.state;
  const time = deviceInfo.last_changed;

  console.log(
    `[${time}] | STATE:${state} | ${domain.toUpperCase()}:${friendly_name} | DEVICE_ID:${deviceInfo.entity_id}`,
  );
  return 0;
}
