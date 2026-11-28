import { useCallback, useEffect, useRef, useState } from 'react';
import { ActiveDutyBanner } from './components/ActiveDutyBanner';
import { DashboardStats } from './components/DashboardStats';
import { DataAndTeamPanel } from './components/DataAndTeamPanel';
import { ShiftSchedule } from './components/ShiftSchedule';
import { TestLogSection } from './components/TestLogSection';
import { ToastContainer, ToastMessage, ToastVariant } from './components/Toast';
import { TopBar } from './components/TopBar';
import { defaultRepository } from './services/storageAdapter';
import {
  AppDataBundle,
  AppTab,
  LogStatus,
  Shift,
  ShiftType,
  TeamMember,
  TestLogEntry,
} from './types/qa';

function readInitialReadOnlyMode(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'dev') return true;
    return localStorage.getItem('qa_roster_readonly_v1') === 'true';
  } catch {
    return false;
  }
}

function readInitialDarkMode(): boolean {
  try {
    return localStorage.getItem('qa_roster_dark_mode_v1') !== 'false';
  } catch {
    return true;
  }
}

export default function App() {
  const [bundle, setBundle] = useState<AppDataBundle>(() =>
    defaultRepository.loadAll()
  );
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [isReadOnly, setIsReadOnly] = useState<boolean>(readInitialReadOnlyMode);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(readInitialDarkMode);
  const [now, setNow] = useState<Date>(() => new Date());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [externalLogFilter, setExternalLogFilter] = useState<{
    status: LogStatus | 'all';
    nonce: number;
  } | null>(null);

  const scheduleRef = useRef<HTMLDivElement>(null);
  const logsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
    document.documentElement.style.colorScheme = isDarkMode ? 'dark' : 'light';
  }, [isDarkMode]);

  // Live clock tick every 30s so active shift banner updates automatically
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Cross-tab sync via repository subscribe()
  useEffect(() => {
    if (!defaultRepository.subscribe) return;
    return defaultRepository.subscribe((updated) => {
      setBundle(updated);
    });
  }, []);

  const notify = useCallback(
    (text: string, variant: ToastVariant = 'info') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, text, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleToggleReadOnly = () => {
    setIsReadOnly((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('qa_roster_readonly_v1', String(next));
        const url = new URL(window.location.href);
        if (next) {
          url.searchParams.set('mode', 'dev');
        } else {
          url.searchParams.delete('mode');
        }
        window.history.replaceState({}, '', url.toString());
      } catch {
        // Ignore URL history errors in restricted contexts
      }
      notify(
        next
          ? 'עברת לתצוגת פיתוח (קריאה בלבד) — פעולות עריכה מוסתרות.'
          : 'חזרת למצב ניהול ועריכה מלא.',
        'info'
      );
      return next;
    });
  };

  const handleToggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('qa_roster_dark_mode_v1', String(next));
      } catch {
        notify('העדפת מצב התצוגה לא נשמרה בדפדפן.', 'info');
      }
      return next;
    });
  };

  const handleCopyDevLink = async () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('mode', 'dev');
      await navigator.clipboard.writeText(url.toString());
      notify('קישור לתצוגת פיתוח (קריאה בלבד) הועתק ללוח.', 'success');
    } catch {
      notify('לא ניתן היה להעתיק אוטומטית; הוסף ?mode=dev לכתובת.', 'info');
    }
  };

  // Shift Handlers
  const updateShifts = (updater: (prev: Shift[]) => Shift[]) => {
    setBundle((prev) => {
      const nextShifts = updater(prev.shifts);
      defaultRepository.saveShifts(nextShifts);
      return { ...prev, shifts: nextShifts };
    });
  };

  const handleAddShift = (shiftData: Omit<Shift, 'id' | 'updatedAt'>) => {
    const newShift: Shift = {
      ...shiftData,
      id: `sh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      updatedAt: new Date().toISOString(),
    };
    updateShifts((prev) => [...prev, newShift]);
  };

  const handleUpdateShift = (updated: Shift) => {
    updateShifts((prev) =>
      prev.map((s) => (s.id === updated.id ? updated : s))
    );
  };

  const handleDeleteShift = (id: string) => {
    updateShifts((prev) => prev.filter((s) => s.id !== id));
  };

  const handleBulkAddShifts = (
    newShiftsData: Omit<Shift, 'id' | 'updatedAt'>[],
    replaceRange?: { from: string; to: string; types: ShiftType[] }
  ) => {
    const nowIso = new Date().toISOString();
    const created: Shift[] = newShiftsData.map((s, idx) => ({
      ...s,
      id: `sh-gen-${Date.now()}-${idx}`,
      updatedAt: nowIso,
    }));

    updateShifts((prev) => {
      const base = replaceRange
        ? prev.filter(
            (s) =>
              !(
                s.date >= replaceRange.from &&
                s.date <= replaceRange.to &&
                replaceRange.types.includes(s.type)
              )
          )
        : prev;
      return [...base, ...created];
    });
  };

  const handleSwapShifts = (shiftIdA: string, shiftIdB: string) => {
    updateShifts((prev) => {
      const shiftA = prev.find((s) => s.id === shiftIdA);
      const shiftB = prev.find((s) => s.id === shiftIdB);
      if (!shiftA || !shiftB) return prev;
      const nowIso = new Date().toISOString();
      return prev.map((s) => {
        if (s.id === shiftIdA) {
          return { ...s, assignees: shiftB.assignees, updatedAt: nowIso };
        }
        if (s.id === shiftIdB) {
          return { ...s, assignees: shiftA.assignees, updatedAt: nowIso };
        }
        return s;
      });
    });
  };

  const handleImportShifts = (imported: Shift[]) => {
    updateShifts((prev) => {
      const existingIds = new Set(prev.map((s) => s.id));
      const merged = [...prev];
      for (const item of imported) {
        if (existingIds.has(item.id)) {
          const idx = merged.findIndex((s) => s.id === item.id);
          if (idx >= 0) merged[idx] = item;
        } else {
          merged.push(item);
        }
      }
      return merged;
    });
  };

  // Test Log Handlers
  const updateLogs = (updater: (prev: TestLogEntry[]) => TestLogEntry[]) => {
    setBundle((prev) => {
      const nextLogs = updater(prev.logs);
      defaultRepository.saveLogs(nextLogs);
      return { ...prev, logs: nextLogs };
    });
  };

  const handleAddLog = (entry: Omit<TestLogEntry, 'id' | 'updatedAt'>) => {
    const newEntry: TestLogEntry = {
      ...entry,
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      updatedAt: new Date().toISOString(),
    };
    updateLogs((prev) => [newEntry, ...prev]);
  };

  const handleUpdateLog = (updated: TestLogEntry) => {
    updateLogs((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  };

  const handleDeleteLog = (id: string) => {
    updateLogs((prev) => prev.filter((item) => item.id !== id));
  };

  const handleImportLogs = (imported: TestLogEntry[]) => {
    updateLogs((prev) => [...imported, ...prev]);
  };

  // Team Member Handlers
  const updateTeam = (updater: (prev: TeamMember[]) => TeamMember[]) => {
    setBundle((prev) => {
      const nextMembers = updater(prev.teamMembers);
      defaultRepository.saveTeamMembers(nextMembers);
      return { ...prev, teamMembers: nextMembers };
    });
  };

  const handleAddMember = (name: string, role: string) => {
    const newMember: TeamMember = {
      id: `tm-${Date.now()}`,
      name,
      role,
      active: true,
    };
    updateTeam((prev) => [...prev, newMember]);
  };

  const handleToggleMemberActive = (id: string) => {
    updateTeam((prev) =>
      prev.map((m) => (m.id === id ? { ...m, active: !m.active } : m))
    );
  };

  const handleDeleteMember = (id: string) => {
    updateTeam((prev) => prev.filter((m) => m.id !== id));
  };

  // Bundle / Seed Handlers
  const handleImportFullBundle = (newBundle: AppDataBundle) => {
    defaultRepository.saveAll(newBundle);
    setBundle(newBundle);
  };

  const handleResetToSeed = () => {
    const fresh = defaultRepository.resetToSeed();
    setBundle(fresh);
  };

  const handleJumpToSchedule = () => {
    if (activeTab === 'overview') {
      scheduleRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else {
      setActiveTab('schedule');
    }
  };

  const handleFilterLogsFromDashboard = (status: LogStatus | 'all') => {
    setExternalLogFilter({ status, nonce: Date.now() });
    logsRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isReadOnly={isReadOnly}
        onToggleReadOnly={handleToggleReadOnly}
        isDarkMode={isDarkMode}
        onToggleDarkMode={handleToggleDarkMode}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        {/* Always show Active Duty Banner on overview, schedule, and logs for immediate clarity */}
        {activeTab !== 'settings' && (
          <ActiveDutyBanner
            shifts={bundle.shifts}
            now={now}
            isReadOnly={isReadOnly}
            onToggleReadOnly={handleToggleReadOnly}
            onCopyDevLink={handleCopyDevLink}
            onJumpToSchedule={handleJumpToSchedule}
          />
        )}

        {activeTab === 'overview' && (
          <>
            <DashboardStats
              shifts={bundle.shifts}
              logs={bundle.logs}
              now={now}
              onFilterLogsByStatus={handleFilterLogsFromDashboard}
            />

            <div ref={scheduleRef}>
              <ShiftSchedule
                shifts={bundle.shifts}
                teamMembers={bundle.teamMembers}
                isReadOnly={isReadOnly}
                onAddShift={handleAddShift}
                onUpdateShift={handleUpdateShift}
                onDeleteShift={handleDeleteShift}
                onBulkAddShifts={handleBulkAddShifts}
                onSwapShifts={handleSwapShifts}
                onImportShifts={handleImportShifts}
                onNotify={notify}
              />
            </div>

            <div ref={logsRef}>
              <TestLogSection
                logs={bundle.logs}
                teamMembers={bundle.teamMembers}
                isReadOnly={isReadOnly}
                externalStatusFilter={externalLogFilter}
                onAddLog={handleAddLog}
                onUpdateLog={handleUpdateLog}
                onDeleteLog={handleDeleteLog}
                onNotify={notify}
              />
            </div>
          </>
        )}

        {activeTab === 'schedule' && (
          <ShiftSchedule
            shifts={bundle.shifts}
            teamMembers={bundle.teamMembers}
            isReadOnly={isReadOnly}
            onAddShift={handleAddShift}
            onUpdateShift={handleUpdateShift}
            onDeleteShift={handleDeleteShift}
            onBulkAddShifts={handleBulkAddShifts}
            onSwapShifts={handleSwapShifts}
            onImportShifts={handleImportShifts}
            onNotify={notify}
          />
        )}

        {activeTab === 'logs' && (
          <TestLogSection
            logs={bundle.logs}
            teamMembers={bundle.teamMembers}
            isReadOnly={isReadOnly}
            onAddLog={handleAddLog}
            onUpdateLog={handleUpdateLog}
            onDeleteLog={handleDeleteLog}
            onNotify={notify}
          />
        )}

        {activeTab === 'settings' && (
          <DataAndTeamPanel
            teamMembers={bundle.teamMembers}
            shifts={bundle.shifts}
            logs={bundle.logs}
            isReadOnly={isReadOnly}
            providerName={defaultRepository.providerName}
            onAddMember={handleAddMember}
            onToggleMemberActive={handleToggleMemberActive}
            onDeleteMember={handleDeleteMember}
            onImportFullBundle={handleImportFullBundle}
            onImportLogs={handleImportLogs}
            onResetToSeed={handleResetToSeed}
            onNotify={notify}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 px-4 sm:px-6 text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span>
            לוח תורניות QA ותמיכה · שמירה אוטומטית פעילה ({defaultRepository.providerName})
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="hover:text-slate-800 hover:underline cursor-pointer"
            >
              ניהול צוות וייצוא גיבוי
            </button>
            <button
              type="button"
              onClick={handleToggleReadOnly}
              className="hover:text-slate-800 hover:underline cursor-pointer"
            >
              {isReadOnly ? 'מעבר למצב עריכה' : 'מעבר לתצוגת פיתוח'}
            </button>
          </div>
        </div>
      </footer>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
