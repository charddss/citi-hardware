import { friendlyError } from '../errors.js'

export function unwrap(result, fallback = 'Database request failed.') {
  if (result.error) throw new Error(friendlyError(result.error.message || fallback))
  return result.data
}

export async function currentUserId(supabase) {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data?.user) throw new Error('You must be signed in.')
  return data.user.id
}
