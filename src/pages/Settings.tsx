import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Pencil, Plus, Tag, Trash2 } from 'lucide-react'
import { useOnlineStatus } from '../useOnlineStatus'
import OfflineBanner from '../components/OfflineBanner'
import { icons } from '../constants/categoryIcons'
import { createCategory, deleteCategory, getCategories, updateCategory } from '../services/categories'
import type { Category, TransactionType } from '../types/database'

interface Editor {
  type: TransactionType
  category?: Category
}

interface FormProps {
  editor: Editor
  categories: Category[]
  userId: string
  onSave: (category: Category) => void
  onClose: () => void
}

function CategoryForm({ editor, categories, userId, onSave, onClose }: FormProps) {
  const online = useOnlineStatus()
  const { type, category } = editor
  const dialog = useRef<HTMLDialogElement>(null)
  const [icon, setIcon] = useState(category?.icon ?? 'Tag')
  const [color, setColor] = useState(category?.color ?? '#7c3aed')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const Icon = icons[icon] ?? Tag

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = String(new FormData(event.currentTarget).get('name')).trim()
    if (!name) {
      setError('Enter a category name.')
      return
    }
    const duplicate = categories.some(
      (item) =>
        item.id !== category?.id &&
        item.type === type &&
        item.name.trim().toLowerCase() === name.toLowerCase(),
    )
    if (duplicate) {
      setError(`An ${type} category with this name already exists.`)
      return
    }

    setBusy(true)
    setError('')
    const input = { name, type, color, icon }
    try {
      const saved = category
        ? await updateCategory(userId, category.id, input)
        : await createCategory(userId, input)
      onSave(saved)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save category.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="category-title"
      onCancel={(event) => (busy ? event.preventDefault() : onClose())}
      className="panel m-auto w-full max-w-sm p-6 text-inherit shadow-lg backdrop:bg-slate-950/50"
    >
      {!online && <OfflineBanner />}
      <form className="space-y-5" onSubmit={save}>
        <h3 id="category-title" className="text-lg font-semibold">
          {category ? 'Edit' : 'Add'} {type} category
        </h3>
        <label className="block text-sm font-medium">
          Name
          <input
            name="name"
            required
            defaultValue={category?.name}
            className="mt-2 w-full rounded-xl border border-slate-300 bg-transparent p-3 text-base dark:border-slate-600"
          />
        </label>
        <div className="flex items-end gap-4 text-sm font-medium">
          <label className="flex-1">
            Icon
            <select
              className="mt-2 block h-11 w-full rounded-xl border border-slate-300 bg-white px-2 dark:border-slate-600 dark:bg-slate-900"
              value={icon}
              onChange={(event) => setIcon(event.target.value)}
            >
              {Object.keys(icons).map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            Color
            <input
              className="mt-2 block size-11 cursor-pointer"
              type="color"
              value={color}
              onChange={(event) => setColor(event.target.value)}
            />
          </label>
          <Icon className="size-11 p-2" style={{ color }} aria-hidden="true" />
        </div>
        {error && (
          <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-4 font-medium">
          <button type="button" disabled={busy} className="cursor-pointer" onClick={onClose}>
            Cancel
          </button>
          <button
            disabled={busy || !online}
            className="cursor-pointer rounded-xl bg-violet-600 px-5 py-3 text-white hover:bg-violet-700 disabled:opacity-60"
          >
            {busy ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

export default function Settings({ userId }: { userId: string }) {
  const online = useOnlineStatus()
  const [retry, setRetry] = useState(0)
  const [loading, setLoading] = useState(true)
  const [categories, setCategories] = useState<Category[] | null>(null)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!online) return
    let active = true
    setLoading(true)
    setError('')
    getCategories(userId)
      .then((items) => {
        if (active) setCategories(items)
      })
      .catch((error) => {
        if (active) setError(error instanceof Error ? error.message : 'Could not load categories.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [userId, online, retry])

  async function remove(category: Category) {
    if (!window.confirm(`Delete "${category.name}"? This cannot be undone.`)) return
    setDeleting(true)
    setError('')
    try {
      await deleteCategory(userId, category.id)
      setCategories((items) => items && items.filter((item) => item.id !== category.id))
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not delete category.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section className="mt-6 space-y-4">
      <h2 className="text-lg font-semibold">Categories</h2>
      {error && (
        <p role="alert" className="text-rose-700 dark:text-rose-300">
          {error}{' '}
          <button disabled={!online} className="cursor-pointer underline" onClick={() => setRetry(retry + 1)}>
            Retry
          </button>
        </p>
      )}
      {online && loading && <p role="status">Loading categories...</p>}
      {categories && !loading && !error && (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          {(['expense', 'income'] as const).map((type) => {
            const items = categories.filter((item) => item.type === type)
            return (
              <section key={type} className="panel p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-semibold">{type === 'expense' ? 'Expenses' : 'Income'}</h3>
                  <button
                    aria-label={`Add ${type} category`}
                    disabled={deleting || !online}
                    onClick={() => {
                      setError('')
                      setEditor({ type })
                    }}
                    className="flex cursor-pointer items-center gap-1 rounded-xl bg-violet-600 px-3 py-2 text-sm font-medium text-white hover:bg-violet-700"
                  >
                    <Plus size={16} /> Add
                  </button>
                </div>
                {!items.length && (
                  <p className="text-sm text-slate-600 dark:text-slate-400">No {type} categories yet.</p>
                )}
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((item) => {
                    const Icon = icons[item.icon ?? 'Tag'] ?? Tag
                    return (
                      <li key={item.id} className="flex items-center gap-2 py-2 text-sm">
                        <Icon
                          className="size-9 shrink-0 rounded-xl bg-slate-100 p-2 dark:bg-slate-800"
                          style={{ color: item.color ?? undefined }}
                          aria-hidden="true"
                        />
                        <span className="flex-1 wrap-anywhere font-medium">{item.name}</span>
                        <button
                          className="cursor-pointer rounded-lg p-2.5 hover:text-violet-500"
                          disabled={deleting || !online}
                          aria-label={`Edit ${item.name}`}
                          onClick={() => {
                            setError('')
                            setEditor({ type, category: item })
                          }}
                        >
                          <Pencil size={17} />
                        </button>
                        <button
                          className="cursor-pointer rounded-lg p-2.5 text-rose-600 dark:text-rose-400"
                          disabled={deleting || !online}
                          aria-label={`Delete ${item.name}`}
                          onClick={() => remove(item)}
                        >
                          <Trash2 size={17} />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
        </div>
      )}
      {categories && editor && (
        <CategoryForm
          editor={editor}
          userId={userId}
          categories={categories}
          onClose={() => setEditor(null)}
          onSave={(saved) => {
            const others = categories.filter((item) => item.id !== saved.id)
            setCategories([...others, saved].sort((a, b) => a.name.localeCompare(b.name)))
            setEditor(null)
          }}
        />
      )}
    </section>
  )
}
