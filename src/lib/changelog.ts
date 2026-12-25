/**
 * Версии и список изменений: единственный источник для окна «Что нового», раздела «О приложении» и CHANGELOG.md.
 *
 * Нумерация MAJOR.MINOR.PATCH:
 *  • MAJOR (2.0.0): заметно меняется устройство приложения или требуется перенос данных;
 *  • MINOR (1.1.0): новые возможности, всё прежнее работает как раньше;
 *  • PATCH (1.0.1): исправления и мелкие улучшения.
 * Новая версия всегда добавляется В НАЧАЛО списка RELEASES, а то же число пишется в package.json (проверяет тест).
 */
import { currentLang, tr } from "@/lib/i18n/tr";
import type { MessageKey } from "@/lib/i18n/messages";

export type ChangeKind = "new" | "improved" | "fixed";
export type Change = { kind: ChangeKind; text: string };
export type Release = {
  version: string;
  /** Дата выхода, ГГГГ-ММ-ДД. */
  date: string;
  title: string;
  /** Одно-два предложения о главном в этой версии. */
  summary?: string;
  /** Подсказка, которая показывается под списком изменений. */
  tip?: string;
  changes: Change[];
  /** Английский перевод: те же пункты в том же порядке. */
  en?: { title: string; summary?: string; tip?: string; changes: string[] };
};

export const RELEASES: Release[] = [
  {
    version: "0.16.0",
    date: "2026-12-25",
    title: "Холст: фигуры, таблица, ментальная карта и секции",
    summary: "На холсте появились меню «Фигуры» и «Инструменты»: десять фигур, таблица, ментальная карта, секции и линии. Исправлен ввод текста на компьютере.",
    tip: "Выберите блок на холсте и нажмите Tab: к нему добавится ветка. Так быстро строится ментальная карта.",
    en: {
      title: "Canvas: shapes, tables, mind maps and sections",
      summary: "The canvas has new “Shapes” and “Tools” menus: ten shapes, a table, a mind map, sections and lines. Typing text on a computer is fixed.",
      tip: "Select a block on the canvas and press Tab: a branch is added to it. This is the quick way to build a mind map.",
      changes: [
        "A “Shapes” button with ten shapes: rectangle, rounded rectangle, oval, circle, triangle, diamond, hexagon, star, heart and a block arrow. Shapes hold text and blocks can be connected with arrows.",
        "A “Tools” button: a table (add and remove rows and columns, double-click a cell to write, Tab moves to the next one), a mind map (Tab adds a branch, Ctrl+Enter a neighbouring one), a titled section that carries everything inside it, a line and selection with a frame.",
        "Arrows now have a choice of ends: a line, an arrow or arrows on both sides.",
        "Fixed: on a computer the text field closed right after it opened, so typing on stickers and text did not work.",
        "Moving the canvas is now done with the right mouse button (or Space). The separate “Hand” tool is gone.",
      ],
    },
    changes: [
      { kind: "new", text: "Кнопка «Фигуры» с десятью фигурами: прямоугольник, скруглённый, овал, круг, треугольник, ромб, шестиугольник, звезда, сердце и стрелка-фигура. В фигурах можно писать, а блоки соединять стрелками." },
      { kind: "new", text: "Кнопка «Инструменты»: таблица (строки и столбцы добавляются и убираются, двойной щелчок по ячейке пишет текст, Tab переходит к следующей), ментальная карта (Tab добавляет ветку, Ctrl+Enter соседнюю), секция с названием, которая двигает всё внутри себя, линия и выделение рамкой." },
      { kind: "new", text: "У стрелки можно выбрать концы: линия, стрелка или стрелки с обеих сторон." },
      { kind: "fixed", text: "На компьютере поле ввода закрывалось сразу после открытия, поэтому текст на стикерах и надписях не набирался." },
      { kind: "improved", text: "Холст двигают правой кнопкой мыши (или пробелом). Отдельный инструмент «Рука» убран." },
    ],
  },
  {
    version: "0.15.0",
    date: "2026-12-24",
    title: "Холст: выделение, стрелки между блоками, горячие клавиши",
    summary: "На холсте можно выделять несколько объектов, соединять блоки стрелками, менять размер текста и тему, отменять действия и пользоваться горячими клавишами.",
    tip: "На холсте нажмите «?» или кнопку с клавиатурой в верхней панели: там список всех горячих клавиш.",
    en: {
      title: "Canvas: selection, arrows between blocks, keyboard shortcuts",
      summary: "On the canvas you can select several objects, connect blocks with arrows, change the text size and the theme, undo actions and use keyboard shortcuts.",
      tip: "On the canvas press “?” or the keyboard button in the top bar for the list of all shortcuts.",
      changes: [
        "Selection: drag a frame with the mouse, or use the new “Select with a frame” tool on a phone; Shift+click adds to the selection and Ctrl+A selects everything. Selected objects move, copy, recolor and delete together.",
        "Arrows between blocks: draw an arrow from one block to another and it attaches to both and follows them when they move. Drag the ends of an arrow to connect it to another block or to detach it.",
        "Text size: the “A−” and “A+” buttons change the text of stickers, shapes and text objects.",
        "Undo and redo (Ctrl+Z, Ctrl+Shift+Z) and copy, cut, paste and duplicate (Ctrl+C, X, V, D).",
        "Keyboard shortcuts for every tool, arrow keys to nudge, Space to move the canvas, plus and minus to zoom, 0 to show everything. They work with a Russian keyboard layout too. Press “?” to see them all.",
        "A new “Hand” tool for moving the canvas and a theme switch button right on the canvas; objects stay readable in the dark theme.",
        "The bottom bar is Home, Calendar, To-dos and Activity by default, with the heart for everything else.",
      ],
    },
    changes: [
      { kind: "new", text: "Выделение: рамкой мышью или инструментом «Выделить рамкой» на телефоне; Shift+клик добавляет к выделению, Ctrl+A выделяет всё. Выбранные объекты вместе двигаются, копируются, перекрашиваются и удаляются." },
      { kind: "new", text: "Стрелки между блоками: проведите стрелку от одного блока к другому, и она прикрепится к обоим и поедет за ними. Концы стрелки можно перетащить на другой блок или отцепить." },
      { kind: "new", text: "Размер текста: кнопки «A−» и «A+» меняют подписи у стикеров, фигур и текста." },
      { kind: "new", text: "Отмена и повтор (Ctrl+Z, Ctrl+Shift+Z), копирование, вырезание, вставка и копия (Ctrl+C, X, V, D)." },
      { kind: "new", text: "Горячие клавиши для всех инструментов, стрелки на клавиатуре для сдвига, пробел для движения холста, плюс и минус для масштаба, 0 чтобы показать всё. Работают и с русской раскладкой. Нажмите «?», чтобы увидеть все." },
      { kind: "improved", text: "Новый инструмент «Рука» для движения холста и кнопка смены темы прямо на холсте; объекты читаются и на тёмной теме." },
      { kind: "improved", text: "Нижняя панель по умолчанию: «Главная», «Календарь», «Дела» и «Активность», а всё остальное за сердечком." },
    ],
  },
  {
    version: "0.14.2",
    date: "2026-12-24",
    title: "Окно за сердечком и порядок блоков",
    summary: "За кнопкой-сердечком теперь быстрые действия и все разделы, а отдельная кнопка «Ещё» убрана. На главной новый порядок блоков.",
    tip: "Нажмите на сердечко в нижней панели: сверху можно быстро что-то добавить, ниже открыть любой раздел.",
    en: {
      title: "The heart sheet and the order of home blocks",
      summary: "The heart button now holds quick actions and all sections, and the separate “More” button is gone. The home screen has a new default order of blocks.",
      tip: "Tap the heart in the bottom bar: add something quickly at the top, open any section below.",
      changes: [
        "The sheet behind the heart button was redesigned: a “Quick add” grid on top and a “Sections” grid below it, with the current page highlighted.",
        "The separate “More” button in the bottom bar was removed. By default the bar is now Home, Calendar and To-dos, with the heart for everything else; you can still change it in Settings.",
        "The default order of home blocks: to-dos above the wishlist, Activity after habits, the photo album after Talks, and the piggy bank after gratitude. Those who arranged their home screen before can press “Reset” to get it.",
      ],
    },
    changes: [
      { kind: "improved", text: "Окно за кнопкой-сердечком переделано: сверху сетка «Добавить быстро», ниже сетка «Разделы», текущая страница подсвечена." },
      { kind: "improved", text: "Отдельная кнопка «Ещё» в нижней панели убрана. По умолчанию панель теперь «Главная», «Календарь» и «Дела», а всё остальное за сердечком; панель по-прежнему настраивается в настройках." },
      { kind: "improved", text: "Новый порядок блоков главной по умолчанию: дела выше вишлистов, «Активность» после привычек, фотоальбом после разговоров, копилка после благодарности. Кто уже расставлял блоки сам, может нажать «Сбросить»." },
    ],
  },
  {
    version: "0.14.1",
    date: "2026-12-23",
    title: "Круг эмоций, «Ещё» в нижней панели, блок «Активность»",
    summary: "Круг эмоций слушается пальца при движении между секторами, в нижней панели появилась кнопка «Ещё», а на главной блок «Активность».",
    tip: "В нижней панели нажмите «Ещё»: там все разделы, которых нет на панели.",
    en: {
      title: "Emotion wheel, “More” in the bottom bar, an Activity block",
      summary: "The emotion wheel now follows your finger between sectors, the bottom bar has a “More” button, and the home screen has an Activity block.",
      tip: "Tap “More” in the bottom bar: it holds every section that isn't on the bar.",
      changes: [
        "Emotion wheel: hold your finger and move it from sector to sector, and the shades of the sector under your finger open. You can also slide between shades and release on the one you want.",
        "The bottom bar has a “More” button that opens a grid of all other sections, including Activity.",
        "A new Activity block on the home screen with your recent canvases, and a “Canvas” quick action behind the heart button.",
        "The settings section “Couple and privacy” is now called “Features and activity”.",
        "Fixed: the “Watched” status tab and its buttons no longer break the layout of the film and book lists.",
        "Fixed: the profile icon in the top bar on a computer is a proper circle again.",
      ],
    },
    changes: [
      { kind: "fixed", text: "Круг эмоций: если вести палец, не отпуская, от сектора к сектору, раскрываются оттенки сектора под пальцем. Можно скользить и между оттенками и отпустить на нужном." },
      { kind: "new", text: "В нижней панели есть кнопка «Ещё»: она открывает сетку всех остальных разделов, в том числе «Активности»." },
      { kind: "new", text: "На главной появился блок «Активность» с последними холстами, а за кнопкой-сердечком быстрое действие «Холст»." },
      { kind: "improved", text: "Раздел настроек «Пара и приватность» теперь называется «Функции и активность»." },
      { kind: "fixed", text: "Вкладка «Посмотрели» и кнопки в списках фильмов и книг больше не ломают вёрстку." },
      { kind: "fixed", text: "Иконка профиля в верхней панели на компьютере снова ровный круг." },
    ],
  },
  {
    version: "0.14.0",
    date: "2026-12-22",
    title: "Блокировка кодом, валюта, неделя и время",
    summary: "В настройках появились блокировка приложения кодом, выбор валюты копилки, начала недели и формата времени.",
    tip: "«Настройки → Аккаунт и безопасность → Блокировка кодом» закрывает приложение кодом из 4–6 цифр.",
    en: {
      title: "Code lock, currency, week start and time format",
      summary: "Settings now include a code lock for the app, the piggy bank currency, the first day of the week and the time format.",
      tip: "“Settings → Account and security → Code lock” protects the app with a 4–6 digit code.",
      changes: [
        "A code lock: a 4–6 digit code when you open the app or return to it after a time you choose. The code is stored on your device only, as an irreversible hash. After five wrong codes there is a pause; if you forget the code, signing out resets it.",
        "The piggy bank currency: rubles, dollars, euros and eleven other currencies. The currency is shared by the couple, and amounts are not converted when it changes.",
        "The first day of the week (Monday or Sunday) for the calendar and the date picker.",
        "The time format: 24-hour or 12-hour (AM/PM) in the calendar and the quiet hours.",
        "The “Language” section is now called “Language and format” and holds the week and time settings.",
        "“Download my data” now includes the canvases, and the privacy policy mentions the new data.",
      ],
    },
    changes: [
      { kind: "new", text: "Блокировка приложения кодом из 4–6 цифр: при открытии и при возвращении через выбранное время. Код хранится только на устройстве, в виде необратимого хеша. После пяти неверных вводов нужна пауза, а если забыли код, его сбрасывает выход из аккаунта." },
      { kind: "new", text: "Валюта копилки: рубли, доллары, евро и ещё одиннадцать валют. Валюта общая для пары, суммы при смене не пересчитываются." },
      { kind: "new", text: "Начало недели (понедельник или воскресенье) для календаря и выбора даты." },
      { kind: "new", text: "Формат времени: 24 часа или 12 часов (AM/PM) в календаре и в тихих часах." },
      { kind: "improved", text: "Раздел «Язык» теперь называется «Язык и формат» и содержит настройки недели и времени." },
      { kind: "improved", text: "«Скачать мои данные» теперь включает холсты, а политика конфиденциальности упоминает новые данные." },
    ],
  },
  {
    version: "0.13.0",
    date: "2026-12-21",
    title: "Размер текста и приватность уведомлений",
    summary: "Можно увеличить текст, скрыть содержимое уведомлений на экране блокировки и включить уведомления о холстах и открытых открытках.",
    tip: "«Настройки → Оформление → Размер текста» увеличивает весь текст и кнопки.",
    en: {
      title: "Text size and notification privacy",
      summary: "You can make the text larger, hide the contents of notifications on the lock screen, and turn on notifications about canvases and opened postcards.",
      tip: "“Settings → Appearance → Text size” makes all text and buttons larger.",
      changes: [
        "A new “Text size” setting with Normal, Large and Extra large. It applies to all text and buttons and is remembered on this device.",
        "A new “Hide text in notifications” setting: the lock screen only says “Open the app to read”, while the full text stays in the bell inside the app.",
        "Notifications when your partner creates a new canvas and when they open a postcard you gave them.",
        "The notification settings now have a separate “Privacy” group.",
      ],
    },
    changes: [
      { kind: "new", text: "Новая настройка «Размер текста»: обычный, крупный, очень крупный. Растёт весь текст и кнопки, выбор запоминается на этом устройстве." },
      { kind: "new", text: "Новая настройка «Скрывать текст в уведомлениях»: на экране блокировки только «Откройте приложение, чтобы прочитать», а полный текст остаётся в колокольчике внутри приложения." },
      { kind: "new", text: "Уведомления, когда партнёр создал новый холст и когда открыл вашу открытку." },
      { kind: "improved", text: "В настройках уведомлений появилась отдельная группа «Приватность»." },
    ],
  },
  {
    version: "0.12.1",
    date: "2026-12-21",
    title: "Уведомления из общих разделов",
    summary: "Теперь приходят уведомления, когда партнёр пишет в «Разговорах», добавляет дела, благодарности, желания, фото, события и дарит открытку.",
    tip: "Каждое уведомление можно выключить отдельно: «Настройки → Уведомления → Общие разделы».",
    en: {
      title: "Notifications from shared sections",
      summary: "You now get notifications when your partner writes in Talks, adds to-dos, gratitude notes, wishes, photos or events, or gives you a postcard.",
      tip: "Each notification can be switched off separately: “Settings → Notifications → Shared sections”.",
      changes: [
        "Notifications from Talks: a new talk and every reply. The text of a complaint is not shown on the lock screen.",
        "Notifications when your partner adds a to-do or finishes one, leaves a note of gratitude, adds a wish, a film or a book, adds an event to the calendar, or gives you a postcard.",
        "A batch of uploaded photos gives one notification, not one per photo.",
        "Each kind can be switched off separately, and nothing is sent for sections that are switched off for the couple.",
        "Canvas: on a computer the canvas now fills the whole window, and the color no longer changes by itself when you pick a tool.",
      ],
    },
    changes: [
      { kind: "new", text: "Уведомления из «Разговоров»: новая тема и каждый ответ. Текст жалобы на экране блокировки не показывается." },
      { kind: "new", text: "Уведомления, когда партнёр добавил или выполнил дело, оставил благодарность, добавил желание, фильм или книгу, добавил событие в календарь или подарил вам открытку." },
      { kind: "improved", text: "Пачка загруженных фото даёт одно уведомление, а не по одному на каждое фото." },
      { kind: "improved", text: "Каждый вид уведомлений можно выключить отдельно: «Настройки → Уведомления → Общие разделы». Для выключенных разделов пары уведомления не отправляются." },
      { kind: "fixed", text: "Холст: на компьютере он занимает всё окно, а цвет больше не меняется сам при выборе инструмента." },
    ],
  },
  {
    version: "0.12.0",
    date: "2026-12-20",
    title: "Активность и общий холст",
    summary: "Новая страница «Активность» с общим холстом как в Miro, а фото и открытки теперь в одном разделе «Альбом».",
    tip: "Откройте «Активность» и нажмите «Открыть холст»: рисуйте вместе, партнёр видит всё сразу.",
    en: {
      title: "Activity and the shared canvas",
      summary: "A new “Activity” page with a shared canvas like Miro, and photos and postcards now live together in the “Album”.",
      tip: "Open “Activity” and tap “Open the canvas”: draw together and your partner sees everything right away.",
      changes: [
        "A new “Activity” page: open the shared canvas, create new canvases and reopen the existing ones. Four empty places for games are ready for later.",
        "The canvas has sticky notes, text, rectangles, ovals, arrows and free drawing in eight colors. Drag, resize, copy and delete objects, zoom with the buttons, the mouse wheel or two fingers.",
        "You and your partner can work on the same canvas at the same time, and every object appears for the other person right away.",
        "Photos and postcards are now in one “Album” section with tabs: Photos, Postcards and Create. The old postcard links still work.",
        "The “Add a to-do” button on a phone is smaller and the add buttons look the same everywhere.",
        "Small captions on the home screen, in the wishlist and in the habits section are larger and easier to read.",
        "The “Activity” section can be switched off for both of you in “Settings → Couple and privacy → Features”.",
      ],
    },
    changes: [
      { kind: "new", text: "Новая страница «Активность»: общий холст, создание новых холстов и открытие прежних. Четыре пустых места под игры подготовлены на потом." },
      { kind: "new", text: "На холсте есть стикеры, текст, прямоугольники, овалы, стрелки и свободное рисование в восьми цветах. Объекты можно двигать, менять размер, копировать и удалять, а масштаб меняется кнопками, колесом мыши или двумя пальцами." },
      { kind: "new", text: "Вы с партнёром можете работать на одном холсте одновременно: каждый объект сразу появляется у другого." },
      { kind: "improved", text: "Фото и открытки теперь в одном разделе «Альбом» с вкладками: «Фото», «Открытки» и «Создать». Старые ссылки на открытки работают." },
      { kind: "improved", text: "Кнопка «Добавить дело» на телефоне стала меньше, а кнопки добавления везде выглядят одинаково." },
      { kind: "improved", text: "Мелкие подписи на главной, в вишлисте и в привычках стали крупнее и читаются легче." },
      { kind: "improved", text: "Раздел «Активность» можно выключить сразу для обоих: «Настройки → Пара и приватность → Функции»." },
    ],
  },
  {
    version: "0.11.0",
    date: "2026-12-20",
    title: "Открытки",
    summary: "Нарисуйте открытку с текстом, узорами и наклейками, подарите её партнёру и храните в общем альбоме.",
    tip: "Подарок появится у партнёра в разделе «Открытки», а открытку можно скачать картинкой.",
    en: {
      title: "Postcards",
      summary: "Make a postcard with text, patterns and stickers, give it to your partner and keep it in an album.",
      tip: "The gift appears in your partner's “Postcards” section, and any postcard can be downloaded as an image.",
      changes: [
        "A new “Postcards” section: ten backgrounds, seven patterns, four frames, three fonts and ten stickers that you can drag, resize, rotate and recolor.",
        "Give a postcard to your partner or keep it for yourself. Your partner sees a wrapped gift and opens it; you can see whether it has been opened.",
        "The album keeps all postcards you gave, received or kept, and any of them can be downloaded as a PNG image.",
        "Postcards can be switched off for both of you in “Settings → Couple and privacy → Features”, and their text is included in “Download my data”.",
        "Confirmations for deleting to-dos, habits, photos, calendar events and other things now use a proper window everywhere instead of the system dialog.",
        "“Download my data” now includes the lists of films and books.",
      ],
    },
    changes: [
      { kind: "new", text: "Новый раздел «Открытки»: десять фонов, семь узоров, четыре рамки, три шрифта и десять наклеек, которые можно двигать, увеличивать, поворачивать и перекрашивать." },
      { kind: "new", text: "Открытку можно подарить партнёру или оставить себе. Партнёр видит упакованный подарок и открывает его, а вы видите, открыта ли открытка." },
      { kind: "new", text: "В альбоме хранятся все открытки: подаренные, полученные и оставленные себе. Любую можно скачать картинкой PNG." },
      { kind: "improved", text: "Открытки можно выключить сразу для обоих: «Настройки → Пара и приватность → Функции». Их текст попадает в «Скачать мои данные»." },
      { kind: "improved", text: "Подтверждения удаления дел, привычек, фото, событий календаря и других вещей теперь везде в нормальном окне, а не в системном." },
      { kind: "improved", text: "В «Скачать мои данные» добавлены списки фильмов и книг." },
    ],
  },
  {
    version: "0.10.0",
    date: "2026-12-20",
    title: "Страница «Желания»",
    summary: "Вишлист, копилка и два новых списка собраны на одной странице: переключайтесь вкладками.",
    tip: "Сердечко в нижней панели телефона открывает быстрые действия: настроение, дело, желание, фильм или книгу.",
    en: {
      title: "The “Wishes” page",
      summary: "The wishlist, the piggy bank and two new lists now live on one page: switch between them with tabs.",
      tip: "The heart in the bottom bar on a phone opens quick actions: mood, to-do, wish, film or book.",
      changes: [
        "A new “Wishes” page with four tabs: Wishlist, Watch, Read and Piggy bank. The old piggy bank links still work.",
        "Lists of films, series, cartoons, books and comics you'd like to watch or read: with covers, links, notes, and the stages Planned, In progress and Finished.",
        "When you finish something, you can each rate it with hearts; your partner's rating is shown next to yours.",
        "The “+” button on a phone is now a heart. The bottom bar and the quick actions have been updated too.",
        "The lists of films and books can be switched off for both of you in “Settings → Couple and privacy → Features”.",
        "Deleting a wish now asks for confirmation in a proper window instead of a system dialog.",
        "Wishlist text on a phone is larger and easier to read, and the buttons are easier to tap.",
        "The wishlist loads a little faster.",
      ],
    },
    changes: [
      { kind: "new", text: "Новая страница «Желания» с четырьмя вкладками: «Вишлист», «Смотреть», «Читать» и «Копилка». Старые ссылки на копилку работают." },
      { kind: "new", text: "Списки фильмов, сериалов, мультфильмов, книг и комиксов, которые хочется посмотреть или прочесть: с обложкой, ссылкой, заметкой и этапами «Хотим», «Смотрим/Читаем», «Готово»." },
      { kind: "new", text: "Когда что-то закончено, каждый из вас ставит оценку сердечками; оценка партнёра видна рядом с вашей." },
      { kind: "improved", text: "Кнопка «+» на телефоне стала сердечком. Нижняя панель и быстрые действия обновлены." },
      { kind: "improved", text: "Списки фильмов и книг можно выключить сразу для обоих: «Настройки → Пара и приватность → Функции»." },
      { kind: "improved", text: "Удаление желания спрашивает подтверждение в нормальном окне, а не в системном." },
      { kind: "improved", text: "Тексты вишлиста на телефоне крупнее и читаются легче, кнопки удобнее нажимать." },
      { kind: "improved", text: "Вишлист загружается чуть быстрее." },
    ],
  },
  {
    version: "0.9.0",
    date: "2026-11-29",
    title: "Предрелизная версия",
    summary: "Всё основное уже работает. В этой версии виджеты, QR-код, обновление приложения с сайта и юридические страницы: после них выйдет релиз 1.0.",
    tip: "Приложение для Android, его виджеты и QR-код для друзей находятся в «Настройки → Приложение».",
    en: {
      title: "Pre-release version",
      summary: "All the main things already work. This version brings widgets, a QR code, in-site app updates and the legal pages: release 1.0 follows after them.",
      tip: "The Android app, its widgets and the QR code for friends are in “Settings → App”.",
      changes: [
        "Five separate Android widgets: “Flame”, “To-dos”, “Calendar”, “Mood” and “Weekly summary”. They're small by default and show more when stretched.",
        "A QR code for the couple invitation and for the site itself: show it to a friend so they can open Together.",
        "A new mood picker: a wheel of eight basic emotions. Tap a sector and its shades unfold outside; on a phone you can touch, slide to a shade and release.",
        "Subtasks in to-dos can have a color, and the due date is chosen in our own calendar, which also works on a phone.",
        "Birthdays in the profile: your partner will see it and how many days are left.",
        "Settings are split into sections: appearance, notifications, couple and privacy, account and security, app, about Together.",
        "A deleted profile can be restored within 100 days: just sign in again.",
        "A calendar filter by author: all events, only yours or only your partner's. On a phone it's a single button with a list.",
        "You can download the Android app straight from the site, and when a new version comes out the app offers to update itself.",
        "A Privacy Policy, Terms of Use and a notice about data stored on the device. Consent is required when signing up, and the document links are in “Settings → About Together”.",
        "The week in the calendar on a phone fits on the screen without horizontal scrolling: the weekday on top, the date below.",
        "A “Thank the author” page: a voluntary transfer of any amount via YooMoney. It unlocks nothing and obliges you to nothing.",
      ],
    },
    changes: [
      { kind: "new", text: "Пять отдельных виджетов для Android: «Огонёк», «Дела», «Календарь», «Настроение» и «Итоги недели». Они маленькие по умолчанию, а если растянуть, показывают больше." },
      { kind: "new", text: "QR-код для приглашения в пару и для самого сайта: покажите его другу, чтобы он открыл Together." },
      { kind: "new", text: "Новый выбор настроения: круг из восьми базовых эмоций. Нажмите на сектор, и снаружи раскроются его оттенки; на телефоне можно коснуться, провести к оттенку и отпустить." },
      { kind: "new", text: "В делах у подпунктов можно выбирать цвет, а срок выбирается в собственном календаре, который работает и на телефоне." },
      { kind: "new", text: "В профиле появился день рождения: партнёр увидит его и сколько дней осталось." },
      { kind: "new", text: "Настройки разбиты на разделы: оформление, уведомления, пара и приватность, аккаунт и безопасность, приложение, о Together." },
      { kind: "new", text: "Удалённый профиль можно восстановить в течение 100 дней: достаточно войти снова." },
      { kind: "new", text: "Фильтр календаря по автору: все события, только ваши или только партнёра. На телефоне это одна кнопка со списком." },
      { kind: "new", text: "Скачать приложение для Android можно прямо с сайта, а когда выходит новая версия, приложение само предложит обновиться." },
      { kind: "new", text: "Политика конфиденциальности, пользовательское соглашение и уведомление о хранении данных на устройстве. При регистрации нужно согласие, ссылки на документы лежат в «Настройки → О Together»." },
      { kind: "improved", text: "Неделя в календаре на телефоне помещается на экране без горизонтальной прокрутки: сверху день недели, ниже число." },
      { kind: "new", text: "Страница «Поблагодарить автора»: добровольный перевод любой суммы через ЮMoney. Ничего не открывает и ни к чему не обязывает." },
    ],
  },
];

export const APP_VERSION = RELEASES[0].version;
export const KIND_LABEL: Record<ChangeKind, string> = { new: "Новое", improved: "Улучшено", fixed: "Исправлено" };

/** Подпись типа изменения на языке интерфейса. */
export const kindLabel = (kind: ChangeKind) => tr(`changelog.${kind}` as MessageKey);

/** Версия для показа: на английском берёт перевод, если он есть. */
export function localizeRelease(release: Release): Release {
  const en = release.en;
  if (currentLang() !== "en" || !en) return release;
  return { ...release, title: en.title, summary: en.summary ?? release.summary, tip: en.tip ?? release.tip, changes: release.changes.map((c, i) => ({ ...c, text: en.changes[i] ?? c.text })) };
}

export const isValidVersion = (v: string) => /^\d+\.\d+\.\d+$/.test(v);

/** Сравнение версий: отрицательное, если a старше b; 0, если равны. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

/** Версии новее той, что человек уже видел (от новых к старым). Если ничего не видел, возвращаем только последнюю. */
export function releasesSince(seen: string | null, limit = 3): Release[] {
  if (!seen || !isValidVersion(seen)) return RELEASES.slice(0, 1);
  return RELEASES.filter((r) => compareVersions(r.version, seen) > 0).slice(0, limit);
}
