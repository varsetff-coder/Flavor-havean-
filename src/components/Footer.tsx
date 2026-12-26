import { Clock, MapPin, MessageCircle, Pencil, Phone } from 'lucide-react';
import { buildWhatsAppUrl, LOGO_URL } from '../data/menu';
import { StoreConfig } from '../types';

interface FooterProps {
  storeConfig: StoreConfig;
  isThemeEditMode?: boolean;
  onEditFooter?: () => void;
}

export function Footer({
  storeConfig,
  isThemeEditMode = false,
  onEditFooter,
}: FooterProps) {
  const waUrl = buildWhatsAppUrl(
    storeConfig.whatsappNumber,
    `আসসালামু আলাইকুম, ${storeConfig.brandName} সম্পর্কে জানতে চাই।`
  );
  return (
    <footer className="mt-16 border-t border-[#E6DFD2] bg-[#F3EEE2] pb-24 md:pb-10 relative">
      {isThemeEditMode && onEditFooter && (
        <button
          type="button"
          onClick={onEditFooter}
          className="absolute top-4 right-4 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFCB05] text-[#1B1404] text-xs font-extrabold shadow-md hover:bg-[#eab800] cursor-pointer"
        >
          <Pencil className="w-3.5 h-3.5" />
          ফুটার এডিট করুন
        </button>
      )}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid gap-8 md:grid-cols-3">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#FFCB05] border border-[#1B1404]/10 shrink-0">
            <img
              src={LOGO_URL}
              alt={storeConfig.brandName}
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <h3 className="font-display font-extrabold text-lg text-[#1B1404]">
              {storeConfig.brandName}
            </h3>
            <p className="text-sm text-[#5B4F41] mt-1">{storeConfig.tagline}</p>
          </div>
        </div>

        <div className="space-y-2.5 text-sm text-[#4B3F31]">
          <p className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#B91C1C] shrink-0" />
            <span>{storeConfig.footerAddress}</span>
          </p>
          <p className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#B91C1C] shrink-0" />
            <span>{storeConfig.footerHours}</span>
          </p>
          <p className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-[#B91C1C] shrink-0" />
            <span>{storeConfig.footerPhone}</span>
          </p>
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 mt-1 px-4 py-2 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp কল / মেসেজ
            </a>
          )}
        </div>

        <div className="md:text-right text-sm text-[#6B5D4D] flex flex-col justify-between">
          <p>টাটকা উপকরণে প্রতিদিন অর্ডার অনুযায়ী রান্না করে পরিবেশন করা হয়।</p>
          <p className="text-xs mt-4 md:mt-0">
            © {new Date().getFullYear()} {storeConfig.brandName}. সর্বস্বত্ব সংরক্ষিত।
          </p>
        </div>
      </div>
    </footer>
  );
}
