import { unwrap, currentUserId } from './helpers.js'
import { friendlyError } from '../errors.js'

// Both backends expose a consistent shape: rows carry an `items` array whose
// entries include product_name / product_unit / product_image.
function mapReservation(row) {
  if (!row) return null
  const { reservation_items, ...rest } = row
  return {
    ...rest,
    items: (reservation_items || []).map((item) => ({
      ...item,
      product_name:
        item.products?.name || item.product_name_snapshot || 'Product',
      product_unit: item.products?.unit || '',
      product_image: item.products?.image_url || '',
    })),
  }
}

const RESERVATION_SELECT = '*, reservation_items (*, products (name, unit, image_url))'

export function createSupabaseReservationApi(supabase) {
  async function rpc(name, args) {
    const { data, error } = await supabase.rpc(name, args)
    if (error) throw new Error(friendlyError(error.message))
    return data
  }

  return {
    async expireReservations() {
      try {
        return await rpc('expire_reservations', {})
      } catch {
        return 0
      }
    },

    async submitReservation({ items, notes = '' }) {
      const payload = items.map((i) => ({
        product_id: i.product_id,
        quantity: Number(i.quantity),
      }))
      return rpc('submit_reservation', { p_items: payload, p_notes: notes })
    },

    async listMyReservations() {
      await this.expireReservations()
      const userId = await currentUserId(supabase)
      const rows = unwrap(
        await supabase
          .from('reservations')
          .select(RESERVATION_SELECT)
          .eq('customer_id', userId)
          .order('created_at', { ascending: false }),
      )
      return rows.map(mapReservation)
    },

    async getReservation(id) {
      await this.expireReservations()
      const data = unwrap(
        await supabase
          .from('reservations')
          .select(RESERVATION_SELECT)
          .eq('id', id)
          .maybeSingle(),
      )
      if (!data) throw new Error('Reservation not found or you do not have permission to view it.')
      return mapReservation(data)
    },

    async cancelReservation(id, reason = '') {
      return rpc('cancel_reservation', { p_id: id, p_reason: reason })
    },
  }
}
