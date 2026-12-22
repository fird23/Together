"use client";

import { useSyncExternalStore } from "react";
import { getTextSize, setTextSize, subscribeTextSize, type TextSize } from "@/lib/text-size-store";

export function useTextSize() {
  const size = useSyncExternalStore<TextSize>(subscribeTextSize, getTextSize, () => "normal");
  return { size, setSize: setTextSize };
}
