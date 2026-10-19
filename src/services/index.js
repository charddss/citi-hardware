import { getSupabaseClient } from '../lib/supabase.js'
import { createDemoAuthApi } from './demo/auth.js'
import { createDemoCatalogApi } from './demo/catalog.js'
import { createDemoQuotationApi } from './demo/quotations.js'
import { createDemoReservationApi } from './demo/reservations.js'
import { createDemoAdminApi } from './demo/admin.js'
import { createSupabaseAuthApi } from './supabase/auth.js'
import { createSupabaseCatalogApi } from './supabase/catalog.js'
import { createSupabaseQuotationApi } from './supabase/quotations.js'
import { createSupabaseReservationApi } from './supabase/reservations.js'
import { createSupabaseAdminApi } from './supabase/admin.js'

// All API surfaces are identical between demo mode and Supabase mode, so the
// rest of the app never needs to know which backend is active.

export function getAuthApi() {
  const supabase = getSupabaseClient()
  if (!supabase) return createDemoAuthApi()
  return createSupabaseAuthApi(supabase)
}

export function getCatalogApi() {
  const supabase = getSupabaseClient()
  return supabase ? createSupabaseCatalogApi(supabase) : createDemoCatalogApi()
}

export function getQuotationApi() {
  const supabase = getSupabaseClient()
  return supabase ? createSupabaseQuotationApi(supabase) : createDemoQuotationApi()
}

export function getReservationApi() {
  const supabase = getSupabaseClient()
  return supabase ? createSupabaseReservationApi(supabase) : createDemoReservationApi()
}

export function getAdminApi() {
  const supabase = getSupabaseClient()
  return supabase ? createSupabaseAdminApi(supabase) : createDemoAdminApi()
}
