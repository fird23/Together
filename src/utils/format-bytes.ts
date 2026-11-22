/** «850 КБ», «12,4 МБ», «1,2 ГБ». */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 КБ";
  const units = ["Б", "КБ", "МБ", "ГБ"];
  let value = bytes, unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; }
  const text = unit === 0 || value >= 100 ? Math.round(value).toString() : value.toFixed(1).replace(".", ",").replace(/,0$/, "");
  return `${text} ${units[unit]}`;
}
