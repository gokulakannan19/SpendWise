import { supabase } from './supabase'

export type AuthPage = 'login' | 'signup' | 'forgot-password' | 'reset-password'

export async function submitAuth(page: AuthPage, form: FormData) {
  const email = String(form.get('email') ?? '').trim()
  const password = String(form.get('password') ?? '')
  const origin = window.location.origin

  if (page !== 'reset-password' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Enter a valid email address.' }
  }

  if (page === 'signup' || page === 'reset-password') {
    if (password.length < 8 || !/[a-z]/i.test(password) || !/\d/.test(password)) {
      return { error: 'Use at least 8 characters, including a letter and a number.' }
    }
    if (password !== form.get('confirmPassword')) {
      return { error: 'Passwords do not match.' }
    }
  }

  switch (page) {
    case 'login': {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      return { error: error?.message }
    }
    case 'signup': {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${origin}/login` },
      })
      if (error) {
        if (error.status === 429 || error.code === 'weak_password' ||
            error.code === 'email_address_invalid' || error.code === 'captcha_failed') {
          return { error: error.message }
        }
        if (!error.status || error.status >= 500) {
          return { error: 'Unable to complete registration. Please try again later.' }
        }
        return { error: 'Registration is currently limited to invited beta users.' }
      }
      return {
        message: data.session
          ? 'Account created.'
          : 'Check your email to confirm your account before logging in.',
      }
    }
    case 'forgot-password': {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${origin}/reset-password`,
      })
      if (error) return { error: error.message }
      return { message: 'If this account exists, check your email for a password reset link.' }
    }
    case 'reset-password': {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) return { error: error.message }
      return { message: 'Your password has been updated.' }
    }
  }
}
