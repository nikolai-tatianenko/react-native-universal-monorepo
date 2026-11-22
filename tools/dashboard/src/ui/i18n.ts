import type { Group, Requirement } from '../core/catalog.ts';
import type { BuildStatus, Notice, RunStatus } from '../core/manager.ts';

export type Locale = 'en' | 'ru';

const en = {
  title: 'apps',
  language: 'RU',
  running: 'running',
  building: 'in build',
  groups: { web: 'WEB', mobile: 'MOBILE', desktop: 'DESKTOP', extension: 'BROWSER' } as Record<
    Group,
    string
  >,
  run: {
    idle: 'stopped',
    starting: 'starting',
    running: 'running',
    stopping: 'stopping',
    failed: 'failed',
  } as Record<RunStatus, string>,
  build: {
    idle: 'not built',
    queued: 'queued',
    building: 'building',
    built: 'built',
    failed: 'failed',
    cancelled: 'cancelled',
  } as Record<BuildStatus, string>,
  needs: {
    electron: 'Electron binary is missing. Fix: pnpm exec install-electron',
    cargo: 'Rust is missing. Fix: install it from https://rustup.rs',
    xcode: 'Needs macOS with Xcode and CocoaPods. Fix: brew install cocoapods',
    android: 'Android SDK not found. Fix: set ANDROID_HOME',
  } as Record<Requirement, string>,
  action: {
    start: 'Run',
    stop: 'Stop',
    restart: 'Restart',
    build: 'Build',
    cancel: 'Cancel',
    open: 'Open',
    buildAll: 'Build all',
    stopAll: 'Stop all',
    help: 'Help',
    quit: 'Quit',
    back: 'Back',
  },
  runStatus: 'Run',
  buildStatus: 'Build',
  runLog: 'Run log',
  buildLog: 'Build log',
  emptyRun: 'Nothing here yet. Click Run, or press r.',
  emptyBuild: 'Nothing here yet. Click Build, or press b.',
  follow: '↓',
  expand: 'Expand',
  collapse: 'Collapse',
  tooSmall: 'Make the terminal at least 60×20. q quits.',
  quitTitle: 'Stop everything and quit?',
  stopping: 'Stopping processes…',
  selecting: 'Mouse off: select text freely, press m to turn it back on',
  footer: '? help  q quit  ↑↓ app  r run/stop  b build  o open  l logs  m mouse',
  helpTitle: 'Mouse and keyboard',
  help: [
    'Click       select an app, press a button, switch logs',
    'Hover       highlight what a click will do',
    'Wheel       scroll logs; over the list, change the app',
    'Drag        divider between panels, log scrollbar',
    '↑ ↓ / j k   select an app',
    'r / x       run or stop / restart',
    'b / B       build or cancel / build all',
    'S / o       stop all / open in the browser',
    'Tab / l     switch log / expand logs',
    'PgUp PgDn   scroll logs; Home first line, End latest',
    '[ ]         move the divider',
    't / L       theme / language',
    'm           release the mouse to select and copy text',
    'q / Ctrl+C  stop everything and quit',
  ],
  notice(notice: Notice): string {
    switch (notice.kind) {
      case 'portBusy':
        return `Port ${String(notice.port)} is taken by ${notice.owner ?? 'another process'}. Stop it first.`;
      case 'missing':
        return `${notice.app}: ${this.needs[notice.need]}`;
      case 'automation':
        return 'macOS blocked it. Allow your terminal: Settings › Privacy › Automation › System Events.';
      case 'busy':
        return `${notice.app} cannot run and build at the same time.`;
      case 'batchDone':
        return `Build all finished: ${String(notice.built)} built, ${String(notice.failed)} failed, ${String(notice.skipped)} skipped.`;
    }
  },
};

export type Messages = typeof en;

const ru: Messages = {
  title: 'приложения',
  language: 'EN',
  running: 'запущено',
  building: 'в сборке',
  groups: { web: 'ВЕБ', mobile: 'МОБИЛЬНЫЕ', desktop: 'ДЕСКТОП', extension: 'БРАУЗЕР' },
  run: {
    idle: 'остановлено',
    starting: 'запуск',
    running: 'работает',
    stopping: 'остановка',
    failed: 'ошибка',
  },
  build: {
    idle: 'не собрано',
    queued: 'в очереди',
    building: 'сборка',
    built: 'собрано',
    failed: 'ошибка',
    cancelled: 'отменено',
  },
  needs: {
    electron: 'Нет бинарника Electron. Решение: pnpm exec install-electron',
    cargo: 'Не найден Rust. Решение: установить с https://rustup.rs',
    xcode: 'Нужны macOS, Xcode и CocoaPods. Решение: brew install cocoapods',
    android: 'Не найден Android SDK. Решение: задать ANDROID_HOME',
  },
  action: {
    start: 'Запуск',
    stop: 'Стоп',
    restart: 'Снова',
    build: 'Сборка',
    cancel: 'Отмена',
    open: 'Сайт',
    buildAll: 'Собрать все',
    stopAll: 'Стоп все',
    help: 'Помощь',
    quit: 'Выход',
    back: 'Назад',
  },
  runStatus: 'Запуск',
  buildStatus: 'Сборка',
  runLog: 'Лог запуска',
  buildLog: 'Лог сборки',
  emptyRun: 'Пока пусто. Нажмите «Запуск» или клавишу r.',
  emptyBuild: 'Пока пусто. Нажмите «Сборка» или клавишу b.',
  follow: '↓',
  expand: 'Шире',
  collapse: 'Уже',
  tooSmall: 'Нужен терминал не меньше 60×20. q для выхода.',
  quitTitle: 'Остановить всё и выйти?',
  stopping: 'Останавливаю процессы…',
  selecting: 'Мышь отключена: можно выделять текст, m включит её снова',
  footer: '? помощь  q выход  ↑↓ выбор  r запуск  b сборка  o сайт  l логи  m мышь',
  helpTitle: 'Мышь и клавиатура',
  help: [
    'Клик        выбор, кнопки, вкладки логов',
    'Наведение   подсветка того, что нажмётся',
    'Колесо      прокрутка логов; над списком меняет выбор',
    'Тянуть      границу панелей, скроллбар логов',
    '↑ ↓ / j k   выбор приложения',
    'r / x       запуск и стоп / перезапуск',
    'b / B       сборка и отмена / собрать все',
    'S / o       остановить все / открыть в браузере',
    'Tab / l     другой лог / развернуть логи',
    'PgUp PgDn   прокрутка логов; Home начало, End конец',
    '[ ]         двигать границу панелей',
    't / L       тема / язык',
    'm           отдать мышь терминалу, чтобы копировать',
    'q / Ctrl+C  остановить всё и выйти',
  ],
  notice(notice) {
    switch (notice.kind) {
      case 'portBusy':
        return `Порт ${String(notice.port)} занят (${notice.owner ?? 'другой процесс'}). Сначала остановите его.`;
      case 'missing':
        return `${notice.app}: ${this.needs[notice.need]}`;
      case 'automation':
        return 'macOS запретил. Разрешите терминалу: Настройки › Конфиденциальность › Автоматизация › System Events.';
      case 'busy':
        return `${notice.app}: запуск и сборка одновременно невозможны.`;
      case 'batchDone':
        return `Готово. Собрано: ${String(notice.built)}, ошибок: ${String(notice.failed)}, пропущено: ${String(notice.skipped)}.`;
    }
  },
};

export const MESSAGES: Record<Locale, Messages> = { en, ru };

/** `DASH_LANG` wins; otherwise the system locale decides. */
export function detectLocale(env: NodeJS.ProcessEnv): Locale {
  const value = [env.DASH_LANG, env.LC_ALL, env.LANG].find(Boolean) ?? '';
  return value.toLowerCase().startsWith('ru') ? 'ru' : 'en';
}
