import { getSupabaseClient } from '../lib/supabase.js'
import { createDemoAuthApi } from './demo/auth.js'
import { createSupabaseAuthApi } from './supabase/auth.js'

export function getAuthApi() {
  const supabase = getSupabaseClient()
  if (!supabase) return createDemoAuthApi()
  return createSupabaseAuthApi(supabase)
}
