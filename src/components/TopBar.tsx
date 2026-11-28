import { Eye, Moon, Pencil, Sun } from 'lucide-react';
import { AppTab } from '../types/qa';

interface TopBarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  isReadOnly: boolean;
  onToggleReadOnly: () => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
}

const NAV_ITEMS: { id: AppTab; label: string }[] = [
  { id: 'overview', label: 'סקירה כללית' },
  { id: 'schedule', label: 'לוח משמרות' },
  { id: 'logs', label: 'יומן בדיקות' },
  { id: 'settings', label: 'צוות ונתונים' },
];

export function TopBar({
  activeTab,
  onTabChange,
  isReadOnly,
  onToggleReadOnly,
  isDarkMode,
  onToggleDarkMode,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 py-3">
        {/* Zone 1: Single-line Wordmark */}
        <button
          type="button"
          onClick={() => onTabChange('overview')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-blue-700 transition-colors cursor-pointer"
        >
          משמרות QA ותמיכה
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          className="hidden md:flex items-center gap-6 text-sm font-medium"
          aria-label="ניווט ראשי"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative py-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-blue-700 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    className="absolute inset-x-0 -bottom-[13px] h-0.5 bg-blue-600"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            role="switch"
            aria-checked={isDarkMode}
            aria-label="מצב כהה"
            title={isDarkMode ? 'כבה מצב כהה' : 'הפעל מצב כהה'}
            onClick={onToggleDarkMode}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            {isDarkMode ? (
              <Moon className="h-4 w-4 shrink-0" />
            ) : (
              <Sun className="h-4 w-4 shrink-0" />
            )}
            <span
              aria-hidden="true"
              className={`relative block h-5 w-9 rounded-full transition-colors ${
                isDarkMode ? 'bg-blue-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`absolute start-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                  isDarkMode ? '-translate-x-4' : ''
                }`}
                data-theme-switch-thumb
              />
            </span>
            <span className="hidden xl:inline text-xs font-medium">
              {isDarkMode ? 'כהה' : 'בהיר'}
            </span>
          </button>
          <button
            type="button"
            onClick={onToggleReadOnly}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              isReadOnly
                ? 'bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            {isReadOnly ? (
              <>
                <Eye className="h-4 w-4 shrink-0" />
                <span className="hidden lg:inline">תצוגת פיתוח (קריאה בלבד)</span>
              </>
            ) : (
              <>
                <Pencil className="h-4 w-4 shrink-0" />
                <span className="hidden lg:inline">מעבר לתצוגת פיתוח</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile secondary nav strip */}
      <nav
        className="flex md:hidden items-center gap-1 overflow-x-auto border-t border-slate-100 px-3 py-1.5"
        aria-label="ניווט מובייל"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`rounded-md px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'bg-blue-50 text-blue-700 font-semibold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
