import { AlertTriangle } from 'lucide-react'
import { isSupabaseConfigured } from '../../lib/config.js'

export function DemoBanner() {
  if (isSupabaseConfigured) return null
  return (
    <div className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-2 text-center text-xs font-medium text-amber-900">
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span>
        DEMO MODE - not connected to Supabase. Data is stored in this browser only. Add keys to
        .env to connect (see README).
      </span>
    </div>
  )
}
