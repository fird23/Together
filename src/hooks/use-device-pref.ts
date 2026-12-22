"use client";

import { useSyncExternalStore } from "react";
import type { DevicePref } from "@/lib/device-pref";

/** Значение настройки устройства для экрана настроек; обновляется при смене. */
export function useDevicePref<T extends string>(pref: DevicePref<T>, serverValue: T): [T, (value: T) => void] {
  const value = useSyncExternalStore(pref.subscribe, pref.get, () => serverValue);
  return [value, pref.set];
}
