import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-[#92400E] text-white px-4 py-1.5 text-xs font-bold shadow-lg whitespace-nowrap">
      <WifiOff className="w-3.5 h-3.5" />
      ইন্টারনেট সংযোগ নেই — অফলাইন মোড চালু
    </div>
  );
}
