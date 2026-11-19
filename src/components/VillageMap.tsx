
import { useEffect, useMemo, useState } from 'react'
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import './VillageMap.css'

export type VillageMapRecord = {
  id: string
  ownerName: string
  surveyNumber: string
  village: string
  district: string
  status: string
}

type VillageLocation = {
  key: string
  village: string
  district: string
  latitude: number
  longitude: number
  records: VillageMapRecord[]
}

// Approximate demonstration coordinates only.
// These do not represent surveyed property boundaries.
const DEMO_LOCATIONS: Record<
  string,
  { latitude: number; longitude: number }
> = {
  'pavagada, tumakuru': {
    latitude: 14.1,
    longitude: 77.27,
  },
  'pavagada, tumkur': {
    latitude: 14.1,
    longitude: 77.27,
  },
  'dommathamari, tumakuru': {
    latitude: 14.05,
    longitude: 77.3,
  },
  'ಪಾವಗಡ, ತುಮಕೂರು': {
    latitude: 14.1,
    longitude: 77.27,
  },
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFC')
    .trim()
    .toLocaleLowerCase()
    .replace(/\s+/g, ' ')
}

function getLocationKey(village: string, district: string): string {
  return `${normalizeText(village)}, ${normalizeText(district)}`
}

function createMarkerIcon(count: number) {
  return L.divIcon({
    className: 'village-map-marker-wrapper',
    html: `<div class="village-map-marker"><span>${count}</span></div>`,
    iconSize: [42, 42],
    iconAnchor: [21, 21],
    popupAnchor: [0, -19],
  })
}

function FitMapToMarkers({
  locations,
}: {
  locations: VillageLocation[]
}) {
  const map = useMap()

  useEffect(() => {
    if (locations.length === 0) return

    if (locations.length === 1) {
      map.setView(
        [locations[0].latitude, locations[0].longitude],
        11,
        { animate: true }
      )
      return
    }

    const bounds = L.latLngBounds(
      locations.map(
        (location) =>
          [location.latitude, location.longitude] as [
            number,
            number,
          ]
      )
    )

    map.fitBounds(bounds, {
      padding: [45, 45],
      maxZoom: 12,
      animate: true,
    })
  }, [map, locations])

  return null
}

type VillageMapProps = {
  records: VillageMapRecord[]
}

export default function VillageMap({ records }: VillageMapProps) {
  const [search, setSearch] = useState('')

  const locations = useMemo(() => {
    const grouped = new Map<string, VillageLocation>()

    console.log('[LandLens map] Total records received:', records.length)

    for (const record of records) {
      const village = normalizeText(record.village)
      const district = normalizeText(record.district)

      // Diagnostic output: inspect these values in the browser Console.
      console.log(
        '[LandLens map] MAP RECORD:',
        JSON.stringify(record.village),
        '| DISTRICT:',
        JSON.stringify(record.district)
      )

      if (
        !village ||
        !district ||
        village === 'not detected' ||
        district === 'not detected'
      ) {
        console.warn(
          '[LandLens map] Skipping record because village or district is missing:',
          record
        )
        continue
      }

      const key = getLocationKey(village, district)
      const coordinates = DEMO_LOCATIONS[key]

      console.log(
        '[LandLens map] Normalized key:',
        JSON.stringify(key),
        '| Coordinates found:',
        Boolean(coordinates)
      )

      // Do not invent coordinates for unknown locations.
      if (!coordinates) {
        console.warn(
          '[LandLens map] No configured coordinates for:',
          key
        )
        continue
      }

      const existing = grouped.get(key)

      if (existing) {
        existing.records.push(record)
      } else {
        grouped.set(key, {
          key,
          village,
          district,
          latitude: coordinates.latitude,
          longitude: coordinates.longitude,
          records: [record],
        })
      }
    }

    const result = Array.from(grouped.values())

    console.log(
      '[LandLens map] Mapped villages:',
      result.length,
      '| Mapped records:',
      result.reduce(
        (total, location) => total + location.records.length,
        0
      )
    )

    return result
  }, [records])

  const filteredLocations = useMemo(() => {
    const query = normalizeText(search)

    if (!query) return locations

    return locations
      .map((location) => {
        const locationMatches = normalizeText(
          `${location.village} ${location.district}`
        ).includes(query)

        if (locationMatches) return location

        const matchingRecords = location.records.filter((record) =>
          [
            record.ownerName,
            record.surveyNumber,
            record.status,
          ].some((value) => normalizeText(value).includes(query))
        )

        if (matchingRecords.length === 0) return null

        return {
          ...location,
          records: matchingRecords,
        }
      })
      .filter(
        (location): location is VillageLocation => location !== null
      )
  }, [locations, search])

  const mappedRecordCount = locations.reduce(
    (total, location) => total + location.records.length,
    0
  )

  const verifiedRecordCount = locations.reduce(
    (total, location) =>
      total +
      location.records.filter(
        (record) => normalizeText(record.status) === 'verified'
      ).length,
    0
  )

  const defaultCenter: [number, number] = [14.1, 77.27]

  return (
    <section className="village-map-section">
      <div className="village-map-heading">
        <div>
          <span className="village-map-eyebrow">
            GEOGRAPHIC OVERVIEW
          </span>
          <h2>Village Map</h2>
          <p>
            Explore mapped villages and their associated land records.
          </p>
        </div>

        <span className="village-map-count">
          {locations.length} mapped village
          {locations.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="village-map-stats">
        <div className="village-map-stat">
          <span className="village-map-stat-icon">⌖</span>
          <div>
            <strong>{locations.length}</strong>
            <span>Mapped villages</span>
          </div>
        </div>

        <div className="village-map-stat">
          <span className="village-map-stat-icon">▤</span>
          <div>
            <strong>{mappedRecordCount}</strong>
            <span>Mapped records</span>
          </div>
        </div>

        <div className="village-map-stat">
          <span className="village-map-stat-icon">✓</span>
          <div>
            <strong>{verifiedRecordCount}</strong>
            <span>Verified mapped records</span>
          </div>
        </div>
      </div>

      <div className="village-map-toolbar">
        <label className="village-map-search">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search village, owner or survey number..."
            aria-label="Search mapped villages and records"
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear map search"
            >
              Clear
            </button>
          )}
        </label>

        <span className="village-map-result-count">
          {filteredLocations.length} result
          {filteredLocations.length === 1 ? '' : 's'}
        </span>
      </div>

      {locations.length === 0 ? (
        <div className="village-map-empty">
          <h3>No mapped villages yet</h3>
          <p>
            Demonstration coordinates are configured for Pavagada
            and Dommathamari in the supported name formats. Check
            the browser Console for the exact village and district
            values if a record is not mapped.
          </p>
        </div>
      ) : filteredLocations.length === 0 ? (
        <div className="village-map-empty">
          <h3>No matching records</h3>
          <p>
            Try another village name, owner name or survey number.
          </p>
          <button
            type="button"
            className="village-map-clear-button"
            onClick={() => setSearch('')}
          >
            Clear search
          </button>
        </div>
      ) : (
        <MapContainer
          center={[
            filteredLocations[0]?.latitude ?? defaultCenter[0],
            filteredLocations[0]?.longitude ?? defaultCenter[1],
          ]}
          zoom={10}
          scrollWheelZoom
          className="village-map"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <FitMapToMarkers locations={filteredLocations} />

          {filteredLocations.map((location) => (
            <Marker
              key={location.key}
              position={[location.latitude, location.longitude]}
              icon={createMarkerIcon(location.records.length)}
            >
              <Popup>
                <div className="village-map-popup">
                  <span className="village-map-popup-label">
                    VILLAGE DETAILS
                  </span>

                  <h3>{location.village}</h3>
                  <p>{location.district}</p>

                  <div className="village-map-popup-summary">
                    <strong>{location.records.length}</strong>
                    <span>
                      Land record
                      {location.records.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <ul>
                    {location.records.map((record) => (
                      <li key={record.id}>
                        <strong>
                          {record.ownerName || 'Owner not detected'}
                        </strong>

                        <div>
                          Survey: {record.surveyNumber || 'Not detected'}
                        </div>

                        <span
                          className={`village-map-status ${
                            normalizeText(record.status) === 'verified'
                              ? 'village-map-status-verified'
                              : 'village-map-status-review'
                          }`}
                        >
                          {record.status || 'Unknown status'}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <small>
                    Approximate village location only—not an individual
                    land boundary.
                  </small>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      )}

      <p className="village-map-disclaimer">
        <span aria-hidden="true">ⓘ</span>
        Map pins show approximate village locations. They do not
        identify individual plots, ownership boundaries, or legally
        surveyed land.
      </p>
    </section>
  )
}
