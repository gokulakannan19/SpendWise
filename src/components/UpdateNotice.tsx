import { useRef } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

export default function UpdateNotice({ online }: { online: boolean }) {
  const requested = useRef(false)
  const activated = useRef(false)
  const {
    needRefresh: [available, setAvailable],
    updateServiceWorker,
  } = useRegisterSW({
    onNeedReload() {
      // An update accepted in another tab must not discard a form in this one.
      activated.current = true
      if (requested.current) window.location.reload()
    },
    onRegisterError(error) {
      console.error('SpendWise service worker registration failed.', error)
    },
  })

  function reload() {
    if (activated.current) {
      window.location.reload()
      return
    }
    requested.current = true
    void updateServiceWorker()
  }

  if (!online || !available) return null
  return (
    <aside
      role="status"
      className="panel fixed inset-x-3 bottom-24 z-50 mx-auto max-w-sm space-y-2 p-4 text-sm shadow-lg md:bottom-5 md:left-auto md:right-5"
    >
      <h2 className="font-semibold">Update Available</h2>
      <p>Save any changes before reloading SpendWise.</p>
      <div className="flex justify-end gap-4 font-medium">
        <button className="cursor-pointer" onClick={() => setAvailable(false)}>
          Dismiss
        </button>
        <button className="cursor-pointer rounded-xl bg-violet-600 px-4 py-2 text-white" onClick={reload}>
          Reload
        </button>
      </div>
    </aside>
  )
}
