import { unwrap, currentUserId } from './helpers.js'
import { friendlyError } from '../errors.js'

export function createSupabaseQuotationApi(supabase) {
  return {
    async submitQuotation({ items, notes = '' }) {
      const payload = items.map((i) => ({
        product_id: i.product_id,
        quantity: Number(i.quantity),
      }))
      const data = unwrap(
        await supabase.rpc('create_quotation', { p_items: payload, p_notes: notes }),
      )
      return data
    },

    async listMyQuotations() {
      const userId = await currentUserId(supabase)
      return unwrap(
        await supabase
          .from('quotations')
          .select('*, quotation_items (*)')
          .eq('customer_id', userId)
          .order('created_at', { ascending: false }),
      )
    },

    async getQuotation(id) {
      const data = unwrap(
        await supabase
          .from('quotations')
          .select('*, quotation_items (*)')
          .eq('id', id)
          .maybeSingle(),
      )
      if (!data) throw new Error('Quotation not found or you do not have permission to view it.')
      return data
    },

    async cancelQuotation(id) {
      const { data, error } = await supabase.rpc('cancel_quotation', { p_id: id })
      if (error) throw new Error(friendlyError(error.message))
      return data
    },
  }
}
