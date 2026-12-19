import { sendNotification, setVapidDetails } from 'web-push';
import { sql } from '@/lib/db';

export interface StoredPushSubscription {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || 'mailto:admin@bms-attendance.vercel.app';

  if (!publicKey || !privateKey) {
    return false;
  }

  setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

export async function sendPushToUserSubscriptions(
  subscriptions: StoredPushSubscription[],
  payload: PushPayload
): Promise<number> {
  if (!ensureVapidConfigured() || subscriptions.length === 0) {
    return 0;
  }

  let sentCount = 0;
  const body = JSON.stringify(payload);

  for (const sub of subscriptions) {
    try {
      await sendNotification(
        {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        },
        body
      );
      sentCount++;
    } catch (err: unknown) {
      const statusCode =
        typeof err === 'object' && err !== null && 'statusCode' in err
          ? (err as { statusCode?: number }).statusCode
          : undefined;

      // Remove expired or revoked browser push endpoints automatically
      if (statusCode === 404 || statusCode === 410) {
        await sql`
          DELETE FROM push_subscriptions WHERE id = ${sub.id}
        `;
      }
    }
  }

  return sentCount;
}
