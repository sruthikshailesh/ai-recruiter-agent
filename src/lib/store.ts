"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Candidate, Posting, Rubric } from "./schemas";
import { beginBusy, endBusy } from "./busy";

export type AppState = {
  jd: string;
  rubric: Rubric | null;
  rubricEngine?: "live" | "demo";
  candidates: Candidate[];
  forceDemo: boolean;
  sender: string;
  posting: Posting | null;
  postingEngine?: "live" | "demo";
};

const KEY = "shortlist-agent-v1";

export const EMPTY: AppState = {
  jd: "",
  rubric: null,
  candidates: [],
  forceDemo: false,
  sender: "The hiring team",
  posting: null,
};

export function useAppState(): [AppState, (fn: (s: AppState) => AppState) => void, boolean] {
  const [state, setState] = useState<AppState>(EMPTY);
  const [hydrated, setHydrated] = useState(false);
  const ready = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppState;
        // A page refresh kills in-flight requests, so reset anything that was mid-screening.
        parsed.candidates = (parsed.candidates ?? []).map((c) =>
          c.status === "screening" ? { ...c, status: "pending" as const } : c
        );
        // Reading localStorage after mount is intentional: it is an external system and SSR has none.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setState({ ...EMPTY, ...parsed });
      }
    } catch {
      /* storage unavailable or corrupt: start fresh */
    }
    ready.current = true;
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!ready.current) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* quota or private mode: ignore */
    }
  }, [state]);

  const update = useCallback((fn: (s: AppState) => AppState) => setState((s) => fn(s)), []);
  return [state, update, hydrated];
}

export async function api<T>(path: string, body: unknown): Promise<T> {
  beginBusy();
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
    return data as T;
  } finally {
    endBusy();
  }
}
