import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { deleteMyAccount, exportMyData } from '../services/account'
import { useOnlineStatus } from '../useOnlineStatus'

const feedbackUrl = import.meta.env.VITE_FEEDBACK_FORM_URL?.trim() ?? ''
const microsoftFormsLink = /^https:\/\/forms\.(office\.com|cloud\.microsoft|microsoft\.com|office365\.com)\/\S+$/i

export default function AccountSettings({ userId }: { userId: string }) {
  const online = useOnlineStatus()
  const dialog = useRef<HTMLDialogElement>(null)
  const pendingExport = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState<'export' | 'delete' | null>(null)
  const [exportError, setExportError] = useState('')
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => () => pendingExport.current?.abort(), [userId])

  async function download() {
    const controller = new AbortController()
    pendingExport.current = controller
    setBusy('export')
    setExportError('')
    try {
      const records = await exportMyData(userId, controller.signal)
      if (controller.signal.aborted) return
      const file = new Blob([JSON.stringify(records, null, 2)], { type: 'application/json' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(file)
      link.download = `spendwise-${records.exported_at.slice(0, 10)}.json`
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Could not download your data.')
    } finally {
      setBusy(null)
    }
  }

  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const confirmation = String(new FormData(form).get('confirmation'))
    form.reset()
    setBusy('delete')
    setDeleteError('')
    try {
      await deleteMyAccount(confirmation)
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Could not confirm deletion.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="panel mt-6 space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Account and privacy</h2>
        <Link to="/privacy" className="font-medium text-violet-700 underline dark:text-violet-300">
          Privacy Policy
        </Link>
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        Download all your financial records as JSON. Avoid making changes during export and keep the file private.
      </p>
      <div className="flex flex-wrap gap-3 font-medium">
        <button
          disabled={!online || !!busy}
          onClick={download}
          className="cursor-pointer rounded-xl bg-violet-600 px-4 py-3 text-white hover:bg-violet-700"
        >
          {busy === 'export' ? 'Exporting...' : 'Export My Data'}
        </button>
        <button
          disabled={!online || !!busy}
          onClick={() => dialog.current?.showModal()}
          className="cursor-pointer rounded-xl border border-rose-500 px-4 py-3 text-rose-700 dark:text-rose-300"
        >
          Delete Account
        </button>
      </div>
      {exportError && <p role="alert" className="text-rose-700 dark:text-rose-300">{exportError}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Found a bug or have an idea? Help us improve SpendWise.
        </p>
        {microsoftFormsLink.test(feedbackUrl) ? (
          <a
            href={feedbackUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl bg-violet-600 px-4 py-3 font-medium text-white hover:bg-violet-700"
          >
            Send Feedback<span className="sr-only"> (opens Microsoft Forms in a new tab)</span>
          </a>
        ) : (
          <p className="text-sm text-slate-600 dark:text-slate-300">
            The feedback form is currently unavailable. Please check back later.
          </p>
        )}
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="delete-title"
        aria-describedby="delete-warning"
        onCancel={(event) => { if (busy) event.preventDefault() }}
        onClose={() => {
          dialog.current?.querySelector('form')?.reset()
          setDeleteError('')
        }}
        className="panel m-auto w-full max-w-md p-6 text-inherit shadow-lg backdrop:bg-slate-950/50"
      >
        <form onSubmit={remove} className="transaction-form space-y-4">
          <h3 id="delete-title" className="text-lg font-semibold">Permanently delete your account?</h3>
          <p id="delete-warning">
            Your account and all financial records will be permanently deleted. This cannot be undone.
            Export your data first if you want a copy.
          </p>
          <p className="text-sm">You must have logged in with your password in the last five minutes.</p>
          <label>
            Type DELETE to confirm
            <input name="confirmation" required pattern="DELETE" autoComplete="off" disabled={!!busy} />
          </label>
          {!online && <p role="alert">Reconnect to delete your account.</p>}
          {deleteError && <p role="alert" className="text-rose-700 dark:text-rose-300">{deleteError}</p>}
          <div className="flex flex-wrap justify-end gap-4 font-medium">
            <button type="button" disabled={!!busy} className="cursor-pointer" onClick={() => dialog.current?.close()}>
              Cancel
            </button>
            <button disabled={!!busy || !online} className="cursor-pointer rounded-xl bg-rose-700 px-4 py-3 text-white">
              {busy === 'delete' ? 'Deleting...' : 'Permanently delete'}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  )
}
