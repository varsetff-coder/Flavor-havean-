export type CategoryId = string;

export type CategoryIconKey =
  | 'burger'
  | 'rice'
  | 'coffee'
  | 'soup'
  | 'grill'
  | 'wrap'
  | 'fries'
  | 'shake'
  | 'pizza'
  | 'dessert'
  | 'noodles'
  | 'platter';

export interface CategoryItem {
  id: string;
  label: string;
  iconKey: CategoryIconKey;
  sortOrder?: number;
}

export type NavView = 'home' | 'menu' | 'orders' | 'admin';

export type SpiceLevel = 'হালকা' | 'মাঝারি' | 'ঝাল' | 'অতিরিক্ত ঝাল';

export interface AddonOption {
  id: string;
  label: string;
  price: number;
}

export interface PortionOption {
  id: string;
  label: string;
  priceDelta: number;
}

export interface MenuItem {
  id: string;
  name: string;
  category: CategoryId;
  price: number;
  description: string;
  image?: string;
  imagePosition?: string;
  imageZoom?: number;
  illustrationKey?:
    | 'burger'
    | 'sandwich'
    | 'biryani'
    | 'grill'
    | 'wrap'
    | 'fries'
    | 'shake'
    | 'drink'
    | 'coffee'
    | 'soup'
    | 'wok';
  popular?: boolean;
  isSpicy?: boolean;
  prepTime: string;
  calories: string;
  rating: number;
  portions?: PortionOption[];
  addons?: AddonOption[];
}

export interface CartItem {
  cartKey: string;
  itemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  portionLabel?: string;
  spiceLevel?: SpiceLevel;
  selectedAddons: AddonOption[];
  note?: string;
  image?: string;
  imagePosition?: string;
  illustrationKey?: MenuItem['illustrationKey'];
}

export interface AddressOption {
  id: string;
  label: string;
  street: string;
  area: string;
  eta: string;
}

export type OrderStatus =
  | 'Pending Admin Approval'
  | 'Accepted - Payment Required'
  | 'Rejected by Admin'
  | 'Payment Verification Pending'
  | 'Payment Rejected'
  | 'Confirmed'
  | 'Preparing'
  | 'Ready for Delivery'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type PaymentStatus =
  | 'Unpaid'
  | 'Verification Pending'
  | 'Verified'
  | 'Rejected';

export type OrderType = 'Delivery' | 'Pickup' | 'Dine-In';

export type PaymentMethod = '' | 'bKash' | 'Nagad' | 'Cash' | 'Card';

export interface AddressDetails {
  houseFlat: string;
  roadBlock: string;
  areaThana: string;
  cityDistrict: string;
  landmark: string;
}

export interface OrderRecord {
  id: string;
  customerUid: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  orderType: OrderType;
  addressText: string;
  addressDetails?: AddressDetails;
  items: { name: string; quantity: number; price: number }[];
  subtotal: number;
  discount: number;
  deliveryCharge: number;
  total: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod;
  paymentSenderNumber?: string;
  paymentTxnId?: string;
  paymentAmount?: number;
  paymentSubmittedAt?: string;
  paymentRejectReason?: string;
  adminRejectReason?: string;
  lastNotification?: string;
  dateLabel?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  orderId: string;
  title: string;
  message: string;
  kind: 'order' | 'payment' | 'status' | 'message';
  read: boolean;
  createdAt?: unknown;
}

export interface OrderMessageRecord {
  id: string;
  orderId: string;
  customerUid: string;
  senderRole: 'customer' | 'admin';
  senderName: string;
  text: string;
  dateLabel: string;
  read: boolean;
  createdAt?: unknown;
}

export type ExpenseCategory =
  | 'Ingredients'
  | 'Staff'
  | 'Utilities'
  | 'Packaging'
  | 'Delivery'
  | 'Other';

export interface ExpenseRecord {
  id: string;
  dateLabel: string;
  createdAt?: unknown;
  title: string;
  category: ExpenseCategory;
  amount: number;
  archived?: boolean;
  archivedAt?: unknown;
}

export interface AuditLogRecord {
  id: string;
  action: string;
  entityType: 'order' | 'payment' | 'expense' | 'config' | 'auth';
  entityId: string;
  summary: string;
  actorUid: string;
  dateLabel: string;
  createdAt?: unknown;
}

export interface StoreConfig {
  brandName: string;
  tagline: string;
  offerBadge?: string;
  deliveryLabel: string;
  deliveryEta: string;
  bkashNumber: string;
  nagadNumber: string;
  whatsappNumber?: string;
  deliveryCharge: number;
  paymentNote: string;
  orderRulesText?: string;
  footerAddress: string;
  footerHours: string;
  footerPhone: string;
}

export interface HeroSlide {
  id: string;
  kicker: string;
  headlineLines: string[];
  subLines: string[];
  ctaLabel: string;
  targetCategory: CategoryId;
  image: string;
  bgColor: string;
  accentColor: string;
  buttonTextColor: string;
  buttonBgColor: string;
  textColor: string;
  active?: boolean;
  sortOrder?: number;
}
