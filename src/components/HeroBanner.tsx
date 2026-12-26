import { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { CategoryId, HeroSlide } from '../types';

interface HeroBannerProps {
  slides: HeroSlide[];
  onOrderClick: (category: CategoryId) => void;
}

export function HeroBanner({ slides, onOrderClick }: HeroBannerProps) {
  const activeSlides = slides.filter((s) => s.active !== false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeIndex =
    activeSlides.length > 0 ? activeIndex % activeSlides.length : 0;

  useEffect(() => {
    if (paused || activeSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % activeSlides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [paused, activeSlides.length]);

  if (activeSlides.length === 0) {
    return null;
  }

  const slide = activeSlides[safeIndex];

  const handlePrev = () => {
    setActiveIndex(
      (prev) => (prev - 1 + activeSlides.length) % activeSlides.length
    );
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % activeSlides.length);
  };

  return (
    <section
      aria-label="Featured promotions"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative group rounded-[28px] overflow-hidden min-h-[300px] sm:min-h-[360px] lg:min-h-[420px] flex items-stretch transition-colors duration-300"
      style={{ backgroundColor: slide.bgColor }}
    >
      {/* Background Photo anchored cleanly on the right with seamless gradient edge */}
      <div className="absolute inset-0 pointer-events-none">
        {slide.image && (
          <img
            src={slide.image}
            alt={slide.headlineLines.join(' ')}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-[85%_center] sm:object-right transition-opacity duration-500"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(90deg, ${slide.bgColor} 0%, ${slide.bgColor} 44%, ${slide.bgColor}E6 56%, ${slide.bgColor}26 78%, transparent 100%)`,
          }}
        />
        <div
          className="absolute inset-0 sm:hidden"
          style={{
            background: `linear-gradient(90deg, ${slide.bgColor}F2 0%, ${slide.bgColor}CC 52%, transparent 100%)`,
          }}
        />
      </div>

      {/* Left Headline Content */}
      <div className="relative z-10 flex flex-col justify-between p-6 sm:p-10 lg:p-14 w-full max-w-[640px]">
        <div>
          <p
            className="text-xs sm:text-sm font-semibold tracking-wide mb-3"
            style={{ color: slide.accentColor }}
          >
            {slide.kicker}
          </p>
          <h1
            className="font-display font-extrabold text-[clamp(2.1rem,4.6vw,3.9rem)] leading-[0.98] tracking-tight"
            style={{ color: slide.textColor, textWrap: 'balance' }}
          >
            {slide.headlineLines.map((line, i) => (
              <span key={`${line}-${i}`} className="block">
                {line}
              </span>
            ))}
          </h1>

          <div className="mt-4 sm:mt-5 space-y-0.5 text-sm sm:text-base font-medium text-white/90 max-w-xs">
            {slide.subLines.map((line, i) => (
              <p key={`${line}-${i}`}>{line}</p>
            ))}
          </div>
        </div>

        <div className="mt-6 sm:mt-8 flex flex-wrap items-center gap-4 sm:gap-6">
          <button
            type="button"
            onClick={() => onOrderClick(slide.targetCategory)}
            className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full font-semibold text-sm sm:text-[15px] shadow-sm transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2"
            style={{
              backgroundColor: slide.buttonBgColor,
              color: slide.buttonTextColor,
            }}
          >
            <span>{slide.ctaLabel}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>

          {/* Compact Carousel Indicators (supports up to 15 banners cleanly) */}
          {activeSlides.length > 1 && (
            <div
              className="flex items-center gap-2"
              role="tablist"
              aria-label="Promotional slides"
            >
              {activeSlides.length <= 6 ? (
                activeSlides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === safeIndex}
                    aria-label={`Show banner ${idx + 1}: ${s.kicker}`}
                    onClick={() => setActiveIndex(idx)}
                    className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
                      idx === safeIndex
                        ? 'w-7 bg-[#FFCB05]'
                        : 'w-2 bg-white/50 hover:bg-white/80'
                    }`}
                  />
                ))
              ) : (
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center gap-1.5">
                    {activeSlides.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        role="tab"
                        aria-selected={idx === safeIndex}
                        aria-label={`Show banner ${idx + 1}`}
                        onClick={() => setActiveIndex(idx)}
                        className={`hidden sm:block h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                          idx === safeIndex
                            ? 'w-5 bg-[#FFCB05]'
                            : 'w-1.5 bg-white/40 hover:bg-white/75'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-xs font-semibold text-white/90 tabular-nums">
                    {safeIndex + 1} / {activeSlides.length}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Slide Prev / Next controls (visible on mobile touch & desktop hover when multiple banners exist) */}
      {activeSlides.length > 1 && (
        <div className="flex items-center gap-2 absolute bottom-5 right-5 sm:bottom-6 sm:right-6 z-10 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity duration-200">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous banner"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#1B1404]/70 hover:bg-[#1B1404] text-white flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next banner"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#1B1404]/70 hover:bg-[#1B1404] text-white flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}
    </section>
  );
}
