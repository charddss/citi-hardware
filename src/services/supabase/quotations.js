import { unwrap, currentUserId } from './helpers.js'
import { friendlyError } from '../errors.js'

// Both backends expose a consistent shape: rows carry an `items` array whose
// entries include product_name / product_unit / product_image.
function mapQuotation(row) {
  if (!row) return null
  const { quotation_items, ...rest } = row
  return {
    ...rest,
    items: (quotation_items || []).map((item) => ({
      ...item,
      product_name: item.products?.name || 'Product',
      product_unit: item.products?.unit || '',
      product_image: item.products?.image_url || '',
    })),
  }
}

const QUOTATION_SELECT = '*, quotation_items (*, products (name, unit, image_url))'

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
      const rows = unwrap(
        await supabase
          .from('quotations')
          .select(QUOTATION_SELECT)
          .eq('customer_id', userId)
          .order('created_at', { ascending: false }),
      )
      return rows.map(mapQuotation)
    },

    async getQuotation(id) {
      const data = unwrap(
        await supabase
          .from('quotations')
          .select(QUOTATION_SELECT)
          .eq('id', id)
          .maybeSingle(),
      )
      if (!data) throw new Error('Quotation not found or you do not have permission to view it.')
      return mapQuotation(data)
    },

    async cancelQuotation(id) {
      const { data, error } = await supabase.rpc('cancel_quotation', { p_id: id })
      if (error) throw new Error(friendlyError(error.message))
      return data
    },
  }
}
