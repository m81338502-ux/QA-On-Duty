import { createSeedData } from '../data/seedData';
import {
  AppDataBundle,
  LOG_STATUS_META,
  LogStatus,
  SHIFT_TYPE_META,
  Shift,
  ShiftType,
  TeamMember,
  TestLogEntry,
} from '../types/qa';

/**
 * DataRepository interface
 * -----------------------
 * Clean abstraction layer allowing the UI to work identically with:
 * 1. LocalStorageRepository (default zero-config persistence)
 * 2. Future Firebase Firestore / Google Sheets / REST Backend adapters
 *    by implementing these same methods and optional real-time subscribe().
 */
export interface DataRepository {
  readonly providerName: string;
  loadAll(): AppDataBundle;
  saveShifts(shifts: Shift[]): void;
  saveLogs(logs: TestLogEntry[]): void;
  saveTeamMembers(members: TeamMember[]): void;
  saveAll(bundle: AppDataBundle): void;
  resetToSeed(): AppDataBundle;
  subscribe?(onChange: (bundle: AppDataBundle) => void): () => void;
}

const STORAGE_KEYS = {
  SHIFTS: 'qa_roster_shifts_v1',
  LOGS: 'qa_roster_logs_v1',
  TEAM: 'qa_roster_team_v1',
  INITIALIZED: 'qa_roster_initialized_v1',
};

export class LocalStorageRepository implements DataRepository {
  readonly providerName = 'LocalStorage (מקומי בדפדפן)';

  loadAll(): AppDataBundle {
    try {
      const initialized = localStorage.getItem(STORAGE_KEYS.INITIALIZED);
      if (!initialized) {
        const seed = createSeedData();
        this.saveAll(seed);
        return seed;
      }

      const rawShifts = localStorage.getItem(STORAGE_KEYS.SHIFTS);
      const rawLogs = localStorage.getItem(STORAGE_KEYS.LOGS);
      const rawTeam = localStorage.getItem(STORAGE_KEYS.TEAM);

      const seed = createSeedData();
      const shifts: Shift[] = rawShifts ? JSON.parse(rawShifts) : seed.shifts;
      const logs: TestLogEntry[] = rawLogs ? JSON.parse(rawLogs) : seed.logs;
      const teamMembers: TeamMember[] = rawTeam
        ? JSON.parse(rawTeam)
        : seed.teamMembers;

      return {
        version: 1,
        exportedAt: new Date().toISOString(),
        shifts,
        logs,
        teamMembers,
      };
    } catch {
      return createSeedData();
    }
  }

  saveShifts(shifts: Shift[]): void {
    localStorage.setItem(STORAGE_KEYS.SHIFTS, JSON.stringify(shifts));
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
  }

  saveLogs(logs: TestLogEntry[]): void {
    localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(logs));
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
  }

  saveTeamMembers(members: TeamMember[]): void {
    localStorage.setItem(STORAGE_KEYS.TEAM, JSON.stringify(members));
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
  }

  saveAll(bundle: AppDataBundle): void {
    this.saveShifts(bundle.shifts);
    this.saveLogs(bundle.logs);
    this.saveTeamMembers(bundle.teamMembers);
  }

  resetToSeed(): AppDataBundle {
    const seed = createSeedData();
    this.saveAll(seed);
    return seed;
  }

  subscribe(onChange: (bundle: AppDataBundle) => void): () => void {
    const handler = (event: StorageEvent) => {
      if (
        event.key &&
        Object.values(STORAGE_KEYS).includes(event.key)
      ) {
        onChange(this.loadAll());
      }
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }
}

export const defaultRepository: DataRepository = new LocalStorageRepository();

// ---------- Export / Import Utilities ----------

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export function exportShiftsToCsv(shifts: Shift[]): string {
  const headers = ['תאריך', 'שעת התחלה', 'שעת סיום', 'סוג משמרת', 'תורנים', 'הערות'];
  const rows = [...shifts]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((s) => [
      s.date,
      s.startTime,
      s.endTime,
      SHIFT_TYPE_META[s.type]?.label || s.type,
      s.assignees.join(' | '),
      s.notes || '',
    ]);
  const csvBody = [headers, ...rows]
    .map((row) => row.map((cell) => escapeCsvCell(String(cell))).join(','))
    .join('\n');
  return '\uFEFF' + csvBody;
}

export function exportLogsToCsv(logs: TestLogEntry[]): string {
  const headers = [
    'תאריך ושעה',
    'נושא / מה נבדק',
    'פירוט',
    'מפתח משימה',
    'קישור',
    'בודק',
    'קבוצת פיתוח',
    'סביבה',
    'סטטוס',
  ];
  const rows = [...logs]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .map((l) => [
      l.timestamp.replace('T', ' '),
      l.title,
      l.details || '',
      l.ticketKey || '',
      l.ticketUrl || '',
      l.tester,
      l.devTeam || '',
      l.environment || '',
      LOG_STATUS_META[l.status]?.label || l.status,
    ]);
  const csvBody = [headers, ...rows]
    .map((row) => row.map((cell) => escapeCsvCell(String(cell))).join(','))
    .join('\n');
  return '\uFEFF' + csvBody;
}

export function triggerFileDownload(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function mapShiftLabelToType(raw: string): ShiftType {
  const normalized = raw.trim();
  if (normalized.includes('בדיק') || normalized === 'qa') return 'qa';
  if (normalized.includes('כוננ') || normalized === 'oncall') return 'oncall';
  return 'support';
}

function mapLogLabelToStatus(raw: string): LogStatus {
  const normalized = raw.trim();
  if (normalized.includes('עבר') || normalized === 'passed') return 'passed';
  if (normalized.includes('נכשל') || normalized.includes('באג') || normalized === 'failed')
    return 'failed';
  if (normalized.includes('ממתין') || normalized === 'waiting_dev') return 'waiting_dev';
  if (normalized.includes('טופל') || normalized.includes('סגור') || normalized === 'resolved')
    return 'resolved';
  return 'testing';
}

export function parseImportedCsvShifts(csvText: string): Shift[] {
  const clean = csvText.replace(/^\uFEFF/, '').trim();
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const shifts: Shift[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const date = cols[0];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const startTime = /^\d{2}:\d{2}$/.test(cols[1] || '') ? cols[1] : '09:00';
    const endTime = /^\d{2}:\d{2}$/.test(cols[2] || '') ? cols[2] : '18:00';
    const type = mapShiftLabelToType(cols[3] || 'support');
    const assignees = (cols[4] || '')
      .split(/[|,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (assignees.length === 0) continue;
    shifts.push({
      id: `imp-sh-${Date.now()}-${i}`,
      date,
      startTime,
      endTime,
      type,
      assignees,
      notes: cols[5] || undefined,
      updatedAt: new Date().toISOString(),
    });
  }
  return shifts;
}

export function parseImportedCsvLogs(csvText: string): TestLogEntry[] {
  const clean = csvText.replace(/^\uFEFF/, '').trim();
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const logs: TestLogEntry[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const title = cols[1];
    const tester = cols[5];
    if (!title || !tester) continue;
    logs.push({
      id: `imp-log-${Date.now()}-${i}`,
      timestamp: (cols[0] || new Date().toISOString().slice(0, 16)).replace(' ', 'T'),
      title,
      details: cols[2] || undefined,
      ticketKey: cols[3] || undefined,
      ticketUrl: cols[4] || undefined,
      tester,
      devTeam: cols[6] || undefined,
      environment: cols[7] || undefined,
      status: mapLogLabelToStatus(cols[8] || 'testing'),
      updatedAt: new Date().toISOString(),
    });
  }
  return logs;
}
