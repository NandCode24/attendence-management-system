'use client';

import { useEffect, useState } from 'react';
import { ButtonSpinner } from '@/components/Loader';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushNotificationToggle({
  compact = false,
}: {
  compact?: boolean;
}) {
  const [supported, setSupported] = useState(true);
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function init() {
      const isPushSupported =
        typeof window !== 'undefined' &&
        'serviceWorker' in navigator &&
        'PushManager' in window &&
        'Notification' in window;

      if (!isPushSupported) {
        if (active) {
          setSupported(false);
          setLoading(false);
        }
        return;
      }

      try {
        const res = await fetch('/api/push/subscribe');
        const data = res.ok
          ? ((await res.json()) as { subscribed?: boolean })
          : { subscribed: false };
        if (active) {
          setSubscribed(Boolean(data.subscribed));
        }
      } catch {
        // ignore
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void init();
    return () => {
      active = false;
    };
  }, []);

  async function handleEnable() {
    setMessage(null);
    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
    if (!vapidPublicKey) {
      setMessage('Push notifications are not configured on the server yet.');
      return;
    }

    setActionLoading(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setMessage(
          'Notification permission was blocked. Allow notifications in browser settings.'
        );
        return;
      }

      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      const existing = await registration.pushManager.getSubscription();
      const sub =
        existing ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
        }));

      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub.toJSON()),
      });

      if (!res.ok) {
        setMessage('Failed to save notification subscription.');
        return;
      }

      setSubscribed(true);
      setMessage('Browser reminders enabled! (3 daily reminders + <75% alerts)');
    } catch {
      setMessage('Could not enable notifications on this browser.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDisable() {
    setMessage(null);
    setActionLoading(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration('/sw.js');
      const existing = await registration?.pushManager.getSubscription();
      const endpoint = existing?.endpoint;
      if (existing) {
        await existing.unsubscribe();
      }
      await fetch('/api/push/subscribe', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint }),
      });
      setSubscribed(false);
      setMessage('Browser reminders turned off.');
    } catch {
      setMessage('Could not disable notifications.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleTest() {
    setMessage(null);
    setActionLoading(true);
    try {
      const res = await fetch('/api/push/test', { method: 'POST' });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMessage(data.error ?? 'Failed to send test notification.');
      } else {
        setMessage('Test notification sent! Check your device notifications.');
      }
    } catch {
      setMessage('Failed to send test notification.');
    } finally {
      setActionLoading(false);
    }
  }

  if (compact) {
    if (loading || !supported || subscribed || dismissed) {
      return null;
    }
    return (
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border-l-4 border-l-[#2563EB] px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-slate-900 dark:text-zinc-100">
            Get 3 daily attendance reminders &amp; &lt;75% alerts
          </p>
          <p className="text-[11px] text-slate-600 dark:text-zinc-400">
            Receive browser notifications between 4–8 PM and 9 PM–12 AM IST.
          </p>
          {message && (
            <p className="mt-1 text-[11px] font-medium text-[#2563EB] dark:text-[#60EFFF]">
              {message}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={actionLoading}
            onClick={handleEnable}
            className="btn-corporate flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold shadow-xs disabled:opacity-60"
          >
            {actionLoading && <ButtonSpinner />}
            Enable
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            Later
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="border-t border-slate-200/70 pt-6 dark:border-zinc-800">
      <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
        Browser Push Notifications
      </h2>
      <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">
        Receive up to 3 daily reminders to mark attendance (4–8 PM &amp; 9 PM–12
        AM IST) plus instant low-attendance (&lt;75%) alerts.
      </p>

      {!supported ? (
        <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
          Browser push notifications require Chrome/Edge/Firefox, or on iPhone
          tap <strong>Share → Add to Home Screen</strong> first.
        </p>
      ) : loading ? (
        <p className="mt-3 text-xs text-slate-500">Checking status...</p>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          {!subscribed ? (
            <button
              type="button"
              disabled={actionLoading}
              onClick={handleEnable}
              className="btn-corporate flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold shadow-sm transition disabled:opacity-60"
            >
              {actionLoading && <ButtonSpinner />}
              Enable Browser Reminders
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleTest}
                className="badge-present flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold shadow-xs transition hover:brightness-105 disabled:opacity-60"
              >
                {actionLoading && <ButtonSpinner />}
                Send Test Notification
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleDisable}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
              >
                Turn Off
              </button>
            </>
          )}
        </div>
      )}

      {message && (
        <p className="mt-2.5 text-xs font-medium text-[#2563EB] dark:text-[#60EFFF]">
          {message}
        </p>
      )}
    </div>
  );
}
