import { useCallback, useSyncExternalStore } from "react";

// A grown-up agrees once per device before the reader's microphone is used.
// Every part of the page reads the same answer.
const CONSENT_KEY = "read-to-me:grown-up-ok";
const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

const read = () => localStorage.getItem(CONSENT_KEY) === "yes";

export function useConsent(): [boolean, () => void] {
  const ok = useSyncExternalStore(subscribe, read);
  const give = useCallback(() => {
    localStorage.setItem(CONSENT_KEY, "yes");
    listeners.forEach((l) => l());
  }, []);
  return [ok, give];
}
