import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Heart,
  MapPin,
  MessageCircle,
  Palette,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AddressDetails,
  AddressOption,
  AddonOption,
  AppNotification,
  AuditLogRecord,
  CartItem,
  CategoryIconKey,
  CategoryId,
  CategoryItem,
  ExpenseCategory,
  ExpenseRecord,
  HeroSlide,
  MenuItem,
  NavView,
  OrderMessageRecord,
  OrderRecord,
  OrderStatus,
  OrderType,
  PaymentMethod,
  SpiceLevel,
  StoreConfig,
} from './types';
import {
  BANNER_IMAGE_PRESETS,
  buildWhatsAppUrl,
  CATEGORY_ICON_OPTIONS,
  formatTaka,
  INITIAL_ADDRESSES,
  INITIAL_CATEGORIES,
  INITIAL_HERO_SLIDES,
  INITIAL_MENU_ITEMS,
  INITIAL_STORE_CONFIG,
  MAX_BANNERS,
  ORDER_STATUS_BN,
} from './data/menu';
import {
  auth,
  clearSavedCustomerInfo,
  db,
  ensureCustomerSession,
  handleFirestoreError,
  loadSavedCustomerInfo,
  OperationType,
  saveCustomerInfo,
  SavedCustomerInfo,
  signOutUser,
  testConnection,
  verifyUserIsOwnerAdmin,
} from './firebase';
import { sendAdminTelegramAlert } from './utils/telegramNotify';
import { Header } from './components/Header';
import { HeroBanner } from './components/HeroBanner';
import { CategoryIcon } from './components/CategoryIcon';
import { DishVisual } from './components/DishVisual';
import { ProductModal } from './components/ProductModal';
import { CartDrawer } from './components/CartDrawer';
import { OrdersView } from './components/OrdersView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Footer } from './components/Footer';
import { AdminPanel } from './components/AdminPanel';
import { OfflineIndicator } from './components/OfflineIndicator';
import { usePWAInstall } from './hooks/usePWAInstall';

const FAVORITES_KEY = 'fh_favorites_v2';
const CART_KEY = 'fh_cart_v2';
const ADMIN_LOCK_KEY = 'fh_admin_view_v2';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

function nowDateLabel(): string {
  return new Date().toLocaleString('bn-BD', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function sanitizeFirestoreObj<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined) out[k] = v;
  });
  return out as T;
}

export default function App() {
  // Auth
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [sessionError, setSessionError] = useState('');
  const [savedCustomer, setSavedCustomer] = useState<SavedCustomerInfo | null>(
    () => loadSavedCustomerInfo()
  );

  // Navigation & Edit mode
  const [activeView, setActiveView] = useState<NavView>(() => {
    try {
      return localStorage.getItem(ADMIN_LOCK_KEY) === '1' ? 'admin' : 'home';
    } catch {
      return 'home';
    }
  });
  const [isThemeEditMode, setIsThemeEditMode] = useState(false);

  // Firestore Public Catalog (falls back to INITIAL_* if Firestore empty so storefront is never blank)
  const [dbConfig, setDbConfig] = useState<StoreConfig | null>(null);
  const [dbBanners, setDbBanners] = useState<HeroSlide[]>([]);
  const [dbCategories, setDbCategories] = useState<CategoryItem[]>([]);
  const [dbMenuItems, setDbMenuItems] = useState<MenuItem[]>([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);

  const storeConfig = dbConfig || INITIAL_STORE_CONFIG;
  const banners = dbBanners.length > 0 ? dbBanners : INITIAL_HERO_SLIDES;
  const categories =
    dbCategories.length > 0 ? dbCategories : INITIAL_CATEGORIES;
  const menuItems =
    dbMenuItems.length > 0 ? dbMenuItems : INITIAL_MENU_ITEMS;
  const dbEmpty =
    catalogLoaded &&
    !dbConfig &&
    dbBanners.length === 0 &&
    dbCategories.length === 0 &&
    dbMenuItems.length === 0;

  // Private Real-Time Data
  const [customerOrders, setCustomerOrders] = useState<OrderRecord[]>([]);
  const [customerNotifs, setCustomerNotifs] = useState<AppNotification[]>([]);
  const [customerMessages, setCustomerMessages] = useState<OrderMessageRecord[]>([]);
  const [adminOrders, setAdminOrders] = useState<OrderRecord[]>([]);
  const [adminNotifs, setAdminNotifs] = useState<AppNotification[]>([]);
  const [adminMessages, setAdminMessages] = useState<OrderMessageRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  // Local Customer UI State
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAddress, setSelectedAddress] = useState<AddressOption>(
    INITIAL_ADDRESSES[0]
  );
  const [addressOpen, setAddressOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState<MenuItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(
    null
  );
  const [toast, setToast] = useState<string>('');
  usePWAInstall();

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_KEY);
      return saved
        ? (JSON.parse(saved) as string[])
        : ['double-smash-cheeseburger', 'royal-saffron-biryani'];
    } catch {
      return [];
    }
  });

  // Inline Home Theme Editor Modals
  const [themeHeaderOpen, setThemeHeaderOpen] = useState(false);
  const [themeHeaderDraft, setThemeHeaderDraft] =
    useState<StoreConfig>(storeConfig);
  const [themeBannerDraft, setThemeBannerDraft] = useState<HeroSlide | null>(
    null
  );
  const [themeCatDraft, setThemeCatDraft] = useState<CategoryItem | null>(null);
  const [themeDishDraft, setThemeDishDraft] = useState<MenuItem | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2600);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favoriteIds));
    } catch {
      // ignore storage errors
    }
  }, [favoriteIds]);

  useEffect(() => {
    try {
      if (activeView === 'admin') {
        localStorage.setItem(ADMIN_LOCK_KEY, '1');
      } else if (!isThemeEditMode) {
        localStorage.removeItem(ADMIN_LOCK_KEY);
      }
    } catch {
      // ignore
    }
  }, [activeView, isThemeEditMode]);

  // Connectivity check + Auth state (with silent private session for direct customer orders)
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (!nextUser) {
        const lockedAdmin =
          typeof localStorage !== 'undefined' &&
          localStorage.getItem(ADMIN_LOCK_KEY) === '1';
        if (!lockedAdmin) {
          try {
            const anonUser = await ensureCustomerSession();
            setUser(anonUser);
            setIsAdmin(false);
            setSessionError('');
            setAuthReady(true);
            return;
          } catch (err) {
            const raw = err instanceof Error ? err.message : String(err);
            if (
              raw.includes('auth/operation-not-allowed') ||
              raw.includes('auth/admin-restricted-operation')
            ) {
              setSessionError(
                'ডাইরেক্ট অর্ডার চালু করতে Firebase Console → Authentication → Sign-in method থেকে Anonymous অপশনটি Enable করুন।'
              );
            }
          }
        }
      }
      setUser(nextUser);
      const ownerOk = await verifyUserIsOwnerAdmin(nextUser);
      setIsAdmin(ownerOk);
      setAuthReady(true);
      if (ownerOk && localStorage.getItem(ADMIN_LOCK_KEY) === '1') {
        setActiveView('admin');
      }
    });
    return () => unsub();
  }, []);

  // Public Storefront Firestore Listeners
  useEffect(() => {
    const unsubCfg = onSnapshot(
      doc(db, 'storeConfig', 'main'),
      (snap) => {
        if (snap.exists()) {
          setDbConfig(snap.data() as StoreConfig);
        } else {
          setDbConfig(null);
        }
        setCatalogLoaded(true);
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'storeConfig/main')
    );

    const unsubBanners = onSnapshot(
      query(collection(db, 'banners'), orderBy('sortOrder', 'asc'), limit(20)),
      (snap) => {
        setDbBanners(snap.docs.map((d) => d.data() as HeroSlide));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'banners')
    );

    const unsubCats = onSnapshot(
      query(collection(db, 'categories'), orderBy('sortOrder', 'asc'), limit(50)),
      (snap) => {
        setDbCategories(snap.docs.map((d) => d.data() as CategoryItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'categories')
    );

    const unsubMenu = onSnapshot(
      query(collection(db, 'menuItems'), limit(100)),
      (snap) => {
        setDbMenuItems(snap.docs.map((d) => d.data() as MenuItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'menuItems')
    );

    return () => {
      unsubCfg();
      unsubBanners();
      unsubCats();
      unsubMenu();
    };
  }, []);

  // Customer Private Listeners (works for silent anonymous sessions & signed-in accounts)
  useEffect(() => {
    if (!authReady || !user) {
      setCustomerOrders([]);
      setCustomerNotifs([]);
      setCustomerMessages([]);
      return;
    }
    const tsMillis = (val: unknown): number => {
      if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
        return (val as { toMillis: () => number }).toMillis();
      }
      return 0;
    };

    const qOrders = query(
      collection(db, 'orders'),
      where('customerUid', '==', user.uid),
      limit(50)
    );
    const unsubOrders = onSnapshot(
      qOrders,
      (snap) => {
        const docs = snap.docs
          .map((d) => d.data() as OrderRecord)
          .sort((a, b) => tsMillis(b.createdAt) - tsMillis(a.createdAt));
        setCustomerOrders(docs);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    const qNotifs = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', user.uid),
      limit(50)
    );
    const unsubNotifs = onSnapshot(
      qNotifs,
      (snap) => {
        const docs = snap.docs
          .map((d) => d.data() as AppNotification)
          .sort((a, b) => tsMillis(b.createdAt) - tsMillis(a.createdAt));
        setCustomerNotifs(docs);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    const qMsgs = query(
      collection(db, 'orderMessages'),
      where('customerUid', '==', user.uid),
      limit(150)
    );
    const unsubMsgs = onSnapshot(
      qMsgs,
      (snap) => {
        const docs = snap.docs
          .map((d) => d.data() as OrderMessageRecord)
          .sort((a, b) => tsMillis(a.createdAt) - tsMillis(b.createdAt));
        setCustomerMessages(docs);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orderMessages')
    );

    return () => {
      unsubOrders();
      unsubNotifs();
      unsubMsgs();
    };
  }, [authReady, user]);

  // Admin Private Listeners
  useEffect(() => {
    if (!authReady || !isAdmin) {
      setAdminOrders([]);
      setAdminNotifs([]);
      setExpenses([]);
      return;
    }
    const tsMillis = (val: unknown): number => {
      if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
        return (val as { toMillis: () => number }).toMillis();
      }
      return 0;
    };

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => {
        setAdminOrders(snap.docs.map((d) => d.data() as OrderRecord));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    const unsubNotifs = onSnapshot(
      query(
        collection(db, 'notifications'),
        where('recipientUid', '==', 'ADMIN'),
        limit(50)
      ),
      (snap) => {
        const docs = snap.docs
          .map((d) => d.data() as AppNotification)
          .sort((a, b) => tsMillis(b.createdAt) - tsMillis(a.createdAt));
        setAdminNotifs(docs);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    const unsubExp = onSnapshot(
      query(collection(db, 'expenses'), orderBy('createdAt', 'desc'), limit(100)),
      (snap) => {
        setExpenses(snap.docs.map((d) => d.data() as ExpenseRecord));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'expenses')
    );

    const unsubAudit = onSnapshot(
      query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(100)),
      (snap) => {
        setAuditLogs(snap.docs.map((d) => d.data() as AuditLogRecord));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs')
    );

    const unsubAdminMsgs = onSnapshot(
      query(collection(db, 'orderMessages'), orderBy('createdAt', 'asc'), limit(250)),
      (snap) => {
        setAdminMessages(snap.docs.map((d) => d.data() as OrderMessageRecord));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orderMessages')
    );

    return () => {
      unsubOrders();
      unsubNotifs();
      unsubExp();
      unsubAudit();
      unsubAdminMsgs();
    };
  }, [authReady, isAdmin]);

  // --- Firestore Write Helpers ---
  const handleSaveStoreConfig = async (cfg: StoreConfig) => {
    try {
      await setDoc(doc(db, 'storeConfig', 'main'), {
        ...sanitizeFirestoreObj(cfg as unknown as Record<string, unknown>),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'storeConfig/main');
    }
  };

  const handleSaveBanner = async (banner: HeroSlide) => {
    if (!dbBanners.some((b) => b.id === banner.id) && banners.length >= MAX_BANNERS) {
      showToast(`সর্বোচ্চ ${MAX_BANNERS}টি ব্যানার যোগ করা যায়।`);
      return;
    }
    try {
      await setDoc(doc(db, 'banners', banner.id), {
        ...sanitizeFirestoreObj(banner as unknown as Record<string, unknown>),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `banners/${banner.id}`);
    }
  };

  const handleDeleteBanner = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'banners', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `banners/${id}`);
    }
  };

  const handleSwapBannerOrder = async (a: HeroSlide, b: HeroSlide) => {
    try {
      const batch = writeBatch(db);
      const aOrder = a.sortOrder ?? 1;
      const bOrder = b.sortOrder ?? 2;
      batch.set(
        doc(db, 'banners', a.id),
        { ...sanitizeFirestoreObj(a as unknown as Record<string, unknown>), sortOrder: bOrder, updatedAt: serverTimestamp() }
      );
      batch.set(
        doc(db, 'banners', b.id),
        { ...sanitizeFirestoreObj(b as unknown as Record<string, unknown>), sortOrder: aOrder, updatedAt: serverTimestamp() }
      );
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'banners');
    }
  };

  const handleSaveCategory = async (cat: CategoryItem) => {
    try {
      await setDoc(doc(db, 'categories', cat.id), {
        ...sanitizeFirestoreObj(cat as unknown as Record<string, unknown>),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `categories/${cat.id}`);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'categories', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `categories/${id}`);
    }
  };

  const handleSaveMenuItem = async (item: MenuItem) => {
    try {
      await setDoc(doc(db, 'menuItems', item.id), {
        ...sanitizeFirestoreObj(item as unknown as Record<string, unknown>),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `menuItems/${item.id}`);
    }
  };

  const handleDeleteMenuItem = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'menuItems', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `menuItems/${id}`);
    }
  };

  const handleSeedDefaults = async () => {
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'storeConfig', 'main'), {
        ...INITIAL_STORE_CONFIG,
        updatedAt: serverTimestamp(),
      });
      INITIAL_HERO_SLIDES.forEach((s, idx) => {
        batch.set(doc(db, 'banners', s.id), {
          ...s,
          sortOrder: idx + 1,
          updatedAt: serverTimestamp(),
        });
      });
      INITIAL_CATEGORIES.forEach((c, idx) => {
        batch.set(doc(db, 'categories', c.id), {
          ...c,
          sortOrder: idx + 1,
          updatedAt: serverTimestamp(),
        });
      });
      INITIAL_MENU_ITEMS.forEach((m) => {
        batch.set(doc(db, 'menuItems', m.id), {
          ...m,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'seed');
    }
  };

  // --- Immutable Financial Audit Logger ---
  const writeAuditLog = async (
    action: string,
    entityType: AuditLogRecord['entityType'],
    entityId: string,
    summary: string
  ) => {
    if (!auth.currentUser) return;
    const logId = makeId('LOG');
    try {
      await setDoc(doc(db, 'auditLogs', logId), {
        id: logId,
        action: action.slice(0, 60),
        entityType,
        entityId: entityId.slice(0, 80),
        summary: summary.slice(0, 300),
        actorUid: auth.currentUser.uid,
        dateLabel: nowDateLabel(),
        createdAt: serverTimestamp(),
      });
    } catch {
      // keep audit logging non-blocking after primary write succeeds
    }
  };

  // --- Customer Order & Payment Actions ---
  const handlePlaceOrder = async (payload: {
    customerName: string;
    customerPhone: string;
    orderType: OrderType;
    addressText: string;
    addressDetails?: AddressDetails;
    deliveryCharge: number;
    subtotal: number;
    total: number;
  }): Promise<string> => {
    const activeUser = user || (await ensureCustomerSession());
    setUser(activeUser);
    setSessionError('');
    const orderId = makeId('FH');
    const notifId = makeId('NTF');
    try {
      const orderDoc: Record<string, unknown> = {
        id: orderId,
        customerUid: activeUser.uid,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        customerEmail: activeUser.email || '',
        orderType: payload.orderType,
        addressText: payload.addressText,
        items: cart.map((c) => ({
          name: c.portionLabel ? `${c.name} (${c.portionLabel})` : c.name,
          quantity: c.quantity,
          price: c.unitPrice,
        })),
        subtotal: payload.subtotal,
        discount: 0,
        deliveryCharge: payload.deliveryCharge,
        total: payload.total,
        status: 'Pending Admin Approval',
        paymentStatus: 'Unpaid',
        lastNotification:
          'অপেক্ষা করুন! এডমিন আপনার অর্ডারটি গ্রহণ করার অপেক্ষায় আছেন।',
        dateLabel: nowDateLabel(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (payload.addressDetails) {
        orderDoc.addressDetails = payload.addressDetails;
      }

      await setDoc(doc(db, 'orders', orderId), orderDoc);

      // Create Admin Notification after order exists so rules `exists()` check passes
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: 'ADMIN',
        orderId,
        title: `নতুন অর্ডার #${orderId}`,
        message: `${payload.customerName} (${payload.customerPhone}) · ${formatTaka(
          payload.total
        )} — অনুমোদনের অপেক্ষায়।`,
        kind: 'order',
        read: false,
        createdAt: serverTimestamp(),
      });

      await writeAuditLog(
        'অর্ডার জমা',
        'order',
        orderId,
        `${payload.customerName} (${payload.customerPhone}) · ${formatTaka(payload.total)}`
      );

      const itemsSummary = cart
        .map((c) => `${c.name} x${c.quantity}`)
        .join(', ')
        .slice(0, 380);
      void sendAdminTelegramAlert({
        eventType: 'order',
        orderId,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        orderType: payload.orderType,
        total: payload.total,
        addressText: payload.addressText,
        itemsSummary,
      });

      setCart([]);
      setHighlightedOrderId(orderId);
      return orderId;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
    }
  };

  const handleSubmitPayment = async (
    orderId: string,
    payload: {
      paymentMethod: PaymentMethod;
      paymentSenderNumber: string;
      paymentTxnId: string;
      paymentAmount: number;
    }
  ) => {
    const notifId = makeId('NTF');
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'Payment Verification Pending',
        paymentStatus: 'Verification Pending',
        paymentMethod: payload.paymentMethod,
        paymentSenderNumber: payload.paymentSenderNumber,
        paymentTxnId: payload.paymentTxnId,
        paymentAmount: payload.paymentAmount,
        paymentSubmittedAt: nowDateLabel(),
        paymentRejectReason: '',
        lastNotification:
          'আপনার পেমেন্ট তথ্য জমা দেওয়া হয়েছে। এডমিন যাচাই করার অপেক্ষায় আছে।',
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: 'ADMIN',
        orderId,
        title: `পেমেন্ট যাচাই #${orderId}`,
        message: `${payload.paymentMethod} · ${payload.paymentSenderNumber} · TrxID: ${payload.paymentTxnId} (${formatTaka(
          payload.paymentAmount
        )})`,
        kind: 'payment',
        read: false,
        createdAt: serverTimestamp(),
      });

      await writeAuditLog(
        'পেমেন্ট তথ্য জমা',
        'payment',
        orderId,
        `${payload.paymentMethod} · ${payload.paymentSenderNumber} · TrxID: ${payload.paymentTxnId} · ${formatTaka(payload.paymentAmount)}`
      );

      void sendAdminTelegramAlert({
        eventType: 'payment',
        orderId,
        paymentMethod: payload.paymentMethod,
        senderNumber: payload.paymentSenderNumber,
        trxId: payload.paymentTxnId,
        total: payload.paymentAmount,
      });

      showToast('পেমেন্ট তথ্য জমা হয়েছে! এডমিন যাচাইয়ের অপেক্ষায় আছে।');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  // --- Admin Order & Payment Actions ---
  const notifyCustomer = async (
    customerUid: string,
    orderId: string,
    title: string,
    message: string,
    kind: 'order' | 'payment' | 'status' | 'message'
  ) => {
    if (!customerUid || customerUid === 'MANUAL') return;
    const notifId = makeId('NTF');
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid: customerUid,
      orderId,
      title,
      message,
      kind,
      read: false,
      createdAt: serverTimestamp(),
    });
  };

  const handleAcceptOrder = async (order: OrderRecord) => {
    const msg = 'আপনার অর্ডারটি গৃহীত হয়েছে! অনুগ্রহ করে ডেলিভারি চার্জ পরিশোধ করুন।';
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'Accepted - Payment Required',
        lastNotification: msg,
        updatedAt: serverTimestamp(),
      });
      await notifyCustomer(
        order.customerUid,
        order.id,
        `অর্ডার গৃহীত #${order.id}`,
        msg,
        'order'
      );
      await writeAuditLog(
        'অর্ডার গৃহীত',
        'order',
        order.id,
        `${order.customerName} · ${formatTaka(order.total)}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleRejectOrder = async (order: OrderRecord, reason: string) => {
    const msg = 'দুঃখিত! এডমিন আপনার অর্ডারটি বাতিল করেছেন।';
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'Rejected by Admin',
        adminRejectReason: reason,
        lastNotification: msg,
        updatedAt: serverTimestamp(),
      });
      await notifyCustomer(
        order.customerUid,
        order.id,
        `অর্ডার বাতিল #${order.id}`,
        reason ? `${msg} কারণ: ${reason}` : msg,
        'order'
      );
      await writeAuditLog(
        'অর্ডার বাতিল',
        'order',
        order.id,
        `${order.customerName}${reason ? ` · কারণ: ${reason}` : ''}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleVerifyPayment = async (order: OrderRecord) => {
    const msg =
      'পেমেন্ট সফল হয়েছে! আপনার অর্ডারটি কনফার্ম করা হয়েছে এবং ডেলিভারির জন্য প্রস্তুত করা হচ্ছে।';
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'Confirmed',
        paymentStatus: 'Verified',
        lastNotification: msg,
        updatedAt: serverTimestamp(),
      });
      await notifyCustomer(
        order.customerUid,
        order.id,
        `পেমেন্ট সফল #${order.id}`,
        msg,
        'payment'
      );
      await writeAuditLog(
        'পেমেন্ট যাচাই ও কনফার্ম',
        'payment',
        order.id,
        `${order.paymentMethod || ''} · TrxID: ${order.paymentTxnId || ''} · ${formatTaka(order.paymentAmount || 0)}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleRejectPayment = async (order: OrderRecord, reason: string) => {
    const msg =
      'দুঃখিত! আপনার পেমেন্ট তথ্য যাচাই করা যায়নি। অনুগ্রহ করে সঠিক তথ্য পুনরায় জমা দিন।';
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'Payment Rejected',
        paymentStatus: 'Rejected',
        paymentRejectReason: reason,
        lastNotification: msg,
        updatedAt: serverTimestamp(),
      });
      await notifyCustomer(
        order.customerUid,
        order.id,
        `পেমেন্ট বাতিল #${order.id}`,
        reason ? `${msg} কারণ: ${reason}` : msg,
        'payment'
      );
      await writeAuditLog(
        'পেমেন্ট বাতিল',
        'payment',
        order.id,
        `${order.paymentTxnId || ''}${reason ? ` · কারণ: ${reason}` : ''}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleUpdateOrderStatus = async (
    order: OrderRecord,
    status: OrderStatus
  ) => {
    const msg = `আপনার অর্ডার #${order.id} এখন: ${ORDER_STATUS_BN[status]}`;
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status,
        lastNotification: msg,
        updatedAt: serverTimestamp(),
      });
      await notifyCustomer(
        order.customerUid,
        order.id,
        `স্ট্যাটাস আপডেট #${order.id}`,
        msg,
        'status'
      );
      await writeAuditLog(
        'স্ট্যাটাস পরিবর্তন',
        'order',
        order.id,
        `#${order.id} → ${ORDER_STATUS_BN[status]}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleCreateManualOrder = async (payload: {
    customerName: string;
    customerPhone: string;
    orderType: OrderType;
    paymentMethod: PaymentMethod;
    items: { name: string; quantity: number; price: number }[];
  }) => {
    const id = makeId('MAN');
    const subtotal = payload.items.reduce(
      (s, it) => s + it.price * it.quantity,
      0
    );
    const normalizedPhone = payload.customerPhone.replace(/\D/g, '').length >= 10
      ? payload.customerPhone
      : '01700000000';
    try {
      await setDoc(doc(db, 'orders', id), {
        id,
        customerUid: 'MANUAL',
        customerName: payload.customerName,
        customerPhone: normalizedPhone,
        orderType: payload.orderType,
        addressText:
          payload.orderType === 'Dine-In'
            ? 'রেস্টুরেন্ট ডাইন-ইন'
            : storeConfig.footerAddress,
        items: payload.items,
        subtotal,
        discount: 0,
        deliveryCharge: 0,
        total: subtotal,
        status: 'Confirmed',
        paymentStatus: 'Verified',
        paymentMethod: payload.paymentMethod,
        dateLabel: nowDateLabel(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(
        'ম্যানুয়াল অর্ডার',
        'order',
        id,
        `${payload.customerName} · ${payload.paymentMethod} · ${formatTaka(subtotal)}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orders/${id}`);
    }
  };

  const handleAddExpense = async (payload: {
    title: string;
    category: ExpenseCategory;
    amount: number;
  }) => {
    const id = makeId('EXP');
    try {
      await setDoc(doc(db, 'expenses', id), {
        id,
        title: payload.title,
        category: payload.category,
        amount: payload.amount,
        dateLabel: nowDateLabel(),
        archived: false,
        createdAt: serverTimestamp(),
      });
      await writeAuditLog(
        'খরচ যোগ',
        'expense',
        id,
        `${payload.title} · ${formatTaka(payload.amount)}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `expenses/${id}`);
    }
  };

  const handleToggleArchiveExpense = async (expense: ExpenseRecord) => {
    const nextArchived = !expense.archived;
    try {
      await updateDoc(doc(db, 'expenses', expense.id), {
        archived: nextArchived,
        archivedAt: serverTimestamp(),
      });
      await writeAuditLog(
        nextArchived ? 'খরচ আর্কাইভ' : 'খরচ পুনরুদ্ধার',
        'expense',
        expense.id,
        `${expense.title} · ${formatTaka(expense.amount)}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `expenses/${expense.id}`);
    }
  };

  const handleMarkCustomerNotifsRead = async () => {
    const unread = customerNotifs.filter((n) => !n.read);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.forEach((n) => {
        batch.update(doc(db, 'notifications', n.id), { read: true });
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'notifications');
    }
  };

  const handleMarkAdminNotifsRead = async () => {
    const unread = adminNotifs.filter((n) => !n.read);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.forEach((n) => {
        batch.update(doc(db, 'notifications', n.id), { read: true });
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'notifications');
    }
  };

  // --- Customer <-> Admin Order Messaging ---
  const handleSendCustomerMessage = async (order: OrderRecord, text: string) => {
    const activeUser = user || (await ensureCustomerSession());
    const msgId = makeId('MSG');
    const notifId = makeId('NTF');
    try {
      await setDoc(doc(db, 'orderMessages', msgId), {
        id: msgId,
        orderId: order.id,
        customerUid: activeUser.uid,
        senderRole: 'customer',
        senderName: order.customerName.slice(0, 80),
        text: text.slice(0, 600),
        dateLabel: nowDateLabel(),
        read: false,
        createdAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: 'ADMIN',
        orderId: order.id,
        title: `নতুন মেসেজ #${order.id}`,
        message: `${order.customerName}: ${text.slice(0, 180)}`,
        kind: 'message',
        read: false,
        createdAt: serverTimestamp(),
      });
      void sendAdminTelegramAlert({
        eventType: 'message',
        orderId: order.id,
        customerName: order.customerName,
        messageText: text.slice(0, 480),
      });
      showToast('এডমিনকে মেসেজ পাঠানো হয়েছে!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orderMessages/${msgId}`);
    }
  };

  const handleSendAdminMessage = async (order: OrderRecord, text: string) => {
    const msgId = makeId('MSG');
    try {
      await setDoc(doc(db, 'orderMessages', msgId), {
        id: msgId,
        orderId: order.id,
        customerUid: order.customerUid,
        senderRole: 'admin',
        senderName: 'এডমিন',
        text: text.slice(0, 600),
        dateLabel: nowDateLabel(),
        read: false,
        createdAt: serverTimestamp(),
      });
      await notifyCustomer(
        order.customerUid,
        order.id,
        `এডমিনের উত্তর #${order.id}`,
        text.slice(0, 220),
        'message'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orderMessages/${msgId}`);
    }
  };

  const handleMarkAdminOrderMsgsRead = async (orderId: string) => {
    const unread = adminMessages.filter(
      (m) => m.orderId === orderId && m.senderRole === 'customer' && !m.read
    );
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.forEach((m) => {
        batch.update(doc(db, 'orderMessages', m.id), { read: true });
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'orderMessages');
    }
  };

  const handleMarkCustomerOrderMsgsRead = async (orderId: string) => {
    const unread = customerMessages.filter(
      (m) => m.orderId === orderId && m.senderRole === 'admin' && !m.read
    );
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.forEach((m) => {
        batch.update(doc(db, 'orderMessages', m.id), { read: true });
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'orderMessages');
    }
  };

  // --- Cart & Filtering ---
  const addToCart = (payload: {
    item: MenuItem;
    quantity: number;
    portionLabel?: string;
    spiceLevel?: SpiceLevel;
    selectedAddons: AddonOption[];
    note: string;
    unitPrice: number;
  }) => {
    const addonKey = payload.selectedAddons
      .map((a) => a.id)
      .sort()
      .join(',');
    const cartKey = `${payload.item.id}|${payload.portionLabel || ''}|${
      payload.spiceLevel || ''
    }|${addonKey}|${payload.note}`;

    setCart((prev) => {
      const existing = prev.find((c) => c.cartKey === cartKey);
      if (existing) {
        return prev.map((c) =>
          c.cartKey === cartKey
            ? { ...c, quantity: c.quantity + payload.quantity }
            : c
        );
      }
      return [
        ...prev,
        {
          cartKey,
          itemId: payload.item.id,
          name: payload.item.name,
          unitPrice: payload.unitPrice,
          quantity: payload.quantity,
          portionLabel: payload.portionLabel,
          spiceLevel: payload.spiceLevel,
          selectedAddons: payload.selectedAddons,
          note: payload.note,
          image: payload.item.image,
          imagePosition: payload.item.imagePosition,
          illustrationKey: payload.item.illustrationKey,
        },
      ];
    });
    showToast(`${payload.item.name} কার্টে যোগ হয়েছে!`);
  };

  const quickAdd = (item: MenuItem) => {
    addToCart({
      item,
      quantity: 1,
      selectedAddons: [],
      note: '',
      unitPrice: item.price,
    });
  };

  const toggleFavorite = (itemId: string) => {
    setFavoriteIds((prev) =>
      prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId]
    );
  };

  const cartCount = cart.reduce((sum, c) => sum + c.quantity, 0);

  const filteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      const matchesCat =
        selectedCategory === 'all' || item.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return matchesCat;
      return (
        matchesCat &&
        (item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q))
      );
    });
  }, [menuItems, selectedCategory, searchQuery]);

  const popularItems = useMemo(() => {
    const pops = menuItems.filter((i) => i.popular);
    return (pops.length > 0 ? pops : menuItems).slice(0, 6);
  }, [menuItems]);

  const favoriteItems = useMemo(
    () => menuItems.filter((i) => favoriteIds.includes(i.id)),
    [menuItems, favoriteIds]
  );

  const handleSaveCustomerProfile = (info: SavedCustomerInfo) => {
    saveCustomerInfo(info);
    setSavedCustomer(info);
  };

  const handleClearCustomerProfile = () => {
    clearSavedCustomerInfo();
    setSavedCustomer(null);
  };

  // --- DEDICATED FULL-SCREEN ADMIN DASHBOARD ---
  if (activeView === 'admin' && !isThemeEditMode) {
    return (
      <AdminPanel
        user={user}
        isAuthorized={isAdmin}
        onAdminAuthenticated={(signed) => {
          setUser(signed);
          setIsAdmin(true);
          localStorage.setItem(ADMIN_LOCK_KEY, '1');
        }}
        onSignOut={async () => {
          localStorage.removeItem(ADMIN_LOCK_KEY);
          setIsAdmin(false);
          await signOutUser();
          setActiveView('home');
        }}
        onExitToStore={() => {
          localStorage.removeItem(ADMIN_LOCK_KEY);
          setActiveView('home');
        }}
        onEnterThemeEdit={() => {
          setIsThemeEditMode(true);
          setActiveView('home');
        }}
        banners={banners}
        categories={categories}
        menuItems={menuItems}
        orders={adminOrders}
        orderMessages={adminMessages}
        expenses={expenses}
        auditLogs={auditLogs}
        notifications={adminNotifs}
        storeConfig={storeConfig}
        dbEmpty={dbEmpty}
        onSeedDefaults={handleSeedDefaults}
        onSaveStoreConfig={handleSaveStoreConfig}
        onSaveBanner={handleSaveBanner}
        onDeleteBanner={handleDeleteBanner}
        onSwapBannerOrder={handleSwapBannerOrder}
        onSaveCategory={handleSaveCategory}
        onDeleteCategory={handleDeleteCategory}
        onSaveMenuItem={handleSaveMenuItem}
        onDeleteMenuItem={handleDeleteMenuItem}
        onAcceptOrder={handleAcceptOrder}
        onRejectOrder={handleRejectOrder}
        onVerifyPayment={handleVerifyPayment}
        onRejectPayment={handleRejectPayment}
        onUpdateOrderStatus={handleUpdateOrderStatus}
        onSendAdminMessage={handleSendAdminMessage}
        onMarkOrderMessagesRead={handleMarkAdminOrderMsgsRead}
        onCreateManualOrder={handleCreateManualOrder}
        onAddExpense={handleAddExpense}
        onToggleArchiveExpense={handleToggleArchiveExpense}
        onMarkAdminNotifsRead={handleMarkAdminNotifsRead}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1B1404] flex flex-col">
      {/* Live Visual Home Theme Editor Sticky Bar (Admin Only) */}
      {isThemeEditMode && isAdmin && (
        <div className="sticky top-0 z-50 bg-[#1B1404] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-md">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
            <Palette className="w-4 h-4 text-[#FFCB05]" />
            <span>হোম থিম এডিট মোড চালু — যেকোনো অংশের "এডিট" বাটনে ক্লিক করুন</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsThemeEditMode(false);
              setActiveView('admin');
            }}
            className="px-4 py-1.5 rounded-full bg-[#FFCB05] text-[#1B1404] text-xs font-extrabold cursor-pointer hover:bg-[#eab800]"
          >
            ড্যাশবোর্ডে ফিরুন
          </button>
        </div>
      )}

      <Header
        activeView={activeView}
        onNavigate={(v) => {
          setActiveView(v);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        notifications={customerNotifs}
        onMarkAllRead={handleMarkCustomerNotifsRead}
        onOpenNotificationOrder={(orderId) => {
          setHighlightedOrderId(orderId);
          setActiveView('orders');
        }}
        onSecretAdminTrigger={() => setActiveView('admin')}
        storeConfig={storeConfig}
        user={user}
        savedCustomer={savedCustomer}
        onSignOut={signOutUser}
        isThemeEditMode={isThemeEditMode && isAdmin}
        onEditStoreHeader={() => {
          setThemeHeaderDraft(storeConfig);
          setThemeHeaderOpen(true);
        }}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-8">
        {/* HOME VIEW */}
        {activeView === 'home' && (
          <div className="space-y-8 sm:space-y-10">
            {/* Delivery Address Bar + Search */}
            <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
              <div className="relative md:w-80 shrink-0">
                <button
                  type="button"
                  onClick={() => setAddressOpen((prev) => !prev)}
                  className="w-full h-14 px-4 rounded-2xl bg-white border border-[#E6DFD2] hover:bg-[#FFFDF8] flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center shrink-0">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-[#B91C1C] leading-none">
                        ডেলিভারি ঠিকানা · {storeConfig.deliveryEta}
                      </p>
                      <p className="text-sm font-bold text-[#1B1404] truncate mt-1">
                        {storeConfig.deliveryLabel || selectedAddress.street}
                      </p>
                    </div>
                  </div>
                  <ChevronDown className="w-4 h-4 text-[#6B5D4D] shrink-0" />
                </button>

                {addressOpen && (
                  <div className="absolute left-0 right-0 mt-2 bg-white border border-[#E6DFD2] rounded-2xl shadow-xl p-2 z-30">
                    {INITIAL_ADDRESSES.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => {
                          setSelectedAddress(addr);
                          setAddressOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 cursor-pointer ${
                          selectedAddress.id === addr.id
                            ? 'bg-[#FFF9E6]'
                            : 'hover:bg-[#FAF8F3]'
                        }`}
                      >
                        <div>
                          <p className="text-xs font-bold text-[#1B1404]">
                            {addr.label} · {addr.eta}
                          </p>
                          <p className="text-xs text-[#6B5D4D]">
                            {addr.street}, {addr.area}
                          </p>
                        </div>
                        {selectedAddress.id === addr.id && (
                          <Check className="w-4 h-4 text-[#B91C1C]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative flex-1">
                <Search className="w-5 h-5 text-[#6B5D4D] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchQuery.trim()) {
                      setActiveView('menu');
                    }
                  }}
                  placeholder="বার্গার, রাইস, চাউমিন, থাই স্যুপ বা কফি খুঁজুন..."
                  className="w-full h-14 pl-12 pr-4 rounded-2xl bg-white border border-[#E6DFD2] text-sm font-medium text-[#1B1404] placeholder:text-[#8E8172] focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
                />
              </div>
            </div>

            {/* Optional Editable Offer Banner Strip */}
            {(storeConfig.offerBadge || (isThemeEditMode && isAdmin)) && (
              <div className="bg-[#1B1404] text-[#FFCB05] rounded-2xl px-4 py-3 flex items-center justify-between gap-3 shadow-sm">
                <p className="text-xs sm:text-sm font-bold leading-snug">
                  {storeConfig.offerBadge ||
                    'এখানে আপনার আজকের বিশেষ অফার লিখুন...'}
                </p>
                {isThemeEditMode && isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setThemeHeaderDraft(storeConfig);
                      setThemeHeaderOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFCB05] text-[#1B1404] text-[11px] font-extrabold shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    অফার এডিট
                  </button>
                )}
              </div>
            )}

            {/* Hero Banner Carousel (English banner copy preserved!) */}
            <div className="relative">
              <HeroBanner
                slides={banners}
                onOrderClick={(cat) => {
                  setSelectedCategory(cat);
                  setActiveView('menu');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
              {isThemeEditMode && isAdmin && (
                <div className="absolute top-3 right-3 z-20 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setThemeBannerDraft(banners[0])}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFCB05] text-[#1B1404] text-xs font-extrabold shadow-lg cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    ব্যানার এডিট
                  </button>
                  {banners.length < MAX_BANNERS && (
                    <button
                      type="button"
                      onClick={() =>
                        setThemeBannerDraft({
                          id: makeId('slide'),
                          kicker: 'New Special',
                          headlineLines: ['Taste.', 'Savor.', 'Enjoy.'],
                          subLines: ['Freshly prepared daily.'],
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
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#1B1404] text-[#FFCB05] text-xs font-extrabold shadow-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      নতুন ব্যানার
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Categories Strip */}
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#1B1404]">
                  ক্যাটাগরি
                </h2>
                {isThemeEditMode && isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      setThemeCatDraft({
                        id: makeId('cat'),
                        label: '',
                        iconKey: 'grill',
                        sortOrder: categories.length + 1,
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFCB05] text-[#1B1404] text-xs font-extrabold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    নতুন ক্যাটাগরি
                  </button>
                )}
              </div>

              <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
                {categories.map((cat) => {
                  const selected = selectedCategory === cat.id;
                  return (
                    <div key={cat.id} className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (isThemeEditMode && isAdmin) {
                            setThemeCatDraft(cat);
                            return;
                          }
                          setSelectedCategory(cat.id);
                          setActiveView('menu');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className={`w-28 sm:w-32 px-3 py-4 rounded-2xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#FFF9E6] border-[#B91C1C]'
                            : 'bg-white border-[#E6DFD2] hover:bg-[#FFFDF8] hover:-translate-y-0.5'
                        }`}
                      >
                        <CategoryIcon iconKey={cat.iconKey} active={selected} />
                        <span className="text-xs font-bold text-[#1B1404] text-center leading-snug">
                          {cat.label}
                        </span>
                      </button>
                      {isThemeEditMode && isAdmin && (
                        <button
                          type="button"
                          onClick={() => setThemeCatDraft(cat)}
                          aria-label="ক্যাটাগরি এডিট"
                          className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#FFCB05] border border-[#1B1404]/20 text-[#1B1404] flex items-center justify-center shadow cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Popular Picks (NO Rewards banner below!) */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#1B1404]">
                  জনপ্রিয় খাবারসমূহ
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setActiveView('menu');
                  }}
                  className="inline-flex items-center gap-1 text-sm font-bold text-[#B91C1C] hover:underline cursor-pointer"
                >
                  সব দেখুন
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {popularItems.map((item) => {
                  const fav = favoriteIds.includes(item.id);
                  return (
                    <article
                      key={item.id}
                      onClick={() => setActiveProduct(item)}
                      className="group relative bg-white border border-[#E6DFD2] rounded-[24px] p-3 sm:p-4 flex flex-col hover:shadow-md transition-all cursor-pointer"
                    >
                      <button
                        type="button"
                        aria-label="পছন্দে রাখুন"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(item.id);
                        }}
                        className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-white/90 border border-[#EFE9DC] flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            fav
                              ? 'fill-[#B91C1C] text-[#B91C1C]'
                              : 'text-[#8E8172]'
                          }`}
                        />
                      </button>

                      {isThemeEditMode && isAdmin && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setThemeDishDraft(item);
                          }}
                          className="absolute top-3 left-3 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFCB05] text-[#1B1404] text-[11px] font-extrabold shadow cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          এডিট
                        </button>
                      )}

                      <div className="aspect-[4/3] rounded-2xl bg-[#FAF8F3] overflow-hidden mb-3">
                        <DishVisual
                          item={item}
                          className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>

                      <h3 className="font-display font-bold text-sm sm:text-base text-[#1B1404] line-clamp-1">
                        {item.name}
                      </h3>
                      <p className="text-xs text-[#6B5D4D] line-clamp-2 mt-1 flex-1">
                        {item.description}
                      </p>

                      <div className="flex items-center justify-between mt-3 pt-2 border-t border-[#F3EEE2]">
                        <div>
                          <span className="font-display font-extrabold text-base text-[#1B1404] tabular-nums">
                            {formatTaka(item.price)}
                          </span>
                          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[#8E8172] ml-2">
                            <Clock className="w-3 h-3" />
                            {item.prepTime}
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label={`${item.name} কার্টে যোগ করুন`}
                          onClick={(e) => {
                            e.stopPropagation();
                            quickAdd(item);
                          }}
                          className="w-9 h-9 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white flex items-center justify-center shadow-sm transition-transform active:scale-95 cursor-pointer"
                        >
                          <Plus className="w-5 h-5" />
                        </button>
                      </div>
                    </article>
                  );
                })}

                {isThemeEditMode && isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      setThemeDishDraft({
                        id: makeId('item'),
                        name: '',
                        category: categories[0]?.id || 'burger-sandwich',
                        price: 280,
                        description: '',
                        image: BANNER_IMAGE_PRESETS[2].url,
                        popular: true,
                        isSpicy: false,
                        prepTime: '১৫ মিনিট',
                        calories: '৫০০ ক্যালরি',
                        rating: 4.8,
                      })
                    }
                    className="min-h-[240px] rounded-[24px] border-2 border-dashed border-[#CBBFA8] bg-[#FFFDF8] flex flex-col items-center justify-center gap-2 text-[#5B4F41] hover:border-[#B91C1C] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Plus className="w-8 h-8" />
                    <span className="font-bold text-sm">নতুন খাবার যোগ করুন</span>
                  </button>
                )}
              </div>
            </section>
          </div>
        )}

        {/* MENU VIEW */}
        {activeView === 'menu' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#1B1404]">
                আমাদের সম্পূর্ণ মেনু
              </h1>
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-[#6B5D4D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="খাবার খুঁজুন..."
                  className="w-full h-11 pl-10 pr-4 rounded-full bg-white border border-[#E6DFD2] text-sm focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
                />
              </div>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-[#1B1404] text-[#FFCB05]'
                    : 'bg-white border border-[#E6DFD2] text-[#4B3F31]'
                }`}
              >
                সব খাবার
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
                    selectedCategory === cat.id
                      ? 'bg-[#1B1404] text-[#FFCB05]'
                      : 'bg-white border border-[#E6DFD2] text-[#4B3F31]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {filteredItems.length === 0 ? (
              <div className="bg-white border border-[#E6DFD2] rounded-2xl p-10 text-center text-sm text-[#6B5D4D]">
                এই সার্চে কোনো খাবার পাওয়া যায়নি।
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {filteredItems.map((item) => (
                  <article
                    key={item.id}
                    onClick={() => setActiveProduct(item)}
                    className="group bg-white border border-[#E6DFD2] rounded-[24px] p-3 sm:p-4 flex flex-col hover:shadow-md transition-all cursor-pointer"
                  >
                    <div className="aspect-[4/3] rounded-2xl bg-[#FAF8F3] overflow-hidden mb-3">
                      <DishVisual
                        item={item}
                        className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <h3 className="font-display font-bold text-sm sm:text-base text-[#1B1404] line-clamp-1">
                      {item.name}
                    </h3>
                    <p className="text-xs text-[#6B5D4D] line-clamp-2 mt-1 flex-1">
                      {item.description}
                    </p>
                    <div className="flex items-center justify-between mt-3 pt-2 border-t border-[#F3EEE2]">
                      <span className="font-display font-extrabold text-base text-[#1B1404] tabular-nums">
                        {formatTaka(item.price)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          quickAdd(item);
                        }}
                        className="w-9 h-9 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ORDERS & LIVE bKash/Nagad PAYMENT TRACKING VIEW */}
        {activeView === 'orders' && (
          <OrdersView
            savedCustomer={savedCustomer}
            sessionError={sessionError}
            orders={customerOrders}
            orderMessages={customerMessages}
            notifications={customerNotifs}
            onMarkAllRead={handleMarkCustomerNotifsRead}
            storeConfig={storeConfig}
            onSubmitPayment={handleSubmitPayment}
            onSendCustomerMessage={handleSendCustomerMessage}
            onMarkCustomerMessagesRead={handleMarkCustomerOrderMsgsRead}
            favoriteItems={favoriteItems}
            onQuickAdd={quickAdd}
            onBrowseMenu={() => setActiveView('menu')}
            highlightedOrderId={highlightedOrderId}
          />
        )}
      </main>

      {/* Floating WhatsApp Direct Contact Button (raw number hidden from UI) */}
      {(() => {
        const waHref = buildWhatsAppUrl(
          storeConfig.whatsappNumber,
          `আসসালামু আলাইকুম, ${storeConfig.brandName} থেকে খাবার অর্ডার / তথ্য জানতে চাই।`
        );
        if (!waHref) return null;
        return (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp কল বা মেসেজ"
            className="fixed bottom-24 md:bottom-6 right-4 md:right-6 z-30 inline-flex items-center gap-2 px-4 h-12 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-xs sm:text-sm shadow-xl transition-transform hover:scale-105"
          >
            <MessageCircle className="w-5 h-5 shrink-0" />
            <span>WhatsApp</span>
          </a>
        );
      })()}

      <Footer
        storeConfig={storeConfig}
        isThemeEditMode={isThemeEditMode && isAdmin}
        onEditFooter={() => {
          setThemeHeaderDraft(storeConfig);
          setThemeHeaderOpen(true);
        }}
      />

      <MobileBottomNav
        activeView={activeView}
        onNavigate={(v) => {
          setActiveView(v);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
      />

      <ProductModal
        item={activeProduct}
        onClose={() => setActiveProduct(null)}
        onAddToCart={addToCart}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={(cartKey, delta) => {
          setCart((prev) =>
            prev
              .map((c) =>
                c.cartKey === cartKey ? { ...c, quantity: c.quantity + delta } : c
              )
              .filter((c) => c.quantity > 0)
          );
        }}
        onRemove={(cartKey) =>
          setCart((prev) => prev.filter((c) => c.cartKey !== cartKey))
        }
        address={selectedAddress}
        storeConfig={storeConfig}
        savedCustomer={savedCustomer}
        onSaveCustomerInfo={handleSaveCustomerProfile}
        onClearCustomerInfo={handleClearCustomerProfile}
        onPlaceOrder={handlePlaceOrder}
        onViewOrders={() => setActiveView('orders')}
      />

      {/* INLINE HOME THEME EDITOR MODALS (Admin Only) */}
      {themeHeaderOpen && isAdmin && (
        <div className="fixed inset-0 z-50 bg-[#1B1404]/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await handleSaveStoreConfig(themeHeaderDraft);
              setThemeHeaderOpen(false);
              showToast('স্টোর ও ফুটার তথ্য সেভ হয়েছে!');
            }}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-display font-bold text-lg">
                ব্র্যান্ড, ঠিকানা ও ফুটার এডিট
              </h3>
              <button type="button" onClick={() => setThemeHeaderOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              required
              value={themeHeaderDraft.brandName}
              onChange={(e) =>
                setThemeHeaderDraft({
                  ...themeHeaderDraft,
                  brandName: e.target.value,
                })
              }
              placeholder="ব্র্যান্ড নাম"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <input
              type="text"
              value={themeHeaderDraft.tagline}
              onChange={(e) =>
                setThemeHeaderDraft({
                  ...themeHeaderDraft,
                  tagline: e.target.value,
                })
              }
              placeholder="ট্যাগলাইন"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <input
              type="text"
              value={themeHeaderDraft.deliveryLabel}
              onChange={(e) =>
                setThemeHeaderDraft({
                  ...themeHeaderDraft,
                  deliveryLabel: e.target.value,
                })
              }
              placeholder="ডেলিভারি ঠিকানা"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <input
              type="text"
              value={themeHeaderDraft.deliveryEta}
              onChange={(e) =>
                setThemeHeaderDraft({
                  ...themeHeaderDraft,
                  deliveryEta: e.target.value,
                })
              }
              placeholder="ডেলিভারি সময়"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <input
              type="text"
              value={themeHeaderDraft.footerAddress}
              onChange={(e) =>
                setThemeHeaderDraft({
                  ...themeHeaderDraft,
                  footerAddress: e.target.value,
                })
              }
              placeholder="ফুটার ঠিকানা"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <input
              type="text"
              value={themeHeaderDraft.footerHours}
              onChange={(e) =>
                setThemeHeaderDraft({
                  ...themeHeaderDraft,
                  footerHours: e.target.value,
                })
              }
              placeholder="খোলার সময়"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <input
              type="text"
              value={themeHeaderDraft.footerPhone}
              onChange={(e) =>
                setThemeHeaderDraft({
                  ...themeHeaderDraft,
                  footerPhone: e.target.value,
                })
              }
              placeholder="ফোন নম্বর"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <input
              type="text"
              value={themeHeaderDraft.offerBadge || ''}
              onChange={(e) =>
                setThemeHeaderDraft({
                  ...themeHeaderDraft,
                  offerBadge: e.target.value,
                })
              }
              placeholder="আজকের বিশেষ অফার ব্যানার"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="tel"
                value={themeHeaderDraft.whatsappNumber || ''}
                onChange={(e) =>
                  setThemeHeaderDraft({
                    ...themeHeaderDraft,
                    whatsappNumber: e.target.value,
                  })
                }
                placeholder="WhatsApp নম্বর"
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm font-mono"
              />
              <input
                type="number"
                min={0}
                value={themeHeaderDraft.deliveryCharge}
                onChange={(e) =>
                  setThemeHeaderDraft({
                    ...themeHeaderDraft,
                    deliveryCharge: Number(e.target.value) || 0,
                  })
                }
                placeholder="ডেলিভারি চার্জ (৳)"
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
              />
            </div>
            <textarea
              rows={3}
              value={themeHeaderDraft.orderRulesText || ''}
              onChange={(e) =>
                setThemeHeaderDraft({
                  ...themeHeaderDraft,
                  orderRulesText: e.target.value,
                })
              }
              placeholder="অর্ডার নিয়মাবলি (Order Rules)..."
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-xs leading-relaxed"
            />
            <button
              type="submit"
              className="w-full h-11 rounded-full bg-[#B91C1C] text-white font-bold text-sm cursor-pointer"
            >
              সেভ করুন
            </button>
          </form>
        </div>
      )}

      {themeBannerDraft && isAdmin && (
        <div className="fixed inset-0 z-50 bg-[#1B1404]/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await handleSaveBanner(themeBannerDraft);
              setThemeBannerDraft(null);
              showToast('ব্যানার সেভ হয়েছে!');
            }}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3 shadow-2xl"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-display font-bold text-lg">
                ব্যানার এডিট (English)
              </h3>
              <button type="button" onClick={() => setThemeBannerDraft(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              value={themeBannerDraft.kicker}
              onChange={(e) =>
                setThemeBannerDraft({
                  ...themeBannerDraft,
                  kicker: e.target.value,
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
              placeholder="Kicker"
            />
            <input
              type="text"
              required
              value={themeBannerDraft.headlineLines.join(' | ')}
              onChange={(e) =>
                setThemeBannerDraft({
                  ...themeBannerDraft,
                  headlineLines: e.target.value
                    .split('|')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .slice(0, 3),
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
              placeholder="Headlines separated by |"
            />
            <input
              type="text"
              value={themeBannerDraft.ctaLabel}
              onChange={(e) =>
                setThemeBannerDraft({
                  ...themeBannerDraft,
                  ctaLabel: e.target.value,
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
              placeholder="CTA Label"
            />
            <button
              type="submit"
              className="w-full h-11 rounded-full bg-[#B91C1C] text-white font-bold text-sm cursor-pointer"
            >
              সেভ করুন
            </button>
          </form>
        </div>
      )}

      {themeCatDraft && isAdmin && (
        <div className="fixed inset-0 z-50 bg-[#1B1404]/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!themeCatDraft.label.trim()) return;
              await handleSaveCategory(themeCatDraft);
              setThemeCatDraft(null);
              showToast('ক্যাটাগরি সেভ হয়েছে!');
            }}
            className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-3 shadow-2xl"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-display font-bold text-lg">ক্যাটাগরি এডিট</h3>
              <button type="button" onClick={() => setThemeCatDraft(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              required
              value={themeCatDraft.label}
              onChange={(e) =>
                setThemeCatDraft({ ...themeCatDraft, label: e.target.value })
              }
              placeholder="ক্যাটাগরির নাম"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <select
              value={themeCatDraft.iconKey}
              onChange={(e) =>
                setThemeCatDraft({
                  ...themeCatDraft,
                  iconKey: e.target.value as CategoryIconKey,
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            >
              {CATEGORY_ICON_OPTIONS.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </select>
            <div className="flex justify-between gap-2">
              {dbCategories.some((c) => c.id === themeCatDraft.id) && (
                <button
                  type="button"
                  onClick={async () => {
                    await handleDeleteCategory(themeCatDraft.id);
                    setThemeCatDraft(null);
                    showToast('ক্যাটাগরি মুছে ফেলা হয়েছে।');
                  }}
                  className="px-3 py-2 rounded-full bg-[#FEE2E2] text-[#991B1B] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  মুছুন
                </button>
              )}
              <button
                type="submit"
                className="flex-1 h-10 rounded-full bg-[#B91C1C] text-white font-bold text-sm cursor-pointer"
              >
                সেভ করুন
              </button>
            </div>
          </form>
        </div>
      )}

      {themeDishDraft && isAdmin && (
        <div className="fixed inset-0 z-50 bg-[#1B1404]/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!themeDishDraft.name.trim()) return;
              await handleSaveMenuItem(themeDishDraft);
              setThemeDishDraft(null);
              showToast('খাবার সেভ হয়েছে!');
            }}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3 shadow-2xl"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-display font-bold text-lg">খাবার এডিট</h3>
              <button type="button" onClick={() => setThemeDishDraft(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              required
              value={themeDishDraft.name}
              onChange={(e) =>
                setThemeDishDraft({ ...themeDishDraft, name: e.target.value })
              }
              placeholder="খাবারের নাম"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                min={0}
                value={themeDishDraft.price}
                onChange={(e) =>
                  setThemeDishDraft({
                    ...themeDishDraft,
                    price: Number(e.target.value) || 0,
                  })
                }
                className="px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
              />
              <select
                value={themeDishDraft.category}
                onChange={(e) =>
                  setThemeDishDraft({
                    ...themeDishDraft,
                    category: e.target.value,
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
            <textarea
              rows={2}
              value={themeDishDraft.description}
              onChange={(e) =>
                setThemeDishDraft({
                  ...themeDishDraft,
                  description: e.target.value,
                })
              }
              placeholder="বিবরণ"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm"
            />
            <div className="flex justify-between gap-2">
              {dbMenuItems.some((m) => m.id === themeDishDraft.id) && (
                <button
                  type="button"
                  onClick={async () => {
                    await handleDeleteMenuItem(themeDishDraft.id);
                    setThemeDishDraft(null);
                    showToast('খাবার মুছে ফেলা হয়েছে।');
                  }}
                  className="px-3 py-2 rounded-full bg-[#FEE2E2] text-[#991B1B] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  মুছুন
                </button>
              )}
              <button
                type="submit"
                className="flex-1 h-10 rounded-full bg-[#B91C1C] text-white font-bold text-sm cursor-pointer"
              >
                সেভ করুন
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Offline indicator */}
      <OfflineIndicator />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#1B1404] text-[#FFCB05] px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold shadow-xl whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
}
