"use client";
import { useSyncExternalStore } from "react";

/** Tiny store counting in-flight AI requests, so one global bar can reflect all of them. */
let count = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function beginBusy() {
  count++;
  emit();
}
export function endBusy() {
  count = Math.max(0, count - 1);
  emit();
}
export function useBusyCount(): number {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => count,
    () => 0
  );
}
