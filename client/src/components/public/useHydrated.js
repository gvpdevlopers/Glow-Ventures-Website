import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** False while rendering on the server and during hydration, true once running in the browser. */
export default function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
