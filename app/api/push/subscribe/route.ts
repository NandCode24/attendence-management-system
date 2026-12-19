import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/server';
import { sql } from '@/lib/db';

export async function GET() {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rows = (await sql`
    SELECT count(*)::int AS cnt
    FROM push_subscriptions
    WHERE user_id = ${session.user.id}
  `) as Array<{ cnt: number }>;

  return NextResponse.json({
    subscribed: (rows[0]?.cnt ?? 0) > 0,
  });
}

export async function POST(req: Request) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: {
    endpoint?: string;
    keys?: { p256dh?: string; auth?: string };
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const endpoint = body.endpoint?.trim() ?? '';
  const p256dh = body.keys?.p256dh?.trim() ?? '';
  const authKey = body.keys?.auth?.trim() ?? '';

  if (!endpoint || !p256dh || !authKey || !endpoint.startsWith('https://')) {
    return NextResponse.json(
      { error: 'Invalid push subscription payload.' },
      { status: 400 }
    );
  }

  await sql`
    INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
    VALUES (${session.user.id}, ${endpoint}, ${p256dh}, ${authKey})
    ON CONFLICT (endpoint) DO UPDATE SET
      user_id = EXCLUDED.user_id,
      p256dh = EXCLUDED.p256dh,
      auth = EXCLUDED.auth,
      updated_at = now()
  `;

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let endpoint = '';
  try {
    const body = (await req.json()) as { endpoint?: string };
    endpoint = body.endpoint?.trim() ?? '';
  } catch {
    // Allow deleting all subscriptions for this user when no body is passed
  }

  if (endpoint) {
    await sql`
      DELETE FROM push_subscriptions
      WHERE user_id = ${session.user.id} AND endpoint = ${endpoint}
    `;
  } else {
    await sql`
      DELETE FROM push_subscriptions
      WHERE user_id = ${session.user.id}
    `;
  }

  return NextResponse.json({ ok: true });
}
