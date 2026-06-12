import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.warn('⚠️ Supabase env vars missing. Auth will not work.')
}

export const supabase = createClient(SUPABASE_URL || '', SUPABASE_ANON_KEY || '', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})

/* ─── Auth helpers ─────────────────────────────────────────────────────── */

export async function signUp(email: string, password: string, fullName: string, role: string) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, role },
    },
  })
  if (error) throw error
  return data
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signOut() {
  await supabase.auth.signOut()
}

export async function getProfile(userId: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()           // ← safe: returns null instead of throwing if no row
  if (error) throw error
  return data               // null if no profile yet
}

export async function createProfile(
  userId: string,
  email: string,
  fullName: string,
  role: string,
) {
  const { data, error } = await supabase
    .from('profiles')
    .upsert({
      id:          userId,
      email,
      full_name:   fullName,
      role,
      is_approved: false,    // admin must approve
    }, { onConflict: 'id' })
    .select()
    .maybeSingle()
  if (error) throw error
  return data
}
