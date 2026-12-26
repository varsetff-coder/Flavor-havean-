import { useState } from 'react';
import { MenuItem } from '../types';

interface DishVisualProps {
  item: Pick<
    MenuItem,
    'name' | 'image' | 'imagePosition' | 'imageZoom' | 'illustrationKey'
  >;
  className?: string;
}

function IllustratedDish({
  kind,
}: {
  kind: NonNullable<MenuItem['illustrationKey']>;
}) {
  switch (kind) {
    case 'wok':
      return (
        <svg viewBox="0 0 160 160" className="w-28 h-28 drop-shadow-sm" fill="none" aria-hidden="true">
          <ellipse cx="80" cy="126" rx="44" ry="8" fill="#E3DAC4" />
          <path d="M90 36C96 47 86 54 92 64C96 70 105 66 106 57C113 66 113 83 95 90C79 96 66 86 68 68C70 55 81 48 90 36Z" fill="#FFCB05" stroke="#1B1404" strokeWidth="3" strokeLinejoin="round" />
          <path d="M90 59C94 65 92 72 89 77C84 73 83 66 90 59Z" fill="#B91C1C" />
          <path d="M22 86L48 94" stroke="#1B1404" strokeWidth="6" strokeLinecap="round" />
          <path d="M44 92H122C120 112 103 125 83 125C63 125 46 112 44 92Z" fill="#231A0A" stroke="#1B1404" strokeWidth="3" />
          <path d="M56 91C64 81 75 86 84 82C93 78 104 83 111 91" stroke="#E0AD00" strokeWidth="4.5" strokeLinecap="round" />
        </svg>
      );
    case 'biryani':
      return (
        <svg viewBox="0 0 160 160" className="w-28 h-28 drop-shadow-sm" fill="none" aria-hidden="true">
          <ellipse cx="80" cy="126" rx="44" ry="8" fill="#E3DAC4" />
          <path d="M62 54C59 46 66 42 63 34M82 52C79 44 86 40 83 32M102 56C99 48 106 44 103 36" stroke="#B91C1C" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M38 86C42 62 59 54 80 54C101 54 118 62 122 86" fill="#FFCB05" stroke="#1B1404" strokeWidth="3" />
          <path d="M61 74C67 68 74 71 79 75M86 68C93 64 100 68 105 74" stroke="#8C4A19" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M32 86H128L118 115C115 121 108 124 101 124H59C52 124 45 121 42 115L32 86Z" fill="#B91C1C" stroke="#1B1404" strokeWidth="3" strokeLinejoin="round" />
          <line x1="50" y1="102" x2="110" y2="102" stroke="#FAF8F3" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case 'burger':
      return (
        <svg viewBox="0 0 160 160" className="w-28 h-28 drop-shadow-sm" fill="none" aria-hidden="true">
          <ellipse cx="80" cy="126" rx="46" ry="8" fill="#E3DAC4" />
          <path d="M34 78C34 51 54 38 80 38C106 38 126 51 126 78H34Z" fill="#E39D42" stroke="#1B1404" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="60" cy="56" r="2.5" fill="#1B1404" />
          <circle cx="80" cy="49" r="2.5" fill="#1B1404" />
          <circle cx="101" cy="57" r="2.5" fill="#1B1404" />
          <path d="M30 88C42 82 52 93 66 86C79 80 91 93 105 86C116 80 123 89 130 86" stroke="#3F7D20" strokeWidth="6" strokeLinecap="round" />
          <rect x="33" y="92" width="94" height="14" rx="7" fill="#C97324" stroke="#1B1404" strokeWidth="3" />
          <path d="M46 92L68 106L90 92" fill="#FFCB05" stroke="#1B1404" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M38 106H122V112C122 118.6 116.6 124 110 124H50C43.4 124 38 118.6 38 112V106Z" fill="#E39D42" stroke="#1B1404" strokeWidth="3" />
        </svg>
      );
    case 'wrap':
      return (
        <svg viewBox="0 0 160 160" className="w-28 h-28 drop-shadow-sm" fill="none" aria-hidden="true">
          <ellipse cx="80" cy="128" rx="40" ry="7" fill="#E3DAC4" />
          <path d="M45 96L92 38C100 28 116 29 124 38C132 47 130 62 121 71L74 123L45 96Z" fill="#E8C284" stroke="#1B1404" strokeWidth="3" strokeLinejoin="round" />
          <ellipse cx="107" cy="54" rx="18" ry="12" transform="rotate(42 107 54)" fill="#3F7D20" stroke="#1B1404" strokeWidth="2.8" />
          <circle cx="104" cy="52" r="4.5" fill="#B91C1C" />
          <circle cx="112" cy="59" r="3.5" fill="#FFCB05" />
          <path d="M43 93L75 123L56 130C47 133 36 128 33 119C30 110 34 100 43 93Z" fill="#FAF8F3" stroke="#1B1404" strokeWidth="3" />
          <line x1="65" y1="80" x2="88" y2="103" stroke="#B91C1C" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case 'fries':
      return (
        <svg viewBox="0 0 160 160" className="w-28 h-28 drop-shadow-sm" fill="none" aria-hidden="true">
          <ellipse cx="80" cy="128" rx="38" ry="7" fill="#E3DAC4" />
          <rect x="52" y="34" width="12" height="54" rx="4" transform="rotate(-11 52 34)" fill="#FFCB05" stroke="#1B1404" strokeWidth="2.8" />
          <rect x="74" y="26" width="13" height="62" rx="4" fill="#F0B100" stroke="#1B1404" strokeWidth="2.8" />
          <rect x="96" y="34" width="12" height="54" rx="4" transform="rotate(10 96 34)" fill="#FFCB05" stroke="#1B1404" strokeWidth="2.8" />
          <path d="M44 74C60 84 100 84 116 74L107 125H53L44 74Z" fill="#FAF8F3" stroke="#1B1404" strokeWidth="3" strokeLinejoin="round" />
          <path d="M49 77C64 85 96 85 111 77" stroke="#FFCB05" strokeWidth="7" strokeLinecap="round" />
          <circle cx="72" cy="96" r="3" fill="#B91C1C" />
          <circle cx="88" cy="102" r="2.5" fill="#3F7D20" />
          <circle cx="79" cy="108" r="3" fill="#B91C1C" />
        </svg>
      );
    case 'drink':
      return (
        <svg viewBox="0 0 160 160" className="w-28 h-28 drop-shadow-sm" fill="none" aria-hidden="true">
          <ellipse cx="80" cy="128" rx="34" ry="7" fill="#E3DAC4" />
          <path d="M88 64L103 28L116 33" stroke="#B91C1C" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="64" cy="54" r="14" fill="#78A83A" stroke="#1B1404" strokeWidth="2.8" />
          <circle cx="64" cy="54" r="8" fill="#B8DE72" />
          <path d="M48 58H112L102 125H58L48 58Z" fill="#E2F1D2" stroke="#1B1404" strokeWidth="3" strokeLinejoin="round" />
          <path d="M53 84H107L102 122H58L53 84Z" fill="#9FD356" />
          <rect x="64" y="76" width="12" height="12" rx="3" transform="rotate(14 64 76)" fill="#FFFFFF" fillOpacity="0.8" />
          <rect x="85" y="92" width="11" height="11" rx="3" transform="rotate(-12 85 92)" fill="#FFFFFF" fillOpacity="0.8" />
        </svg>
      );
    case 'sandwich':
      return (
        <svg viewBox="0 0 160 160" className="w-28 h-28 drop-shadow-sm" fill="none" aria-hidden="true">
          <ellipse cx="80" cy="126" rx="48" ry="8" fill="#E3DAC4" />
          <path d="M30 84L80 34L130 84L80 100L30 84Z" fill="#E7C284" stroke="#1B1404" strokeWidth="3" strokeLinejoin="round" />
          <path d="M30 84L80 100L130 84V98L80 116L30 98V84Z" fill="#3F7D20" stroke="#1B1404" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M30 98L80 116L130 98V110L80 126L30 110V98Z" fill="#C97324" stroke="#1B1404" strokeWidth="3" strokeLinejoin="round" />
          <path d="M56 96L74 102L74 114L56 108Z" fill="#FFCB05" />
          <path d="M88 102L108 95L108 107L88 114Z" fill="#B91C1C" />
        </svg>
      );
    case 'soup':
      return (
        <svg viewBox="0 0 160 160" className="w-28 h-28 drop-shadow-sm" fill="none" aria-hidden="true">
          <ellipse cx="80" cy="126" rx="44" ry="8" fill="#E3DAC4" />
          <path d="M54 54C50 45 58 40 54 31M80 50C76 41 84 36 80 27M106 54C102 45 110 40 106 31" stroke="#B91C1C" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M32 76H128L118 114C115 121 108 125 100 125H60C52 125 45 121 42 114L32 76Z" fill="#FAF8F3" stroke="#1B1404" strokeWidth="3" strokeLinejoin="round" />
          <ellipse cx="80" cy="76" rx="48" ry="14" fill="#E36414" stroke="#1B1404" strokeWidth="3" />
          <ellipse cx="64" cy="76" rx="10" ry="4" fill="#3F7D20" />
          <circle cx="94" cy="75" r="5" fill="#FFCB05" />
          <circle cx="78" cy="81" r="4" fill="#B91C1C" />
          <path d="M104 68L134 42" stroke="#1B1404" strokeWidth="6" strokeLinecap="round" />
        </svg>
      );
    case 'coffee':
      return (
        <svg viewBox="0 0 160 160" className="w-28 h-28 drop-shadow-sm" fill="none" aria-hidden="true">
          <ellipse cx="80" cy="128" rx="34" ry="7" fill="#E3DAC4" />
          <path d="M88 54L103 24L115 29" stroke="#B91C1C" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M49 58H111L101 125H59L49 58Z" fill="#6E3B23" stroke="#1B1404" strokeWidth="3" strokeLinejoin="round" />
          <path d="M52 76C68 88 92 70 108 82L101 124H59L52 76Z" fill="#D4A373" />
          <path d="M50 58C52 44 65 36 80 36C95 36 108 44 110 58H50Z" fill="#FAF8F3" stroke="#1B1404" strokeWidth="3" />
          <path d="M62 49C72 56 88 46 98 52" stroke="#B96A22" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case 'shake':
    default:
      return (
        <svg viewBox="0 0 160 160" className="w-28 h-28 drop-shadow-sm" fill="none" aria-hidden="true">
          <ellipse cx="80" cy="128" rx="34" ry="7" fill="#E3DAC4" />
          <path d="M88 62L103 28L115 33" stroke="#B91C1C" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M52 64C52 46 64 38 80 38C96 38 108 46 108 64" fill="#FFFFFF" stroke="#1B1404" strokeWidth="3" />
          <path d="M49 64H111L101 125H59L49 64Z" fill="#5A3320" stroke="#1B1404" strokeWidth="3" strokeLinejoin="round" />
          <path d="M56 76C68 85 92 72 104 82" stroke="#8C5639" strokeWidth="5" strokeLinecap="round" />
          <line x1="60" y1="98" x2="100" y2="98" stroke="#FAF8F3" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
  }
}

export function DishVisual({ item, className = '' }: DishVisualProps) {
  const [errored, setErrored] = useState(false);

  const showPhoto = Boolean(item.image && !errored);

  return (
    <div
      className={`relative overflow-hidden bg-[#F5F3EC] flex items-center justify-center ${className}`}
    >
      {showPhoto ? (
        <img
          src={item.image}
          alt={item.name}
          referrerPolicy="no-referrer"
          onError={() => setErrored(true)}
          style={{
            objectPosition: item.imagePosition || 'center center',
            transform: item.imageZoom ? `scale(${item.imageZoom})` : undefined,
          }}
          className="w-full h-full object-cover transition-transform duration-300 ease-out"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F7F3E6] to-[#EDE6D4]">
          <IllustratedDish kind={item.illustrationKey || 'burger'} />
        </div>
      )}
    </div>
  );
}
