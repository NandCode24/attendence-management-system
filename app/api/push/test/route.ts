import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/server';
import { sql } from '@/lib/db';
import {
  sendPushToUserSubscriptions,
  type StoredPushSubscription,
} from '@/lib/push';

export async function POST() {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const subs = (await sql`
    SELECT id, user_id, endpoint, p256dh, auth
    FROM push_subscriptions
    WHERE user_id = ${session.user.id}
  `) as StoredPushSubscription[];

  if (subs.length === 0) {
    return NextResponse.json(
      { error: 'No active push subscription found on this account.' },
      { status: 400 }
    );
  }

  const sent = await sendPushToUserSubscriptions(subs, {
    title: 'BMS Notifications Active',
    body: 'You will receive daily attendance reminders (4–8 PM & 9 PM–12 AM IST) and <75% alerts.',
    url: '/',
    tag: 'bms-test',
  });

  if (sent === 0) {
    return NextResponse.json(
      { error: 'Failed to deliver test notification. Check VAPID keys.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, sent });
}
