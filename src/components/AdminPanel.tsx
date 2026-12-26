import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  History,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  Lock,
  MessageCircle,
  Palette,
  Pencil,
  Phone,
  Plus,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  UtensilsCrossed,
  Volume2,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AppNotification,
  AuditLogRecord,
  CategoryIconKey,
  CategoryItem,
  ExpenseCategory,
  ExpenseRecord,
  HeroSlide,
  MenuItem,
  OrderMessageRecord,
  OrderRecord,
  OrderStatus,
  OrderType,
  PaymentMethod,
  StoreConfig,
} from '../types';
import {
  BANNER_IMAGE_PRESETS,
  CATEGORY_ICON_OPTIONS,
  EXPENSE_CATEGORY_BN,
  formatTaka,
  MAX_BANNERS,
  ORDER_STATUS_BN,
} from '../data/menu';
import {
  AdminClaimStatus,
  changeAdminPassword,
  changeAdminPhone,
  getAdminClaimStatus,
  isValidBdPhone,
  setupFirstAdminWithPhone,
  signInAdminWithPhone,
} from '../firebase';
import {
  requestNotificationPermission,
  requestScreenWakeLock,
  startOrderAlarm,
  stopOrderAlarm,
  unlockAlarmAudio,
  WakeLockController,
} from '../utils/orderAlarm';
import {
  getTelegramStatus,
  sendAdminTelegramAlert,
} from '../utils/telegramNotify';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { CategoryIcon } from './CategoryIcon';
import { DishVisual } from './DishVisual';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'ledger'
  | 'banners'
  | 'categories'
  | 'menu'
  | 'settings';

interface AdminPanelProps {
  user: User | null;
  isAuthorized: boolean;
  onAdminAuthenticated: (user: User) => void;
  onSignOut: () => Promise<void>;
  onExitToStore: () => void;
  onEnterThemeEdit: () => void;
  banners: HeroSlide[];
  categories: CategoryItem[];
  menuItems: MenuItem[];
  orders: OrderRecord[];
  orderMessages: OrderMessageRecord[];
  expenses: ExpenseRecord[];
  auditLogs: AuditLogRecord[];
  notifications: AppNotification[];
  storeConfig: StoreConfig;
  dbEmpty: boolean;
  onSeedDefaults: () => Promise<void>;
  onSaveStoreConfig: (cfg: StoreConfig) => Promise<void>;
  onSaveBanner: (banner: HeroSlide) => Promise<void>;
  onDeleteBanner: (id: string) => Promise<void>;
  onSwapBannerOrder: (a: HeroSlide, b: HeroSlide) => Promise<void>;
  onSaveCategory: (cat: CategoryItem) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onSaveMenuItem: (item: MenuItem) => Promise<void>;
  onDeleteMenuItem: (id: string) => Promise<void>;
  onAcceptOrder: (order: OrderRecord) => Promise<void>;
  onRejectOrder: (order: OrderRecord, reason: string) => Promise<void>;
  onVerifyPayment: (order: OrderRecord) => Promise<void>;
  onRejectPayment: (order: OrderRecord, reason: string) => Promise<void>;
  onUpdateOrderStatus: (order: OrderRecord, status: OrderStatus) => Promise<void>;
  onSendAdminMessage: (order: OrderRecord, text: string) => Promise<void>;
  onMarkOrderMessagesRead: (orderId: string) => Promise<void>;
  onCreateManualOrder: (payload: {
    customerName: string;
    customerPhone: string;
    orderType: OrderType;
    paymentMethod: PaymentMethod;
    items: { name: string; quantity: number; price: number }[];
  }) => Promise<void>;
  onAddExpense: (payload: {
    title: string;
    category: ExpenseCategory;
    amount: number;
  }) => Promise<void>;
  onToggleArchiveExpense: (expense: ExpenseRecord) => Promise<void>;
  onMarkAdminNotifsRead: () => Promise<void>;
}

function slugifyId(text: string, prefix: string): string {
  const clean = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return `${prefix}-${clean || Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 900;
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let quality = 0.78;
        let out = canvas.toDataURL('image/jpeg', quality);
        while (out.length > 220000 && quality > 0.35) {
          quality -= 0.12;
          out = canvas.toDataURL('image/jpeg', quality);
        }
        if (out.length > 240000) {
          reject(new Error('ছবিটি অনেক বড়। ছোট ছবি অথবা URL ব্যবহার করুন।'));
          return;
        }
        resolve(out);
      };
      img.onerror = () => reject(new Error('ছবি পড়া যায়নি।'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('ফাইল পড়া যায়নি।'));
    reader.readAsDataURL(file);
  });
}

const DELIVERY_STATUS_OPTIONS: OrderStatus[] = [
  'Confirmed',
  'Preparing',
  'Ready for Delivery',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

function extractAuthErrorMessage(err: unknown): {
  message: string;
  needsProviderEnable: boolean;
} {
  const raw = err instanceof Error ? err.message : String(err);
  if (
    raw.includes('auth/operation-not-allowed') ||
    raw.includes('PASSWORD_LOGIN_DISABLED')
  ) {
    return {
      needsProviderEnable: true,
      message:
        'Firebase Console-এ এখনো Email/Password লগইন চালু করা হয়নি। নিচের লিংকে গিয়ে Email/Password চালু করে আবার চেষ্টা করুন।',
    };
  }
  if (
    raw.includes('auth/invalid-credential') ||
    raw.includes('auth/wrong-password') ||
    raw.includes('auth/user-not-found')
  ) {
    return {
      needsProviderEnable: false,
      message: 'ফোন নম্বর অথবা পাসওয়ার্ড ভুল হয়েছে। আবার চেষ্টা করুন।',
    };
  }
  if (raw.includes('auth/email-already-in-use')) {
    return {
      needsProviderEnable: false,
      message: 'এই ফোন নম্বর দিয়ে আগেই অ্যাকাউন্ট তৈরি হয়েছে। লগইন ট্যাবে যান।',
    };
  }
  if (raw.includes('auth/weak-password')) {
    return {
      needsProviderEnable: false,
      message: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
    };
  }
  if (raw.includes('permission-denied') || raw.includes('PERMISSION_DENIED')) {
    return {
      needsProviderEnable: false,
      message:
        'Firebase-এ সেভ করার অনুমতি পাওয়া যায়নি। Firestore Rules সঠিকভাবে Publish করা আছে কিনা দেখে আবার চেষ্টা করুন।',
    };
  }
  if (raw.includes('auth/invalid-email')) {
    return {
      needsProviderEnable: false,
      message: 'ফোন নম্বরটি সঠিক নয়। ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।',
    };
  }
  if (raw.includes('auth/network-request-failed')) {
    return {
      needsProviderEnable: false,
      message: 'ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
    };
  }
  if (raw.includes('auth/too-many-requests')) {
    return {
      needsProviderEnable: false,
      message: 'অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।',
    };
  }
  if (raw.includes('NOT_OWNER_ADMIN')) {
    return {
      needsProviderEnable: false,
      message: 'এই ফোন নম্বরটি অনুমোদিত এডমিন অ্যাকাউন্ট নয়।',
    };
  }
  return {
    needsProviderEnable: false,
    message: 'লগইন সম্পন্ন হয়নি। ফোন নম্বর ও পাসওয়ার্ড যাচাই করে আবার চেষ্টা করুন।',
  };
}

export function AdminPanel({
  user,
  isAuthorized,
  onAdminAuthenticated,
  onSignOut,
  onExitToStore,
  onEnterThemeEdit,
  banners,
  categories,
  menuItems,
  orders,
  orderMessages,
  expenses,
  auditLogs,
  notifications,
  storeConfig,
  dbEmpty,
  onSeedDefaults,
  onSaveStoreConfig,
  onSaveBanner,
  onDeleteBanner,
  onSwapBannerOrder,
  onSaveCategory,
  onDeleteCategory,
  onSaveMenuItem,
  onDeleteMenuItem,
  onAcceptOrder,
  onRejectOrder,
  onVerifyPayment,
  onRejectPayment,
  onUpdateOrderStatus,
  onSendAdminMessage,
  onMarkOrderMessagesRead,
  onCreateManualOrder,
  onAddExpense,
  onToggleArchiveExpense,
  onMarkAdminNotifsRead,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [toast, setToast] = useState<string>('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Phone + Password Admin Auth State (NO Google Sign-In!)
  const [claimedState, setClaimedState] = useState<'loading' | AdminClaimStatus>('loading');
  const [authMode, setAuthMode] = useState<'login' | 'setup'>('login');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');
  const [needsProviderEnable, setNeedsProviderEnable] = useState(false);

  // Orders filter
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<string>('ALL');
  const [rejectModal, setRejectModal] = useState<{
    order: OrderRecord;
    mode: 'order' | 'payment';
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Manual order modal
  const [manualOpen, setManualOpen] = useState(false);
  const [mName, setMName] = useState('ওয়াক-ইন গ্রাহক');
  const [mPhone, setMPhone] = useState('01700000000');
  const [mType, setMType] = useState<OrderType>('Dine-In');
  const [mMethod, setMMethod] = useState<PaymentMethod>('Cash');
  const [mDishId, setMDishId] = useState(menuItems[0]?.id || '');
  const [mQty, setMQty] = useState(1);

  // Expense form + archive toggle
  const [expTitle, setExpTitle] = useState('');
  const [expCat, setExpCat] = useState<ExpenseCategory>('Ingredients');
  const [expAmt, setExpAmt] = useState('');
  const [showArchivedExpenses, setShowArchivedExpenses] = useState(false);

  // Banner editor
  const [editingBanner, setEditingBanner] = useState<HeroSlide | null>(null);

  // Category editor
  const [newCatLabel, setNewCatLabel] = useState('');
  const [newCatIcon, setNewCatIcon] = useState<CategoryIconKey>('grill');
  const [editingCat, setEditingCat] = useState<CategoryItem | null>(null);

  // Menu editor
  const [editingDish, setEditingDish] = useState<MenuItem | null>(null);

  // Store settings draft
  const [cfgDraft, setCfgDraft] = useState<StoreConfig>(storeConfig);
  const [seeding, setSeeding] = useState(false);

  // Order Alarm & Wake Lock state (defaults to 2 minutes / 120 seconds)
  const [alarmArmed, setAlarmArmed] = useState(true);
  const [alarmDurationSec, setAlarmDurationSec] = useState<number>(120);
  const [alarmRinging, setAlarmRinging] = useState(false);
  const [alarmRemainingSec, setAlarmRemainingSec] = useState<number | null>(null);
  const [alarmAlertText, setAlarmAlertText] = useState('');
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [wakeLockRef, setWakeLockRef] = useState<WakeLockController | null>(null);
  const [seenNotifIds, setSeenNotifIds] = useState<Set<string> | null>(null);

  // Order chat state
  const [openChatOrderId, setOpenChatOrderId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [sendingReplyId, setSendingReplyId] = useState<string | null>(null);

  // Admin Password / Phone Change state
  const [credCurrentPass, setCredCurrentPass] = useState('');
  const [credNewPass, setCredNewPass] = useState('');
  const [credConfirmPass, setCredConfirmPass] = useState('');
  const [credNewPhone, setCredNewPhone] = useState('');
  const [credBusy, setCredBusy] = useState<'pass' | 'phone' | null>(null);
  const [credFeedback, setCredFeedback] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Telegram lock-screen alert status
  const [tgConfigured, setTgConfigured] = useState<boolean | null>(null);
  const [tgTesting, setTgTesting] = useState(false);
  const [tgFeedback, setTgFeedback] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Admin-only App Install / APK Download state
  const {
    isInstallable: pwaInstallable,
    isInstalled: pwaInstalled,
    isIOS: pwaIsIOS,
    install: triggerPwaInstall,
  } = usePWAInstall();
  const [apkLinkInput, setApkLinkInput] = useState<string>(() => {
    try {
      return localStorage.getItem('fh_admin_apk_url_v1') || '';
    } catch {
      return '';
    }
  });
  const [apkSavedMsg, setApkSavedMsg] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);
  const liveSiteUrl = 'https://flavor-heaven.ai.studio';
  const safeApkUrl = (() => {
    const trimmed = apkLinkInput.trim();
    if (!trimmed) return '';
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') return '';
      // Auto-convert plain GitHub repo link (https://github.com/user/repo) into 1-click APK release link
      if (parsed.hostname === 'github.com') {
        const parts = parsed.pathname.split('/').filter(Boolean);
        if (parts.length === 2) {
          const repo = parts[1].replace(/\.git$/i, '');
          return `https://github.com/${parts[0]}/${repo}/releases/download/latest-apk/FlavorHeaven.apk`;
        }
      }
      return parsed.toString();
    } catch {
      return '';
    }
  })();

  useEffect(() => {
    setCfgDraft(storeConfig);
  }, [storeConfig]);

  useEffect(() => {
    if (!isAuthorized) return;
    let active = true;
    getTelegramStatus().then((ok) => {
      if (active) setTgConfigured(ok);
    });
    return () => {
      active = false;
    };
  }, [isAuthorized]);

  useEffect(() => {
    if (isAuthorized) return;
    let active = true;
    setClaimedState('loading');
    getAdminClaimStatus().then((status) => {
      if (!active) return;
      setClaimedState(status);
      // Registration screen opens ONLY when server explicitly confirms no Admin exists yet.
      setAuthMode(status === 'unclaimed' ? 'setup' : 'login');
    });
    return () => {
      active = false;
    };
  }, [isAuthorized]);

  // Stop alarm cleanly on unmount
  useEffect(() => {
    return () => {
      stopOrderAlarm();
    };
  }, []);

  // Countdown tick while alarm is ringing
  useEffect(() => {
    if (!alarmRinging || alarmRemainingSec === null) return;
    if (alarmRemainingSec <= 0) return;
    const t = window.setInterval(() => {
      setAlarmRemainingSec((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [alarmRinging, alarmRemainingSec !== null]);

  const triggerAlarm = (title: string, message: string) => {
    setAlarmRinging(true);
    setAlarmAlertText(`${title} — ${message}`);
    setAlarmRemainingSec(alarmDurationSec > 0 ? alarmDurationSec : null);
    startOrderAlarm(title, message, alarmDurationSec, () => {
      setAlarmRinging(false);
      setAlarmRemainingSec(null);
    });
  };

  // Trigger loud looping alarm & vibration whenever a brand new unread Admin notification arrives
  useEffect(() => {
    if (!isAuthorized) return;
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (seenNotifIds === null) {
      setSeenNotifIds(new Set(unreadIds));
      return;
    }
    const newlyArrived = notifications.filter(
      (n) => !n.read && !seenNotifIds.has(n.id)
    );
    if (newlyArrived.length > 0) {
      const nextSeen = new Set(seenNotifIds);
      newlyArrived.forEach((n) => nextSeen.add(n.id));
      setSeenNotifIds(nextSeen);
      if (alarmArmed) {
        const latest = newlyArrived[0];
        triggerAlarm(latest.title, latest.message);
      }
    }
  }, [notifications, isAuthorized, alarmArmed, seenNotifIds, alarmDurationSec]);

  const handleToggleWakeLock = async () => {
    unlockAlarmAudio();
    await requestNotificationPermission();
    if (wakeLockActive && wakeLockRef) {
      await wakeLockRef.release();
      setWakeLockRef(null);
      setWakeLockActive(false);
      showToast('অ্যালার্ম স্ক্রিন লক বন্ধ হয়েছে।');
      return;
    }
    const controller = await requestScreenWakeLock();
    if (controller) {
      setWakeLockRef(controller);
      setWakeLockActive(true);
      setAlarmArmed(true);
      showToast('স্ক্রিন চালু থাকবে — অর্ডার এলেই জোরে অ্যালার্ম ও ভাইব্রেট হবে!');
    } else {
      setAlarmArmed(true);
      showToast('অ্যালার্ম অডিও সক্রিয় হয়েছে (ফোনের ব্রাউজার ট্যাব খোলা রাখুন)।');
    }
  };

  const handleStopAlarm = () => {
    stopOrderAlarm();
    setAlarmRinging(false);
    setAlarmRemainingSec(null);
    setAlarmAlertText('');
  };

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2800);
  };

  const pendingApprovals = useMemo(
    () => orders.filter((o) => o.status === 'Pending Admin Approval').length,
    [orders]
  );
  const pendingVerifications = useMemo(
    () =>
      orders.filter((o) => o.status === 'Payment Verification Pending').length,
    [orders]
  );
  const unreadNotifs = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );
  const unreadCustomerMsgsCount = useMemo(
    () =>
      orderMessages.filter((m) => m.senderRole === 'customer' && !m.read).length,
    [orderMessages]
  );

  // Active (non-archived) expenses count toward net profit; archived stay permanently stored
  const activeExpenses = useMemo(
    () => expenses.filter((e) => !e.archived),
    [expenses]
  );

  const kpis = useMemo(() => {
    const confirmedStatuses: OrderStatus[] = [
      'Confirmed',
      'Preparing',
      'Ready for Delivery',
      'Out for Delivery',
      'Delivered',
    ];
    const validOrders = orders.filter((o) =>
      confirmedStatuses.includes(o.status)
    );
    const revenue = validOrders.reduce((s, o) => s + o.total, 0);
    const totalExpenses = activeExpenses.reduce((s, e) => s + e.amount, 0);
    const netProfit = revenue - totalExpenses;
    const cashTotal = validOrders
      .filter((o) => o.paymentMethod === 'Cash')
      .reduce((s, o) => s + o.total, 0);
    const bkashTotal = validOrders
      .filter((o) => o.paymentMethod === 'bKash')
      .reduce((s, o) => s + o.total, 0);
    const nagadTotal = validOrders
      .filter((o) => o.paymentMethod === 'Nagad')
      .reduce((s, o) => s + o.total, 0);

    const dishCounts = new Map<string, { qty: number; rev: number }>();
    validOrders.forEach((o) => {
      o.items.forEach((it) => {
        const prev = dishCounts.get(it.name) || { qty: 0, rev: 0 };
        dishCounts.set(it.name, {
          qty: prev.qty + it.quantity,
          rev: prev.rev + it.price * it.quantity,
        });
      });
    });
    const topDishes = Array.from(dishCounts.entries())
      .map(([name, val]) => ({ name, ...val }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    return {
      revenue,
      totalExpenses,
      netProfit,
      validCount: validOrders.length,
      cashTotal,
      bkashTotal,
      nagadTotal,
      topDishes,
    };
  }, [orders, activeExpenses]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderFilter !== 'ALL' && o.status !== orderFilter) return false;
      const q = orderSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.addressText.toLowerCase().includes(q) ||
        (o.paymentTxnId || '').toLowerCase().includes(q)
      );
    });
  }, [orders, orderFilter, orderSearch]);

  const displayedExpenses = useMemo(
    () =>
      showArchivedExpenses
        ? expenses
        : expenses.filter((e) => !e.archived),
    [expenses, showArchivedExpenses]
  );

  // --- ADMIN AUTH GATE (Phone Number + Password ONLY — NO Google Sign-In) ---
  if (!isAuthorized) {
    const firebaseAuthUrl =
      'https://console.firebase.google.com/project/flavor-havean/authentication/providers';

    const handleAuthSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setAuthError('');
      setNeedsProviderEnable(false);

      if (authMode === 'setup' && claimedState !== 'unclaimed') {
        setAuthError('এডমিন রেজিস্ট্রেশন স্থায়ীভাবে বন্ধ হয়ে গেছে। দয়া করে লগইন করুন।');
        setAuthMode('login');
        return;
      }
      if (!isValidBdPhone(adminPhone)) {
        setAuthError('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');
        return;
      }
      if (adminPassword.length < 6) {
        setAuthError('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
        return;
      }
      if (authMode === 'setup' && adminPassword !== confirmPassword) {
        setAuthError('দুইটি পাসওয়ার্ড এক হয়নি। আবার মিলিয়ে লিখুন।');
        return;
      }

      setAuthSubmitting(true);
      try {
        const isSetup = authMode === 'setup' && claimedState === 'unclaimed';
        const signed = isSetup
          ? await setupFirstAdminWithPhone(adminPhone, adminPassword)
          : await signInAdminWithPhone(adminPhone, adminPassword);
        // Immediately lock UI to login-only mode after first-time registration completes.
        setClaimedState('claimed');
        setAuthMode('login');
        onAdminAuthenticated(signed);
      } catch (err) {
        const info = extractAuthErrorMessage(err);
        setAuthError(info.message);
        setNeedsProviderEnable(info.needsProviderEnable);
        // Re-check server status in case Admin was claimed meanwhile
        if (authMode === 'setup') {
          const latest = await getAdminClaimStatus();
          if (latest === 'claimed') {
            setClaimedState('claimed');
            setAuthMode('login');
          }
        }
      } finally {
        setAuthSubmitting(false);
      }
    };

    if (claimedState === 'loading') {
      return (
        <div className="min-h-screen bg-[#1B1404] text-white flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#FAF8F3] text-[#1B1404] rounded-[28px] p-8 text-center space-y-3 shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-[#FFCB05] text-[#1B1404] flex items-center justify-center mx-auto animate-pulse">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <p className="font-display font-bold text-lg">যাচাই করা হচ্ছে...</p>
            <p className="text-xs text-[#5B4F41]">একটু অপেক্ষা করুন</p>
          </div>
        </div>
      );
    }

    const canRegister = claimedState === 'unclaimed';
    const effectiveMode: 'login' | 'setup' = canRegister ? authMode : 'login';

    return (
      <div className="min-h-screen bg-[#1B1404] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#FAF8F3] text-[#1B1404] rounded-[28px] p-7 sm:p-8 shadow-2xl space-y-5">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-2xl bg-[#FFCB05] text-[#1B1404] flex items-center justify-center mx-auto">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <h1 className="font-display font-extrabold text-2xl">
              {effectiveMode === 'setup'
                ? 'এডমিন রেজিস্ট্রেশন'
                : 'এডমিন লগইন'}
            </h1>
          </div>

          {claimedState === 'error' && (
            <div className="bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A] rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-between gap-2">
              <span>সার্ভারের সাথে সংযোগ হয়নি।</span>
              <button
                type="button"
                onClick={() => {
                  setClaimedState('loading');
                  getAdminClaimStatus().then((status) => {
                    setClaimedState(status);
                    setAuthMode(status === 'unclaimed' ? 'setup' : 'login');
                  });
                }}
                className="underline font-bold cursor-pointer shrink-0"
              >
                আবার চেষ্টা করুন
              </button>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-[#4B3F31] mb-1">
                এডমিন ফোন নম্বর
              </label>
              <input
                type="tel"
                required
                autoComplete="username"
                value={adminPhone}
                onChange={(e) => setAdminPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full px-3.5 py-3 rounded-xl bg-white border border-[#E6DFD2] text-sm font-mono text-[#1B1404] focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#4B3F31] mb-1">
                পাসওয়ার্ড
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={
                    effectiveMode === 'setup' ? 'new-password' : 'current-password'
                  }
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড"
                  className="w-full pl-3.5 pr-10 py-3 rounded-xl bg-white border border-[#E6DFD2] text-sm text-[#1B1404] focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="পাসওয়ার্ড দেখুন"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B5D4D] cursor-pointer"
                >
                  {showPass ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {effectiveMode === 'setup' && (
              <div>
                <label className="block text-xs font-bold text-[#4B3F31] mb-1">
                  পাসওয়ার্ড পুনরায় লিখুন
                </label>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="একই পাসওয়ার্ড আবার লিখুন"
                  className="w-full px-3.5 py-3 rounded-xl bg-white border border-[#E6DFD2] text-sm text-[#1B1404] focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
                />
              </div>
            )}

            {authError && (
              <div className="bg-[#FEE2E2] border border-[#FCA5A5] text-[#991B1B] rounded-xl p-3 text-xs font-semibold space-y-2">
                <p>{authError}</p>
                {needsProviderEnable && (
                  <a
                    href={firebaseAuthUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 underline font-bold text-[#7F1D1D]"
                  >
                    Firebase Console → Email/Password চালু করুন
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full h-12 rounded-full bg-[#1B1404] text-[#FFCB05] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer hover:opacity-95 disabled:opacity-60"
            >
              <Lock className="w-4 h-4" />
              {authSubmitting
                ? 'যাচাই হচ্ছে...'
                : effectiveMode === 'setup'
                ? 'রেজিস্ট্রেশন করুন'
                : 'লগইন করুন'}
            </button>
          </form>

          <button
            type="button"
            onClick={onExitToStore}
            className="w-full h-11 rounded-full bg-white border border-[#E6DFD2] text-[#4B3F31] font-semibold text-sm hover:bg-[#F3EEE2] cursor-pointer"
          >
            স্টোরে ফিরে যান
          </button>
        </div>
      </div>
    );
  }

  const navItems: {
    id: AdminTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    {
      id: 'overview',
      label: 'ওভারভিউ ও হিসাব',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'orders',
      label: 'অর্ডার ও পেমেন্ট',
      icon: <ClipboardList className="w-4 h-4" />,
      badge: pendingApprovals + pendingVerifications,
    },
    {
      id: 'ledger',
      label: 'হিসাব-নিকাশ ও অডিট',
      icon: <Wallet className="w-4 h-4" />,
    },
    {
      id: 'banners',
      label: `ব্যানার (${banners.length}/${MAX_BANNERS})`,
      icon: <ImageIcon className="w-4 h-4" />,
    },
    {
      id: 'categories',
      label: 'ক্যাটাগরি',
      icon: <FolderKanban className="w-4 h-4" />,
    },
    {
      id: 'menu',
      label: 'মেনু খাবার',
      icon: <UtensilsCrossed className="w-4 h-4" />,
    },
    {
      id: 'settings',
      label: 'পেমেন্ট ও সেটিংস',
      icon: <Settings className="w-4 h-4" />,
    },
  ];

  const handleExportCsv = () => {
    const header =
      'OrderID,Date,Customer,Phone,Address,Type,Status,PaymentMethod,TxnID,Total\n';
    const rows = orders
      .map(
        (o) =>
          `"${o.id}","${o.dateLabel || ''}","${o.customerName}","${
            o.customerPhone
          }","${o.addressText.replace(/"/g, '""')}","${o.orderType}","${
            o.status
          }","${o.paymentMethod || ''}","${o.paymentTxnId || ''}",${o.total}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `flavor-heaven-orders-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('স্থায়ী ব্যাকআপ CSV ডাউনলোড হয়েছে।');
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1B1404] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 bg-[#1B1404] text-white flex flex-col shrink-0">
        <div className="p-5 border-b border-white/10 flex items-center justify-between lg:block">
          <div>
            <span className="font-display font-extrabold text-lg text-[#FFCB05]">
              {storeConfig.brandName}
            </span>
            <p className="text-[11px] text-white/65 mt-0.5">
              সুরক্ষিত এডমিন প্যানেল
            </p>
          </div>
          <button
            type="button"
            onClick={onEnterThemeEdit}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFCB05] text-[#1B1404] text-xs font-bold cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5" />
            থিম এডিট
          </button>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible flex-1">
          {navItems.map((it) => {
            const active = tab === it.id;
            return (
              <button
                key={it.id}
                type="button"
                onClick={() => setTab(it.id)}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#FFCB05] text-[#1B1404]'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {it.icon}
                  {it.label}
                </span>
                {it.badge && it.badge > 0 ? (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-extrabold flex items-center justify-center tabular-nums bg-[#B91C1C] text-white">
                    {it.badge}
                  </span>
                ) : null}
              </button>
            );
          })}

          <button
            type="button"
            onClick={onEnterThemeEdit}
            className="hidden lg:flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-bold text-[#FFCB05] bg-white/5 hover:bg-white/15 border border-[#FFCB05]/30 mt-3 cursor-pointer"
          >
            <Palette className="w-4 h-4" />
            হোম থিম এডিট
          </button>

          <button
            type="button"
            onClick={async () => {
              if (pwaInstallable) {
                const ok = await triggerPwaInstall();
                if (ok) {
                  showToast('Flavor Heaven অ্যাপ ইনস্টল হয়েছে!');
                  return;
                }
              }
              setTab('settings');
              showToast('সেটিংসের নিচে "অ্যাপ ডাউনলোড ও APK" অপশন দেখুন।');
            }}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs lg:text-sm font-bold text-white bg-[#166534] hover:bg-[#15803D] lg:mt-2 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {pwaInstalled ? 'অ্যাপ ইনস্টল করা আছে' : 'অ্যাপ ডাউনলোড'}
          </button>
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2 hidden lg:block">
          <button
            type="button"
            onClick={onExitToStore}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            স্টোর ভিউ দেখুন
          </button>
          <button
            type="button"
            onClick={() => onSignOut()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-white/70 hover:text-white hover:bg-[#B91C1C]/30 text-xs font-semibold cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            লগ আউট
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
        {alarmRinging && (
          <div className="bg-[#B91C1C] text-white rounded-2xl p-4 sm:p-5 shadow-xl flex flex-wrap items-center justify-between gap-3 animate-pulse">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-full bg-[#FFCB05] text-[#1B1404] flex items-center justify-center shrink-0">
                <Bell className="w-6 h-6" />
              </div>
              <div>
                <p className="font-display font-extrabold text-base sm:text-lg">
                  🔔 নতুন অর্ডার / পেমেন্ট / মেসেজ এসেছে!
                  {alarmRemainingSec !== null && (
                    <span className="ml-2 text-xs font-mono bg-[#1B1404]/40 px-2 py-0.5 rounded-full">
                      {Math.floor(alarmRemainingSec / 60)}:
                      {String(alarmRemainingSec % 60).padStart(2, '0')} বাকি
                    </span>
                  )}
                </p>
                <p className="text-xs sm:text-sm text-white/90 mt-0.5">
                  {alarmAlertText}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  handleStopAlarm();
                  onMarkAdminNotifsRead();
                  setTab('orders');
                }}
                className="px-4 py-2.5 rounded-full bg-[#FFCB05] text-[#1B1404] text-xs font-extrabold cursor-pointer"
              >
                অর্ডার দেখুন
              </button>
              <button
                type="button"
                onClick={handleStopAlarm}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#1B1404] text-white text-xs font-extrabold cursor-pointer"
              >
                <BellOff className="w-4 h-4" />
                অ্যালার্ম বন্ধ করুন
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display font-extrabold text-2xl text-[#1B1404]">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
            <p className="text-xs text-[#6B5D4D] mt-0.5">
              সুরক্ষিত ডেটা — কোনো অর্ডার, পেমেন্ট বা খরচ কখনো স্থায়ীভাবে মুছে যায় না
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleToggleWakeLock}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer border transition-colors ${
                wakeLockActive
                  ? 'bg-[#166534] text-white border-[#166534]'
                  : 'bg-white text-[#1B1404] border-[#E6DFD2] hover:bg-[#F3EEE2]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              {wakeLockActive ? 'অ্যালার্ম মোড চালু' : 'অ্যালার্ম ও স্ক্রিন অন রাখুন'}
            </button>
            <select
              value={alarmDurationSec}
              onChange={(e) => setAlarmDurationSec(Number(e.target.value))}
              aria-label="অ্যালার্ম সময়"
              className="px-2.5 py-2 rounded-full bg-white border border-[#E6DFD2] text-xs font-bold text-[#1B1404] cursor-pointer"
            >
              <option value={60}>অ্যালার্ম: ১ মিনিট</option>
              <option value={120}>অ্যালার্ম: ২ মিনিট</option>
              <option value={0}>বন্ধ না করা পর্যন্ত</option>
            </select>
            <button
              type="button"
              onClick={() => {
                unlockAlarmAudio();
                triggerAlarm(
                  'টেস্ট অ্যালার্ম',
                  'অ্যালার্ম সাউন্ড ও ভাইব্রেশন ঠিকমতো কাজ করছে!'
                );
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white border border-[#E6DFD2] text-xs font-bold cursor-pointer hover:bg-[#F3EEE2]"
              title="অ্যালার্ম সাউন্ড ও ভাইব্রেশন পরীক্ষা করুন"
            >
              <Volume2 className="w-3.5 h-3.5 text-[#B91C1C]" />
              টেস্ট অ্যালার্ম
            </button>
            {unreadNotifs > 0 && (
              <button
                type="button"
                onClick={async () => {
                  handleStopAlarm();
                  await onMarkAdminNotifsRead();
                  setTab('orders');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                {unreadNotifs}টি নতুন নোটিফিকেশন
              </button>
            )}
            {unreadCustomerMsgsCount > 0 && (
              <button
                type="button"
                onClick={() => setTab('orders')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#16A34A] text-white text-xs font-bold cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                {unreadCustomerMsgsCount}টি মেসেজ
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#E6DFD2] text-xs font-bold cursor-pointer hover:bg-[#F3EEE2]"
            >
              <Download className="w-3.5 h-3.5" />
              ব্যাকআপ CSV
            </button>
            <button
              type="button"
              onClick={onEnterThemeEdit}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFCB05] text-[#1B1404] text-xs font-extrabold cursor-pointer hover:bg-[#eab800]"
            >
              <Palette className="w-3.5 h-3.5" />
              Edit Home
            </button>
            <button
              type="button"
              onClick={onExitToStore}
              className="lg:hidden px-3 py-2 rounded-full bg-white border border-[#E6DFD2] text-xs font-semibold cursor-pointer"
            >
              স্টোর
            </button>
          </div>
        </div>

        {dbEmpty && (
          <div className="bg-[#FFFDF2] border-2 border-[#FFCB05] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold text-sm text-[#1B1404]">
                ডাটাবেস এখন খালি আছে
              </p>
              <p className="text-xs text-[#5B4F41] mt-0.5">
                ডিফল্ট ব্যানার, ক্যাটাগরি, ১২টি মেনু খাবার এবং বিকাশ/নগদ সেটিংস
                এক ক্লিকে Firebase-এ স্থায়ীভাবে সেভ করুন।
              </p>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={async () => {
                setSeeding(true);
                try {
                  await onSeedDefaults();
                  showToast('ডিফল্ট ডেটা Firebase-এ সেভ হয়েছে!');
                } finally {
                  setSeeding(false);
                }
              }}
              className="px-4 py-2.5 rounded-full bg-[#1B1404] text-[#FFCB05] text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {seeding ? 'সেভ হচ্ছে...' : 'ডিফল্ট ডেটা সেভ করুন'}
            </button>
          </div>
        )}

        {toast && (
          <div className="fixed bottom-5 right-5 z-50 bg-[#1B1404] text-[#FFCB05] px-4 py-3 rounded-xl shadow-xl text-sm font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {toast}
          </div>
        )}

        {/* TAB: OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            {(pendingApprovals > 0 || pendingVerifications > 0) && (
              <div className="grid sm:grid-cols-2 gap-4">
                {pendingApprovals > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setOrderFilter('Pending Admin Approval');
                      setTab('orders');
                    }}
                    className="text-left bg-[#FFFBEB] border-2 border-[#F59E0B] rounded-2xl p-4 hover:bg-[#FEF3C7] cursor-pointer"
                  >
                    <p className="text-xs font-bold text-[#B45309]">
                      নতুন অর্ডার অনুমোদনের অপেক্ষায়
                    </p>
                    <p className="font-display font-extrabold text-3xl text-[#92400E] mt-1 tabular-nums">
                      {pendingApprovals}টি
                    </p>
                  </button>
                )}
                {pendingVerifications > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setOrderFilter('Payment Verification Pending');
                      setTab('orders');
                    }}
                    className="text-left bg-[#FEF2F2] border-2 border-[#B91C1C] rounded-2xl p-4 hover:bg-[#FEE2E2] cursor-pointer"
                  >
                    <p className="text-xs font-bold text-[#B91C1C]">
                      বিকাশ/নগদ পেমেন্ট যাচাইয়ের অপেক্ষায়
                    </p>
                    <p className="font-display font-extrabold text-3xl text-[#991B1B] mt-1 tabular-nums">
                      {pendingVerifications}টি
                    </p>
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-[#E6DFD2] rounded-2xl p-4">
                <p className="text-xs font-semibold text-[#6B5D4D]">মোট আয়</p>
                <p className="font-display font-extrabold text-2xl text-[#1B1404] mt-1 tabular-nums">
                  {formatTaka(kpis.revenue)}
                </p>
              </div>
              <div className="bg-white border border-[#E6DFD2] rounded-2xl p-4">
                <p className="text-xs font-semibold text-[#6B5D4D]">
                  কনফার্মড অর্ডার
                </p>
                <p className="font-display font-extrabold text-2xl text-[#1B1404] mt-1 tabular-nums">
                  {kpis.validCount}
                </p>
              </div>
              <div className="bg-white border border-[#E6DFD2] rounded-2xl p-4">
                <p className="text-xs font-semibold text-[#6B5D4D]">মোট খরচ</p>
                <p className="font-display font-extrabold text-2xl text-[#B91C1C] mt-1 tabular-nums">
                  {formatTaka(kpis.totalExpenses)}
                </p>
              </div>
              <div className="bg-white border border-[#E6DFD2] rounded-2xl p-4">
                <p className="text-xs font-semibold text-[#6B5D4D]">নেট লাভ</p>
                <p className="font-display font-extrabold text-2xl text-[#166534] mt-1 tabular-nums">
                  {formatTaka(kpis.netProfit)}
                </p>
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-4">
              <div className="bg-white border border-[#E6DFD2] rounded-2xl p-5 space-y-3">
                <h2 className="font-display font-bold text-base">
                  পেমেন্ট মাধ্যম অনুযায়ী হিসাব
                </h2>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#E2136E] font-bold">বিকাশ (bKash)</span>
                    <span className="font-bold tabular-nums">
                      {formatTaka(kpis.bkashTotal)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#D9480F] font-bold">নগদ (Nagad)</span>
                    <span className="font-bold tabular-nums">
                      {formatTaka(kpis.nagadTotal)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#4B3F31] font-bold">ক্যাশ (Cash)</span>
                    <span className="font-bold tabular-nums">
                      {formatTaka(kpis.cashTotal)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#E6DFD2] rounded-2xl p-5 space-y-3">
                <h2 className="font-display font-bold text-base">
                  সর্বাধিক বিক্রিত খাবার
                </h2>
                {kpis.topDishes.length === 0 ? (
                  <p className="text-xs text-[#6B5D4D]">
                    এখনো কোনো কনফার্মড অর্ডার নেই।
                  </p>
                ) : (
                  <div className="space-y-2 text-sm">
                    {kpis.topDishes.map((d) => (
                      <div key={d.name} className="flex justify-between">
                        <span className="font-medium text-[#1B1404]">
                          {d.name}
                        </span>
                        <span className="font-bold text-[#6B5D4D] tabular-nums">
                          {d.qty}টি · {formatTaka(d.rev)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB: ORDERS & PAYMENT VERIFICATION */}
        {tab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#8E8172] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="অর্ডার আইডি, নাম, ফোন, ঠিকানা বা TrxID খুঁজুন..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-[#E6DFD2] text-sm"
                />
              </div>
              <select
                value={orderFilter}
                onChange={(e) => setOrderFilter(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-white border border-[#E6DFD2] text-xs font-bold"
              >
                <option value="ALL">সব স্ট্যাটাস</option>
                <option value="Pending Admin Approval">
                  অনুমোদনের অপেক্ষায়
                </option>
                <option value="Accepted - Payment Required">পেমেন্ট বাকি</option>
                <option value="Payment Verification Pending">
                  পেমেন্ট যাচাইয়ের অপেক্ষায়
                </option>
                <option value="Confirmed">কনফার্মড</option>
                <option value="Preparing">তৈরি হচ্ছে</option>
                <option value="Out for Delivery">ডেলিভারির পথে</option>
                <option value="Delivered">ডেলিভারড</option>
                <option value="Rejected by Admin">বাতিলকৃত</option>
              </select>
              <button
                type="button"
                onClick={() => setManualOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1B1404] text-[#FFCB05] text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                ম্যানুয়াল অর্ডার
              </button>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="bg-white border border-[#E6DFD2] rounded-2xl p-10 text-center text-sm text-[#6B5D4D]">
                কোনো অর্ডার পাওয়া যায়নি।
              </div>
            ) : (
              <div className="space-y-4">
                {filteredOrders.map((order) => {
                  const isPendingApp =
                    order.status === 'Pending Admin Approval';
                  const isPendingPay =
                    order.status === 'Payment Verification Pending';
                  const isConfirmedFlow = DELIVERY_STATUS_OPTIONS.includes(
                    order.status
                  );

                  return (
                    <div
                      key={order.id}
                      className={`bg-white border rounded-2xl p-5 space-y-3 ${
                        isPendingPay
                          ? 'border-[#B91C1C] ring-1 ring-[#B91C1C]/20'
                          : isPendingApp
                          ? 'border-[#F59E0B] ring-1 ring-[#F59E0B]/20'
                          : 'border-[#E6DFD2]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-display font-extrabold text-base">
                              #{order.id}
                            </span>
                            <span className="text-sm font-bold text-[#1B1404]">
                              {order.customerName}
                            </span>
                            <a
                              href={`tel:${order.customerPhone}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F0FDF4] text-[#166534] border border-[#BBF7D0] text-xs font-mono font-bold"
                            >
                              <Phone className="w-3 h-3" />
                              {order.customerPhone}
                            </a>
                          </div>
                          <p className="text-xs text-[#6B5D4D] mt-1">
                            {order.dateLabel} · {order.orderType}
                          </p>
                          {/* Structured A-to-Z Address Breakdown */}
                          <div className="mt-2 bg-[#FAF8F3] border border-[#EFE9DC] rounded-xl px-3 py-2 text-xs text-[#3F3528] space-y-0.5">
                            {order.addressDetails ? (
                              <>
                                <p>
                                  <strong>বাসা/ফ্ল্যাট:</strong>{' '}
                                  {order.addressDetails.houseFlat} ·{' '}
                                  <strong>রোড/ব্লক:</strong>{' '}
                                  {order.addressDetails.roadBlock}
                                </p>
                                <p>
                                  <strong>এলাকা/থানা:</strong>{' '}
                                  {order.addressDetails.areaThana} ·{' '}
                                  <strong>জেলা:</strong>{' '}
                                  {order.addressDetails.cityDistrict}
                                </p>
                                <p>
                                  <strong>ল্যান্ডমার্ক:</strong>{' '}
                                  {order.addressDetails.landmark}
                                </p>
                              </>
                            ) : (
                              <p>{order.addressText}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-display font-extrabold text-base text-[#B91C1C] tabular-nums">
                            {formatTaka(order.total)}
                          </span>
                          <span className="px-2.5 py-1 rounded-full bg-[#F3EEE2] text-[#1B1404] text-[11px] font-bold">
                            {ORDER_STATUS_BN[order.status]}
                          </span>
                        </div>
                      </div>

                      <div className="text-xs text-[#4B3F31] bg-[#FAF8F3] rounded-xl p-3 flex flex-wrap gap-x-4 gap-y-1">
                        {order.items.map((it, i) => (
                          <span key={`${it.name}-${i}`}>
                            <strong>{it.quantity}×</strong> {it.name} (
                            {formatTaka(it.price * it.quantity)})
                          </span>
                        ))}
                        <span className="text-[#6B5D4D]">
                          · ডেলিভারি চার্জ: {formatTaka(order.deliveryCharge)}
                        </span>
                      </div>

                      {isPendingApp && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={async () => {
                              setBusyId(order.id);
                              try {
                                await onAcceptOrder(order);
                                showToast(
                                  `#${order.id} অর্ডারটি গ্রহণ করা হয়েছে।`
                                );
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            <Check className="w-4 h-4" />
                            গ্রহণ করুন (Accept)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectModal({ order, mode: 'order' });
                              setRejectReason('');
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FEE2E2] hover:bg-[#FECACA] text-[#991B1B] text-xs font-bold cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" />
                            বাতিল করুন (Reject)
                          </button>
                        </div>
                      )}

                      {isPendingPay && (
                        <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-4 space-y-3">
                          <div className="grid sm:grid-cols-4 gap-2 text-xs">
                            <div>
                              <span className="text-[#6B5D4D] block">মাধ্যম</span>
                              <strong className="text-sm text-[#1B1404]">
                                {order.paymentMethod}
                              </strong>
                            </div>
                            <div>
                              <span className="text-[#6B5D4D] block">
                                প্রেরক নম্বর
                              </span>
                              <strong className="text-sm font-mono text-[#1B1404]">
                                {order.paymentSenderNumber}
                              </strong>
                            </div>
                            <div>
                              <span className="text-[#6B5D4D] block">
                                Transaction ID
                              </span>
                              <strong className="text-sm font-mono text-[#B91C1C]">
                                {order.paymentTxnId}
                              </strong>
                            </div>
                            <div>
                              <span className="text-[#6B5D4D] block">
                                প্রদত্ত টাকা
                              </span>
                              <strong className="text-sm text-[#166534] tabular-nums">
                                {formatTaka(order.paymentAmount || 0)}
                              </strong>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busyId === order.id}
                              onClick={async () => {
                                setBusyId(order.id);
                                try {
                                  await onVerifyPayment(order);
                                  showToast(
                                    `#${order.id} পেমেন্ট যাচাই ও কনফার্ম হয়েছে!`
                                  );
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              Verify &amp; Confirm Order
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectModal({ order, mode: 'payment' });
                                setRejectReason('');
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#FCA5A5] text-[#991B1B] text-xs font-bold cursor-pointer"
                            >
                              <XCircle className="w-4 h-4" />
                              Reject Payment
                            </button>
                          </div>
                        </div>
                      )}

                      {isConfirmedFlow && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="text-xs font-bold text-[#5B4F41]">
                            ডেলিভারি স্ট্যাটাস:
                          </span>
                          <select
                            value={order.status}
                            disabled={busyId === order.id}
                            onChange={async (e) => {
                              const next = e.target.value as OrderStatus;
                              setBusyId(order.id);
                              try {
                                await onUpdateOrderStatus(order, next);
                                showToast(
                                  `#${order.id} → ${ORDER_STATUS_BN[next]}`
                                );
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#FAF8F3] border border-[#E6DFD2] text-xs font-bold"
                          >
                            {DELIVERY_STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {ORDER_STATUS_BN[st]}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {/* Order Customer <-> Admin Messages */}
                      {(() => {
                        const msgs = orderMessages.filter(
                          (m) => m.orderId === order.id
                        );
                        const unreadMsgs = msgs.filter(
                          (m) => m.senderRole === 'customer' && !m.read
                        ).length;
                        const isOpen = openChatOrderId === order.id;
                        const draft = replyDrafts[order.id] || '';
                        return (
                          <div className="pt-2 border-t border-[#EFE9DC]">
                            <button
                              type="button"
                              onClick={async () => {
                                const nextOpen = isOpen ? null : order.id;
                                setOpenChatOrderId(nextOpen);
                                if (nextOpen && unreadMsgs > 0) {
                                  await onMarkOrderMessagesRead(order.id);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B1404] hover:text-[#B91C1C] cursor-pointer"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              গ্রাহকের মেসেজ ({msgs.length})
                              {unreadMsgs > 0 && (
                                <span className="px-1.5 py-0.5 rounded-full bg-[#B91C1C] text-white text-[10px]">
                                  {unreadMsgs} নতুন
                                </span>
                              )}
                            </button>

                            {isOpen && (
                              <div className="mt-2.5 bg-[#FAF8F3] border border-[#E6DFD2] rounded-xl p-3 space-y-2.5">
                                {msgs.length === 0 ? (
                                  <p className="text-xs text-[#6B5D4D]">
                                    এই অর্ডারে এখনো কোনো মেসেজ নেই।
                                  </p>
                                ) : (
                                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                                    {msgs.map((m) => (
                                      <div
                                        key={m.id}
                                        className={`p-2 rounded-lg text-xs max-w-[85%] ${
                                          m.senderRole === 'admin'
                                            ? 'bg-[#1B1404] text-white ml-auto'
                                            : 'bg-white border border-[#E6DFD2] text-[#1B1404]'
                                        }`}
                                      >
                                        <p className="font-bold text-[10px] opacity-75">
                                          {m.senderRole === 'admin'
                                            ? 'এডমিন'
                                            : m.senderName}{' '}
                                          · {m.dateLabel}
                                        </p>
                                        <p className="mt-0.5 leading-relaxed">
                                          {m.text}
                                        </p>
                                      </div>
                                    ))}
                                  </div>
                                )}
                                <div className="flex gap-2">
                                  <input
                                    type="text"
                                    value={draft}
                                    onChange={(e) =>
                                      setReplyDrafts((prev) => ({
                                        ...prev,
                                        [order.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="গ্রাহককে উত্তর লিখুন..."
                                    className="flex-1 px-3 py-2 rounded-lg bg-white border border-[#E6DFD2] text-xs"
                                  />
                                  <button
                                    type="button"
                                    disabled={
                                      !draft.trim() || sendingReplyId === order.id
                                    }
                                    onClick={async () => {
                                      setSendingReplyId(order.id);
                                      try {
                                        await onSendAdminMessage(
                                          order,
                                          draft.trim()
                                        );
                                        setReplyDrafts((prev) => ({
                                          ...prev,
                                          [order.id]: '',
                                        }));
                                        showToast('উত্তর পাঠানো হয়েছে!');
                                      } finally {
                                        setSendingReplyId(null);
                                      }
                                    }}
                                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#B91C1C] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                    পাঠান
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB: LEDGER, SOFT-ARCHIVE EXPENSES & IMMUTABLE AUDIT LOG */}
        {tab === 'ledger' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-4 text-sm font-bold flex-wrap">
                <span>আয়: {formatTaka(kpis.revenue)}</span>
                <span className="text-[#B91C1C]">
                  খরচ: {formatTaka(kpis.totalExpenses)}
                </span>
                <span className="text-[#166534]">
                  নেট লাভ: {formatTaka(kpis.netProfit)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowArchivedExpenses((v) => !v)}
                  className="px-3.5 py-2 rounded-full bg-white border border-[#E6DFD2] text-xs font-bold cursor-pointer hover:bg-[#F3EEE2]"
                >
                  {showArchivedExpenses
                    ? 'শুধু সক্রিয় খরচ দেখুন'
                    : 'আর্কাইভসহ সব দেখুন'}
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#E6DFD2] text-xs font-bold cursor-pointer hover:bg-[#F3EEE2]"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV ব্যাকআপ
                </button>
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const amt = Number(expAmt);
                if (!expTitle.trim() || !Number.isFinite(amt) || amt <= 0)
                  return;
                await onAddExpense({
                  title: expTitle.trim(),
                  category: expCat,
                  amount: amt,
                });
                setExpTitle('');
                setExpAmt('');
                showToast('খরচ স্থায়ীভাবে সেভ হয়েছে।');
              }}
              className="bg-white border border-[#E6DFD2] rounded-2xl p-4 grid sm:grid-cols-4 gap-3 items-end"
            >
              <div>
                <label className="text-xs font-bold text-[#5B4F41] block mb-1">
                  খরচের বিবরণ
                </label>
                <input
                  type="text"
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="যেমন: মুরগি ও মসলা ক্রয়"
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#5B4F41] block mb-1">
                  খাত
                </label>
                <select
                  value={expCat}
                  onChange={(e) => setExpCat(e.target.value as ExpenseCategory)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
                >
                  {(Object.keys(EXPENSE_CATEGORY_BN) as ExpenseCategory[]).map(
                    (k) => (
                      <option key={k} value={k}>
                        {EXPENSE_CATEGORY_BN[k]}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-[#5B4F41] block mb-1">
                  টাকা (৳)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={expAmt}
                  onChange={(e) => setExpAmt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="h-10 rounded-xl bg-[#B91C1C] text-white font-bold text-sm cursor-pointer hover:bg-[#991B1B]"
              >
                + খরচ যোগ করুন
              </button>
            </form>

            <div className="bg-white border border-[#E6DFD2] rounded-2xl overflow-hidden divide-y divide-[#EFE9DC]">
              {displayedExpenses.length === 0 ? (
                <p className="p-8 text-center text-sm text-[#6B5D4D]">
                  এখনো কোনো খরচ যোগ করা হয়নি।
                </p>
              ) : (
                displayedExpenses.map((exp) => (
                  <div
                    key={exp.id}
                    className={`px-4 py-3 flex items-center justify-between gap-3 ${
                      exp.archived ? 'bg-[#FAF8F3] opacity-70' : ''
                    }`}
                  >
                    <div>
                      <p className="font-bold text-sm text-[#1B1404]">
                        {exp.title}{' '}
                        {exp.archived && (
                          <span className="text-[10px] font-bold text-[#6B5D4D] bg-[#EFE9DC] px-2 py-0.5 rounded-full ml-1">
                            আর্কাইভড
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#6B5D4D]">
                        {EXPENSE_CATEGORY_BN[exp.category]} · {exp.dateLabel}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-bold text-sm tabular-nums ${
                          exp.archived
                            ? 'line-through text-[#8E8172]'
                            : 'text-[#B91C1C]'
                        }`}
                      >
                        -{formatTaka(exp.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await onToggleArchiveExpense(exp);
                          showToast(
                            exp.archived
                              ? 'খরচ পুনরুদ্ধার হয়েছে।'
                              : 'খরচ আর্কাইভে রাখা হয়েছে (মুছে যায়নি)।'
                          );
                        }}
                        title={
                          exp.archived ? 'পুনরুদ্ধার করুন' : 'আর্কাইভ করুন'
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] border border-[#E6DFD2] text-[11px] font-bold text-[#4B3F31] hover:bg-[#EFE9DC] cursor-pointer"
                      >
                        {exp.archived ? (
                          <>
                            <ArchiveRestore className="w-3.5 h-3.5" />
                            পুনরুদ্ধার
                          </>
                        ) : (
                          <>
                            <Archive className="w-3.5 h-3.5" />
                            আর্কাইভ
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Permanent Immutable Financial Audit Log */}
            <section className="space-y-3">
              <h2 className="font-display font-bold text-base flex items-center gap-2 text-[#1B1404]">
                <History className="w-4 h-4 text-[#B91C1C]" />
                স্থায়ী অডিট লগ (কখনো মুছে যায় না)
              </h2>
              <div className="bg-white border border-[#E6DFD2] rounded-2xl overflow-hidden divide-y divide-[#EFE9DC] max-h-80 overflow-y-auto">
                {auditLogs.length === 0 ? (
                  <p className="p-6 text-center text-xs text-[#6B5D4D]">
                    অর্ডার, পেমেন্ট ও খরচের প্রতিটি পরিবর্তন এখানে স্বয়ংক্রিয়ভাবে
                    স্থায়ীভাবে সংরক্ষিত থাকবে।
                  </p>
                ) : (
                  auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-bold text-[#1B1404]">
                          {log.action}
                        </span>
                        <span className="text-[#5B4F41] ml-2">
                          {log.summary}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#8E8172] shrink-0">
                        {log.dateLabel}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {/* TAB: BANNERS */}
        {tab === 'banners' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#5B4F41]">
                সর্বোচ্চ {MAX_BANNERS}টি ব্যানার যোগ করা যাবে (ব্যানারের লেখা
                ইংরেজিতে রাখা যাবে)।
              </p>
              <button
                type="button"
                disabled={banners.length >= MAX_BANNERS}
                onClick={() =>
                  setEditingBanner({
                    id: slugifyId('banner', 'slide'),
                    kicker: 'Special Offer',
                    headlineLines: ['Fresh.', 'Delicious.', 'Today.'],
                    subLines: ['Order now at Flavor Heaven.'],
                    ctaLabel: 'Order Now',
                    targetCategory: categories[0]?.id || 'burger-sandwich',
                    image: BANNER_IMAGE_PRESETS[0].url,
                    bgColor: '#9E1416',
                    accentColor: '#FFCB05',
                    buttonBgColor: '#FAF8F3',
                    buttonTextColor: '#9E1416',
                    textColor: '#FFFFFF',
                    active: true,
                    sortOrder: banners.length + 1,
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#B91C1C] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                নতুন ব্যানার যোগ করুন
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {banners.map((b, idx) => (
                <div
                  key={b.id}
                  className="bg-white border border-[#E6DFD2] rounded-2xl overflow-hidden flex flex-col"
                >
                  <div
                    className="h-32 p-4 flex flex-col justify-between relative"
                    style={{ backgroundColor: b.bgColor, color: b.textColor }}
                  >
                    <p
                      className="text-[11px] font-bold"
                      style={{ color: b.accentColor }}
                    >
                      {b.kicker}
                    </p>
                    <p className="font-display font-extrabold text-lg leading-tight">
                      {b.headlineLines.join(' ')}
                    </p>
                  </div>
                  <div className="p-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onSwapBannerOrder(b, banners[idx - 1])}
                        className="p-1.5 rounded-lg border border-[#E6DFD2] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === banners.length - 1}
                        onClick={() => onSwapBannerOrder(b, banners[idx + 1])}
                        className="p-1.5 rounded-lg border border-[#E6DFD2] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSaveBanner({ ...b, active: b.active === false })
                        }
                        className="p-1.5 rounded-lg border border-[#E6DFD2] cursor-pointer"
                      >
                        {b.active === false ? (
                          <EyeOff className="w-3.5 h-3.5 text-[#8E8172]" />
                        ) : (
                          <Eye className="w-3.5 h-3.5 text-[#166534]" />
                        )}
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingBanner(b)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#FFCB05] text-[#1B1404] text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" />
                        এডিট
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteBanner(b.id);
                          showToast('ব্যানার সরানো হয়েছে।');
                        }}
                        className="p-1.5 rounded-lg text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB: CATEGORIES */}
        {tab === 'categories' && (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newCatLabel.trim()) return;
                await onSaveCategory({
                  id: slugifyId(newCatLabel, 'cat'),
                  label: newCatLabel.trim(),
                  iconKey: newCatIcon,
                  sortOrder: categories.length + 1,
                });
                setNewCatLabel('');
                showToast('নতুন ক্যাটাগরি যোগ হয়েছে!');
              }}
              className="bg-white border border-[#E6DFD2] rounded-2xl p-4 flex flex-wrap gap-3 items-end"
            >
              <div className="flex-1 min-w-[200px]">
                <label className="text-xs font-bold text-[#5B4F41] block mb-1">
                  ক্যাটাগরির নাম
                </label>
                <input
                  type="text"
                  required
                  value={newCatLabel}
                  onChange={(e) => setNewCatLabel(e.target.value)}
                  placeholder="যেমন: পিৎজা ও পাস্তা"
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#5B4F41] block mb-1">
                  আইকন
                </label>
                <select
                  value={newCatIcon}
                  onChange={(e) =>
                    setNewCatIcon(e.target.value as CategoryIconKey)
                  }
                  className="px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
                >
                  {CATEGORY_ICON_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="h-10 px-5 rounded-xl bg-[#B91C1C] text-white font-bold text-sm cursor-pointer"
              >
                + যোগ করুন
              </button>
            </form>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="bg-white border border-[#E6DFD2] rounded-2xl p-3.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#FAF8F3] flex items-center justify-center">
                      <CategoryIcon iconKey={cat.iconKey} />
                    </div>
                    <span className="font-bold text-sm text-[#1B1404]">
                      {cat.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditingCat(cat)}
                      className="p-2 rounded-lg hover:bg-[#F3EEE2] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteCategory(cat.id);
                        showToast('ক্যাটাগরি সরানো হয়েছে।');
                      }}
                      className="p-2 rounded-lg text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB: MENU ITEMS */}
        {tab === 'menu' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() =>
                  setEditingDish({
                    id: slugifyId('dish', 'item'),
                    name: '',
                    category: categories[0]?.id || 'burger-sandwich',
                    price: 250,
                    description: '',
                    image: BANNER_IMAGE_PRESETS[2].url,
                    popular: false,
                    isSpicy: false,
                    prepTime: '১৫ মিনিট',
                    calories: '৪৫০ ক্যালরি',
                    rating: 4.8,
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                নতুন খাবার যোগ করুন
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {menuItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-[#E6DFD2] rounded-2xl p-3.5 flex flex-col justify-between gap-3"
                >
                  <div className="flex gap-3">
                    <div className="w-16 h-16 rounded-xl bg-[#FAF8F3] overflow-hidden shrink-0">
                      <DishVisual item={item} className="w-full h-full" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-[#1B1404] line-clamp-1">
                        {item.name}
                      </h3>
                      <p className="font-extrabold text-sm text-[#B91C1C] tabular-nums mt-0.5">
                        {formatTaka(item.price)}
                      </p>
                      <p className="text-[11px] text-[#6B5D4D] line-clamp-2 mt-0.5">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingDish(item)}
                      className="px-3 py-1.5 rounded-lg bg-[#FFCB05] text-[#1B1404] text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Pencil className="w-3 h-3" />
                      এডিট
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteMenuItem(item.id);
                        showToast('খাবার সরানো হয়েছে।');
                      }}
                      className="p-1.5 rounded-lg text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB: PAYMENT, WHATSAPP, RULES, STORE SETTINGS & ADMIN LOGIN CHANGE */}
        {tab === 'settings' && (
          <div className="space-y-6 max-w-2xl">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await onSaveStoreConfig(cfgDraft);
                showToast('পেমেন্ট, WhatsApp ও স্টোর সেটিংস স্থায়ীভাবে সেভ হয়েছে!');
              }}
              className="bg-white border border-[#E6DFD2] rounded-2xl p-6 space-y-4"
            >
              <h2 className="font-display font-bold text-lg">
                বিকাশ / নগদ পেমেন্ট, WhatsApp ও ডেলিভারি চার্জ
              </h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#E2136E] block mb-1">
                    bKash নম্বর *
                  </label>
                  <input
                    type="text"
                    required
                    value={cfgDraft.bkashNumber}
                    onChange={(e) =>
                      setCfgDraft({ ...cfgDraft, bkashNumber: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#D9480F] block mb-1">
                    Nagad নম্বর *
                  </label>
                  <input
                    type="text"
                    required
                    value={cfgDraft.nagadNumber}
                    onChange={(e) =>
                      setCfgDraft({ ...cfgDraft, nagadNumber: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#166534] block mb-1">
                    WhatsApp নম্বর (বাটনে নম্বর হাইড থাকবে)
                  </label>
                  <input
                    type="tel"
                    value={cfgDraft.whatsappNumber || ''}
                    onChange={(e) =>
                      setCfgDraft({
                        ...cfgDraft,
                        whatsappNumber: e.target.value,
                      })
                    }
                    placeholder="017XXXXXXXX"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#1B1404] block mb-1">
                    ডেলিভারি চার্জ (৳) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={cfgDraft.deliveryCharge}
                    onChange={(e) =>
                      setCfgDraft({
                        ...cfgDraft,
                        deliveryCharge: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#5B4F41] block mb-1">
                  পেমেন্ট নির্দেশনা
                </label>
                <textarea
                  rows={2}
                  value={cfgDraft.paymentNote}
                  onChange={(e) =>
                    setCfgDraft({ ...cfgDraft, paymentNote: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#5B4F41] block mb-1">
                  অর্ডার নিয়মাবলি (গ্রাহকদের জন্য Order Rules)
                </label>
                <textarea
                  rows={5}
                  value={cfgDraft.orderRulesText || ''}
                  onChange={(e) =>
                    setCfgDraft({ ...cfgDraft, orderRulesText: e.target.value })
                  }
                  placeholder="অর্ডার করার নিয়ম ও ডেলিভারি চার্জ পেমেন্ট পদ্ধতি..."
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm leading-relaxed"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#B91C1C] block mb-1">
                  আজকের বিশেষ অফার ব্যানার (খালি রাখলে দেখাবে না)
                </label>
                <input
                  type="text"
                  value={cfgDraft.offerBadge || ''}
                  onChange={(e) =>
                    setCfgDraft({ ...cfgDraft, offerBadge: e.target.value })
                  }
                  placeholder="যেমন: আজকের অফার: ৳১,০০০+ অর্ডারে বিশেষ ছাড়!"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
                />
              </div>

              <div className="pt-3 border-t border-[#EFE9DC] grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#5B4F41] block mb-1">
                    ব্র্যান্ড নাম
                  </label>
                  <input
                    type="text"
                    required
                    value={cfgDraft.brandName}
                    onChange={(e) =>
                      setCfgDraft({ ...cfgDraft, brandName: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#5B4F41] block mb-1">
                    ট্যাগলাইন
                  </label>
                  <input
                    type="text"
                    value={cfgDraft.tagline}
                    onChange={(e) =>
                      setCfgDraft({ ...cfgDraft, tagline: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#5B4F41] block mb-1">
                    হোম ঠিকানা (ডেলিভারি বার)
                  </label>
                  <input
                    type="text"
                    value={cfgDraft.deliveryLabel}
                    onChange={(e) =>
                      setCfgDraft({
                        ...cfgDraft,
                        deliveryLabel: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#5B4F41] block mb-1">
                    ডেলিভারি সময়
                  </label>
                  <input
                    type="text"
                    value={cfgDraft.deliveryEta}
                    onChange={(e) =>
                      setCfgDraft({ ...cfgDraft, deliveryEta: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#5B4F41] block mb-1">
                    ফুটার ঠিকানা
                  </label>
                  <input
                    type="text"
                    value={cfgDraft.footerAddress}
                    onChange={(e) =>
                      setCfgDraft({
                        ...cfgDraft,
                        footerAddress: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#5B4F41] block mb-1">
                    ফোন নম্বর
                  </label>
                  <input
                    type="text"
                    value={cfgDraft.footerPhone}
                    onChange={(e) =>
                      setCfgDraft({ ...cfgDraft, footerPhone: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-[#5B4F41] block mb-1">
                    খোলার সময়সূচি
                  </label>
                  <input
                    type="text"
                    value={cfgDraft.footerHours}
                    onChange={(e) =>
                      setCfgDraft({ ...cfgDraft, footerHours: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="px-6 py-3 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white font-bold text-sm cursor-pointer"
              >
                সেটিংস সেভ করুন
              </button>
            </form>

            {/* Admin Login Credentials Change (Password & Phone Number) */}
            <div className="bg-white border border-[#E6DFD2] rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-[#1B1404]" />
                <h2 className="font-display font-bold text-lg">
                  এডমিন লগইন তথ্য পরিবর্তন (পাসওয়ার্ড ও ফোন নম্বর)
                </h2>
              </div>
              <p className="text-xs text-[#6B5D4D] leading-relaxed">
                নিরাপত্তার জন্য পাসওয়ার্ড বা লগইন ফোন নম্বর পরিবর্তন করতে প্রথমে
                আপনার <strong>বর্তমান পাসওয়ার্ড</strong> দিতে হবে।
              </p>

              <div>
                <label className="text-xs font-bold text-[#4B3F31] block mb-1">
                  বর্তমান পাসওয়ার্ড *
                </label>
                <input
                  type="password"
                  value={credCurrentPass}
                  onChange={(e) => setCredCurrentPass(e.target.value)}
                  placeholder="আপনার বর্তমান পাসওয়ার্ড লিখুন"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-[#EFE9DC]">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-[#1B1404] block">
                    নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)
                  </label>
                  <input
                    type="password"
                    value={credNewPass}
                    onChange={(e) => setCredNewPass(e.target.value)}
                    placeholder="নতুন পাসওয়ার্ড"
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
                  />
                  <input
                    type="password"
                    value={credConfirmPass}
                    onChange={(e) => setCredConfirmPass(e.target.value)}
                    placeholder="পুনরায় নতুন পাসওয়ার্ড"
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
                  />
                  <button
                    type="button"
                    disabled={credBusy !== null}
                    onClick={async () => {
                      setCredFeedback(null);
                      if (!credCurrentPass) {
                        setCredFeedback({
                          kind: 'err',
                          text: 'প্রথমে বর্তমান পাসওয়ার্ড দিন।',
                        });
                        return;
                      }
                      if (credNewPass.length < 6) {
                        setCredFeedback({
                          kind: 'err',
                          text: 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
                        });
                        return;
                      }
                      if (credNewPass !== credConfirmPass) {
                        setCredFeedback({
                          kind: 'err',
                          text: 'নতুন পাসওয়ার্ড দুইটি মিলেনি।',
                        });
                        return;
                      }
                      setCredBusy('pass');
                      try {
                        await changeAdminPassword(credCurrentPass, credNewPass);
                        setCredCurrentPass('');
                        setCredNewPass('');
                        setCredConfirmPass('');
                        setCredFeedback({
                          kind: 'ok',
                          text: 'এডমিন পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!',
                        });
                      } catch (err) {
                        const raw =
                          err instanceof Error ? err.message : String(err);
                        setCredFeedback({
                          kind: 'err',
                          text:
                            raw.includes('wrong-password') ||
                            raw.includes('invalid-credential')
                              ? 'বর্তমান পাসওয়ার্ডটি ভুল হয়েছে।'
                              : 'পাসওয়ার্ড পরিবর্তন করা যায়নি। পুনরায় লগইন করে চেষ্টা করুন।',
                        });
                      } finally {
                        setCredBusy(null);
                      }
                    }}
                    className="px-4 py-2 rounded-full bg-[#1B1404] text-[#FFCB05] text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {credBusy === 'pass'
                      ? 'পরিবর্তন হচ্ছে...'
                      : 'পাসওয়ার্ড পরিবর্তন করুন'}
                  </button>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-[#1B1404] block">
                    নতুন এডমিন লগইন ফোন নম্বর
                  </label>
                  <input
                    type="tel"
                    value={credNewPhone}
                    onChange={(e) => setCredNewPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm font-mono"
                  />
                  <button
                    type="button"
                    disabled={credBusy !== null}
                    onClick={async () => {
                      setCredFeedback(null);
                      if (!credCurrentPass) {
                        setCredFeedback({
                          kind: 'err',
                          text: 'প্রথমে বর্তমান পাসওয়ার্ড দিন।',
                        });
                        return;
                      }
                      if (!isValidBdPhone(credNewPhone)) {
                        setCredFeedback({
                          kind: 'err',
                          text: 'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (017XXXXXXXX)।',
                        });
                        return;
                      }
                      setCredBusy('phone');
                      try {
                        await changeAdminPhone(credCurrentPass, credNewPhone);
                        setCredCurrentPass('');
                        setCredNewPhone('');
                        setCredFeedback({
                          kind: 'ok',
                          text: 'লগইন ফোন নম্বর পরিবর্তন হয়েছে! পরের বার নতুন নম্বর দিয়ে লগইন করুন।',
                        });
                      } catch (err) {
                        const raw =
                          err instanceof Error ? err.message : String(err);
                        setCredFeedback({
                          kind: 'err',
                          text:
                            raw.includes('wrong-password') ||
                            raw.includes('invalid-credential')
                              ? 'বর্তমান পাসওয়ার্ডটি ভুল হয়েছে।'
                              : raw.includes('email-already-in-use')
                              ? 'এই নম্বরটি আগে থেকেই ব্যবহৃত হচ্ছে।'
                              : raw.includes('operation-not-allowed')
                              ? 'Firebase Console → Authentication → Settings থেকে Email enumeration protection বন্ধ করলে সরাসরি নম্বর বদলানো যাবে।'
                              : 'ফোন নম্বর পরিবর্তন করা যায়নি। আবার চেষ্টা করুন।',
                        });
                      } finally {
                        setCredBusy(null);
                      }
                    }}
                    className="px-4 py-2 rounded-full bg-white border border-[#1B1404] text-[#1B1404] text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {credBusy === 'phone'
                      ? 'পরিবর্তন হচ্ছে...'
                      : 'লগইন নম্বর পরিবর্তন করুন'}
                  </button>
                </div>
              </div>

              {credFeedback && (
                <p
                  className={`text-xs font-semibold rounded-xl px-3.5 py-2.5 ${
                    credFeedback.kind === 'ok'
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-[#FEE2E2] text-[#991B1B]'
                  }`}
                >
                  {credFeedback.text}
                </p>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-[#E6DFD2] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bell className="w-5 h-5 text-[#166534]" />
                  <h3 className="font-display font-bold text-lg text-[#1B1404]">
                    ফোন বন্ধ / ব্রাউজার ক্লোজ অ্যালার্ট (টেলিগ্রাম)
                  </h3>
                </div>
                <span
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                    tgConfigured
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-[#FEF3C7] text-[#92400E]'
                  }`}
                >
                  {tgConfigured === null
                    ? 'যাচাই হচ্ছে...'
                    : tgConfigured
                    ? 'চালু আছে'
                    : 'সেটআপ বাকি'}
                </span>
              </div>
              <p className="text-xs text-[#6B5D4D] leading-relaxed">
                ফোনের স্ক্রিন লক থাকলেও বা ব্রাউজার সম্পূর্ণ বন্ধ থাকলেও নতুন অর্ডার, পেমেন্ট তথ্য ও মেসেজের অ্যালার্ট সরাসরি আপনার ফোনের Telegram অ্যাপে বাজবে (সম্পূর্ণ ফ্রি)। নিরাপত্তার জন্য বট টোকেন ও চ্যাট আইডি শুধু AI Studio-এর Secrets প্যানেলে (<code className="font-mono text-[#1B1404]">TELEGRAM_BOT_TOKEN</code> এবং <code className="font-mono text-[#1B1404]">TELEGRAM_CHAT_ID</code>) বসাতে হয়।
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={tgTesting}
                  onClick={async () => {
                    setTgTesting(true);
                    setTgFeedback(null);
                    const result = await sendAdminTelegramAlert({
                      eventType: 'test',
                    });
                    setTgConfigured(result.configured);
                    if (result.sent) {
                      setTgFeedback({
                        kind: 'ok',
                        text: 'টেস্ট অ্যালার্ট পাঠানো হয়েছে! আপনার ফোনের Telegram চেক করুন।',
                      });
                    } else if (!result.configured) {
                      setTgFeedback({
                        kind: 'err',
                        text: 'এখনো TELEGRAM_BOT_TOKEN এবং TELEGRAM_CHAT_ID সেট করা হয়নি। AI Studio Secrets-এ বসিয়ে আবার টেস্ট করুন।',
                      });
                    } else {
                      setTgFeedback({
                        kind: 'err',
                        text: result.error || 'টেলিগ্রাম অ্যালার্ট পাঠানো যায়নি।',
                      });
                    }
                    setTgTesting(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#166534] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  {tgTesting ? 'পাঠানো হচ্ছে...' : 'টেস্ট টেলিগ্রাম অ্যালার্ট পাঠান'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await getTelegramStatus();
                    setTgConfigured(ok);
                    showToast(
                      ok
                        ? 'টেলিগ্রাম অ্যালার্ট চালু আছে!'
                        : 'টেলিগ্রাম এখনো সেটআপ হয়নি।'
                    );
                  }}
                  className="px-4 py-2 rounded-full border border-[#E6DFD2] bg-white text-[#1B1404] text-xs font-bold cursor-pointer"
                >
                  স্ট্যাটাস রিফ্রেশ
                </button>
              </div>
              {tgFeedback && (
                <p
                  className={`text-xs font-semibold rounded-xl px-3.5 py-2.5 ${
                    tgFeedback.kind === 'ok'
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-[#FEE2E2] text-[#991B1B]'
                  }`}
                >
                  {tgFeedback.text}
                </p>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-[#E6DFD2] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-[#B91C1C]" />
                  <h3 className="font-display font-bold text-lg text-[#1B1404]">
                    অ্যাপ ডাউনলোড ও APK (শুধু এডমিন)
                  </h3>
                </div>
                <span
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                    pwaInstalled
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-[#FEF3C7] text-[#92400E]'
                  }`}
                >
                  {pwaInstalled ? 'ইনস্টল করা আছে' : 'ইনস্টলের জন্য প্রস্তুত'}
                </span>
              </div>

              <p className="text-xs text-[#6B5D4D] leading-relaxed">
                এই অপশনটি শুধু এডমিন প্যানেলের ভিতরেই দেখা যায় — সাধারণ গ্রাহকদের হোমপেজে দেখা যাবে না। আপনার ফোনে Flavor Heaven সরাসরি অ্যাপ হিসেবে ইনস্টল করতে পারেন অথবা নিচের নির্দেশনা মেনে ফ্রি `.apk` ফাইল বানিয়ে রাখতে পারেন।
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                {pwaInstalled ? (
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#DCFCE7] text-[#166534] text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    আপনার ফোনে অ্যাপটি ইতিমধ্যেই ইনস্টল আছে
                  </span>
                ) : pwaInstallable ? (
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await triggerPwaInstall();
                      if (ok) {
                        showToast('Flavor Heaven অ্যাপ সফলভাবে ইনস্টল হয়েছে!');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#1B1404] text-[#FFCB05] text-xs font-bold cursor-pointer hover:opacity-95"
                  >
                    <Download className="w-4 h-4" />
                    এখনই অ্যাপ ইনস্টল / ডাউনলোড করুন
                  </button>
                ) : (
                  <div className="w-full bg-[#FAF8F3] border border-[#E6DFD2] rounded-xl p-3.5 text-xs text-[#4B3F31] space-y-1.5">
                    <p className="font-bold text-[#1B1404]">
                      {pwaIsIOS
                        ? 'iPhone / iPad-এ ইনস্টল করার নিয়ম:'
                        : 'Android Chrome-এ সরাসরি অ্যাপ ইনস্টল করার নিয়ম:'}
                    </p>
                    {pwaIsIOS ? (
                      <p>
                        ১. Safari-এর নিচের <strong>Share</strong> বাটনে চাপ দিন।
                        <br />
                        ২. <strong>Add to Home Screen</strong> নির্বাচন করে <strong>Add</strong> দিন।
                      </p>
                    ) : (
                      <p>
                        ১. Chrome-এ লাইভ সাইট <strong>flavor-heaven.ai.studio</strong> খুলুন।
                        <br />
                        ২. উপরের ডানদিকের <strong>⋮</strong> মেনুতে চাপ দিয়ে <strong>Install app</strong> বা <strong>Add to Home screen</strong> চাপুন — ফোনে Flavor Heaven লোগোসহ অ্যাপ চলে আসবে!
                      </p>
                    )}
                  </div>
                )}

                {safeApkUrl && (
                  <a
                    href={safeApkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#166534] text-white text-xs font-bold"
                  >
                    <Download className="w-4 h-4" />
                    APK ফাইল ডাউনলোড করুন
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <div className="border-t border-[#EFE9DC] pt-4 space-y-3">
                <p className="text-xs font-bold text-[#1B1404]">
                  GitHub দিয়ে ১-ক্লিকে `.apk` ডাউনলোড
                </p>
                <p className="text-xs text-[#6B5D4D] leading-relaxed">
                  GitHub-এ পুশ করার পর অটোমেটিক <code className="font-mono text-[#1B1404]">FlavorHeaven.apk</code> তৈরি হবে। নিচে শুধু আপনার GitHub রিপো লিংক (<code className="font-mono text-[#1B1404]">https://github.com/username/repo</code>) অথবা ডাইরেক্ট APK লিংক বসিয়ে সেভ করলেই উপরে <strong>১-ক্লিকে ডাউনলোড বাটন</strong> চলে আসবে!
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(liveSiteUrl);
                        showToast('লাইভ লিংক কপি হয়েছে!');
                      } catch {
                        showToast(liveSiteUrl);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#E6DFD2] text-[#1B1404] text-xs font-bold cursor-pointer hover:bg-[#F3EEE2]"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    লিংক কপি করুন
                  </button>
                  <a
                    href="https://www.pwabuilder.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFCB05] text-[#1B1404] text-xs font-bold"
                  >
                    PWABuilder খুলুন
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                <div className="space-y-2 pt-1">
                  <label className="text-xs font-bold text-[#4B3F31] block">
                    GitHub রিপো অথবা APK লিংক
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="url"
                      value={apkLinkInput}
                      onChange={(e) => {
                        setApkLinkInput(e.target.value);
                        setApkSavedMsg(null);
                      }}
                      placeholder="https://github.com/your-name/flavor-heaven"
                      className="flex-1 min-w-[220px] px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = apkLinkInput.trim();
                        if (trimmed && !safeApkUrl) {
                          setApkSavedMsg({
                            kind: 'err',
                            text: 'সঠিক https:// লিংক দিন।',
                          });
                          return;
                        }
                        try {
                          if (trimmed) {
                            localStorage.setItem('fh_admin_apk_url_v1', trimmed);
                            setApkSavedMsg({
                              kind: 'ok',
                              text: 'APK ডাউনলোড লিংক সেভ হয়েছে!',
                            });
                          } else {
                            localStorage.removeItem('fh_admin_apk_url_v1');
                            setApkSavedMsg({
                              kind: 'ok',
                              text: 'APK লিংক সরানো হয়েছে।',
                            });
                          }
                        } catch {
                          setApkSavedMsg({
                            kind: 'err',
                            text: 'লিংক সেভ করা যায়নি।',
                          });
                        }
                      }}
                      className="px-4 py-2 rounded-full bg-[#1B1404] text-[#FFCB05] text-xs font-bold cursor-pointer"
                    >
                      সেভ করুন
                    </button>
                  </div>
                  {apkSavedMsg && (
                    <p
                      className={`text-xs font-semibold ${
                        apkSavedMsg.kind === 'ok'
                          ? 'text-[#166534]'
                          : 'text-[#991B1B]'
                      }`}
                    >
                      {apkSavedMsg.text}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Reject Reason Modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 bg-[#1B1404]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-display font-bold text-lg text-[#991B1B]">
              {rejectModal.mode === 'order'
                ? `অর্ডার #${rejectModal.order.id} বাতিল করবেন?`
                : `অর্ডার #${rejectModal.order.id} এর পেমেন্ট বাতিল করবেন?`}
            </h3>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="গ্রাহকের জন্য কারণ লিখুন (ঐচ্ছিক)..."
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModal(null)}
                className="px-4 py-2 rounded-full border border-[#E6DFD2] text-xs font-bold cursor-pointer"
              >
                ফিরে যান
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = rejectModal;
                  setRejectModal(null);
                  if (target.mode === 'order') {
                    await onRejectOrder(target.order, rejectReason.trim());
                    showToast('অর্ডার বাতিল করা হয়েছে।');
                  } else {
                    await onRejectPayment(target.order, rejectReason.trim());
                    showToast('পেমেন্ট বাতিল করা হয়েছে।');
                  }
                }}
                className="px-4 py-2 rounded-full bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
              >
                নিশ্চিত করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual Order Modal */}
      {manualOpen && (
        <div className="fixed inset-0 z-50 bg-[#1B1404]/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const dish = menuItems.find((m) => m.id === mDishId);
              if (!dish) return;
              await onCreateManualOrder({
                customerName: mName.trim() || 'ওয়াক-ইন গ্রাহক',
                customerPhone: mPhone.trim() || '01700000000',
                orderType: mType,
                paymentMethod: mMethod,
                items: [{ name: dish.name, quantity: mQty, price: dish.price }],
              });
              setManualOpen(false);
              showToast('ম্যানুয়াল অর্ডার স্থায়ীভাবে সেভ হয়েছে!');
            }}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3 shadow-2xl"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-display font-bold text-lg">ম্যানুয়াল অর্ডার</h3>
              <button type="button" onClick={() => setManualOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              value={mName}
              onChange={(e) => setMName(e.target.value)}
              placeholder="গ্রাহকের নাম"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <input
              type="text"
              value={mPhone}
              onChange={(e) => setMPhone(e.target.value)}
              placeholder="ফোন নম্বর"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={mType}
                onChange={(e) => setMType(e.target.value as OrderType)}
                className="px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
              >
                <option value="Dine-In">ডাইন-ইন</option>
                <option value="Pickup">পিকআপ</option>
                <option value="Delivery">ডেলিভারি</option>
              </select>
              <select
                value={mMethod}
                onChange={(e) => setMMethod(e.target.value as PaymentMethod)}
                className="px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
              >
                <option value="Cash">ক্যাশ</option>
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={mDishId}
                onChange={(e) => setMDishId(e.target.value)}
                className="col-span-2 px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
              >
                {menuItems.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({formatTaka(m.price)})
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={mQty}
                onChange={(e) => setMQty(Number(e.target.value) || 1)}
                className="px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full h-11 rounded-full bg-[#B91C1C] text-white font-bold text-sm cursor-pointer"
            >
              অর্ডার সেভ করুন
            </button>
          </form>
        </div>
      )}

      {/* Banner Editor Modal */}
      {editingBanner && (
        <div className="fixed inset-0 z-50 bg-[#1B1404]/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onSaveBanner(editingBanner);
              setEditingBanner(null);
              showToast('ব্যানার সেভ হয়েছে!');
            }}
            className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-3 shadow-2xl"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-display font-bold text-lg">ব্যানার এডিট</h3>
              <button type="button" onClick={() => setEditingBanner(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[11px] text-[#6B5D4D]">
              ব্যানারের লেখা ইংরেজিতেই লিখুন।
            </p>
            <input
              type="text"
              value={editingBanner.kicker}
              onChange={(e) =>
                setEditingBanner({ ...editingBanner, kicker: e.target.value })
              }
              placeholder="Kicker (e.g. House Signature)"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <input
              type="text"
              required
              value={editingBanner.headlineLines.join(' | ')}
              onChange={(e) =>
                setEditingBanner({
                  ...editingBanner,
                  headlineLines: e.target.value
                    .split('|')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .slice(0, 3),
                })
              }
              placeholder="Headlines separated by | (max 3)"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <input
              type="text"
              value={editingBanner.subLines.join(' | ')}
              onChange={(e) =>
                setEditingBanner({
                  ...editingBanner,
                  subLines: e.target.value
                    .split('|')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .slice(0, 3),
                })
              }
              placeholder="Sublines separated by | (max 3)"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={editingBanner.ctaLabel}
                onChange={(e) =>
                  setEditingBanner({
                    ...editingBanner,
                    ctaLabel: e.target.value,
                  })
                }
                placeholder="CTA Button Label"
                className="px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
              />
              <select
                value={editingBanner.targetCategory}
                onChange={(e) =>
                  setEditingBanner({
                    ...editingBanner,
                    targetCategory: e.target.value,
                  })
                }
                className="px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs font-bold flex items-center gap-2">
                ব্যাকগ্রাউন্ড:
                <input
                  type="color"
                  value={editingBanner.bgColor}
                  onChange={(e) =>
                    setEditingBanner({
                      ...editingBanner,
                      bgColor: e.target.value,
                    })
                  }
                />
              </label>
              <label className="text-xs font-bold flex items-center gap-2">
                অ্যাকসেন্ট:
                <input
                  type="color"
                  value={editingBanner.accentColor}
                  onChange={(e) =>
                    setEditingBanner({
                      ...editingBanner,
                      accentColor: e.target.value,
                    })
                  }
                />
              </label>
            </div>
            <div className="space-y-2">
              <select
                value={
                  BANNER_IMAGE_PRESETS.some(
                    (p) => p.url === editingBanner.image
                  )
                    ? editingBanner.image
                    : ''
                }
                onChange={(e) =>
                  setEditingBanner({ ...editingBanner, image: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
              >
                <option value="">ছবির প্রিসেট বাছুন...</option>
                {BANNER_IMAGE_PRESETS.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.label}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-[#CBBFA8] text-xs font-bold cursor-pointer hover:bg-[#FAF8F3]">
                <Upload className="w-4 h-4" />
                নিজের ছবি আপলোড করুন
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const dataUrl = await compressImageToDataUrl(file);
                      setEditingBanner({ ...editingBanner, image: dataUrl });
                    } catch (err) {
                      showToast(
                        err instanceof Error ? err.message : 'আপলোড ব্যর্থ।'
                      );
                    }
                  }}
                />
              </label>
            </div>
            <button
              type="submit"
              className="w-full h-11 rounded-full bg-[#B91C1C] text-white font-bold text-sm cursor-pointer"
            >
              ব্যানার সেভ করুন
            </button>
          </form>
        </div>
      )}

      {/* Category Edit Modal */}
      {editingCat && (
        <div className="fixed inset-0 z-50 bg-[#1B1404]/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onSaveCategory(editingCat);
              setEditingCat(null);
              showToast('ক্যাটাগরি আপডেট হয়েছে!');
            }}
            className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-3 shadow-2xl"
          >
            <h3 className="font-display font-bold text-lg">ক্যাটাগরি এডিট</h3>
            <input
              type="text"
              required
              value={editingCat.label}
              onChange={(e) =>
                setEditingCat({ ...editingCat, label: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <select
              value={editingCat.iconKey}
              onChange={(e) =>
                setEditingCat({
                  ...editingCat,
                  iconKey: e.target.value as CategoryIconKey,
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            >
              {CATEGORY_ICON_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCat(null)}
                className="px-4 py-2 rounded-full border border-[#E6DFD2] text-xs font-bold"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#B91C1C] text-white text-xs font-bold"
              >
                সেভ করুন
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Dish Edit Modal */}
      {editingDish && (
        <div className="fixed inset-0 z-50 bg-[#1B1404]/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editingDish.name.trim()) return;
              await onSaveMenuItem(editingDish);
              setEditingDish(null);
              showToast('খাবার সেভ হয়েছে!');
            }}
            className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-3 shadow-2xl"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-display font-bold text-lg">খাবার এডিট</h3>
              <button type="button" onClick={() => setEditingDish(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              required
              value={editingDish.name}
              onChange={(e) =>
                setEditingDish({ ...editingDish, name: e.target.value })
              }
              placeholder="খাবারের নাম"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                min={0}
                value={editingDish.price}
                onChange={(e) =>
                  setEditingDish({
                    ...editingDish,
                    price: Number(e.target.value) || 0,
                  })
                }
                placeholder="দাম (৳)"
                className="px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
              />
              <select
                value={editingDish.category}
                onChange={(e) =>
                  setEditingDish({ ...editingDish, category: e.target.value })
                }
                className="px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={2}
              value={editingDish.description}
              onChange={(e) =>
                setEditingDish({ ...editingDish, description: e.target.value })
              }
              placeholder="বিবরণ"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <div className="flex gap-4 text-xs font-bold">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={Boolean(editingDish.popular)}
                  onChange={(e) =>
                    setEditingDish({
                      ...editingDish,
                      popular: e.target.checked,
                    })
                  }
                />
                জনপ্রিয় (Home)
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={Boolean(editingDish.isSpicy)}
                  onChange={(e) =>
                    setEditingDish({
                      ...editingDish,
                      isSpicy: e.target.checked,
                    })
                  }
                />
                ঝাল আইটেম
              </label>
            </div>
            <select
              value={
                BANNER_IMAGE_PRESETS.some((p) => p.url === editingDish.image)
                  ? editingDish.image
                  : ''
              }
              onChange={(e) =>
                setEditingDish({ ...editingDish, image: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            >
              <option value="">ছবি বাছুন...</option>
              {BANNER_IMAGE_PRESETS.map((p) => (
                <option key={p.url} value={p.url}>
                  {p.label}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-[#CBBFA8] text-xs font-bold cursor-pointer hover:bg-[#FAF8F3]">
              <Upload className="w-4 h-4" />
              ছবি আপলোড করুন
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const dataUrl = await compressImageToDataUrl(file);
                    setEditingDish({ ...editingDish, image: dataUrl });
                  } catch (err) {
                    showToast(
                      err instanceof Error ? err.message : 'আপলোড ব্যর্থ।'
                    );
                  }
                }}
              />
            </label>
            <button
              type="submit"
              className="w-full h-11 rounded-full bg-[#B91C1C] text-white font-bold text-sm cursor-pointer"
            >
              খাবার সেভ করুন
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
