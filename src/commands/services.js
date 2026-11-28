import { getServicesList } from "@/services/haClient";
import Logger from "@/utils/logger";

export const showServices = async (config, entityId, fetchImpl) => {
  const dot = typeof entityId === "string" ? entityId.indexOf(".") : -1;
  if (dot <= 0 || dot === entityId.length - 1) {
    new Logger(`Invalid entity_id: ${entityId}`).error();
    return 1;
  }
  const domain = entityId.slice(0, dot);

  const [hasError, serviceList] = await getServicesList(config, fetchImpl);
  if (hasError) {
    new Logger(`${serviceList.status}: ${serviceList.message}`).error();
    return 1;
  }

  const services = {};
  serviceList.forEach((item) => {
    services[item.domain] = Object.keys(item.services);
  });
  if (!services[domain]) {
    new Logger(`Unknown domain: ${domain}`).error();
    return 1;
  }

  services[domain].forEach((service) => {
    console.log(service);
  });
  return 0;
};
