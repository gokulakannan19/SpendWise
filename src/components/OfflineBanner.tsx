import { WifiOff } from 'lucide-react'

export default function OfflineBanner() {
  return (
    <div
      role="status"
      className="sticky top-0 z-20 flex items-center justify-center gap-2 bg-amber-100 px-4 py-2 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100"
    >
      <WifiOff size={18} aria-hidden="true" className="shrink-0" />
      <p>You're offline. Connect to the internet to access or update your financial data.</p>
    </div>
  )
}
