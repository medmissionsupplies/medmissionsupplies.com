import { useSyncExternalStore } from "react";

const empty = {};
const fallback = () => empty;
const current = () => window.publicSearchStrings ?? empty;
function subscribe(render) {
  window.addEventListener("editionchange", render);
  return () => window.removeEventListener("editionchange", render);
}

export function useSearchStrings() {
  return useSyncExternalStore(subscribe, current, fallback);
}
