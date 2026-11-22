// Разбор страницы товара живёт в src/utils/price-parse.ts (там же тесты). Серверная функция price-check получает его копию.
// Запуск: npm run sync:price  (перепишет блок в supabase/functions/price-check/index.ts)
//         npm run check:price (только проверит, что копия актуальна; для автопроверки на GitHub)
import { readFileSync, writeFileSync } from "node:fs";

const SOURCE = "src/utils/price-parse.ts";
const TARGET = "supabase/functions/price-check/index.ts";
const START = "// <generated:price-parse>";
const END = "// </generated:price-parse>";

const source = readFileSync(SOURCE, "utf8").replace(/\r\n/g, "\n").replace(/^export /gm, "").trimEnd();
const block = `${START}\n// Этот блок создаётся командой npm run sync:price из src/utils/price-parse.ts, руками его не правьте.\n${source}\n${END}`;

const target = readFileSync(TARGET, "utf8");
const from = target.indexOf(START);
const to = target.indexOf(END);
if (from < 0 || to < 0) {
  console.error(`В ${TARGET} нет маркеров ${START} и ${END}`);
  process.exit(1);
}
const next = target.slice(0, from) + block + target.slice(to + END.length);

if (process.argv.includes("--check")) {
  if (next !== target) {
    console.error("Разбор цен в price-check устарел. Выполните: npm run sync:price");
    process.exit(1);
  }
  console.log("Разбор цен в price-check актуален.");
} else {
  writeFileSync(TARGET, next);
  console.log("Разбор цен обновлён.");
}
