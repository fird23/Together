// Выкладывает собранное приложение для Android на сайт: копирует APK в public/android и обновляет version.json.
// Использование:
//   npm run android:publish -- --notes "Что нового одной строкой"
//   npm run android:publish -- --apk путь/к/файлу.apk --url https://github.com/…/together.apk
// Версия и номер сборки берутся из android/app/build.gradle (versionName и versionCode).
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const arg = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };

const gradle = readFileSync(resolve(root, "android/app/build.gradle"), "utf8");
const versionCode = Number(/versionCode\s+(\d+)/.exec(gradle)?.[1]);
const versionName = /versionName\s+"([^"]+)"/.exec(gradle)?.[1];
if (!versionCode || !versionName) { console.error("Не нашёл versionCode и versionName в android/app/build.gradle"); process.exit(1); }

const candidates = [arg("apk"), "android/app/build/outputs/apk/release/app-release.apk", "android/app/build/outputs/apk/debug/app-debug.apk"].filter(Boolean).map((p) => resolve(root, p));
const apk = candidates.find((p) => existsSync(p));
if (!apk) { console.error("APK не найден. Соберите приложение в Android Studio (Build → Build APK) или укажите путь: --apk файл.apk"); process.exit(1); }

const external = arg("url");
let apkUrl = external ?? "/android/together.apk";
if (!external) {
  mkdirSync(resolve(root, "public/android"), { recursive: true });
  copyFileSync(apk, resolve(root, "public/android/together.apk"));
}
const sizeMb = Math.round((statSync(apk).size / 1048576) * 10) / 10;
const info = { versionCode, versionName, apkUrl, notes: arg("notes") ?? "", sizeMb };
writeFileSync(resolve(root, "public/android/version.json"), JSON.stringify(info, null, 2) + "\n");
console.log(`Готово: версия ${versionName} (сборка ${versionCode}), ${sizeMb} МБ, ссылка ${apkUrl}`);
console.log("Дальше: git add -A, коммит и push. После выкладки сайта приложение у всех предложит обновиться.");
