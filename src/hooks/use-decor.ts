"use client";

import { useSyncExternalStore } from "react";
import { getDecor, setDecor, subscribeDecor, type DecorMode } from "@/lib/decor-store";

export function useDecor() {
  const mode = useSyncExternalStore<DecorMode>(subscribeDecor, getDecor, () => "top");
  return { mode, setMode: setDecor };
}
