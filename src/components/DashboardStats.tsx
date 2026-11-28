import { BarChart3, PieChart as PieChartIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  LOG_STATUS_META,
  LogStatus,
  SHIFT_TYPE_META,
  Shift,
  ShiftType,
  TestLogEntry,
} from '../types/qa';
import { formatShortDate, getWeeklyShiftStats } from '../utils/dateUtils';

interface DashboardStatsProps {
  shifts: Shift[];
  logs: TestLogEntry[];
  now: Date;
  onFilterLogsByStatus?: (status: LogStatus | 'all') => void;
}

const STATUS_CHART_COLORS: Record<LogStatus, string> = {
  passed: '#16A34A',
  failed: '#DC2626',
  testing: '#2563EB',
  waiting_dev: '#D97706',
  resolved: '#64748B',
};

const ORDERED_STATUSES: LogStatus[] = [
  'passed',
  'failed',
  'testing',
  'waiting_dev',
  'resolved',
];

export function DashboardStats({
  shifts,
  logs,
  now,
  onFilterLogsByStatus,
}: DashboardStatsProps) {
  const [hoveredStatus, setHoveredStatus] = useState<LogStatus | null>(null);

  const weeklyStats = useMemo(
    () => getWeeklyShiftStats(shifts, now),
    [shifts, now]
  );

  const logMetrics = useMemo(() => {
    const counts: Record<LogStatus, number> = {
      passed: 0,
      failed: 0,
      testing: 0,
      waiting_dev: 0,
      resolved: 0,
    };

    let thisWeekCount = 0;

    for (const entry of logs) {
      counts[entry.status] = (counts[entry.status] || 0) + 1;
      const entryDate = entry.timestamp.slice(0, 10);
      if (
        entryDate >= weeklyStats.weekStartKey &&
        entryDate <= weeklyStats.weekEndKey
      ) {
        thisWeekCount += 1;
      }
    }

    const total = logs.length;
    const passedTotal = counts.passed;
    const failedTotal = counts.failed;
    const decidedTotal = passedTotal + failedTotal + counts.resolved;
    const passRate =
      passedTotal + failedTotal > 0
        ? Math.round((passedTotal / (passedTotal + failedTotal)) * 100)
        : null;
    const openIssues = counts.testing + counts.failed + counts.waiting_dev;

    return {
      counts,
      total,
      thisWeekCount,
      passedTotal,
      failedTotal,
      decidedTotal,
      passRate,
      openIssues,
    };
  }, [logs, weeklyStats.weekStartKey, weeklyStats.weekEndKey]);

  // Build SVG Donut chart segments
  const pieSegments = useMemo(() => {
    const total = logMetrics.total;
    if (total === 0) return [];

    const radius = 64;
    const circumference = 2 * Math.PI * radius;
    let cumulativeFraction = 0;

    return ORDERED_STATUSES.map((status) => {
      const count = logMetrics.counts[status];
      const fraction = count / total;
      const dashLength = fraction * circumference;
      const dashOffset = -cumulativeFraction * circumference;
      cumulativeFraction += fraction;

      return {
        status,
        count,
        percent: Math.round(fraction * 100),
        color: STATUS_CHART_COLORS[status],
        dashArray: `${dashLength} ${circumference}`,
        dashOffset,
      };
    }).filter((seg) => seg.count > 0);
  }, [logMetrics]);

  const hoveredSegment = hoveredStatus
    ? pieSegments.find((s) => s.status === hoveredStatus) || null
    : null;

  const passedVsFailedTotal = logMetrics.passedTotal + logMetrics.failedTotal;
  const passedBarPercent =
    passedVsFailedTotal > 0
      ? Math.round((logMetrics.passedTotal / passedVsFailedTotal) * 100)
      : 0;
  const failedBarPercent =
    passedVsFailedTotal > 0 ? 100 - passedBarPercent : 0;

  return (
    <section
      aria-label="לוח מחוונים ונתונים סטטיסטיים"
      className="rounded-xl border border-slate-200 bg-white shadow-xs"
    >
      {/* Section Header */}
      <div className="flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-blue-600 shrink-0" />
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            לוח מחוונים וסטטיסטיקה
          </h2>
        </div>
        <span className="text-xs text-slate-500 tabular-nums">
          סיכום שבועי ({formatShortDate(weeklyStats.weekStartKey)} –{' '}
          {formatShortDate(weeklyStats.weekEndKey)}) ומצב יומן הבדיקות
        </span>
      </div>

      {/* Top 4 KPI Summary Cells */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-100 border-b border-slate-100">
        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            משמרות שבוצעו השבוע
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">
              {weeklyStats.completed}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              מתוך {weeklyStats.total} השבוע
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {weeklyStats.active > 0
              ? `${weeklyStats.active} פעילות כרגע · `
              : ''}
            {weeklyStats.upcoming} מתוכננות בהמשך
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            בדיקות ופניות ביומן
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">
              {logMetrics.total}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              ({logMetrics.thisWeekCount} השבוע)
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {logMetrics.counts.testing} בבדיקה כעת
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            יחס מעבר (עבר מול נכשל)
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-700 tabular-nums">
              {logMetrics.passRate !== null ? `${logMetrics.passRate}%` : '—'}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {logMetrics.passedTotal} עברו / {logMetrics.failedTotal} נכשלו
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            +{logMetrics.counts.resolved} טופלו ונסגרו
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            רשומות פתוחות לטיפול
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`text-2xl font-bold tabular-nums ${
                logMetrics.counts.failed > 0
                  ? 'text-red-600'
                  : 'text-slate-900'
              }`}
            >
              {logMetrics.openIssues}
            </span>
            <span className="text-xs text-slate-500">דורשות מעקב</span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {logMetrics.counts.failed} באגים · {logMetrics.counts.waiting_dev}{' '}
            ממתינים לפיתוח
          </div>
        </div>
      </div>

      {/* Main Charts & Breakdown Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-100">
        {/* Left / Right (RTL): Test Log Status Pie Chart (7 cols) */}
        <div className="lg:col-span-7 p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PieChartIcon className="h-4 w-4 text-slate-500" />
              <h3 className="text-sm font-bold text-slate-900">
                חלוקת סטטוסים ביומן הבדיקות
              </h3>
            </div>
            {onFilterLogsByStatus && (
              <span className="text-xs text-slate-400">
                לחץ על סטטוס לסינון היומן
              </span>
            )}
          </div>

          {logMetrics.total > 0 ? (
            <div className="flex flex-col sm:flex-row items-center gap-6">
              {/* SVG Donut Chart */}
              <div className="relative h-44 w-44 shrink-0">
                <svg
                  viewBox="0 0 160 160"
                  className="h-full w-full -rotate-90"
                  role="img"
                  aria-label="גרף עוגה של חלוקת סטטוסים ביומן הבדיקות"
                >
                  <circle
                    cx="80"
                    cy="80"
                    r="64"
                    fill="none"
                    stroke="#F1F5F9"
                    strokeWidth="22"
                  />
                  {pieSegments.map((seg) => {
                    const isHovered = hoveredStatus === seg.status;
                    return (
                      <circle
                        key={seg.status}
                        cx="80"
                        cy="80"
                        r="64"
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={isHovered ? 26 : 22}
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                        className="transition-all duration-150 cursor-pointer"
                        style={{
                          opacity:
                            hoveredStatus && !isHovered ? 0.45 : 1,
                        }}
                        onMouseEnter={() => setHoveredStatus(seg.status)}
                        onMouseLeave={() => setHoveredStatus(null)}
                        onClick={() => onFilterLogsByStatus?.(seg.status)}
                      />
                    );
                  })}
                </svg>

                {/* Center Metric */}
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                  <span className="text-2xl font-bold text-slate-900 tabular-nums">
                    {hoveredSegment
                      ? `${hoveredSegment.percent}%`
                      : logMetrics.total}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 leading-tight">
                    {hoveredSegment
                      ? LOG_STATUS_META[hoveredSegment.status].label
                      : 'סה״כ רשומות'}
                  </span>
                </div>
              </div>

              {/* Legend & Passed vs Failed Quick Comparison */}
              <div className="w-full flex-1 space-y-3">
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-slate-50/40">
                  {ORDERED_STATUSES.map((status) => {
                    const meta = LOG_STATUS_META[status];
                    const count = logMetrics.counts[status];
                    const pct =
                      logMetrics.total > 0
                        ? Math.round((count / logMetrics.total) * 100)
                        : 0;
                    const isHovered = hoveredStatus === status;

                    return (
                      <button
                        key={status}
                        type="button"
                        onMouseEnter={() => setHoveredStatus(status)}
                        onMouseLeave={() => setHoveredStatus(null)}
                        onClick={() => onFilterLogsByStatus?.(status)}
                        className={`flex w-full items-center justify-between px-3 py-2 text-xs transition-colors cursor-pointer ${
                          isHovered ? 'bg-slate-100' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-xs shrink-0"
                            style={{
                              backgroundColor: STATUS_CHART_COLORS[status],
                            }}
                            aria-hidden="true"
                          />
                          <span className="font-medium text-slate-800">
                            {meta.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 font-mono tabular-nums">
                          <span className="font-semibold text-slate-900">
                            {count}
                          </span>
                          <span className="w-9 text-left text-slate-500">
                            {pct}%
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Passed vs Failed Split Bar */}
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      עבר בהצלחה מול נכשל
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      {logMetrics.passedTotal} עברו · {logMetrics.failedTotal}{' '}
                      נכשלו
                    </span>
                  </div>
                  {passedVsFailedTotal > 0 ? (
                    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="bg-emerald-600 transition-all duration-200"
                        style={{ width: `${passedBarPercent}%` }}
                        title={`עבר בהצלחה: ${passedBarPercent}%`}
                      />
                      <div
                        className="bg-red-600 transition-all duration-200"
                        style={{ width: `${failedBarPercent}%` }}
                        title={`נכשל / נמצא באג: ${failedBarPercent}%`}
                      />
                    </div>
                  ) : (
                    <div className="h-2.5 w-full rounded-full bg-slate-100" />
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-500">
              עדיין אין רשומות ביומן הבדיקות להצגת התפלגות.
            </div>
          )}
        </div>

        {/* Weekly Shift Breakdown by Type & Assignee (5 cols) */}
        <div className="lg:col-span-5 p-5 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              משמרות השבוע לפי סוג (בוצעו / מתוכננות)
            </h3>

            <div className="space-y-3">
              {(['support', 'qa', 'oncall'] as ShiftType[]).map((type) => {
                const meta = SHIFT_TYPE_META[type];
                const stat = weeklyStats.byType[type];
                const pct =
                  stat.total > 0
                    ? Math.round((stat.completed / stat.total) * 100)
                    : 0;
                const barColor =
                  type === 'support'
                    ? 'bg-blue-600'
                    : type === 'qa'
                    ? 'bg-emerald-600'
                    : 'bg-amber-500';

                return (
                  <div key={type}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">
                        {meta.label}
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {stat.completed} / {stat.total} בוצעו
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
              חלוקת משמרות השבוע לפי תורן
            </h3>
            {weeklyStats.byAssignee.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {weeklyStats.byAssignee.slice(0, 6).map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-1.5 text-xs"
                  >
                    <span className="truncate font-medium text-slate-800">
                      {item.name}
                    </span>
                    <span className="font-mono font-semibold text-slate-700 tabular-nums shrink-0 mr-2">
                      {item.count}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                לא שובצו משמרות לשבוע הנוכחי.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
