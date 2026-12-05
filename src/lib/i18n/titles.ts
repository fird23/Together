/** Названия вкладок браузера (задаются на сервере по-русски) и их английские варианты. */
const TITLES: Record<string, string> = {
  "Together — пространство для двоих": "Together — a space for two",
  "Восстановление пароля": "Password recovery",
  "Вход": "Sign in",
  "Регистрация": "Sign up",
  "Админ-панель": "Admin panel",
  "Фотоальбом": "Photo album",
  "Календарь": "Calendar",
  "Главная": "Home",
  "Привычки": "Habits",
  "Профиль": "Profile",
  "Настройки": "Settings",
  "Поддержка": "Support",
  "Разговоры": "Conversations",
  "Список дел": "To-do list",
  "Создание пары": "Creating a couple",
  "Подключение к паре": "Joining a couple",
  "Приглашение в пару": "Couple invitation",
  "Политика конфиденциальности": "Privacy Policy",
  "Новый пароль": "New password",
  "Пользовательское соглашение": "Terms of Use",
  "Поблагодарить автора": "Thank the author",
};

/** Переводит заголовок вида «Настройки — Together». Незнакомые заголовки возвращает как есть. */
export function titleToEnglish(title: string): string {
  const suffix = " — Together";
  if (TITLES[title]) return TITLES[title];
  if (title.endsWith(suffix)) {
    const head = title.slice(0, -suffix.length);
    return TITLES[head] ? `${TITLES[head]}${suffix}` : title;
  }
  return title;
}
