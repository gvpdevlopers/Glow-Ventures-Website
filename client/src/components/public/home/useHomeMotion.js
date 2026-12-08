import { useSyncExternalStore } from "react";
import { useReducedMotion } from "framer-motion";

// Share one compact-viewport subscription across every homepage reveal.
let media;
const subscribers = new Set();
const getMedia = () => media ||= window.matchMedia("(max-width: 767px)");
const notify = () => subscribers.forEach(callback => callback());
const subscribe = callback => {
  const query = getMedia();
  if (!subscribers.size) query.addEventListener("change", notify);
  subscribers.add(callback);
  return () => {
    subscribers.delete(callback);
    if (!subscribers.size) query.removeEventListener("change", notify);
  };
};
const snapshot = () => getMedia().matches;

export default function useHomeMotion() {
  const compact = useSyncExternalStore(subscribe, snapshot, () => false);
  const reduced = useReducedMotion();
  return { compact, reduced };
}
