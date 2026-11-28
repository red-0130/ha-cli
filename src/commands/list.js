import { getDeviceList } from "@/services/haClient";

/**
 * Logs a list of devices from Home Assistant
 *
 * @param {{baseUrl: String, token: String}} config - Config object
 * @param {typeof fetch} [fetchImpl] - Optional fetch implementation
 * @returns {Promise<number>} Exit code 0 on success, 1 on error
 */
export async function showDevices(config, fetchImpl) {
  const [hasError, list] = await getDeviceList(config, fetchImpl);
  if (hasError) {
    console.error(`[ERROR][LIST]: ${list.status}: ${list.message}`);
    return 1;
  }

  list.forEach((device) => {
    console.log(device.entity_id);
  });
  return 0;
}
