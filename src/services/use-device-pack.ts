import { useSyncExternalStore } from "react";
import { packEnabled, usesDeviceAI, type Pack } from "./device-engine";

function subscribe(listener: () => void) {
  if (typeof window === "undefined" || !window.addEventListener)
    return () => {};
  window.addEventListener("pinpoint-device-pack", listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener("pinpoint-device-pack", listener);
    window.removeEventListener("storage", listener);
  };
}

export function usePackReady(pack: Pack) {
  return useSyncExternalStore(
    subscribe,
    () => !usesDeviceAI() || packEnabled(pack),
    () => true,
  );
}
