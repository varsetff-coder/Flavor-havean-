import {
  AddressOption,
  CategoryIconKey,
  CategoryItem,
  ExpenseCategory,
  HeroSlide,
  MenuItem,
  OrderStatus,
  StoreConfig,
} from '../types';

export const LOGO_URL = '/assets/aistudio/IMG-20261127-WA0005_cd56a1ab.jpg';

export const MAX_BANNERS = 15;

export function formatTaka(amount: number): string {
  const num = Number.isFinite(amount) ? amount : 0;
  return `৳${Math.round(num).toLocaleString('en-US')}`;
}

export const ORDER_STATUS_BN: Record<OrderStatus, string> = {
  'Pending Admin Approval': 'এডমিন অনুমোদনের অপেক্ষায়',
  'Accepted - Payment Required': 'গৃহীত — ডেলিভারি চার্জ দিন',
  'Rejected by Admin': 'এডমিন বাতিল করেছেন',
  'Payment Verification Pending': 'পেমেন্ট যাচাইয়ের অপেক্ষায়',
  'Payment Rejected': 'পেমেন্ট বাতিল — আবার দিন',
  Confirmed: 'অর্ডার কনফার্মড',
  Preparing: 'তৈরি হচ্ছে',
  'Ready for Delivery': 'ডেলিভারির জন্য প্রস্তুত',
  'Out for Delivery': 'ডেলিভারির পথে',
  Delivered: 'ডেলিভারি সম্পন্ন',
  Cancelled: 'বাতিল',
};

export const EXPENSE_CATEGORY_BN: Record<ExpenseCategory, string> = {
  Ingredients: 'কাঁচামাল ও মসলা',
  Staff: 'স্টাফ বেতন',
  Utilities: 'গ্যাস ও বিদ্যুৎ',
  Packaging: 'প্যাকেজিং',
  Delivery: 'ডেলিভারি খরচ',
  Other: 'অন্যান্য',
};

export const INITIAL_STORE_CONFIG: StoreConfig = {
  brandName: 'Flavor Heaven',
  tagline: 'এক ছাদের নিচে শত স্বাদের সমাহার',
  offerBadge: 'আজকের বিশেষ অফার: ৳১,০০০+ অর্ডারে বিশেষ চমক — অর্ডার করতে দেরি করবেন না!',
  deliveryLabel: 'বাসা ২৪, রোড ১১, বনানী, ঢাকা',
  deliveryEta: '২৫–৩৫ মিনিট',
  bkashNumber: '01700-000452',
  nagadNumber: '01800-000452',
  whatsappNumber: '01700000452',
  deliveryCharge: 60,
  paymentNote:
    'উপরের বিকাশ অথবা নগদ নম্বরে নির্ধারিত ডেলিভারি চার্জ "Send Money" করুন। টাকা পাঠানোর পর আপনার নম্বর ও Transaction ID নিচের ফর্মে জমা দিন।',
  orderRulesText:
    '১. প্রথমে পছন্দের খাবার কার্টে যোগ করে নাম, সচল ১১ ডিজিট ফোন নম্বর ও পূর্ণ ঠিকানা দিয়ে অর্ডার কনফার্ম করুন।\n২. অর্ডার করার পর অপেক্ষা করুন — এডমিন অর্ডারটি গ্রহণ (Accept) করলে আপনি নোটিফিকেশন পাবেন।\n৩. অর্ডার গৃহীত হলে শুধুমাত্র নির্ধারিত ডেলিভারি চার্জ বিকাশ বা নগদে "Send Money" করুন এবং Transaction ID জমা দিন।\n৪. এডমিন নিজের অ্যাকাউন্টে টাকা যাচাই করে কনফার্ম করলে খাবার রান্না ও ডেলিভারি শুরু হবে।\n৫. বাকি খাবারের টাকা ডেলিভারিম্যানের হাতে ক্যাশ অন ডেলিভারি (COD) হিসেবে পরিশোধ করবেন।\n৬. কোনো প্রশ্ন বা জরুরি প্রয়োজনে সরাসরি "এডমিনকে মেসেজ" অথবা WhatsApp বাটনে যোগাযোগ করুন।',
  footerAddress: 'রোড ২৭, ধানমন্ডি ফ্ল্যাগশিপ কিচেন, ঢাকা',
  footerHours: 'প্রতিদিন সকাল ১১:৩০ – রাত ১১:৩০',
  footerPhone: '+880 1700-000-452',
};

export function buildWhatsAppUrl(rawPhone?: string, message?: string): string | null {
  if (!rawPhone) return null;
  let digits = rawPhone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('01') && digits.length === 11) {
    digits = `88${digits}`;
  } else if (digits.startsWith('1') && digits.length === 10) {
    digits = `880${digits}`;
  }
  const base = `https://wa.me/${digits}`;
  if (message && message.trim()) {
    return `${base}?text=${encodeURIComponent(message.trim())}`;
  }
  return base;
}

export const IMAGES = {
  heroBurger: '/src/assets/images/hero_flame_burger_feast_1797877785945.jpg',
  heroBiryani: '/src/assets/images/hero_biryani_wok_1797877786319.jpg',
  smashBurger: '/src/assets/images/dish_smash_burger_1797877783597.jpg',
  royalBiryani: '/src/assets/images/dish_royal_biryani_1797877787366.jpg',
  loadedFries: '/src/assets/images/dish_loaded_fries_1797877786293.jpg',
  mangoShake: '/src/assets/images/dish_mango_shake_1797877787007.jpg',
} as const;

export const BANNER_IMAGE_PRESETS: { label: string; url: string }[] = [
  { label: 'ফ্লেম বার্গার ফিস্ট', url: IMAGES.heroBurger },
  { label: 'বিরিয়ানি ও ওক', url: IMAGES.heroBiryani },
  { label: 'ডাবল স্ম্যাশ বার্গার', url: IMAGES.smashBurger },
  { label: 'রয়্যাল জাফরান বিরিয়ানি', url: IMAGES.royalBiryani },
  { label: 'কাজুন মশলা ফ্রাইজ', url: IMAGES.loadedFries },
  { label: 'গোল্ডেন ম্যাঙ্গো শেক', url: IMAGES.mangoShake },
];

export const CATEGORY_ICON_OPTIONS: { key: CategoryIconKey; label: string }[] = [
  { key: 'burger', label: 'বার্গার' },
  { key: 'rice', label: 'রাইস' },
  { key: 'coffee', label: 'কফি' },
  { key: 'soup', label: 'স্যুপ' },
  { key: 'grill', label: 'গ্রিল' },
  { key: 'wrap', label: 'র‍্যাপ' },
  { key: 'fries', label: 'ফ্রাইজ' },
  { key: 'shake', label: 'শেক' },
  { key: 'noodles', label: 'নুডলস' },
  { key: 'pizza', label: 'পিৎজা' },
  { key: 'dessert', label: 'ডেজার্ট' },
  { key: 'platter', label: 'প্ল্যাটার' },
];

export const INITIAL_CATEGORIES: CategoryItem[] = [
  { id: 'burger-sandwich', label: 'বার্গার ও স্যান্ডউইচ', iconKey: 'burger', sortOrder: 1 },
  { id: 'rice-chowmein', label: 'রাইস ও চাউমিন', iconKey: 'rice', sortOrder: 2 },
  { id: 'juices-coffee', label: 'জুস ও কফি', iconKey: 'coffee', sortOrder: 3 },
  { id: 'thai-soup', label: 'থাই ও স্যুপ', iconKey: 'soup', sortOrder: 4 },
];

// Banner texts remain in English as requested by the user ("banner er lekha bad a shob bangla thakbe")
export const INITIAL_HERO_SLIDES: HeroSlide[] = [
  {
    id: 'slide-burgers',
    kicker: 'House Signature',
    headlineLines: ['Fresh.', 'Flame-Grilled.', 'Unforgettable.'],
    subLines: [
      'Double Smashed Patties.',
      'Toasted Club Sandwiches.',
      'Golden Masala Fries.',
    ],
    ctaLabel: 'Order Now',
    targetCategory: 'burger-sandwich',
    image: IMAGES.heroBurger,
    bgColor: '#9E1416',
    accentColor: '#FFCB05',
    buttonBgColor: '#FAF8F3',
    buttonTextColor: '#9E1416',
    textColor: '#FFFFFF',
    active: true,
    sortOrder: 1,
  },
  {
    id: 'slide-rice-wok',
    kicker: 'From the Flame Wok',
    headlineLines: ['Aromatic.', 'Saffron-Steamed.', 'Rich.'],
    subLines: [
      'Royal Rice & Dum Biryani.',
      'Sizzling Wok Chowmein.',
      'Hundred of Flavours.',
    ],
    ctaLabel: 'Explore Rice',
    targetCategory: 'rice-chowmein',
    image: IMAGES.heroBiryani,
    bgColor: '#1F1709',
    accentColor: '#FFCB05',
    buttonBgColor: '#FFCB05',
    buttonTextColor: '#1B1404',
    textColor: '#FFFFFF',
    active: true,
    sortOrder: 2,
  },
  {
    id: 'slide-drinks',
    kicker: 'Chilled & Freshly Brewed',
    headlineLines: ['Smooth.', 'Refreshing.', 'Golden.'],
    subLines: [
      'Fresh Pressed Juices.',
      'Thick Mango Shakes.',
      'Rich Espresso Coffee.',
    ],
    ctaLabel: 'Browse Drinks',
    targetCategory: 'juices-coffee',
    image: IMAGES.mangoShake,
    bgColor: '#7C2D12',
    accentColor: '#FFCB05',
    buttonBgColor: '#FFCB05',
    buttonTextColor: '#1B1404',
    textColor: '#FFFFFF',
    active: true,
    sortOrder: 3,
  },
];

export const INITIAL_ADDRESSES: AddressOption[] = [
  {
    id: 'addr-1',
    label: 'বাসা',
    street: 'বাসা ২৪, রোড ১১, বনানী',
    area: 'ঢাকা',
    eta: '২৫–৩৫ মিনিট',
  },
  {
    id: 'addr-2',
    label: 'অফিস',
    street: 'লেভেল ৬, গুলশান এভিনিউ',
    area: 'ঢাকা',
    eta: '২০–৩০ মিনিট',
  },
  {
    id: 'addr-3',
    label: 'পিকআপ কাউন্টার',
    street: 'Flavor Heaven ফ্ল্যাগশিপ কিচেন',
    area: 'ধানমন্ডি ২৭',
    eta: '১৫ মিনিটে প্রস্তুত',
  },
];

export const INITIAL_MENU_ITEMS: MenuItem[] = [
  {
    id: 'double-smash-cheeseburger',
    name: 'ডাবল স্ম্যাশ চিজবার্গার',
    category: 'burger-sandwich',
    price: 380,
    description:
      'দুইটি ফ্লেম-গ্রিল্ড বিফ প্যাটি, গলানো চেডার চিজ, টাটকা লেটুস, টমেটো ও স্মোকি হাউস সসসহ টোস্টেড ব্রিয়োশ বান।',
    image: IMAGES.smashBurger,
    popular: true,
    prepTime: '১৪ মিনিট',
    calories: '৭৮০ ক্যালরি',
    rating: 4.9,
    portions: [
      { id: 'double', label: 'ডাবল প্যাটি', priceDelta: 0 },
      { id: 'triple', label: 'ট্রিপল স্ট্যাক', priceDelta: 140 },
      { id: 'combo', label: 'কম্বো (ফ্রাইজ ও ড্রিঙ্ক)', priceDelta: 190 },
    ],
    addons: [
      { id: 'extra-cheese', label: 'এক্সট্রা চেডার চিজ', price: 50 },
      { id: 'jalapenos', label: 'জালাপিনো', price: 40 },
      { id: 'caramel-onion', label: 'ক্যারামেলাইজড অনিয়ন', price: 40 },
    ],
  },
  {
    id: 'royal-saffron-biryani',
    name: 'রয়্যাল জাফরান চিকেন রাইস',
    category: 'rice-chowmein',
    price: 420,
    description:
      'সুগন্ধি বাসমতী চাল, মশলাদার রোস্টেড চিকেন, জাফরান দুধ, বেরেস্তা, সিদ্ধ ডিম ও টাটকা পুদিনা পাতাসহ পরিবেশন।',
    image: IMAGES.royalBiryani,
    popular: true,
    isSpicy: true,
    prepTime: '১৮ মিনিট',
    calories: '৮৪০ ক্যালরি',
    rating: 4.9,
    portions: [
      { id: 'regular', label: 'সিঙ্গেল বোল', priceDelta: 0 },
      { id: 'large', label: 'রয়্যাল লার্জ', priceDelta: 150 },
      { id: 'family', label: 'ফ্যামিলি হাড়ি (৩ জন)', priceDelta: 680 },
    ],
    addons: [
      { id: 'raita', label: 'পুদিনা শসা রায়তা', price: 60 },
      { id: 'extra-egg', label: 'রোস্টেড ডিম', price: 40 },
      { id: 'kebab-side', label: 'সিখ কাবাব', price: 150 },
    ],
  },
  {
    id: 'cajun-masala-fries',
    name: 'কাজুন মশলা ফ্রেঞ্চ ফ্রাইজ',
    category: 'burger-sandwich',
    price: 180,
    description:
      'গরম মচমচে হাতে কাটা আলু ভাজা, উপরে আমাদের বিশেষ স্মোকড পাপরিকা ও ভাজা জিরা মশলার ছোঁয়া।',
    image: IMAGES.loadedFries,
    popular: true,
    isSpicy: true,
    prepTime: '১০ মিনিট',
    calories: '৪২০ ক্যালরি',
    rating: 4.8,
    portions: [
      { id: 'regular', label: 'রেগুলার কাপ', priceDelta: 0 },
      { id: 'large', label: 'লার্জ শেয়ার কাপ', priceDelta: 80 },
    ],
    addons: [
      { id: 'cheese-dip', label: 'গরম চেডার ডিপ', price: 60 },
      { id: 'garlic-aioli', label: 'গার্লিক আইওলি সস', price: 40 },
    ],
  },
  {
    id: 'mango-cream-shake',
    name: 'গোল্ডেন ম্যাঙ্গো শেক',
    category: 'juices-coffee',
    price: 220,
    description:
      'পাকা আমের রস, ঠান্ডা ক্রিম, হুইপড ক্রিম টপিং ও তাজা আমের সিরাপে তৈরি ঘন ম্যাঙ্গো শেক।',
    image: IMAGES.mangoShake,
    popular: true,
    prepTime: '৬ মিনিট',
    calories: '৩৯০ ক্যালরি',
    rating: 4.9,
    portions: [
      { id: 'regular', label: 'রেগুলার গ্লাস', priceDelta: 0 },
      { id: 'large', label: 'লার্জ গ্লাস', priceDelta: 70 },
    ],
    addons: [
      { id: 'boba', label: 'ম্যাঙ্গো পপিং বোবা', price: 50 },
      { id: 'extra-cream', label: 'এক্সট্রা হুইপড ক্রিম', price: 30 },
    ],
  },
  {
    id: 'charcoal-skewer-rice',
    name: 'চারকোল স্কিউয়ার ও রাইস প্ল্যাটার',
    category: 'rice-chowmein',
    price: 540,
    description:
      'কয়লার আগুনে ঝলসানো চিকেন ও বিফ স্কিউয়ার, সাথে সুগন্ধি জাফরান রাইস, গ্রিল্ড লেবু ও হার্ব ডিপ।',
    image: IMAGES.heroBiryani,
    imagePosition: '88% 72%',
    imageZoom: 1.9,
    popular: true,
    isSpicy: true,
    prepTime: '২০ মিনিট',
    calories: '৭২০ ক্যালরি',
    rating: 4.8,
    portions: [
      { id: 'half', label: '২ স্কিউয়ার + রাইস', priceDelta: 0 },
      { id: 'full', label: '৪ স্কিউয়ার + লার্জ রাইস', priceDelta: 290 },
    ],
    addons: [
      { id: 'garlic-naan', label: 'বাটার গার্লিক নান', price: 80 },
      { id: 'green-chutney', label: 'পুদিনা চাটনি', price: 40 },
    ],
  },
  {
    id: 'smoky-firehouse-combo',
    name: 'ফায়ারহাউস বার্গার কম্বো',
    category: 'burger-sandwich',
    price: 520,
    description:
      'ডাবল স্ম্যাশ চিজবার্গার সাথে গরম মশলা ফ্রাইজ এবং ঠান্ডা হাউস কোলা।',
    image: IMAGES.heroBurger,
    imagePosition: '80% 56%',
    imageZoom: 1.5,
    popular: true,
    prepTime: '১৫ মিনিট',
    calories: '১১৮০ ক্যালরি',
    rating: 4.9,
    addons: [
      { id: 'upgrade-shake', label: 'ম্যাঙ্গো শেক আপগ্রেড', price: 100 },
      { id: 'extra-dip', label: 'স্মোকি পেপার ডিপ', price: 40 },
    ],
  },
  {
    id: 'grilled-club-sandwich',
    name: 'স্মোকড চিকেন ক্লাব স্যান্ডউইচ',
    category: 'burger-sandwich',
    price: 290,
    description:
      'টোস্টেড ব্রেডে ফ্লেম-গ্রিল্ড চিকেন, সিদ্ধ ডিম, চেডার চিজ, শসা ও হার্ব মেয়োনেজের তিন লেয়ার।',
    illustrationKey: 'sandwich',
    prepTime: '১১ মিনিট',
    calories: '৬১০ ক্যালরি',
    rating: 4.8,
    portions: [
      { id: 'half', label: 'ক্লাসিক কাট (৪ পিস)', priceDelta: 0 },
      { id: 'combo', label: 'ফ্রাইজসহ কম্বো', priceDelta: 130 },
    ],
    addons: [
      { id: 'extra-cheese', label: 'এক্সট্রা চিজ স্লাইস', price: 40 },
    ],
  },
  {
    id: 'wok-tossed-chowmein',
    name: 'সিজলিং ফ্লেম চাউমিন',
    category: 'rice-chowmein',
    price: 360,
    description:
      'হাই-হিট ওকে গ্রিল্ড চিকেন, ক্যাপসিকাম, তিলের তেল ও হাউস চিলি গ্লেজ দিয়ে ভাজা গরম চাউমিন।',
    illustrationKey: 'wok',
    isSpicy: true,
    prepTime: '১৪ মিনিট',
    calories: '৬৪০ ক্যালরি',
    rating: 4.8,
    portions: [
      { id: 'chicken', label: 'চিকেন চাউমিন', priceDelta: 0 },
      { id: 'prawn', label: 'গার্লিক প্রন চাউমিন', priceDelta: 110 },
      { id: 'veg', label: 'ভেজিটেবল চাউমিন', priceDelta: -60 },
    ],
    addons: [
      { id: 'fried-egg', label: 'ক্রিস্পি এগ', price: 40 },
      { id: 'chili-oil', label: 'চিলি অয়েল', price: 30 },
    ],
  },
  {
    id: 'thai-special-soup',
    name: 'ক্লাসিক থাই স্পেশাল স্যুপ',
    category: 'thai-soup',
    price: 320,
    description:
      'লেমনগ্রাস, চিংড়ি, মুরগির মাংস, মাশরুম ও লেবু পাতায় রান্না করা ঘন সুস্বাদু থাই স্যুপ।',
    illustrationKey: 'soup',
    isSpicy: true,
    prepTime: '১৫ মিনিট',
    calories: '৩৮০ ক্যালরি',
    rating: 4.9,
    portions: [
      { id: 'single', label: 'সিঙ্গেল বোল (১:১)', priceDelta: 0 },
      { id: 'family', label: 'শেয়ার পট (১:৩)', priceDelta: 340 },
    ],
    addons: [
      { id: 'extra-prawn', label: 'এক্সট্রা চিংড়ি', price: 110 },
      { id: 'wonton', label: 'ক্রিস্পি ওনটন (৪ পিস)', price: 100 },
    ],
  },
  {
    id: 'thai-tom-yum-soup',
    name: 'টম ইয়াম ক্লিয়ার থাই স্যুপ',
    category: 'thai-soup',
    price: 290,
    description:
      'ঝাল ও টক স্বাদের সুগন্ধি থাই ক্লিয়ার স্যুপ, কাঁচা মরিচ, টমেটো, মাশরুম ও ধনেপাতাসহ।',
    illustrationKey: 'soup',
    isSpicy: true,
    prepTime: '১৩ মিনিট',
    calories: '২৪০ ক্যালরি',
    rating: 4.8,
    portions: [
      { id: 'single', label: 'সিঙ্গেল বোল', priceDelta: 0 },
      { id: 'share', label: 'শেয়ার বোল', priceDelta: 290 },
    ],
  },
  {
    id: 'iced-caramel-coffee',
    name: 'আইসড ক্যারামেল কোল্ড কফি',
    category: 'juices-coffee',
    price: 190,
    description:
      'ডাবল শট এসপ্রেসো, ঠান্ডা দুধ এবং সল্টেড ক্যারামেল সিরাপে তৈরি রিফ্রেশিং কোল্ড কফি।',
    illustrationKey: 'coffee',
    prepTime: '৫ মিনিট',
    calories: '২২০ ক্যালরি',
    rating: 4.9,
    portions: [
      { id: 'regular', label: 'রেগুলার', priceDelta: 0 },
      { id: 'large', label: 'লার্জ', priceDelta: 60 },
    ],
  },
  {
    id: 'mint-lime-juice',
    name: 'তাজা পুদিনা লেবুর শরবত',
    category: 'juices-coffee',
    price: 130,
    description:
      'টাটকা পুদিনা পাতা, কাঁচা লেবুর রস, বরফ ও হালকা বিট লবণে তৈরি ঠান্ডা জুস।',
    illustrationKey: 'drink',
    prepTime: '৪ মিনিট',
    calories: '১২০ ক্যালরি',
    rating: 4.8,
  },
];
