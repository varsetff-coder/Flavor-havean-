import { useEffect, useRef, useState } from 'react';
import { Bell, LogOut, Pencil, ShoppingBag, User as UserIcon } from 'lucide-react';
import { User } from 'firebase/auth';
import { AppNotification, NavView, StoreConfig } from '../types';
import { LOGO_URL } from '../data/menu';
import { SavedCustomerInfo } from '../firebase';

interface HeaderProps {
  activeView: NavView;
  onNavigate: (view: NavView) => void;
  cartCount: number;
  onOpenCart: () => void;
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  onOpenNotificationOrder: (orderId: string) => void;
  onSecretAdminTrigger: () => void;
  storeConfig: StoreConfig;
  user: User | null;
  savedCustomer: SavedCustomerInfo | null;
  onSignOut: () => void;
  isThemeEditMode?: boolean;
  onEditStoreHeader?: () => void;
}

export function Header({
  activeView,
  onNavigate,
  cartCount,
  onOpenCart,
  notifications,
  onMarkAllRead,
  onOpenNotificationOrder,
  onSecretAdminTrigger,
  storeConfig,
  user,
  savedCustomer,
  onSignOut,
  isThemeEditMode = false,
  onEditStoreHeader,
}: HeaderProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const logoTapsRef = useRef<{ count: number; lastTs: number }>({
    count: 0,
    lastTs: 0,
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navItems: { id: NavView; label: string }[] = [
    { id: 'home', label: 'হোম' },
    { id: 'menu', label: 'মেনু' },
    { id: 'orders', label: 'আমার অর্ডার' },
  ];

  // Strictly ONE discreet admin trigger: 3 quick taps/clicks on the brand logo
  const handleBrandClick = () => {
    const now = Date.now();
    if (now - logoTapsRef.current.lastTs > 1500) {
      logoTapsRef.current.count = 1;
    } else {
      logoTapsRef.current.count += 1;
    }
    logoTapsRef.current.lastTs = now;

    if (logoTapsRef.current.count >= 3) {
      logoTapsRef.current.count = 0;
      onSecretAdminTrigger();
      return;
    }
    onNavigate('home');
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F3]/95 backdrop-blur-md border-b border-[#E8E2D5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[74px] flex items-center justify-between gap-4">
        {/* Brand Logo (3 quick taps opens hidden admin login) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleBrandClick}
            className="flex items-center gap-2.5 sm:gap-3 shrink-0 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C1C] rounded-xl select-none"
            aria-label={storeConfig.brandName}
          >
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl overflow-hidden bg-[#FFCB05] border border-[#1B1404]/10 shrink-0 shadow-xs transition-transform duration-150 group-hover:scale-105">
              <img
                src={LOGO_URL}
                alt={storeConfig.brandName}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex flex-col items-start leading-none">
              <span className="font-display font-extrabold text-lg sm:text-[21px] tracking-tight text-[#1B1404] whitespace-nowrap">
                {storeConfig.brandName}
              </span>
              <span className="hidden sm:block text-[10px] font-semibold text-[#6B5D4D] mt-0.5 whitespace-nowrap">
                {storeConfig.tagline}
              </span>
            </div>
          </button>

          {isThemeEditMode && onEditStoreHeader && (
            <button
              type="button"
              onClick={onEditStoreHeader}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FFCB05] text-[#1B1404] text-xs font-bold shadow-xs hover:bg-[#eab800] cursor-pointer"
            >
              <Pencil className="w-3 h-3" />
              এডিট
            </button>
          )}
        </div>

        {/* Desktop Navigation (no Rewards, no Admin link) */}
        <nav
          className="hidden md:flex items-center gap-1"
          aria-label="প্রধান মেনু"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#FFCB05] text-[#1B1404]'
                    : 'text-[#4B3F31] hover:bg-[#EFE9DC] hover:text-[#1B1404]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Notifications Bell */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setAccountOpen(false);
              }}
              aria-label="নোটিফিকেশন"
              className="relative w-10 h-10 rounded-full bg-white border border-[#E5DFD2] hover:bg-[#F3EEE2] text-[#1B1404] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Bell className="w-[18px] h-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#B91C1C] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 top-[70px] sm:top-auto sm:mt-2 sm:w-80 bg-white border border-[#E5DFD2] rounded-2xl shadow-xl p-3 z-50">
                <div className="flex items-center justify-between px-2 pb-2 border-b border-[#EFE9DC]">
                  <h3 className="font-display font-bold text-sm text-[#1B1404]">
                    নোটিফিকেশন
                  </h3>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                    >
                      সব পঠিত করুন
                    </button>
                  )}
                </div>
                <div className="divide-y divide-[#F3EEE2] max-h-72 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-2 py-6 text-center text-xs text-[#6B5D4D]">
                      এখনো কোনো নোটিফিকেশন নেই। অর্ডার করলে এখানে লাইভ আপডেট আসবে।
                    </p>
                  ) : (
                    notifications.slice(0, 12).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onOpenNotificationOrder(n.orderId);
                        }}
                        className={`w-full text-left px-2 py-3 rounded-lg hover:bg-[#FAF8F3] transition-colors cursor-pointer ${
                          !n.read ? 'bg-[#FFFDF5]' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1B1404]">
                            {n.title}
                          </span>
                          {!n.read && (
                            <span className="w-2 h-2 rounded-full bg-[#B91C1C] shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-[#5B4F41] mt-1 leading-relaxed">
                          {n.message}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Account Popover (Customer Google Sign-In / Sign-Out — NO Admin Link) */}
          <div className="relative" ref={accountRef}>
            <button
              type="button"
              onClick={() => {
                setAccountOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              aria-label="অ্যাকাউন্ট"
              className="w-10 h-10 rounded-full bg-white border border-[#E5DFD2] hover:bg-[#F3EEE2] text-[#1B1404] flex items-center justify-center transition-colors cursor-pointer overflow-hidden"
            >
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Customer'}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <UserIcon className="w-[18px] h-[18px]" />
              )}
            </button>

            {accountOpen && (
              <div className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 top-[70px] sm:top-auto sm:mt-2 sm:w-64 bg-white border border-[#E5DFD2] rounded-2xl shadow-xl p-3 z-50">
                <div className="space-y-2.5">
                  <div className="px-2 pt-1 pb-2 border-b border-[#EFE9DC]">
                    <p className="font-bold text-sm text-[#1B1404] truncate">
                      {savedCustomer?.customerName ||
                        (user && !user.isAnonymous ? user.displayName : null) ||
                        'সম্মানিত গ্রাহক'}
                    </p>
                    <p className="text-[11px] text-[#6B5D4D] truncate">
                      {savedCustomer?.customerPhone
                        ? `ফোন: ${savedCustomer.customerPhone} (সেভ আছে)`
                        : user && !user.isAnonymous && user.email
                        ? user.email
                        : 'সাইন-ইন ছাড়াই সরাসরি অর্ডার করুন'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onNavigate('orders');
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#1B1404] hover:bg-[#FAF8F3] cursor-pointer"
                  >
                    আমার অর্ডার ও পেমেন্ট
                  </button>
                  {user && !user.isAnonymous && (
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        onSignOut();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]/50 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      সাইন আউট
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Primary Cart CTA */}
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 h-10 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white font-semibold text-sm shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">কার্ট</span>
            <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#FFCB05] text-[#1B1404] text-xs font-extrabold flex items-center justify-center tabular-nums">
              {cartCount}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
