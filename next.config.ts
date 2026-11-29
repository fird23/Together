import type { NextConfig } from "next";

/**
 * Заголовки безопасности. Это «безопасный» набор: он не ломает загрузку скриптов и картинок
 * (полноценный CSP для inline-скриптов темы потребовал бы nonce, это отдельная задача).
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self' https://yoomoney.ru" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Файл приложения скачивается, а не открывается; описание версии не кешируется, чтобы обновления были видны сразу
      { source: "/android/:file*.apk", headers: [{ key: "Content-Type", value: "application/vnd.android.package-archive" }, { key: "Content-Disposition", value: 'attachment; filename="Together.apk"' }, { key: "Cache-Control", value: "no-cache" }] },
      { source: "/android/version.json", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
  env: {
    // Версия сайта (короткий хеш коммита на Vercel) попадает в отчёт админ-панели и в журнал ошибок.
    NEXT_PUBLIC_BUILD_ID: (process.env.VERCEL_GIT_COMMIT_SHA ?? "dev").slice(0, 7),
  },
};

export default nextConfig;
