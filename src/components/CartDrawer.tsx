import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Minus,
  Plus,
  RotateCcw,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import {
  AddressDetails,
  AddressOption,
  CartItem,
  OrderType,
  StoreConfig,
} from '../types';
import { formatTaka } from '../data/menu';
import {
  clearSavedCustomerInfo,
  isValidBdPhone,
  normalizeBdPhone,
  SavedCustomerInfo,
} from '../firebase';
import { DishVisual } from './DishVisual';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemove: (cartKey: string) => void;
  address: AddressOption;
  storeConfig: StoreConfig;
  savedCustomer: SavedCustomerInfo | null;
  onSaveCustomerInfo: (info: SavedCustomerInfo) => void;
  onClearCustomerInfo: () => void;
  onPlaceOrder: (payload: {
    customerName: string;
    customerPhone: string;
    orderType: OrderType;
    addressText: string;
    addressDetails?: AddressDetails;
    deliveryCharge: number;
    subtotal: number;
    total: number;
  }) => Promise<string>;
  onViewOrders: () => void;
}

export function CartDrawer({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemove,
  address,
  storeConfig,
  savedCustomer,
  onSaveCustomerInfo,
  onClearCustomerInfo,
  onPlaceOrder,
  onViewOrders,
}: CartDrawerProps) {
  const [orderType, setOrderType] = useState<OrderType>('Delivery');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [houseFlat, setHouseFlat] = useState('');
  const [roadBlock, setRoadBlock] = useState('');
  const [areaThana, setAreaThana] = useState('');
  const [cityDistrict, setCityDistrict] = useState('ঢাকা');
  const [landmark, setLandmark] = useState('');
  const [rememberInfo, setRememberInfo] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setPlacedOrderId(null);
      setErrorMsg('');
      if (savedCustomer) {
        if (!customerName && savedCustomer.customerName) {
          setCustomerName(savedCustomer.customerName);
        }
        if (!customerPhone && savedCustomer.customerPhone) {
          setCustomerPhone(savedCustomer.customerPhone);
        }
        if (!houseFlat && savedCustomer.houseFlat) {
          setHouseFlat(savedCustomer.houseFlat);
        }
        if (!roadBlock && savedCustomer.roadBlock) {
          setRoadBlock(savedCustomer.roadBlock);
        }
        if (!areaThana && savedCustomer.areaThana) {
          setAreaThana(savedCustomer.areaThana);
        }
        if (savedCustomer.cityDistrict) {
          setCityDistrict(savedCustomer.cityDistrict);
        }
        if (!landmark && savedCustomer.landmark) {
          setLandmark(savedCustomer.landmark);
        }
      } else if (!areaThana && address.area) {
        setAreaThana(address.area);
      }
    }
  }, [open]);

  if (!open) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const deliveryCharge =
    items.length === 0 || orderType === 'Pickup' ? 0 : storeConfig.deliveryCharge;
  const total = Math.max(0, subtotal + deliveryCharge);

  const handleResetSaved = () => {
    clearSavedCustomerInfo();
    onClearCustomerInfo();
    setCustomerName('');
    setCustomerPhone('');
    setHouseFlat('');
    setRoadBlock('');
    setAreaThana('');
    setCityDistrict('ঢাকা');
    setLandmark('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = customerName.trim();
    const cleanPhone = normalizeBdPhone(customerPhone.trim());

    if (cleanName.length < 2) {
      setErrorMsg('অনুগ্রহ করে আপনার পুরো নাম লিখুন।');
      return;
    }
    if (!isValidBdPhone(cleanPhone)) {
      setErrorMsg('অনুগ্রহ করে সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');
      return;
    }

    let finalAddressText = `পিকআপ: ${storeConfig.footerAddress}`;
    let addressDetails: AddressDetails | undefined;

    if (orderType === 'Delivery') {
      const h = houseFlat.trim();
      const r = roadBlock.trim();
      const a = areaThana.trim();
      const c = cityDistrict.trim();
      const l = landmark.trim();

      if (!h) {
        setErrorMsg('অনুগ্রহ করে বাসা / ফ্ল্যাট / তলা নম্বর লিখুন।');
        return;
      }
      if (!r) {
        setErrorMsg('অনুগ্রহ করে রোড / ব্লক / সেক্টর লিখুন।');
        return;
      }
      if (!a) {
        setErrorMsg('অনুগ্রহ করে এলাকা / থানা লিখুন।');
        return;
      }
      if (!c) {
        setErrorMsg('অনুগ্রহ করে জেলা / শহর লিখুন।');
        return;
      }
      if (!l) {
        setErrorMsg('অনুগ্রহ করে কাছাকাছি ল্যান্ডমার্ক বা চেনার উপায় লিখুন।');
        return;
      }

      addressDetails = {
        houseFlat: h.slice(0, 100),
        roadBlock: r.slice(0, 100),
        areaThana: a.slice(0, 100),
        cityDistrict: c.slice(0, 80),
        landmark: l.slice(0, 160),
      };

      finalAddressText = `বাসা/ফ্ল্যাট: ${h}, রোড/ব্লক: ${r}, এলাকা/থানা: ${a}, জেলা: ${c}, ল্যান্ডমার্ক: ${l}`.slice(
        0,
        400
      );
    }

    setSubmitting(true);
    try {
      if (rememberInfo) {
        onSaveCustomerInfo({
          customerName: cleanName,
          customerPhone: cleanPhone,
          houseFlat: houseFlat.trim(),
          roadBlock: roadBlock.trim(),
          areaThana: areaThana.trim(),
          cityDistrict: cityDistrict.trim() || 'ঢাকা',
          landmark: landmark.trim(),
        });
      }
      const orderId = await onPlaceOrder({
        customerName: cleanName,
        customerPhone: cleanPhone,
        orderType,
        addressText: finalAddressText,
        addressDetails,
        deliveryCharge,
        subtotal,
        total,
      });
      setPlacedOrderId(orderId);
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('auth/operation-not-allowed') || raw.includes('auth/admin-restricted-operation')) {
        setErrorMsg(
          'ডাইরেক্ট অর্ডার চালু করতে Firebase Console → Authentication → Sign-in method থেকে Anonymous অপশনটি Enable করুন।'
        );
      } else {
        setErrorMsg('অর্ডার সাবমিট করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1B1404]/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="আপনার কার্ট"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#FAF8F3] h-full flex flex-col shadow-2xl border-l border-[#E6DFD2]"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-white border-b border-[#E6DFD2] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#B91C1C]" />
            <h2 className="font-display font-extrabold text-lg text-[#1B1404]">
              আপনার কার্ট
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="কার্ট বন্ধ করুন"
            className="w-9 h-9 rounded-full hover:bg-[#F3EEE2] text-[#1B1404] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {placedOrderId ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#FEF3C7] text-[#92400E] flex items-center justify-center">
              <Clock className="w-8 h-8" />
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFCB05]/40 text-[#1B1404] text-xs font-bold">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#166534]" />
              অর্ডার আইডি: #{placedOrderId}
            </div>
            <h3 className="font-display font-extrabold text-xl text-[#1B1404] leading-snug">
              অপেক্ষা করুন! এডমিন আপনার অর্ডারটি গ্রহণ করার অপেক্ষায় আছেন।
            </h3>
            <p className="text-sm text-[#5B4F41] leading-relaxed max-w-xs">
              আপনার অর্ডারের স্ট্যাটাস এখন{' '}
              <strong className="text-[#92400E]">Pending Admin Approval</strong>।
              এডমিন অর্ডার গ্রহণ করলে আপনাকে নোটিফিকেশন পাঠানো হবে এবং তখন আপনি
              বিকাশ বা নগদে ডেলিভারি চার্জ পরিশোধ করতে পারবেন।
            </p>
            <div className="w-full pt-2 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewOrders();
                }}
                className="w-full h-12 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white font-bold text-sm cursor-pointer shadow-sm"
              >
                আমার অর্ডার ও স্ট্যাটাস দেখুন
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full h-11 rounded-full bg-white border border-[#E6DFD2] text-[#1B1404] font-semibold text-sm hover:bg-[#F3EEE2] cursor-pointer"
              >
                আরও খাবার দেখুন
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-[#EFE9DC] text-[#6B5D4D] flex items-center justify-center mb-4">
              <ShoppingBag className="w-7 h-7" />
            </div>
            <h3 className="font-display font-bold text-lg text-[#1B1404]">
              আপনার কার্ট খালি
            </h3>
            <p className="text-sm text-[#6B5D4D] mt-1.5 max-w-xs">
              মেনু থেকে আপনার পছন্দের খাবার যোগ করে অর্ডার করুন।
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Items list */}
              <div className="space-y-3">
                {items.map((item) => (
                  <div
                    key={item.cartKey}
                    className="flex gap-3 bg-white border border-[#E6DFD2] rounded-2xl p-3"
                  >
                    <div className="w-16 h-16 rounded-xl bg-[#FAF8F3] border border-[#EFE9DC] overflow-hidden shrink-0">
                      <DishVisual
                        item={{
                          name: item.name,
                          image: item.image,
                          imagePosition: item.imagePosition,
                          illustrationKey: item.illustrationKey,
                        }}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-bold text-sm text-[#1B1404] leading-snug">
                          {item.name}
                        </h4>
                        <button
                          type="button"
                          onClick={() => onRemove(item.cartKey)}
                          aria-label={`${item.name} মুছুন`}
                          className="text-[#8E8172] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      {(item.portionLabel || item.spiceLevel) && (
                        <p className="text-[11px] text-[#6B5D4D] mt-0.5">
                          {[item.portionLabel, item.spiceLevel]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                      {item.selectedAddons.length > 0 && (
                        <p className="text-[11px] text-[#6B5D4D]">
                          +{item.selectedAddons.map((a) => a.label).join(', ')}
                        </p>
                      )}
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center gap-2 rounded-full border border-[#E6DFD2] bg-[#FAF8F3] px-1.5 py-0.5">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.cartKey, -1)}
                            className="w-6 h-6 rounded-full hover:bg-white flex items-center justify-center text-[#1B1404] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-bold tabular-nums w-4 text-center">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.cartKey, 1)}
                            className="w-6 h-6 rounded-full hover:bg-white flex items-center justify-center text-[#1B1404] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="font-bold text-sm text-[#1B1404] tabular-nums">
                          {formatTaka(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Order Type + Phone + Full A-to-Z Address */}
              <div className="bg-white border border-[#E6DFD2] rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-sm text-[#1B1404]">
                    গ্রাহকের ফোন নম্বর ও পূর্ণ ঠিকানা (A to Z)
                  </h3>
                  {savedCustomer && (savedCustomer.customerName || savedCustomer.customerPhone) && (
                    <button
                      type="button"
                      onClick={handleResetSaved}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#6B5D4D] hover:text-[#B91C1C] cursor-pointer shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      নতুন ঠিকানা
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOrderType('Delivery')}
                    className={`py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      orderType === 'Delivery'
                        ? 'bg-[#FFCB05] border-[#1B1404] text-[#1B1404]'
                        : 'bg-[#FAF8F3] border-[#E6DFD2] text-[#5B4F41]'
                    }`}
                  >
                    হোম ডেলিভারি ({formatTaka(storeConfig.deliveryCharge)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrderType('Pickup')}
                    className={`py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      orderType === 'Pickup'
                        ? 'bg-[#FFCB05] border-[#1B1404] text-[#1B1404]'
                        : 'bg-[#FAF8F3] border-[#E6DFD2] text-[#5B4F41]'
                    }`}
                  >
                    পিকআপ (ফ্রি)
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5B4F41] mb-1">
                    আপনার পুরো নাম *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="যেমন: তানভীর আহমেদ"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm text-[#1B1404] focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5B4F41] mb-1">
                    সচল মোবাইল নম্বর (১১ ডিজিট) *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm font-mono text-[#1B1404] focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
                  />
                </div>

                {orderType === 'Delivery' && (
                  <div className="space-y-2.5 pt-2 border-t border-[#EFE9DC]">
                    <p className="text-[11px] font-bold text-[#B91C1C]">
                      ডেলিভারির জন্য নিচের সব ঠিকানা সঠিকভাবে পূরণ করুন:
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#5B4F41] mb-1">
                          বাসা / ফ্ল্যাট / তলা *
                        </label>
                        <input
                          type="text"
                          required
                          value={houseFlat}
                          onChange={(e) => setHouseFlat(e.target.value)}
                          placeholder="যেমন: বাসা ২৪, ৪র্থ তলা"
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-xs text-[#1B1404] focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#5B4F41] mb-1">
                          রোড / ব্লক / সেক্টর *
                        </label>
                        <input
                          type="text"
                          required
                          value={roadBlock}
                          onChange={(e) => setRoadBlock(e.target.value)}
                          placeholder="যেমন: রোড ১১, ব্লক সি"
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-xs text-[#1B1404] focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#5B4F41] mb-1">
                          এলাকা / থানা *
                        </label>
                        <input
                          type="text"
                          required
                          value={areaThana}
                          onChange={(e) => setAreaThana(e.target.value)}
                          placeholder="যেমন: বনানী / ধানমন্ডি"
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-xs text-[#1B1404] focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#5B4F41] mb-1">
                          জেলা / শহর *
                        </label>
                        <input
                          type="text"
                          required
                          value={cityDistrict}
                          onChange={(e) => setCityDistrict(e.target.value)}
                          placeholder="যেমন: ঢাকা"
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-xs text-[#1B1404] focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#5B4F41] mb-1">
                        কাছাকাছি ল্যান্ডমার্ক / চেনার উপায় *
                      </label>
                      <input
                        type="text"
                        required
                        value={landmark}
                        onChange={(e) => setLandmark(e.target.value)}
                        placeholder="যেমন: জামে মসজিদের পাশে, নীল গেট"
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-xs text-[#1B1404] focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
                      />
                    </div>
                  </div>
                )}

                <label className="flex items-center gap-2 text-xs font-semibold text-[#4B3F31] cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={rememberInfo}
                    onChange={(e) => setRememberInfo(e.target.checked)}
                    className="w-4 h-4 accent-[#B91C1C] rounded cursor-pointer"
                  />
                  পরবর্তী অর্ডারের জন্য আমার নাম, ফোন ও ঠিকানা সেভ রাখুন
                </label>

                <p className="text-[11px] leading-relaxed text-[#6B5D4D] bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-3 py-2">
                  কোনো সাইন-ইন লাগবে না! এখন কোনো টাকা দিতে হবে না — এডমিন অর্ডার গ্রহণ
                  করার পর বিকাশ অথবা নগদে ডেলিভারি চার্জ পরিশোধের অপশন দেখানো হবে।
                </p>

                {storeConfig.orderRulesText && (
                  <details className="bg-[#FAF8F3] border border-[#E6DFD2] rounded-xl px-3 py-2 text-[11px] text-[#4B3F31]">
                    <summary className="font-bold text-[#1B1404] cursor-pointer select-none">
                      অর্ডার করার নিয়মাবলি দেখুন
                    </summary>
                    <p className="mt-2 whitespace-pre-line leading-relaxed">
                      {storeConfig.orderRulesText}
                    </p>
                  </details>
                )}
              </div>
            </div>

            {/* Footer Totals & Submit */}
            <div className="p-5 bg-white border-t border-[#E6DFD2] space-y-3 shrink-0">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-[#5B4F41]">
                  <span>খাবারের মূল্য</span>
                  <span className="tabular-nums font-semibold">
                    {formatTaka(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-[#5B4F41]">
                  <span>ডেলিভারি চার্জ</span>
                  <span className="tabular-nums font-semibold">
                    {deliveryCharge === 0 ? 'ফ্রি' : formatTaka(deliveryCharge)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-[#1B1404] pt-2 border-t border-[#EFE9DC]">
                  <span>মোট বিল</span>
                  <span className="tabular-nums text-[#B91C1C]">
                    {formatTaka(total)}
                  </span>
                </div>
              </div>

              {errorMsg && (
                <p className="text-xs font-semibold text-[#B91C1C] bg-[#FEE2E2]/60 rounded-lg px-3 py-2">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer"
              >
                {submitting
                  ? 'অর্ডার পাঠানো হচ্ছে...'
                  : `অর্ডার কনফার্ম করুন · ${formatTaka(total)}`}
              </button>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
