// Loud looping kitchen/order alarm using Web Audio API + Vibration + Browser Notification + Wake Lock

let audioCtx: AudioContext | null = null;
let alarmIntervalId: number | null = null;
let alarmStopTimeoutId: number | null = null;
let isRinging = false;

function getAudioContext(): AudioContext | null {
  try {
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function unlockAlarmAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.02);
  } catch {
    // ignore
  }
}

function playSingleBurst(): void {
  const ctx = getAudioContext();
  if (ctx) {
    try {
      const now = ctx.currentTime;
      const pattern: { freq: number; start: number; dur: number }[] = [
        { freq: 980, start: 0, dur: 0.22 },
        { freq: 1320, start: 0.24, dur: 0.22 },
        { freq: 980, start: 0.48, dur: 0.22 },
        { freq: 1480, start: 0.72, dur: 0.34 },
      ];
      pattern.forEach((step) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(step.freq, now + step.start);
        gain.gain.setValueAtTime(0.001, now + step.start);
        gain.gain.linearRampToValueAtTime(0.32, now + step.start + 0.02);
        gain.gain.linearRampToValueAtTime(0.001, now + step.start + step.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + step.start);
        osc.stop(now + step.start + step.dur + 0.02);
      });
    } catch {
      // ignore audio errors
    }
  }

  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([500, 180, 500, 180, 700, 200]);
    }
  } catch {
    // ignore vibration errors
  }
}

export function startOrderAlarm(
  title?: string,
  body?: string,
  durationSeconds = 120,
  onAutoStop?: () => void
): void {
  if (alarmStopTimeoutId !== null) {
    window.clearTimeout(alarmStopTimeoutId);
    alarmStopTimeoutId = null;
  }

  if (!isRinging) {
    isRinging = true;
    playSingleBurst();
    alarmIntervalId = window.setInterval(() => {
      if (!isRinging) return;
      playSingleBurst();
    }, 2100);
  } else {
    playSingleBurst();
  }

  if (durationSeconds > 0) {
    alarmStopTimeoutId = window.setTimeout(() => {
      stopOrderAlarm();
      onAutoStop?.();
    }, durationSeconds * 1000);
  }

  if (title && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body: body || 'নতুন অর্ডার এসেছে! ড্যাশবোর্ডে দেখুন।',
        requireInteraction: true,
        tag: 'fh-order-alarm',
      });
    } catch {
      // ignore notification errors in restricted iframes
    }
  }
}

export function stopOrderAlarm(): void {
  isRinging = false;
  if (alarmIntervalId !== null) {
    window.clearInterval(alarmIntervalId);
    alarmIntervalId = null;
  }
  if (alarmStopTimeoutId !== null) {
    window.clearTimeout(alarmStopTimeoutId);
    alarmStopTimeoutId = null;
  }
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(0);
    }
  } catch {
    // ignore
  }
}

export function isOrderAlarmRinging(): boolean {
  return isRinging;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export interface WakeLockController {
  release: () => Promise<void>;
}

export async function requestScreenWakeLock(): Promise<WakeLockController | null> {
  try {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (!nav.wakeLock) return null;
    const sentinel = await nav.wakeLock.request('screen');
    return {
      release: async () => {
        try {
          await sentinel.release();
        } catch {
          // ignore
        }
      },
    };
  } catch {
    return null;
  }
}
