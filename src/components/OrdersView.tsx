import { useState } from 'react';
import {
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Heart,
  Info,
  MessageCircle,
  Package,
  Plus,
  Send,
  ShieldCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import {
  AppNotification,
  MenuItem,
  OrderMessageRecord,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  StoreConfig,
} from '../types';
import { buildWhatsAppUrl, formatTaka, ORDER_STATUS_BN } from '../data/menu';
import { SavedCustomerInfo } from '../firebase';
import { DishVisual } from './DishVisual';

interface OrdersViewProps {
  savedCustomer: SavedCustomerInfo | null;
  sessionError: string;
  orders: OrderRecord[];
  orderMessages: OrderMessageRecord[];
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  storeConfig: StoreConfig;
  onSubmitPayment: (
    orderId: string,
    payload: {
      paymentMethod: PaymentMethod;
      paymentSenderNumber: string;
      paymentTxnId: string;
      paymentAmount: number;
    }
  ) => Promise<void>;
  onSendCustomerMessage: (order: OrderRecord, text: string) => Promise<void>;
  onMarkCustomerMessagesRead: (orderId: string) => Promise<void>;
  favoriteItems: MenuItem[];
  onQuickAdd: (item: MenuItem) => void;
  onBrowseMenu: () => void;
  highlightedOrderId?: string | null;
}

const PROGRESS_STAGES: { status: OrderStatus; label: string }[] = [
  { status: 'Confirmed', label: 'কনফার্মড' },
  { status: 'Preparing', label: 'তৈরি হচ্ছে' },
  { status: 'Ready for Delivery', label: 'প্রস্তুত' },
  { status: 'Out for Delivery', label: 'পথে আছে' },
  { status: 'Delivered', label: 'ডেলিভারড' },
];

function getStageIndex(status: OrderStatus): number {
  return PROGRESS_STAGES.findIndex((s) => s.status === status);
}

export function OrdersView({
  savedCustomer,
  sessionError,
  orders,
  orderMessages,
  notifications,
  onMarkAllRead,
  storeConfig,
  onSubmitPayment,
  onSendCustomerMessage,
  onMarkCustomerMessagesRead,
  favoriteItems,
  onQuickAdd,
  onBrowseMenu,
  highlightedOrderId,
}: OrdersViewProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [paymentForms, setPaymentForms] = useState<
    Record<
      string,
      { method: 'bKash' | 'Nagad'; sender: string; txnId: string; amount: string }
    >
  >({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [openChatId, setOpenChatId] = useState<string | null>(null);
  const [chatDrafts, setChatDrafts] = useState<Record<string, string>>({});
  const [sendingMsgId, setSendingMsgId] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(true);

  const copyText = (text: string, key: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const getForm = (order: OrderRecord) =>
    paymentForms[order.id] || {
      method: 'bKash' as const,
      sender: order.paymentSenderNumber || '',
      txnId: '',
      amount: String(order.deliveryCharge || storeConfig.deliveryCharge || 60),
    };

  const setForm = (
    orderId: string,
    patch: Partial<{
      method: 'bKash' | 'Nagad';
      sender: string;
      txnId: string;
      amount: string;
    }>,
    order: OrderRecord
  ) => {
    const current = getForm(order);
    setPaymentForms((prev) => ({
      ...prev,
      [orderId]: { ...current, ...patch },
    }));
  };

  const handlePaymentSubmit = async (e: React.FormEvent, order: OrderRecord) => {
    e.preventDefault();
    const f = getForm(order);
    const cleanSender = f.sender.trim();
    const cleanTxn = f.txnId.trim();
    const parsedAmount = Number(f.amount);

    if (cleanSender.replace(/\D/g, '').length < 10) {
      setFormErrors((p) => ({
        ...p,
        [order.id]: 'সঠিক ১১ ডিজিটের বিকাশ/নগদ প্রেরক নম্বর দিন।',
      }));
      return;
    }
    if (cleanTxn.length < 4) {
      setFormErrors((p) => ({
        ...p,
        [order.id]: 'সঠিক Transaction ID লিখুন।',
      }));
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormErrors((p) => ({
        ...p,
        [order.id]: 'সঠিক পরিশোধিত টাকার পরিমাণ দিন।',
      }));
      return;
    }

    setFormErrors((p) => ({ ...p, [order.id]: '' }));
    setSubmittingId(order.id);
    try {
      await onSubmitPayment(order.id, {
        paymentMethod: f.method,
        paymentSenderNumber: cleanSender,
        paymentTxnId: cleanTxn,
        paymentAmount: parsedAmount,
      });
    } catch {
      setFormErrors((p) => ({
        ...p,
        [order.id]: 'পেমেন্ট তথ্য জমা দিতে সমস্যা হয়েছে। আবার চেষ্টা করুন।',
      }));
    } finally {
      setSubmittingId(null);
    }
  };

  const unreadNotifs = notifications.filter((n) => !n.read);

  return (
    <div className="max-w-4xl mx-auto space-y-8 py-2">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#1B1404]">
            আমার অর্ডার ও পেমেন্ট
          </h1>
          <p className="text-sm text-[#5B4F41] mt-1">
            এডমিন অনুমোদন, ডেলিভারি চার্জ পেমেন্ট এবং লাইভ ডেলিভারি স্ট্যাটাস এখান
            থেকে দেখুন।
          </p>
        </div>
        {savedCustomer?.customerPhone && (
          <div className="px-3.5 py-2 rounded-full bg-white border border-[#E6DFD2] text-xs font-semibold text-[#4B3F31] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#166534]" />
            <span>
              {savedCustomer.customerName ? `${savedCustomer.customerName} · ` : ''}
              {savedCustomer.customerPhone}
            </span>
          </div>
        )}
      </div>

      {/* Subtle Saved-Session Note */}
      <div className="bg-[#FFFDF5] border border-[#E8E2D5] rounded-2xl px-4 py-2.5 text-xs text-[#5B4F41] flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-[#166534] shrink-0" />
        <span>
          সাইন-ইন ছাড়াই আপনার অর্ডার, পেমেন্ট তথ্য ও ঠিকানা এই ডিভাইসে স্বয়ংক্রিয়ভাবে
          সেভ থাকে — অন্য কেউ আপনার অর্ডার দেখতে পারবে না।
        </span>
      </div>

      {/* Order Rules Guide for Customers */}
      {storeConfig.orderRulesText && (
        <div className="bg-white border border-[#E6DFD2] rounded-2xl p-4 sm:p-5 space-y-2.5">
          <button
            type="button"
            onClick={() => setRulesOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <span className="font-display font-bold text-sm sm:text-base text-[#1B1404] flex items-center gap-2">
              <Info className="w-4 h-4 text-[#B91C1C]" />
              অর্ডার করার নিয়ম ও পেমেন্ট পদ্ধতি
            </span>
            <span className="text-xs font-bold text-[#B91C1C]">
              {rulesOpen ? 'লুকান' : 'দেখুন'}
            </span>
          </button>
          {rulesOpen && (
            <div className="text-xs sm:text-sm text-[#4B3F31] leading-relaxed whitespace-pre-line pt-2 border-t border-[#EFE9DC]">
              {storeConfig.orderRulesText}
            </div>
          )}
        </div>
      )}

      {sessionError && (
        <div className="bg-[#FEE2E2] border border-[#FCA5A5] text-[#991B1B] rounded-2xl px-4 py-3 text-xs font-semibold">
          {sessionError}
        </div>
      )}

      {true && (
        <>
          {/* Live Unread Notifications Banner */}
          {unreadNotifs.length > 0 && (
            <div className="bg-[#FFFDF2] border border-[#F5D76E] rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-bold text-sm text-[#1B1404] flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#B91C1C]" />
                  নতুন নোটিফিকেশন ({unreadNotifs.length})
                </h3>
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="text-xs font-bold text-[#B91C1C] hover:underline cursor-pointer"
                >
                  সব পঠিত করুন
                </button>
              </div>
              <div className="space-y-2">
                {unreadNotifs.slice(0, 4).map((n) => (
                  <div
                    key={n.id}
                    className="bg-white border border-[#EFE9DC] rounded-xl px-3.5 py-2.5"
                  >
                    <p className="text-xs font-bold text-[#1B1404]">{n.title}</p>
                    <p className="text-xs text-[#5B4F41] mt-0.5">{n.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Orders List */}
          {orders.length === 0 ? (
            <div className="bg-white border border-[#E6DFD2] rounded-[28px] p-10 text-center space-y-4">
              <Package className="w-10 h-10 text-[#8E8172] mx-auto" />
              <h3 className="font-display font-bold text-lg text-[#1B1404]">
                এখনো কোনো অর্ডার নেই
              </h3>
              <p className="text-sm text-[#6B5D4D]">
                মেনু থেকে সুস্বাদু খাবার বেছে নিয়ে আপনার প্রথম অর্ডার দিন।
              </p>
              <button
                type="button"
                onClick={onBrowseMenu}
                className="px-6 py-2.5 rounded-full bg-[#B91C1C] text-white font-bold text-sm hover:bg-[#991B1B] cursor-pointer"
              >
                মেনু দেখুন
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {orders.map((order) => {
                const isHighlighted = highlightedOrderId === order.id;
                const needsPayment =
                  order.status === 'Accepted - Payment Required' ||
                  order.status === 'Payment Rejected';
                const isPendingApproval =
                  order.status === 'Pending Admin Approval';
                const isRejected = order.status === 'Rejected by Admin';
                const isPaymentPending =
                  order.status === 'Payment Verification Pending';
                const isConfirmedStage = getStageIndex(order.status) !== -1;
                const activeStageIdx = getStageIndex(order.status);
                const form = getForm(order);
                const payCharge =
                  order.deliveryCharge || storeConfig.deliveryCharge;

                return (
                  <article
                    key={order.id}
                    className={`bg-white rounded-[24px] border overflow-hidden transition-shadow ${
                      isHighlighted
                        ? 'border-[#B91C1C] ring-2 ring-[#B91C1C]/20 shadow-lg'
                        : 'border-[#E6DFD2]'
                    }`}
                  >
                    {/* Card Header */}
                    <div className="px-5 py-4 bg-[#FAF8F3] border-b border-[#EFE9DC] flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-extrabold text-base text-[#1B1404]">
                            অর্ডার #{order.id}
                          </span>
                          <span className="text-xs font-semibold text-[#6B5D4D]">
                            {order.dateLabel}
                          </span>
                        </div>
                        <p className="text-xs text-[#6B5D4D] mt-0.5">
                          {order.orderType === 'Pickup' ? 'পিকআপ' : 'ডেলিভারি'} ·{' '}
                          <span className="font-mono font-semibold text-[#1B1404]">
                            {order.customerPhone}
                          </span>
                        </p>
                        <p className="text-xs text-[#5B4F41] mt-0.5 leading-relaxed">
                          {order.addressText}
                        </p>
                      </div>

                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold ${
                          isRejected || order.status === 'Cancelled'
                            ? 'bg-[#FEE2E2] text-[#991B1B]'
                            : isPendingApproval || isPaymentPending
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : needsPayment
                            ? 'bg-[#FFEDD5] text-[#9A3412]'
                            : 'bg-[#DCFCE7] text-[#166534]'
                        }`}
                      >
                        {ORDER_STATUS_BN[order.status]}
                      </span>
                    </div>

                    <div className="p-5 space-y-4">
                      {/* Items & Bill Summary */}
                      <div className="space-y-1.5 text-sm">
                        {order.items.map((it, i) => (
                          <div
                            key={`${it.name}-${i}`}
                            className="flex justify-between text-[#4B3F31]"
                          >
                            <span>
                              {it.quantity}× {it.name}
                            </span>
                            <span className="tabular-nums font-semibold">
                              {formatTaka(it.price * it.quantity)}
                            </span>
                          </div>
                        ))}
                        <div className="flex justify-between pt-2 border-t border-[#EFE9DC] font-extrabold text-[#1B1404]">
                          <span>
                            মোট বিল (ডেলিভারি চার্জ:{' '}
                            {order.deliveryCharge === 0
                              ? 'ফ্রি'
                              : formatTaka(order.deliveryCharge)}
                            )
                          </span>
                          <span className="tabular-nums text-[#B91C1C]">
                            {formatTaka(order.total)}
                          </span>
                        </div>
                      </div>

                      {/* STATUS 1: Pending Admin Approval */}
                      {isPendingApproval && (
                        <div className="flex items-start gap-3 bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-4">
                          <Clock className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold text-sm text-[#92400E]">
                              অপেক্ষা করুন! এডমিন আপনার অর্ডারটি গ্রহণ করার অপেক্ষায়
                              আছেন।
                            </p>
                            <p className="text-xs text-[#92400E]/80 mt-0.5">
                              Status: Pending Admin Approval — এডমিন গ্রহণ করলেই
                              এখানে বিকাশ/নগদ পেমেন্টের তথ্য চলে আসবে।
                            </p>
                          </div>
                        </div>
                      )}

                      {/* STATUS 2: Rejected by Admin */}
                      {isRejected && (
                        <div className="flex items-start gap-3 bg-[#FEF2F2] border border-[#FECACA] rounded-2xl p-4">
                          <XCircle className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold text-sm text-[#991B1B]">
                              দুঃখিত! এডমিন আপনার অর্ডারটি বাতিল করেছেন।
                            </p>
                            {order.adminRejectReason && (
                              <p className="text-xs text-[#991B1B]/85 mt-1">
                                কারণ: {order.adminRejectReason}
                              </p>
                            )}
                            <p className="text-xs text-[#6B5D4D] mt-1">
                              এই অর্ডারের জন্য কোনো পেমেন্ট করতে হবে না।
                            </p>
                          </div>
                        </div>
                      )}

                      {/* STATUS 3: Accepted - Payment Required OR Payment Rejected */}
                      {needsPayment && (
                        <div className="bg-[#FFF9EB] border-2 border-[#FFCB05] rounded-2xl p-4 sm:p-5 space-y-4">
                          <div className="flex items-start gap-2.5">
                            {order.status === 'Payment Rejected' ? (
                              <AlertCircle className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
                            ) : (
                              <CheckCircle2 className="w-5 h-5 text-[#166534] shrink-0 mt-0.5" />
                            )}
                            <div>
                              <p className="font-display font-extrabold text-sm sm:text-base text-[#1B1404]">
                                {order.status === 'Payment Rejected'
                                  ? 'পেমেন্ট যাচাই করা যায়নি — আবার সঠিক তথ্য জমা দিন'
                                  : 'আপনার অর্ডারটি গৃহীত হয়েছে! অনুগ্রহ করে ডেলিভারি চার্জ পরিশোধ করুন।'}
                              </p>
                              {order.status === 'Payment Rejected' &&
                                order.paymentRejectReason && (
                                  <p className="text-xs font-semibold text-[#B91C1C] mt-1">
                                    কারণ: {order.paymentRejectReason}
                                  </p>
                                )}
                              <p className="text-xs text-[#5B4F41] mt-1 leading-relaxed">
                                {storeConfig.paymentNote}
                              </p>
                            </div>
                          </div>

                          {/* bKash / Nagad Numbers + Delivery Charge */}
                          <div className="grid sm:grid-cols-3 gap-2.5">
                            <div className="bg-white border border-[#E6DFD2] rounded-xl p-3 flex items-center justify-between gap-2">
                              <div>
                                <p className="text-[11px] font-bold text-[#E2136E]">
                                  bKash (Send Money)
                                </p>
                                <p className="font-mono font-bold text-sm text-[#1B1404]">
                                  {storeConfig.bkashNumber}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(
                                    storeConfig.bkashNumber,
                                    `bkash-${order.id}`
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] border border-[#E6DFD2] text-[11px] font-bold text-[#1B1404] inline-flex items-center gap-1 hover:bg-[#EFE9DC] cursor-pointer shrink-0"
                              >
                                {copiedKey === `bkash-${order.id}` ? (
                                  <>
                                    <Check className="w-3 h-3 text-[#166534]" />
                                    কপিড
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    কপি
                                  </>
                                )}
                              </button>
                            </div>

                            <div className="bg-white border border-[#E6DFD2] rounded-xl p-3 flex items-center justify-between gap-2">
                              <div>
                                <p className="text-[11px] font-bold text-[#D9480F]">
                                  Nagad (Send Money)
                                </p>
                                <p className="font-mono font-bold text-sm text-[#1B1404]">
                                  {storeConfig.nagadNumber}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(
                                    storeConfig.nagadNumber,
                                    `nagad-${order.id}`
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] border border-[#E6DFD2] text-[11px] font-bold text-[#1B1404] inline-flex items-center gap-1 hover:bg-[#EFE9DC] cursor-pointer shrink-0"
                              >
                                {copiedKey === `nagad-${order.id}` ? (
                                  <>
                                    <Check className="w-3 h-3 text-[#166534]" />
                                    কপিড
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    কপি
                                  </>
                                )}
                              </button>
                            </div>

                            <div className="bg-[#1B1404] text-white rounded-xl p-3 flex flex-col justify-center">
                              <p className="text-[11px] text-white/75">
                                নির্ধারিত ডেলিভারি চার্জ
                              </p>
                              <p className="font-display font-extrabold text-xl text-[#FFCB05] tabular-nums">
                                {formatTaka(payCharge)}
                              </p>
                            </div>
                          </div>

                          {/* Payment Submission Form */}
                          <form
                            onSubmit={(e) => handlePaymentSubmit(e, order)}
                            className="bg-white border border-[#E6DFD2] rounded-xl p-4 space-y-3"
                          >
                            <h4 className="font-display font-bold text-sm text-[#1B1404]">
                              পেমেন্টের তথ্য জমা দিন
                            </h4>

                            <div className="grid grid-cols-2 gap-2">
                              {(['bKash', 'Nagad'] as const).map((m) => (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() =>
                                    setForm(order.id, { method: m }, order)
                                  }
                                  className={`py-2 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors ${
                                    form.method === m
                                      ? m === 'bKash'
                                        ? 'bg-[#E2136E] border-[#E2136E] text-white'
                                        : 'bg-[#D9480F] border-[#D9480F] text-white'
                                      : 'bg-[#FAF8F3] border-[#E6DFD2] text-[#4B3F31]'
                                  }`}
                                >
                                  {m === 'bKash' ? 'বিকাশ (bKash)' : 'নগদ (Nagad)'}
                                </button>
                              ))}
                            </div>

                            <div className="grid sm:grid-cols-3 gap-2.5">
                              <div>
                                <label className="block text-[11px] font-bold text-[#5B4F41] mb-1">
                                  প্রেরক নম্বর *
                                </label>
                                <input
                                  type="tel"
                                  required
                                  value={form.sender}
                                  onChange={(e) =>
                                    setForm(
                                      order.id,
                                      { sender: e.target.value },
                                      order
                                    )
                                  }
                                  placeholder="01XXXXXXXXX"
                                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm text-[#1B1404] focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-bold text-[#5B4F41] mb-1">
                                  Transaction ID *
                                </label>
                                <input
                                  type="text"
                                  required
                                  value={form.txnId}
                                  onChange={(e) =>
                                    setForm(
                                      order.id,
                                      { txnId: e.target.value },
                                      order
                                    )
                                  }
                                  placeholder="যেমন: 9AB4K2X8"
                                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm font-mono text-[#1B1404] focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-bold text-[#5B4F41] mb-1">
                                  পরিশোধিত টাকা (৳) *
                                </label>
                                <input
                                  type="number"
                                  required
                                  min={1}
                                  value={form.amount}
                                  onChange={(e) =>
                                    setForm(
                                      order.id,
                                      { amount: e.target.value },
                                      order
                                    )
                                  }
                                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#E6DFD2] text-sm tabular-nums text-[#1B1404] focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
                                />
                              </div>
                            </div>

                            {formErrors[order.id] && (
                              <p className="text-xs font-semibold text-[#B91C1C]">
                                {formErrors[order.id]}
                              </p>
                            )}

                            <button
                              type="submit"
                              disabled={submittingId === order.id}
                              className="w-full h-11 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                            >
                              <Send className="w-4 h-4" />
                              {submittingId === order.id
                                ? 'জমা হচ্ছে...'
                                : 'পেমেন্ট তথ্য জমা দিন'}
                            </button>
                          </form>
                        </div>
                      )}

                      {/* STATUS 4: Payment Verification Pending */}
                      {isPaymentPending && (
                        <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-4 space-y-2">
                          <div className="flex items-start gap-2.5">
                            <Clock className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
                            <div>
                              <p className="font-bold text-sm text-[#92400E]">
                                আপনার পেমেন্ট তথ্য জমা দেওয়া হয়েছে। এডমিন যাচাই করার
                                অপেক্ষায় আছে।
                              </p>
                              <p className="text-xs text-[#92400E]/85 mt-1">
                                মাধ্যম: <strong>{order.paymentMethod}</strong> ·
                                নম্বর: <strong>{order.paymentSenderNumber}</strong> ·
                                TrxID: <strong className="font-mono">{order.paymentTxnId}</strong> ·
                                টাকা: <strong>{formatTaka(order.paymentAmount || 0)}</strong>
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* STATUS 5: Confirmed & Live Delivery Progress */}
                      {isConfirmedStage && (
                        <div className="bg-[#F0FDF4] border border-[#BBF7D0] rounded-2xl p-4 space-y-4">
                          <div className="flex items-start gap-2.5">
                            <Truck className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
                            <div>
                              <p className="font-bold text-sm text-[#166534]">
                                পেমেন্ট সফল হয়েছে! আপনার অর্ডারটি কনফার্ম করা হয়েছে
                                এবং ডেলিভারির জন্য প্রস্তুত করা হচ্ছে।
                              </p>
                              <p className="text-xs text-[#166534]/85 mt-0.5">
                                বর্তমান ধাপ: {ORDER_STATUS_BN[order.status]}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-5 gap-1.5">
                            {PROGRESS_STAGES.map((stage, idx) => {
                              const done = idx <= activeStageIdx;
                              return (
                                <div key={stage.status} className="text-center">
                                  <div
                                    className={`h-2 rounded-full mb-1.5 transition-colors ${
                                      done ? 'bg-[#16A34A]' : 'bg-[#DCFCE7]'
                                    }`}
                                  />
                                  <span
                                    className={`text-[10px] font-bold leading-tight block ${
                                      done ? 'text-[#166534]' : 'text-[#6B7280]'
                                    }`}
                                  >
                                    {stage.label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      {/* Customer <-> Admin Messaging & WhatsApp Support */}
                      {(() => {
                        const msgs = orderMessages.filter(
                          (m) => m.orderId === order.id
                        );
                        const unreadReplies = msgs.filter(
                          (m) => m.senderRole === 'admin' && !m.read
                        ).length;
                        const isChatOpen = openChatId === order.id;
                        const draft = chatDrafts[order.id] || '';
                        const waUrl = buildWhatsAppUrl(
                          storeConfig.whatsappNumber,
                          `আসসালামু আলাইকুম, আমার অর্ডার #${order.id} (${order.customerName}) সম্পর্কে কথা বলতে চাই।`
                        );
                        return (
                          <div className="pt-3 border-t border-[#EFE9DC] space-y-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  const next = isChatOpen ? null : order.id;
                                  setOpenChatId(next);
                                  if (next && unreadReplies > 0) {
                                    await onMarkCustomerMessagesRead(order.id);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FAF8F3] border border-[#E6DFD2] hover:bg-[#EFE9DC] text-xs font-bold text-[#1B1404] cursor-pointer"
                              >
                                <MessageCircle className="w-3.5 h-3.5 text-[#B91C1C]" />
                                এডমিনকে মেসেজ পাঠান ({msgs.length})
                                {unreadReplies > 0 && (
                                  <span className="px-1.5 py-0.5 rounded-full bg-[#B91C1C] text-white text-[10px]">
                                    {unreadReplies} নতুন
                                  </span>
                                )}
                              </button>
                              {waUrl && (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  WhatsApp কল / মেসেজ
                                </a>
                              )}
                            </div>

                            {isChatOpen && (
                              <div className="bg-[#FAF8F3] border border-[#E6DFD2] rounded-xl p-3 space-y-2.5">
                                {msgs.length === 0 ? (
                                  <p className="text-xs text-[#6B5D4D]">
                                    যেকোনো নির্দেশনা বা প্রশ্ন লিখুন (যেমন: ঝাল কম, পেমেন্ট করেছি, ডেলিভারি লোকেশন)।
                                  </p>
                                ) : (
                                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                                    {msgs.map((m) => (
                                      <div
                                        key={m.id}
                                        className={`p-2 rounded-lg text-xs max-w-[85%] ${
                                          m.senderRole === 'customer'
                                            ? 'bg-[#B91C1C] text-white ml-auto'
                                            : 'bg-white border border-[#E6DFD2] text-[#1B1404]'
                                        }`}
                                      >
                                        <p className="font-bold text-[10px] opacity-80">
                                          {m.senderRole === 'customer'
                                            ? 'আপনি'
                                            : 'এডমিন'}{' '}
                                          · {m.dateLabel}
                                        </p>
                                        <p className="mt-0.5 leading-relaxed">
                                          {m.text}
                                        </p>
                                      </div>
                                    ))}
                                  </div>
                                )}
                                <form
                                  onSubmit={async (e) => {
                                    e.preventDefault();
                                    if (!draft.trim()) return;
                                    setSendingMsgId(order.id);
                                    try {
                                      await onSendCustomerMessage(
                                        order,
                                        draft.trim()
                                      );
                                      setChatDrafts((prev) => ({
                                        ...prev,
                                        [order.id]: '',
                                      }));
                                    } finally {
                                      setSendingMsgId(null);
                                    }
                                  }}
                                  className="flex gap-2"
                                >
                                  <input
                                    type="text"
                                    value={draft}
                                    onChange={(e) =>
                                      setChatDrafts((prev) => ({
                                        ...prev,
                                        [order.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="এডমিনের জন্য মেসেজ লিখুন..."
                                    className="flex-1 px-3 py-2 rounded-lg bg-white border border-[#E6DFD2] text-xs focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
                                  />
                                  <button
                                    type="submit"
                                    disabled={
                                      !draft.trim() || sendingMsgId === order.id
                                    }
                                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#1B1404] text-[#FFCB05] text-xs font-bold cursor-pointer disabled:opacity-50"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                    পাঠান
                                  </button>
                                </form>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Favorites Section */}
      {favoriteItems.length > 0 && (
        <section className="pt-4 space-y-4">
          <h2 className="font-display font-extrabold text-xl text-[#1B1404] flex items-center gap-2">
            <Heart className="w-5 h-5 text-[#B91C1C] fill-[#B91C1C]" />
            আপনার পছন্দের খাবার
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {favoriteItems.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-[#E6DFD2] rounded-2xl p-3 flex flex-col"
              >
                <div className="h-28 rounded-xl bg-[#FAF8F3] overflow-hidden mb-2.5">
                  <DishVisual item={item} className="w-full h-full" />
                </div>
                <h3 className="font-bold text-sm text-[#1B1404] line-clamp-1">
                  {item.name}
                </h3>
                <div className="flex items-center justify-between mt-2">
                  <span className="font-bold text-sm text-[#1B1404] tabular-nums">
                    {formatTaka(item.price)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onQuickAdd(item)}
                    aria-label={`${item.name} কার্টে যোগ করুন`}
                    className="w-8 h-8 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
