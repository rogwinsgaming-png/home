import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export default function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed right-3 bottom-16 left-3 z-50 flex items-center justify-center gap-2 rounded-lg border border-[#8A6D32]/30 bg-[#1B1C1E] px-3 py-2 text-xs font-medium text-[#ECEBE6] shadow-lg sm:right-auto sm:bottom-4 sm:left-4"
    >
      <WifiOff className="h-3.5 w-3.5 text-[#E6B87A]" />
      <span>Mode Offline — menggunakan data tersimpan.</span>
    </div>
  );
}
