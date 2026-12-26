import { Home, LayoutGrid, PackageCheck, ShoppingCart } from 'lucide-react';
import { NavView } from '../types';

interface MobileBottomNavProps {
  activeView: NavView;
  onNavigate: (view: NavView) => void;
  cartCount: number;
  onOpenCart: () => void;
}

export function MobileBottomNav({
  activeView,
  onNavigate,
  cartCount,
  onOpenCart,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="মোবাইল নেভিগেশন"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E6DFD2] px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5"
    >
      <div className="grid grid-cols-4 items-center">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className={`flex flex-col items-center gap-1 py-1 text-[11px] font-semibold cursor-pointer ${
            activeView === 'home' ? 'text-[#B91C1C]' : 'text-[#6B5D4D]'
          }`}
        >
          <Home className="w-5 h-5" />
          <span>হোম</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('menu')}
          className={`flex flex-col items-center gap-1 py-1 text-[11px] font-semibold cursor-pointer ${
            activeView === 'menu' ? 'text-[#B91C1C]' : 'text-[#6B5D4D]'
          }`}
        >
          <LayoutGrid className="w-5 h-5" />
          <span>মেনু</span>
        </button>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label="কার্ট খুলুন"
            className="relative -mt-6 w-14 h-14 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white shadow-lg border-4 border-[#FAF8F3] flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
          >
            <ShoppingCart className="w-6 h-6" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#FFCB05] text-[#1B1404] text-[11px] font-extrabold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('orders')}
          className={`flex flex-col items-center gap-1 py-1 text-[11px] font-semibold cursor-pointer ${
            activeView === 'orders' ? 'text-[#B91C1C]' : 'text-[#6B5D4D]'
          }`}
        >
          <PackageCheck className="w-5 h-5" />
          <span>অর্ডার</span>
        </button>
      </div>
    </nav>
  );
}
