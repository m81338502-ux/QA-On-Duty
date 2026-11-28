export type ShiftType = 'support' | 'qa' | 'oncall';

export interface Shift {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  type: ShiftType;
  assignees: string[];
  notes?: string;
  updatedAt: string;
}

export type LogStatus =
  | 'testing'
  | 'passed'
  | 'failed'
  | 'waiting_dev'
  | 'resolved';

export interface TestLogEntry {
  id: string;
  title: string;
  details?: string;
  ticketUrl?: string;
  ticketKey?: string;
  tester: string;
  devTeam?: string;
  environment?: string;
  status: LogStatus;
  timestamp: string; // ISO string or YYYY-MM-DDTHH:mm
  updatedAt: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  active: boolean;
}

export type AppTab = 'overview' | 'schedule' | 'logs' | 'settings';

export interface AppDataBundle {
  version: number;
  exportedAt: string;
  teamMembers: TeamMember[];
  shifts: Shift[];
  logs: TestLogEntry[];
}

export interface ShiftStatusConfig {
  label: string;
  shortLabel: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

export const SHIFT_TYPE_META: Record<ShiftType, ShiftStatusConfig> = {
  support: {
    label: 'תמיכה',
    shortLabel: 'תמיכה',
    bgClass: 'bg-blue-50',
    textClass: 'text-blue-700',
    borderClass: 'border-blue-200',
  },
  qa: {
    label: 'בדיקות QA',
    shortLabel: 'בדיקות',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-700',
    borderClass: 'border-emerald-200',
  },
  oncall: {
    label: 'כוננות',
    shortLabel: 'כוננות',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-200',
  },
};

export interface LogStatusMeta {
  label: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

export const LOG_STATUS_META: Record<LogStatus, LogStatusMeta> = {
  testing: {
    label: 'בבדיקה',
    bgClass: 'bg-blue-50',
    textClass: 'text-blue-700',
    borderClass: 'border-blue-200',
  },
  passed: {
    label: 'עבר בהצלחה',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-700',
    borderClass: 'border-emerald-200',
  },
  failed: {
    label: 'נכשל / נמצא באג',
    bgClass: 'bg-red-50',
    textClass: 'text-red-700',
    borderClass: 'border-red-200',
  },
  waiting_dev: {
    label: 'ממתין לפיתוח',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-200',
  },
  resolved: {
    label: 'טופל / סגור',
    bgClass: 'bg-slate-100',
    textClass: 'text-slate-700',
    borderClass: 'border-slate-300',
  },
};
