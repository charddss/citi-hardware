import { ExternalLink, MapPin, Phone, Clock, Navigation } from 'lucide-react'
import { APIProvider, Map, Marker } from '@vis.gl/react-google-maps'
import { useSettings } from '../../hooks/useCatalog.js'
import { Button } from '../../components/ui/Button.jsx'
import { PageLoading } from '../../components/ui/States.jsx'
import { isMapsConfigured } from '../../lib/config.js'

function hasCoords(lat, lng) {
  const latitude = Number(lat)
  const longitude = Number(lng)
  return (
    String(lat || '').trim() !== '' &&
    String(lng || '').trim() !== '' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  )
}

export default function StoreLocationPage() {
  const { data: settings, isLoading } = useSettings()

  if (isLoading) return <PageLoading label="Loading store information..." />

  const name = settings?.store_name || 'CitiHardware Iligan - Tibanga'
  const address = settings?.store_address || ''
  const phone = settings?.store_phone || ''
  const hours = settings?.store_hours || ''
  const coordsAvailable = hasCoords(settings?.store_latitude, settings?.store_longitude)
  const position = coordsAvailable
    ? { lat: Number(settings.store_latitude), lng: Number(settings.store_longitude) }
    : null

  const directionsUrl = position
    ? `https://www.google.com/maps/dir/?api=1&destination=${position.lat},${position.lng}`
    : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address || name)}`

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Visit Our Store</h1>
        <p className="mt-1 text-sm text-ink-600">
          Pick up reservations and quotations in person at our Tibanga branch.
        </p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="overflow-hidden rounded-xl border border-ink-200 bg-white">
          {isMapsConfigured && position ? (
            <APIProvider apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY}>
              <Map
                style={{ width: '100%', height: '420px' }}
                defaultCenter={position}
                defaultZoom={16}
                mapId="citihardware-map"
                disableDefaultUI={false}
              >
                <Marker position={position} title={name} />
              </Map>
            </APIProvider>
          ) : (
            <div className="flex h-80 flex-col items-center justify-center gap-3 bg-gradient-to-br from-ink-100 to-ink-200 p-6 text-center sm:h-[420px]">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-primary-700 shadow-sm">
                <MapPin className="h-7 w-7" />
              </span>
              <div>
                <p className="font-semibold text-ink-800">{name}</p>
                <p className="mt-1 max-w-md text-sm text-ink-600">
                  {address || 'Poblacion, Tibanga, Iligan City, Philippines'}
                </p>
              </div>
              <p className="max-w-md rounded-lg bg-white/80 px-3 py-2 text-xs text-ink-500">
                {isMapsConfigured
                  ? 'Map preview unavailable - store coordinates are not set yet (admin can add them in Settings).'
                  : 'Interactive map disabled - add VITE_GOOGLE_MAPS_API_KEY to .env to enable it.'}
              </p>
              <a href={directionsUrl} target="_blank" rel="noreferrer">
                <Button type="button" variant="outline" size="sm">
                  <Navigation className="h-4 w-4" /> Get directions
                </Button>
              </a>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-xl border border-ink-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-ink-900">{name}</h2>
            <ul className="mt-3 space-y-3 text-sm text-ink-700">
              <li className="flex gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary-700" />
                <span>{address || 'Poblacion, Tibanga, Iligan City, Philippines'}</span>
              </li>
              <li className="flex gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-primary-700" />
                <span>{phone || 'Contact number to be confirmed'}</span>
              </li>
              <li className="flex gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary-700" />
                <span>{hours || 'Mon-Sat 8:00 AM - 6:00 PM'}</span>
              </li>
            </ul>

            <a href={directionsUrl} target="_blank" rel="noreferrer" className="mt-4 block">
              <Button type="button" className="w-full">
                <Navigation className="h-4 w-4" /> Get directions
              </Button>
            </a>
            <a
              href="https://www.google.com/maps"
              target="_blank"
              rel="noreferrer"
              className="mt-2 flex items-center justify-center gap-1.5 text-xs font-medium text-ink-500 hover:text-primary-700"
            >
              Open in Google Maps <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="rounded-xl border border-primary-100 bg-primary-50 p-5 text-sm text-ink-800">
            <h2 className="font-semibold text-primary-800">Pickup reminders</h2>
            <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-ink-700">
              <li>Bring a valid ID and your reservation number.</li>
              <li>Pick up before your hold expires (see My Reservations).</li>
              <li>Pay at the counter - no online payment required.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  )
}
