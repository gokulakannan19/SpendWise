import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

if (!supabaseUrl) {
  throw new Error('Missing VITE_SUPABASE_URL. Set it in .env.local and restart Vite.')
}

if (!publishableKey) {
  throw new Error('Missing VITE_SUPABASE_PUBLISHABLE_KEY. Set it in .env.local and restart Vite.')
}

if (!publishableKey.startsWith('sb_publishable_')) {
  throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY must be a Supabase publishable key.')
}

export const supabase = createClient(supabaseUrl, publishableKey, {
  global: {
    async fetch(input, init) {
      if (!navigator.onLine) throw new TypeError('You are offline. Reconnect and try again.')
      return window.fetch(input, init)
    },
  },
})
