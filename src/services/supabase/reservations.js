import { unwrap, currentUserId } from './helpers.js'
import { friendlyError } from '../errors.js'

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
      return unwrap(
        await supabase
          .from('reservations')
          .select('*, reservation_items (*)')
          .eq('customer_id', userId)
          .order('created_at', { ascending: false }),
      )
    },

    async getReservation(id) {
      await this.expireReservations()
      const data = unwrap(
        await supabase
          .from('reservations')
          .select('*, reservation_items (*)')
          .eq('id', id)
          .maybeSingle(),
      )
      if (!data) throw new Error('Reservation not found or you do not have permission to view it.')
      return data
    },

    async cancelReservation(id, reason = '') {
      return rpc('cancel_reservation', { p_id: id, p_reason: reason })
    },
  }
}
