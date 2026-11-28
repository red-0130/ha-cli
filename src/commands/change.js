import { postStateChange } from "@/services/haClient";
import Logger from "@/utils/logger";

export const changeState = async (config, entityId, state, fetchImpl) => {
  const [hasError, newStates] = await postStateChange(
    config,
    entityId,
    state,
    fetchImpl,
  );
  const log = new Logger();
  if (hasError) {
    log.message(`${newStates.status}: ${newStates.message}`).error();
    return 1;
  }

  log.message("State successfully changed.").success();
  return 0;
};
