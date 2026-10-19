export function friendlyError(error) {
  const msg =
    typeof error === 'string'
      ? error
      : error?.message || error?.error_description || 'Something went wrong. Please try again.'
  const map = [
    ['Failed to fetch', 'Cannot reach the server. Check your connection and try again.'],
    ['invalid input syntax', 'One of the values you entered is not valid.'],
    ['row-level security', 'You do not have permission to perform this action.'],
    ['duplicate key', 'This record already exists.'],
  ]
  for (const [needle, friendly] of map) {
    if (msg.toLowerCase().includes(needle.toLowerCase())) return friendly
  }
  return msg
}

export function errorMessage(error) {
  return friendlyError(error)
}
