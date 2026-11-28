import { AppDataBundle, Shift, TeamMember, TestLogEntry } from '../types/qa';
import { addDays, toDateKey } from '../utils/dateUtils';

export function createSeedData(anchorNow: Date = new Date()): AppDataBundle {
  const teamMembers: TeamMember[] = [
    { id: 'tm-1', name: 'נועה לוי', role: 'ראש צוות QA', active: true },
    { id: 'tm-2', name: 'איתי כהן', role: 'בודק תוכנה בכיר', active: true },
    { id: 'tm-3', name: 'דנה מזרחי', role: 'מהנדסת בדיקות ואוטומציה', active: true },
    { id: 'tm-4', name: 'יובל שפירא', role: 'תמיכה טכנית ובדיקות', active: true },
    { id: 'tm-5', name: 'תמר אברהם', role: 'בודקת תוכנה QA', active: true },
    { id: 'tm-6', name: 'עומר ברק', role: 'תמיכת פרודקשן ו-QA', active: true },
  ];

  const today = new Date(
    anchorNow.getFullYear(),
    anchorNow.getMonth(),
    anchorNow.getDate()
  );

  const shifts: Shift[] = [];
  let shiftCounter = 1;

  // Determine current hour to ensure an active shift right now regardless of load time
  const currentHour = anchorNow.getHours();
  const isEvening = currentHour >= 17 || currentHour < 8;

  // Populate 21 days around today (-5 to +15 days) for rich weekly and monthly views
  for (let offset = -5; offset <= 15; offset++) {
    const dayDate = addDays(today, offset);
    const dayOfWeek = dayDate.getDay(); // 0=Sun ... 6=Sat
    const dateKey = toDateKey(dayDate);
    const memberIdx = (offset + 12) % teamMembers.length;
    const qaIdx = (offset + 14) % teamMembers.length;
    const eveningIdx = (offset + 15) % teamMembers.length;

    if (dayOfWeek === 5 || dayOfWeek === 6) {
      // Weekend on-call shift
      shifts.push({
        id: `sh-${shiftCounter++}`,
        date: dateKey,
        startTime: '00:00',
        endTime: '23:59',
        type: 'oncall',
        assignees: [teamMembers[memberIdx].name],
        notes:
          dayOfWeek === 5
            ? 'כוננות סופ״ש — זמינות לתקלות דחופות בפרודקשן'
            : 'כוננות שבת — מעקב התראות קריטיות',
        updatedAt: anchorNow.toISOString(),
      });
    } else {
      // Weekday Support morning shift
      shifts.push({
        id: `sh-${shiftCounter++}`,
        date: dateKey,
        startTime: '08:30',
        endTime: '17:30',
        type: 'support',
        assignees: [teamMembers[memberIdx].name],
        notes:
          offset === 0
            ? 'מענה לפניות פיתוח, אימות תיקונים דחופים וניטור סלאק'
            : undefined,
        updatedAt: anchorNow.toISOString(),
      });

      // Weekday QA shift
      shifts.push({
        id: `sh-${shiftCounter++}`,
        date: dateKey,
        startTime: '09:00',
        endTime: '18:00',
        type: 'qa',
        assignees: [
          teamMembers[qaIdx].name,
          ...(offset % 3 === 0 ? [teamMembers[(qaIdx + 1) % teamMembers.length].name] : []),
        ],
        notes:
          offset === 0
            ? 'בדיקות רגרסיה לגרסת 2.14 והרצת בדיקות אינטגרציה'
            : offset === 1
            ? 'בדיקות טרום-שחרור מול צוות Checkout'
            : undefined,
        updatedAt: anchorNow.toISOString(),
      });

      // If today is opened during evening/night OR on selected days, include an evening support/on-call shift so "active now" is always populated
      if ((offset === 0 && isEvening) || offset === 1 || offset === 3) {
        shifts.push({
          id: `sh-${shiftCounter++}`,
          date: dateKey,
          startTime: offset === 0 && currentHour < 8 ? '00:00' : '17:30',
          endTime: offset === 0 && currentHour < 8 ? '08:30' : '23:59',
          type: 'oncall',
          assignees: [teamMembers[eveningIdx].name],
          notes: 'תורנות ערב — ליווי דיפלוימנט ובדיקות סניטי לאחר שחרור',
          updatedAt: anchorNow.toISOString(),
        });
      }
    }
  }

  const formatOffsetISO = (daysOffset: number, hours: number, minutes: number) => {
    const d = addDays(today, daysOffset);
    d.setHours(hours, minutes, 0, 0);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${day}T${hh}:${mm}`;
  };

  const logs: TestLogEntry[] = [
    {
      id: 'log-1',
      title: 'בדיקת תהליך תשלום באשראי וביט לאחר עדכון שער הסליקה',
      details: 'נבדקו עסקאות מוצלחות, ביטול עסקה, ותשלומים עם כרטיסי דביט בסביבת Staging.',
      ticketKey: 'PAY-418',
      ticketUrl: 'https://jira.example.com/browse/PAY-418',
      tester: 'נועה לוי',
      devTeam: 'צוות תשלומים',
      environment: 'Staging',
      status: 'passed',
      timestamp: formatOffsetISO(0, 14, 20),
      updatedAt: anchorNow.toISOString(),
    },
    {
      id: 'log-2',
      title: 'שגיאת 500 ביצוא דוח אקסל בעברית עם תווים מיוחדים',
      details: 'כאשר שם הלקוח מכיל גרשיים או לוכסן, שרת הדוחות מחזיר שגיאת קידוד. נפתח באג דחוף עם לוגים.',
      ticketKey: 'CORE-902',
      ticketUrl: 'https://jira.example.com/browse/CORE-902',
      tester: 'איתי כהן',
      devTeam: 'צוות Core API',
      environment: 'QA-2',
      status: 'failed',
      timestamp: formatOffsetISO(0, 12, 45),
      updatedAt: anchorNow.toISOString(),
    },
    {
      id: 'log-3',
      title: 'בדיקת התחברות דו-שלבית (OTP) במובייל iOS ו-Android',
      details: 'בהרצה פעילה כרגע מול בילד 4.8.2; בדיקת זמני פקיעת קוד ואימות מחדש.',
      ticketKey: 'MOB-274',
      ticketUrl: 'https://jira.example.com/browse/MOB-274',
      tester: 'דנה מזרחי',
      devTeam: 'צוות Mobile',
      environment: 'Pre-Prod',
      status: 'testing',
      timestamp: formatOffsetISO(0, 16, 10),
      updatedAt: anchorNow.toISOString(),
    },
    {
      id: 'log-4',
      title: 'פניית תמיכה: אי-סנכרון הרשאות משתמש לאחר שינוי תפקיד באדמין',
      details: 'נשלח תיקון Cache Invalidation ע״י הפיתוח; ממתין לאישור עלייה לסביבת הבדיקות לאימות חוזר.',
      ticketKey: 'AUTH-155',
      ticketUrl: 'https://jira.example.com/browse/AUTH-155',
      tester: 'יובל שפירא',
      devTeam: 'צוות אבטחה והרשאות',
      environment: 'Staging',
      status: 'waiting_dev',
      timestamp: formatOffsetISO(-1, 17, 30),
      updatedAt: anchorNow.toISOString(),
    },
    {
      id: 'log-5',
      title: 'אימות תיקון באג הצגת התראות בזמן אמת בלוח הבקרה',
      details: 'אומת מחדש ב-Production אחרי Hotfix. כל ההתראות מתקבלות תוך פחות משנייה ללא כפילויות.',
      ticketKey: 'DASH-631',
      ticketUrl: 'https://jira.example.com/browse/DASH-631',
      tester: 'תמר אברהם',
      devTeam: 'צוות Frontend',
      environment: 'Production',
      status: 'resolved',
      timestamp: formatOffsetISO(-1, 11, 15),
      updatedAt: anchorNow.toISOString(),
    },
    {
      id: 'log-6',
      title: 'בדיקות עומס וזמני תגובה לנקודת קצה החיפוש הגלובלי',
      details: 'הרצת 500 בקשות מקביליות עברה עם ממוצע 140ms וללא נפילות.',
      ticketKey: 'SRCH-089',
      ticketUrl: 'https://jira.example.com/browse/SRCH-089',
      tester: 'עומר ברק',
      devTeam: 'צוות Data & Search',
      environment: 'Pre-Prod',
      status: 'passed',
      timestamp: formatOffsetISO(-2, 15, 0),
      updatedAt: anchorNow.toISOString(),
    },
    {
      id: 'log-7',
      title: 'בעיית תצוגת RTL בטבלאות סיכום בדפדפן Safari',
      details: 'עמודת הפעולות גולשת שמאלה במסכים צרים (1280px). תועד צילום מסך ונשלח לצוות העיצוב והפיתוח.',
      ticketKey: 'UI-312',
      ticketUrl: 'https://jira.example.com/browse/UI-312',
      tester: 'נועה לוי',
      devTeam: 'צוות Frontend',
      environment: 'QA-1',
      status: 'failed',
      timestamp: formatOffsetISO(-2, 10, 5),
      updatedAt: anchorNow.toISOString(),
    },
    {
      id: 'log-8',
      title: 'אימות מיילים אוטומטיים בעברית עם קבצי PDF מצורפים',
      details: 'נבדק ב-Gmail וב-Outlook Desktop — הקידוד והיישור לימין תקינים.',
      ticketKey: 'NOTIF-204',
      ticketUrl: 'https://jira.example.com/browse/NOTIF-204',
      tester: 'תמר אברהם',
      devTeam: 'צוות אינטגרציות',
      environment: 'Staging',
      status: 'resolved',
      timestamp: formatOffsetISO(-3, 13, 50),
      updatedAt: anchorNow.toISOString(),
    },
  ];

  return {
    version: 1,
    exportedAt: anchorNow.toISOString(),
    teamMembers,
    shifts,
    logs,
  };
}
