import {
  Database,
  Download,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { ChangeEvent, useRef, useState } from 'react';
import {
  exportLogsToCsv,
  exportShiftsToCsv,
  parseImportedCsvLogs,
  triggerFileDownload,
} from '../services/storageAdapter';
import {
  AppDataBundle,
  Shift,
  TeamMember,
  TestLogEntry,
} from '../types/qa';
import { toDateKey } from '../utils/dateUtils';
import { ConfirmModal } from './ConfirmModal';

interface DataAndTeamPanelProps {
  teamMembers: TeamMember[];
  shifts: Shift[];
  logs: TestLogEntry[];
  isReadOnly: boolean;
  providerName: string;
  onAddMember: (name: string, role: string) => void;
  onToggleMemberActive: (id: string) => void;
  onDeleteMember: (id: string) => void;
  onImportFullBundle: (bundle: AppDataBundle) => void;
  onImportLogs: (logs: TestLogEntry[]) => void;
  onResetToSeed: () => void;
  onNotify: (text: string, variant?: 'success' | 'error' | 'info') => void;
}

export function DataAndTeamPanel({
  teamMembers,
  shifts,
  logs,
  isReadOnly,
  providerName,
  onAddMember,
  onToggleMemberActive,
  onDeleteMember,
  onImportFullBundle,
  onImportLogs,
  onResetToSeed,
  onNotify,
}: DataAndTeamPanelProps) {
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState('בודק/ת תוכנה QA');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const jsonBackupInputRef = useRef<HTMLInputElement>(null);
  const csvLogsInputRef = useRef<HTMLInputElement>(null);

  const handleAddMemberSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberName.trim()) {
      onNotify('יש להזין שם חבר צוות.', 'error');
      return;
    }
    onAddMember(memberName.trim(), memberRole.trim() || 'חבר צוות QA');
    setMemberName('');
    onNotify('חבר הצוות נוסף בהצלחה.', 'success');
  };

  const handleExportFullJson = () => {
    const bundle: AppDataBundle = {
      version: 1,
      exportedAt: new Date().toISOString(),
      teamMembers,
      shifts,
      logs,
    };
    triggerFileDownload(
      JSON.stringify(bundle, null, 2),
      `qa-roster-backup-${toDateKey(new Date())}.json`,
      'application/json'
    );
    onNotify('קובץ הגיבוי המלא (JSON) הורד למחשב.', 'success');
  };

  const handleImportJsonBackup = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!Array.isArray(parsed?.shifts) || !Array.isArray(parsed?.logs)) {
          onNotify('קובץ ה-JSON אינו בפורמט גיבוי תקין של המערכת.', 'error');
          return;
        }
        onImportFullBundle({
          version: parsed.version || 1,
          exportedAt: parsed.exportedAt || new Date().toISOString(),
          teamMembers: Array.isArray(parsed.teamMembers)
            ? parsed.teamMembers
            : teamMembers,
          shifts: parsed.shifts,
          logs: parsed.logs,
        });
        onNotify('הנתונים שוחזרו מהגיבוי בהצלחה.', 'success');
      } catch {
        onNotify('שגיאה בקריאת קובץ ה-JSON.', 'error');
      } finally {
        if (jsonBackupInputRef.current) jsonBackupInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleImportCsvLogs = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = parseImportedCsvLogs(String(reader.result || ''));
        if (imported.length === 0) {
          onNotify('לא נמצאו רשומות בדיקה תקינות בקובץ ה-CSV.', 'error');
          return;
        }
        onImportLogs(imported);
        onNotify(`יובאו ${imported.length} רשומות ליומן הבדיקות.`, 'success');
      } catch {
        onNotify('שגיאה בקריאת קובץ ה-CSV.', 'error');
      } finally {
        if (csvLogsInputRef.current) csvLogsInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Team Members Management (7 cols) */}
      <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
          <Users className="h-5 w-5 text-blue-600" />
          <div>
            <h2 className="text-base font-bold text-slate-900">
              חברי צוות QA ותמיכה
            </h2>
            <p className="text-xs text-slate-500">
              רשימת התורנים והבודקים הזמינים בבחירה מהירה ובמחולל הסבבים.
            </p>
          </div>
        </div>

        {!isReadOnly && (
          <form
            onSubmit={handleAddMemberSubmit}
            className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 rounded-lg bg-slate-50 p-3.5"
          >
            <div className="sm:col-span-5">
              <input
                type="text"
                required
                placeholder="שם מלא (לדוגמה: רון לוי)"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-5">
              <input
                type="text"
                placeholder="תפקיד (לדוגמה: בודק/ת אוטומציה)"
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
                <span>הוסף</span>
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 divide-y divide-slate-100">
          {teamMembers.map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between gap-3 py-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-sm font-semibold ${
                      member.active ? 'text-slate-900' : 'text-slate-400 line-through'
                    }`}
                  >
                    {member.name}
                  </span>
                  {!member.active && (
                    <span className="text-xs text-slate-400">(לא בסבב)</span>
                  )}
                </div>
                <div className="text-xs text-slate-500">{member.role}</div>
              </div>

              {!isReadOnly && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleMemberActive(member.id)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                      member.active
                        ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    {member.active ? 'השהה מסבב' : 'החזר לסבב'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMember(member.id)}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    aria-label={`הסר את ${member.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Data Backup, Import/Export & Sync Architecture (5 cols) */}
      <section className="lg:col-span-5 space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
            <Database className="h-5 w-5 text-blue-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                גיבוי, ייצוא ושחזור נתונים
              </h2>
              <p className="text-xs text-slate-500">
                מקור שמירה פעיל: {providerName}
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleExportFullJson}
              className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-4 w-4 text-blue-600" />
              <span>גיבוי מלא (JSON)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerFileDownload(
                  exportShiftsToCsv(shifts),
                  `qa-shifts-${toDateKey(new Date())}.csv`,
                  'text/csv;charset=utf-8;'
                );
                onNotify('לוח המשמרות יוצא ל-CSV.', 'success');
              }}
              className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-4 w-4 text-slate-600" />
              <span>ייצוא משמרות (CSV)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerFileDownload(
                  exportLogsToCsv(logs),
                  `qa-logs-${toDateKey(new Date())}.csv`,
                  'text/csv;charset=utf-8;'
                );
                onNotify('יומן הבדיקות יוצא ל-CSV.', 'success');
              }}
              className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-4 w-4 text-slate-600" />
              <span>ייצוא יומן (CSV)</span>
            </button>

            {!isReadOnly && (
              <>
                <input
                  ref={jsonBackupInputRef}
                  type="file"
                  accept=".json"
                  onChange={handleImportJsonBackup}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => jsonBackupInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Upload className="h-4 w-4 text-blue-600" />
                  <span>שחזור מגיבוי JSON</span>
                </button>

                <input
                  ref={csvLogsInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleImportCsvLogs}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => csvLogsInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Plus className="h-4 w-4 text-slate-600" />
                  <span>ייבוא רשומות (CSV)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(true)}
                  className="flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50/50 px-3.5 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>אפס לנתוני דוגמה</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Backend-Ready Architecture Summary */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">
            חיבור עתידי לשרת משותף בזמן אמת
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            כל פעולות השמירה והטעינה במערכת עוברות דרך ממשק{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
              DataRepository
            </code>{' '}
            ייעודי. כדי לשתף את הלוח בזמן אמת מול כל צוותי הפיתוח, ניתן לחבר
            מתאם (Adapter) ל-Firebase Firestore, ל-Google Sheets או לשרת REST
            פנימי מבלי לשנות את רכיבי הממשק.
          </p>
          <div className="mt-3 rounded-lg bg-slate-900 p-3 text-left" dir="ltr">
            <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-slate-200">
{`// src/services/storageAdapter.ts
export interface DataRepository {
  loadAll(): AppDataBundle;
  saveShifts(shifts: Shift[]): void;
  saveLogs(logs: TestLogEntry[]): void;
  saveTeamMembers(members: TeamMember[]): void;
  subscribe?(cb: (b: AppDataBundle) => void): () => void;
}`}
            </pre>
          </div>
        </div>
      </section>

      <ConfirmModal
        isOpen={confirmResetOpen}
        title="איפוס לנתוני הדוגמה"
        description="פעולה זו תחליף את המשמרות, יומן הבדיקות וחברי הצוות בנתוני ההדגמה הראשוניים בעברית. מומלץ לייצא גיבוי JSON לפני האיפוס."
        confirmLabel="אפס נתונים"
        onConfirm={() => {
          onResetToSeed();
          setConfirmResetOpen(false);
          onNotify('המערכת אופסה לנתוני הדוגמה בהצלחה.', 'info');
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}
