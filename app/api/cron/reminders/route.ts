import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { slotsOnDate } from '@/lib/extra-lectures';
import { getAttendanceData, getDayOfWeekFromISO } from '@/lib/attendance';
import { sql } from '@/lib/db';
import {
  sendPushToUserSubscriptions,
  type StoredPushSubscription,
} from '@/lib/push';
import { getActiveSchedule } from '@/lib/schedule-data';
import { getTodayISTDateISO } from '@/lib/time-slots';

function getISTHour(): number {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    hour12: false,
  }).format(new Date());
  return Number(hourStr) % 24;
}

function resolveWindowKey(istHour: number, forceWindow?: string | null): string | null {
  if (
    forceWindow === 'evening_1' ||
    forceWindow === 'evening_2' ||
    forceWindow === 'night_3'
  ) {
    return forceWindow;
  }
  // Window 1: 4:00 PM – 5:59 PM IST (first reminder in 4-8 PM)
  if (istHour >= 16 && istHour < 18) return 'evening_1';
  // Window 2: 6:00 PM – 7:59 PM IST (second reminder in 4-8 PM)
  if (istHour >= 18 && istHour < 20) return 'evening_2';
  // Window 3: 9:00 PM – 11:59 PM IST (third reminder in 9 PM-12 AM)
  if (istHour >= 21 && istHour <= 23) return 'night_3';
  return null;
}

function verifyCronSecret(req: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;

  const authHeader = req.headers.get('authorization') ?? '';
  const bearer = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const url = new URL(req.url);
  const querySecret = url.searchParams.get('secret') ?? '';
  const provided = bearer || querySecret;
  if (!provided) return false;

  const bufA = Buffer.from(provided, 'utf8');
  const bufB = Buffer.from(secret, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function GET(req: Request) {
  if (!verifyCronSecret(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(req.url);
  const forceWindow = url.searchParams.get('window');
  const istHour = getISTHour();
  const windowKey = resolveWindowKey(istHour, forceWindow);

  if (!windowKey) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: `Outside reminder windows (current IST hour: ${istHour}). Windows: 16-20 IST (2 reminders) and 21-24 IST (1 reminder).`,
    });
  }

  const todayISO = getTodayISTDateISO();
  const dayOfWeek = getDayOfWeekFromISO(todayISO);

  // Fetch all active push subscriptions grouped by user
  const allSubs = (await sql`
    SELECT id, user_id, endpoint, p256dh, auth
    FROM push_subscriptions
  `) as StoredPushSubscription[];

  const subsByUser = new Map<string, StoredPushSubscription[]>();
  for (const sub of allSubs) {
    const arr = subsByUser.get(sub.user_id) ?? [];
    arr.push(sub);
    subsByUser.set(sub.user_id, arr);
  }

  let notificationsSent = 0;
  let usersProcessed = 0;

  for (const [userId, subs] of subsByUser.entries()) {
    usersProcessed++;

    // Enforce max 3 reminders/day & avoid duplicate sends in the same window
    const existingLogs = (await sql`
      SELECT window_key
      FROM push_notification_logs
      WHERE user_id = ${userId} AND reminder_date = ${todayISO}::date
    `) as Array<{ window_key: string }>;

    if (
      existingLogs.length >= 3 ||
      existingLogs.some((l) => l.window_key === windowKey)
    ) {
      continue;
    }

    const { semester, subjects, slots, examPeriods } =
      await getActiveSchedule(userId);
    if (!semester) continue;

    const summary = await getAttendanceData(
      semester,
      subjects,
      slots,
      todayISO,
      examPeriods
    );

    const isNonLectureDay =
      todayISO < semester.start_date || Boolean(semester.end_date && todayISO > semester.end_date) ||
      summary.isTodayHoliday || Boolean(summary.activeExamLabel);

    const todaySlots = slotsOnDate(slots, summary.extraLectures, todayISO, dayOfWeek, semester.working_days);
    const markedTodayCount = todaySlots.filter(
      (s) => summary.todayRecordsMap[s.id] === 'present'
    ).length;
    const pendingCount = isNonLectureDay
      ? 0
      : Math.max(0, todaySlots.length - markedTodayCount);

    const criticalAlerts = summary.notifications.filter(
      (n) => n.alertLevel === 'critical'
    );
    const warningAlerts = summary.notifications.filter(
      (n) => n.alertLevel === 'warning'
    );

    let title = '';
    let body = '';

    if (pendingCount > 0) {
      const timeLabel =
        windowKey === 'night_3'
          ? 'Final reminder before 12 AM IST'
          : 'Attendance reminder';
      title = `${timeLabel}: ${pendingCount} class${pendingCount === 1 ? '' : 'es'} pending`;

      if (criticalAlerts.length > 0) {
        const top = criticalAlerts[0];
        body = `Mark today's attendance! Also ${top.subjectName} (${top.sessionType}) is at ${top.percentage}% (<75%).`;
      } else {
        body = `Don't forget to check off today's ${pendingCount} class${pendingCount === 1 ? '' : 'es'} before midnight IST.`;
      }
    } else if (
      windowKey === 'evening_1' &&
      (criticalAlerts.length > 0 || warningAlerts.length > 0)
    ) {
      const top = criticalAlerts[0] ?? warningAlerts[0];
      title =
        top.alertLevel === 'critical'
          ? `Low Attendance Alert (<75%): ${top.subjectName}`
          : `Attendance Warning (75–79%): ${top.subjectName}`;
      body = `${top.subjectName} (${top.sessionType === 'lab' ? 'Lab' : 'Lecture'}) is at ${top.percentage}% (${top.attended}/${top.conducted}).`;
    } else {
      continue;
    }

    const sent = await sendPushToUserSubscriptions(subs, {
      title,
      body,
      url: '/',
      tag: `bms-${todayISO}-${windowKey}`,
    });

    if (sent > 0) {
      notificationsSent += sent;
      await sql`
        INSERT INTO push_notification_logs (user_id, reminder_date, window_key)
        VALUES (${userId}, ${todayISO}::date, ${windowKey})
        ON CONFLICT (user_id, reminder_date, window_key) DO NOTHING
      `;
    }
  }

  return NextResponse.json({
    ok: true,
    todayISO,
    istHour,
    windowKey,
    usersProcessed,
    notificationsSent,
  });
}
