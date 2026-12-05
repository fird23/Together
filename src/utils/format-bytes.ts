
import { tr } from "@/lib/i18n/tr";
/** «850 КБ», «12,4 МБ», «1,2 ГБ». */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return tr("format-bytes.1");
  const units = [tr("format-bytes.2"), tr("format-bytes.3"), tr("format-bytes.4"), tr("format-bytes.5")];
  let value = bytes, unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; }
  const text = unit === 0 || value >= 100 ? Math.round(value).toString() : value.toFixed(1).replace(".", ",").replace(/,0$/, "");
  return `${text} ${units[unit]}`;
}
