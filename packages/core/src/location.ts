import { UnibridgeError } from './errors'
import type { Location } from './types'

/** Validates and normalises raw host coordinates into a universal `Location`. */
export function toLocation(lat: unknown, lng: unknown, accuracy: unknown, source: string): Location {
  if (typeof lat !== 'number' || !Number.isFinite(lat) || typeof lng !== 'number' || !Number.isFinite(lng)) {
    throw new UnibridgeError('request_failed', `${source} returned invalid coordinates`)
  }
  const location: Location = { lat, lng }
  if (typeof accuracy === 'number' && Number.isFinite(accuracy) && accuracy >= 0) {
    location.accuracy = accuracy
  }
  return location
}
