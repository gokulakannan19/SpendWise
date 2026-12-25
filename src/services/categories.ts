import { defaultCategories, type CategoryInput } from '../constants/defaultCategories'
import type { Category } from '../types/database'
import { supabase } from './supabase'

function categoryError(code: string) {
  if (code === '23505') return new Error('A category with this name already exists for this type.')
  if (code === '23503')
    return new Error(
      'This category is in use by a transaction, recurring transaction or budget. Remove those references first.',
    )
  if (code === 'PGRST116') return new Error('Category not found. Refresh the page and try again.')
  return new Error('Could not complete the category request. Check your connection and try again.')
}

function cleanName(name: string) {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('Enter a category name.')
  return trimmed
}

export async function getCategories(userId: string): Promise<Category[]> {
  const { data, error } = await supabase.from('categories').select('*').eq('user_id', userId).order('name')
  if (error) throw categoryError(error.code)
  return data
}

export async function createCategory(userId: string, input: CategoryInput): Promise<Category> {
  const { data, error } = await supabase
    .from('categories')
    .insert({
      user_id: userId,
      name: cleanName(input.name),
      type: input.type,
      icon: input.icon,
      color: input.color,
    })
    .select()
    .single()
  if (error) throw categoryError(error.code)
  return data
}

export async function updateCategory(userId: string, id: string, input: CategoryInput): Promise<Category> {
  const { data, error } = await supabase
    .from('categories')
    .update({ name: cleanName(input.name), icon: input.icon, color: input.color })
    .eq('user_id', userId)
    .eq('id', id)
    .select()
    .single()
  if (error) throw categoryError(error.code)
  return data
}

export async function deleteCategory(userId: string, id: string) {
  const { error } = await supabase
    .from('categories')
    .delete()
    .eq('user_id', userId)
    .eq('id', id)
    .select('id')
    .single()
  if (error) throw categoryError(error.code)
}

export async function createDefaultCategories(userId: string) {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()
  if (error || user?.id !== userId)
    throw new Error('Could not verify your account. Check your connection and retry.')
  if (user.user_metadata.categories_initialized === true) return

  const existing = await getCategories(userId)
  const missing = defaultCategories.filter(
    (item) =>
      !existing.some(
        (category) =>
          category.type === item.type && category.name.trim().toLowerCase() === item.name.toLowerCase(),
      ),
  )

  if (missing.length) {
    const { error } = await supabase.from('categories').upsert(
      missing.map((item) => ({ ...item, user_id: userId })),
      { onConflict: 'user_id,type,name', ignoreDuplicates: true },
    )
    if (error) throw categoryError(error.code)
  }

  // Mark completion only after inserts succeed. An empty list later is intentional.
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession()
  if (sessionError || session?.user.id !== userId)
    throw new Error('Account changed. Please retry category setup.')
  const { error: markerError } = await supabase.auth.updateUser({ data: { categories_initialized: true } })
  if (markerError) throw new Error('Could not finish category setup. Please retry.')
}
