import { auth } from '../firebase';

export type TelegramAlertEventType = 'order' | 'payment' | 'message' | 'test';

export interface TelegramAlertPayload {
  eventType: TelegramAlertEventType;
  orderId?: string;
  customerName?: string;
  customerPhone?: string;
  orderType?: string;
  total?: number;
  addressText?: string;
  itemsSummary?: string;
  paymentMethod?: string;
  senderNumber?: string;
  trxId?: string;
  messageText?: string;
}

export interface TelegramAlertResult {
  sent: boolean;
  configured: boolean;
  error?: string;
}

async function getBearerHeader(): Promise<Record<string, string> | null> {
  const current = auth.currentUser;
  if (!current) return null;
  try {
    const token = await current.getIdToken();
    if (!token) return null;
    return { Authorization: `Bearer ${token}` };
  } catch {
    return null;
  }
}

export async function getTelegramStatus(): Promise<boolean> {
  const headers = await getBearerHeader();
  if (!headers) return false;
  try {
    const res = await fetch('/api/telegram-status', { headers });
    if (!res.ok) return false;
    const data = (await res.json()) as { configured?: boolean };
    return Boolean(data.configured);
  } catch {
    return false;
  }
}

export async function sendAdminTelegramAlert(
  payload: TelegramAlertPayload
): Promise<TelegramAlertResult> {
  const headers = await getBearerHeader();
  if (!headers) {
    return { sent: false, configured: false, error: 'লগইন সেশন পাওয়া যায়নি।' };
  }
  try {
    const res = await fetch('/api/notify-admin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      sent?: boolean;
      configured?: boolean;
      error?: string;
    };
    return {
      sent: Boolean(data.sent),
      configured: Boolean(data.configured),
      error: typeof data.error === 'string' ? data.error : undefined,
    };
  } catch {
    return { sent: false, configured: false, error: 'সার্ভারের সাথে সংযোগ করা যায়নি।' };
  }
}
