"use client";

/**
 * Последняя страница-«страховка»: показывается, если сломался сам корневой макет приложения
 * (обычная страница ошибки в таком случае тоже не может отрисоваться). Стили встроены, потому что основной CSS мог не загрузиться.
 */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="ru">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", background: "#F7F5EC", color: "#1f2540", fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif" }}>
        <main style={{ maxWidth: 420, padding: "0 24px", textAlign: "center" }}>
          <h1 style={{ fontSize: 24, margin: "0 0 12px" }}>Что-то пошло не так</h1>
          <p style={{ margin: "0 0 24px", lineHeight: 1.5, color: "#5a6078" }}>Приложение не смогло запуститься. Попробуйте ещё раз, а если не помогает, закройте и откройте его заново.</p>
          <button type="button" onClick={reset} style={{ border: 0, borderRadius: 12, background: "#4b57a0", color: "#fff", font: "inherit", fontWeight: 600, padding: "12px 22px", cursor: "pointer" }}>Попробовать снова</button>
        </main>
      </body>
    </html>
  );
}
