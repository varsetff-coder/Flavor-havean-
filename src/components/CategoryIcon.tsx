import { CategoryIconKey } from '../types';

interface CategoryIconProps {
  iconKey: CategoryIconKey;
  active?: boolean;
}

export function CategoryIcon({ iconKey, active }: CategoryIconProps) {
  const stroke = active ? '#1B1404' : '#2C220B';

  switch (iconKey) {
    case 'burger':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none" aria-hidden="true">
          <path
            d="M8 18C8 11.5 13.4 8 20 8C26.6 8 32 11.5 32 18H8Z"
            fill="#E3A449"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="15" cy="13" r="0.9" fill={stroke} />
          <circle cx="20.5" cy="11.5" r="0.9" fill={stroke} />
          <circle cx="25.5" cy="13.5" r="0.9" fill={stroke} />
          <path
            d="M7 21.5C10 20 13 22.8 16.5 21.2C19.5 20 22.5 22.8 25.5 21.2C28.5 20 31 22.2 33 21.2"
            stroke="#3F7D20"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <rect
            x="7.5"
            y="23"
            width="25"
            height="4"
            rx="2"
            fill="#6E3B23"
            stroke={stroke}
            strokeWidth="1.6"
          />
          <path
            d="M11 23L16 26.5L21 23"
            fill="#FFCB05"
            stroke={stroke}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M9 27H31V29C31 30.9 29.4 32.5 27.5 32.5H12.5C10.6 32.5 9 30.9 9 29V27Z"
            fill="#E3A449"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'rice':
    case 'noodles':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none" aria-hidden="true">
          <path
            d="M15 11C14.2 9.4 15.8 8.3 15 6.8"
            stroke="#B91C1C"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M21 10.5C20.2 8.9 21.8 7.8 21 6.2"
            stroke="#B91C1C"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <line x1="25" y1="8" x2="31" y2="17" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="28" y1="7" x2="33" y2="15" stroke="#B91C1C" strokeWidth="1.6" strokeLinecap="round" />
          <path
            d="M9 21C10 15.2 14.5 13 20 13C25.5 13 30 15.2 31 21"
            fill="#FFCB05"
            stroke={stroke}
            strokeWidth="1.8"
          />
          <path
            d="M14 18.5C16 17 17.5 17 19.5 18.5M21 17C22.8 15.9 24.5 16.5 26 18"
            stroke="#8B4513"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M7 21H33L30.2 29.3C29.4 31.5 27.3 33 25 33H15C12.7 33 10.6 31.5 9.8 29.3L7 21Z"
            fill="#B91C1C"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <line x1="12" y1="25" x2="28" y2="25" stroke="#FAF8F3" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'coffee':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none" aria-hidden="true">
          <path d="M16 11C15.2 9.4 16.8 8.3 16 6.8" stroke="#8C4A19" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M22 10.5C21.2 8.9 22.8 7.8 22 6.2" stroke="#8C4A19" strokeWidth="1.5" strokeLinecap="round" />
          <path
            d="M10 15H27V24C27 28.4 23.4 32 19 32H18C13.6 32 10 28.4 10 24V15Z"
            fill="#6E3B23"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M27 17.5H29.5C31.7 17.5 33.5 19.3 33.5 21.5C33.5 23.7 31.7 25.5 29.5 25.5H27" stroke={stroke} strokeWidth="1.8" />
          <path d="M10 15C12 13.5 25 13.5 27 15" fill="#FFCB05" stroke={stroke} strokeWidth="1.4" />
          <line x1="13" y1="21" x2="24" y2="21" stroke="#FAF8F3" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'soup':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none" aria-hidden="true">
          <path d="M13 12C12 10.2 14 9 13 7.2" stroke="#B91C1C" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M19.5 11.5C18.5 9.7 20.5 8.5 19.5 6.7" stroke="#B91C1C" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M26 12C25 10.2 27 9 26 7.2" stroke="#B91C1C" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M8 19H32L29.5 28.5C28.8 31.2 26.4 33 23.6 33H16.4C13.6 33 11.2 31.2 10.5 28.5L8 19Z" fill="#FAF8F3" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <ellipse cx="20" cy="19" rx="12" ry="3.5" fill="#E36414" stroke={stroke} strokeWidth="1.7" />
          <ellipse cx="16.5" cy="19" rx="2.4" ry="1" fill="#3F7D20" />
          <circle cx="23.5" cy="18.8" r="1.3" fill="#FFCB05" />
          <path d="M25.5 17.5L32.5 11" stroke={stroke} strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'grill':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none" aria-hidden="true">
          <path
            d="M22.5 8C24.5 11 21.8 13 23.6 15.6C24.6 17 26.5 16.2 27 14C28.8 16.2 29 20.8 24.5 22.8C20.2 24.6 16.6 22 17.2 17.2C17.6 14 20.2 12 22.5 8Z"
            fill="#FFCB05"
            stroke={stroke}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M22.5 15.2C23.5 16.7 22.8 18.4 22.2 19.6C21.2 18.6 20.8 17 22.5 15.2Z"
            fill="#B91C1C"
          />
          <path d="M6.5 21L13.5 24" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <path
            d="M12.5 24H32.5C32.2 29.4 27.9 33 22.5 33C17.1 33 12.8 29.4 12.5 24Z"
            fill="#2B2111"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'wrap':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none" aria-hidden="true">
          <path
            d="M11 25L22.5 10.5C24.3 8.2 28.2 8.2 30.2 10.4C32.2 12.6 31.8 16.5 29.6 18.6L18 31.5L11 25Z"
            fill="#E7C284"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <ellipse
            cx="26.5"
            cy="14.2"
            rx="4.6"
            ry="3.1"
            transform="rotate(42 26.5 14.2)"
            fill="#3F7D20"
            stroke={stroke}
            strokeWidth="1.5"
          />
          <circle cx="25.8" cy="13.8" r="1.2" fill="#B91C1C" />
          <path
            d="M10.2 24.2L17.8 31.4L13.8 33.4C11.9 34.2 9.4 33.2 8.6 31.1C7.9 29.1 8.5 26 10.2 24.2Z"
            fill="#FAF8F3"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <line x1="15.5" y1="20.5" x2="21.5" y2="26.5" stroke="#B91C1C" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'fries':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none" aria-hidden="true">
          <rect x="13" y="9" width="3.2" height="12" rx="1" transform="rotate(-12 13 9)" fill="#FFCB05" stroke={stroke} strokeWidth="1.4" />
          <rect x="18" y="7" width="3.4" height="14" rx="1" fill="#F5B400" stroke={stroke} strokeWidth="1.4" />
          <rect x="23" y="8.5" width="3.2" height="12.5" rx="1" transform="rotate(11 23 8.5)" fill="#FFCB05" stroke={stroke} strokeWidth="1.4" />
          <path d="M11 19.5C15 21.8 25 21.8 29 19.5L26.5 32.5H13.5L11 19.5Z" fill="#B91C1C" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <rect x="15.5" y="24" width="9" height="4" rx="1" fill="#FAF8F3" />
        </svg>
      );
    case 'shake':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none" aria-hidden="true">
          <path d="M22.5 14L26 6.5L29 7.8" stroke="#B91C1C" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M13 18C13 13.5 16.1 11.5 20 11.5C23.9 11.5 27 13.5 27 18" fill="#FFFFFF" stroke={stroke} strokeWidth="1.7" />
          <path d="M12.5 18H27.5L25 32.5H15L12.5 18Z" fill="#FFCB05" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="15.2" y1="24" x2="24.8" y2="24" stroke="#B91C1C" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'pizza':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none" aria-hidden="true">
          <path d="M20 7L32 29C25 33 15 33 8 29L20 7Z" fill="#FFCB05" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M9.5 26.5C16 30 24 30 30.5 26.5" stroke="#B91C1C" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="20" cy="18" r="2" fill="#B91C1C" />
          <circle cx="15.5" cy="23.5" r="1.8" fill="#B91C1C" />
          <circle cx="24" cy="22.8" r="1.8" fill="#B91C1C" />
        </svg>
      );
    case 'dessert':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none" aria-hidden="true">
          <circle cx="20" cy="9.5" r="2.5" fill="#B91C1C" stroke={stroke} strokeWidth="1.5" />
          <path d="M12 21C12 15.5 15.6 12 20 12C24.4 12 28 15.5 28 21H12Z" fill="#F2D7B6" stroke={stroke} strokeWidth="1.8" />
          <path d="M10.5 21H29.5L26.5 32.5H13.5L10.5 21Z" fill="#6E3B23" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="15" y1="25" x2="25" y2="25" stroke="#FFCB05" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'platter':
    default:
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none" aria-hidden="true">
          <path d="M8 25C8 17.8 13.4 12.5 20 12.5C26.6 12.5 32 17.8 32 25H8Z" fill="#FFCB05" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="20" cy="10.2" r="2.2" fill="#B91C1C" stroke={stroke} strokeWidth="1.5" />
          <rect x="6" y="25" width="28" height="4" rx="2" fill="#1B1404" />
        </svg>
      );
  }
}
