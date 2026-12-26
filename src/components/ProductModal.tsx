import { useEffect, useState } from 'react';
import { Check, Clock, Flame, Minus, Plus, Star, X } from 'lucide-react';
import { AddonOption, MenuItem, SpiceLevel } from '../types';
import { formatTaka } from '../data/menu';
import { DishVisual } from './DishVisual';

interface ProductModalProps {
  item: MenuItem | null;
  onClose: () => void;
  onAddToCart: (payload: {
    item: MenuItem;
    quantity: number;
    portionLabel?: string;
    spiceLevel?: SpiceLevel;
    selectedAddons: AddonOption[];
    note: string;
    unitPrice: number;
  }) => void;
}

const SPICE_LEVELS: SpiceLevel[] = ['হালকা', 'মাঝারি', 'ঝাল', 'অতিরিক্ত ঝাল'];

export function ProductModal({ item, onClose, onAddToCart }: ProductModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [portionIdx, setPortionIdx] = useState(0);
  const [spiceLevel, setSpiceLevel] = useState<SpiceLevel>('মাঝারি');
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!item) return;
    setQuantity(1);
    setPortionIdx(0);
    setSpiceLevel(item.isSpicy ? 'ঝাল' : 'মাঝারি');
    setSelectedAddonIds([]);
    setNote('');
  }, [item]);

  if (!item) return null;

  const activePortion = item.portions?.[portionIdx];
  const addonsList = item.addons || [];
  const selectedAddons = addonsList.filter((a) =>
    selectedAddonIds.includes(a.id)
  );
  const addonsTotal = selectedAddons.reduce((sum, a) => sum + a.price, 0);
  const unitPrice = Math.max(
    0,
    item.price + (activePortion?.priceDelta || 0) + addonsTotal
  );
  const lineTotal = unitPrice * quantity;

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1B1404]/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={item.name}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl bg-[#FAF8F3] rounded-t-[28px] sm:rounded-[28px] max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-[#E6DFD2]"
      >
        {/* Top Visual */}
        <div className="relative h-56 sm:h-64 bg-white border-b border-[#EFE9DC] shrink-0">
          <DishVisual item={item} className="w-full h-full" />
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/95 border border-[#E6DFD2] text-[#1B1404] flex items-center justify-center shadow-sm hover:bg-[#F3EEE2] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          <div>
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-display font-extrabold text-2xl text-[#1B1404] leading-tight">
                {item.name}
              </h2>
              <span className="font-display font-extrabold text-xl text-[#B91C1C] tabular-nums shrink-0">
                {formatTaka(item.price)}
              </span>
            </div>
            <p className="text-sm text-[#5B4F41] mt-2 leading-relaxed">
              {item.description}
            </p>
            <div className="flex flex-wrap items-center gap-4 mt-3 text-xs font-semibold text-[#6B5D4D]">
              <span className="inline-flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-[#FFCB05] text-[#FFCB05]" />
                {item.rating.toFixed(1)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#B91C1C]" />
                {item.prepTime}
              </span>
              <span>{item.calories}</span>
            </div>
          </div>

          {/* Portions */}
          {item.portions && item.portions.length > 0 && (
            <div>
              <h3 className="font-display font-bold text-sm text-[#1B1404] mb-2.5">
                পরিমাণ বাছাই করুন
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {item.portions.map((p, idx) => {
                  const selected = idx === portionIdx;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPortionIdx(idx)}
                      className={`px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#FFFDF2] border-[#1B1404] ring-1 ring-[#1B1404]'
                          : 'bg-white border-[#E6DFD2] hover:bg-[#F3EEE2]'
                      }`}
                    >
                      <div className="text-xs font-bold text-[#1B1404]">
                        {p.label}
                      </div>
                      <div className="text-[11px] font-semibold text-[#6B5D4D] mt-0.5 tabular-nums">
                        {p.priceDelta === 0
                          ? 'মূল্য অন্তর্ভুক্ত'
                          : `${p.priceDelta > 0 ? '+' : '-'}${formatTaka(
                              Math.abs(p.priceDelta)
                            )}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Spice Level */}
          {item.isSpicy && (
            <div>
              <h3 className="font-display font-bold text-sm text-[#1B1404] mb-2.5 flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-[#B91C1C]" />
                ঝালের মাত্রা
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SPICE_LEVELS.map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setSpiceLevel(level)}
                    className={`py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      spiceLevel === level
                        ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                        : 'bg-white border-[#E6DFD2] text-[#4B3F31] hover:bg-[#F3EEE2]'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Addons */}
          {addonsList.length > 0 && (
            <div>
              <h3 className="font-display font-bold text-sm text-[#1B1404] mb-2.5">
                অতিরিক্ত অ্যাড-অন
              </h3>
              <div className="space-y-2">
                {addonsList.map((addon) => {
                  const checked = selectedAddonIds.includes(addon.id);
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={() => toggleAddon(addon.id)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                        checked
                          ? 'bg-[#FFFDF2] border-[#1B1404]'
                          : 'bg-white border-[#E6DFD2] hover:bg-[#F3EEE2]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 text-sm font-medium text-[#1B1404]">
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border ${
                            checked
                              ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                              : 'border-[#CBBFA8]'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                        {addon.label}
                      </span>
                      <span className="text-xs font-bold text-[#6B5D4D] tabular-nums">
                        +{formatTaka(addon.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Note */}
          <div>
            <label
              htmlFor="kitchen-note"
              className="font-display font-bold text-sm text-[#1B1404] block mb-2"
            >
              কিচেনের জন্য বিশেষ নোট
            </label>
            <input
              id="kitchen-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="যেমন: পেঁয়াজ কম, এক্সট্রা সস দিন..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DFD2] text-sm text-[#1B1404] placeholder:text-[#8E8172] focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
            />
          </div>
        </div>

        {/* Sticky Footer CTA */}
        <div className="p-4 sm:p-5 bg-white border-t border-[#E6DFD2] flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-2 rounded-full border border-[#E6DFD2] bg-[#FAF8F3] px-2 py-1.5">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="পরিমাণ কমান"
              className="w-8 h-8 rounded-full bg-white hover:bg-[#F3EEE2] flex items-center justify-center text-[#1B1404] cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-6 text-center font-bold text-sm tabular-nums text-[#1B1404]">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              aria-label="পরিমাণ বাড়ান"
              className="w-8 h-8 rounded-full bg-white hover:bg-[#F3EEE2] flex items-center justify-center text-[#1B1404] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onAddToCart({
                item,
                quantity,
                portionLabel: activePortion?.label,
                spiceLevel: item.isSpicy ? spiceLevel : undefined,
                selectedAddons,
                note: note.trim(),
                unitPrice,
              });
              onClose();
            }}
            className="flex-1 h-12 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <span>কার্টে যোগ করুন</span>
            <span className="tabular-nums">· {formatTaka(lineTotal)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
