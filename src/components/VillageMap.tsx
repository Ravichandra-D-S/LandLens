import { useEffect, useMemo, useState } from 'react'
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import L from 'leaflet'
import {
  AlertCircle,
  FilterX,
  LocateFixed,
  Map as MapIcon,
  MapPinOff,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import 'leaflet/dist/leaflet.css'
import { useTheme } from '../hooks/useTheme'
import type {
  EditableFields,
  LandRecord,
  RecordStatus,
} from '../types/landRecord'
import {
  type GisFilterState,
  type MapCluster,
  DEFAULT_GIS_FILTERS,
  classifyCoordinates,
  clusterGeoRecords,
  computeGeospatialQuality,
  countActiveGisFilters,
  filterGisRecords,
} from '../utils/geospatial'
import { extractUniqueValues } from '../utils/recordsFilter'
import GeospatialQualityPanel from './gis/GeospatialQualityPanel'
import GisRecordPanel from './gis/GisRecordPanel'
import RecordDetailDrawer from './records/RecordDetailDrawer'
import Button from './ui/Button'
import EmptyState from './ui/EmptyState'
import { Skeleton } from './ui/Skeleton'
import StatusBadge from './ui/StatusBadge'
import './VillageMap.css'

type BasemapMode = 'theme' | 'osm'

function getStatusPinClass(status: RecordStatus): string {
  if (status === 'Verified') return 'is-verified'
  if (status === 'Processing') return 'is-processing'
  return 'is-review'
}

function createRecordMarkerIcon(status: RecordStatus, selected: boolean) {
  const statusClass = getStatusPinClass(status)
  const selectedClass = selected ? 'is-selected' : ''
  return L.divIcon({
    className: 'gis-marker-wrapper',
    html: `<div class="gis-pin ${statusClass} ${selectedClass}"><span class="gis-pin-dot"></span></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  })
}

function createClusterMarkerIcon(cluster: MapCluster, selected: boolean) {
  const dominantClass =
    cluster.verifiedCount === cluster.records.length
      ? 'is-verified'
      : cluster.needsReviewCount >= cluster.processingCount
        ? 'is-review'
        : 'is-processing'
  const selectedClass = selected ? 'is-selected' : ''

  return L.divIcon({
    className: 'gis-marker-wrapper',
    html: `<div class="gis-cluster-pin ${dominantClass} ${selectedClass}"><span>${cluster.records.length}</span></div>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
    popupAnchor: [0, -18],
  })
}

function MapEventsBridge({
  onZoomChange,
}: {
  onZoomChange: (zoom: number) => void
}) {
  const map = useMapEvents({
    zoomend: () => {
      onZoomChange(map.getZoom())
    },
  })

  return null
}

function MapViewportController({
  geotaggedRecords,
  fitTrigger,
  clusterToZoom,
}: {
  geotaggedRecords: LandRecord[]
  fitTrigger: number
  clusterToZoom: { id: string; records: LandRecord[] } | null
}) {
  const map = useMap()

  useEffect(() => {
    if (!clusterToZoom || clusterToZoom.records.length === 0) return

    const bounds = L.latLngBounds(
      clusterToZoom.records.map(
        (rec) => [rec.latitude as number, rec.longitude as number] as [number, number]
      )
    )

    map.fitBounds(bounds, {
      padding: [56, 56],
      maxZoom: 16,
      animate: true,
    })
  }, [map, clusterToZoom])

  useEffect(() => {
    if (geotaggedRecords.length === 0) return

    if (geotaggedRecords.length === 1) {
      map.setView(
        [
          geotaggedRecords[0].latitude as number,
          geotaggedRecords[0].longitude as number,
        ],
        13,
        { animate: true }
      )
      return
    }

    const bounds = L.latLngBounds(
      geotaggedRecords.map(
        (rec) =>
          [rec.latitude as number, rec.longitude as number] as [number, number]
      )
    )

    map.fitBounds(bounds, {
      padding: [48, 48],
      maxZoom: 14,
      animate: true,
    })
  }, [map, geotaggedRecords, fitTrigger])

  return null
}

type VillageMapProps = {
  records: LandRecord[]
  loading?: boolean
  error?: string
  onRetryLoad?: () => void
  onSaveRecord: (
    id: string,
    status: RecordStatus,
    fields: EditableFields
  ) => Promise<void>
  onOpenInVerificationCenter: (record: LandRecord) => void
}

export default function VillageMap({
  records,
  loading = false,
  error = '',
  onRetryLoad,
  onSaveRecord,
  onOpenInVerificationCenter,
}: VillageMapProps) {
  const { isDark } = useTheme()
  const [filters, setFilters] = useState<GisFilterState>(DEFAULT_GIS_FILTERS)
  const [showFilters, setShowFilters] = useState(true)
  const [basemap, setBasemap] = useState<BasemapMode>('theme')
  const [mapZoom, setMapZoom] = useState(10)
  const [fitTrigger, setFitTrigger] = useState(0)
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null)
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null)
  const [clusterToZoom, setClusterToZoom] = useState<{
    id: string
    records: LandRecord[]
  } | null>(null)

  const [drawerRecordId, setDrawerRecordId] = useState<string | null>(null)
  const [drawerEditMode, setDrawerEditMode] = useState(false)

  // Filter options synchronized from real dataset
  const districts = useMemo(
    () => extractUniqueValues(records, (r) => r.district),
    [records]
  )

  const taluks = useMemo(() => {
    const scope =
      filters.district !== 'All'
        ? records.filter(
            (r) => r.district.trim().toLowerCase() === filters.district.toLowerCase()
          )
        : records
    return extractUniqueValues(scope, (r) => r.taluk)
  }, [records, filters.district])

  const hoblis = useMemo(() => {
    const scope = records.filter((r) => {
      if (
        filters.district !== 'All' &&
        r.district.trim().toLowerCase() !== filters.district.toLowerCase()
      ) {
        return false
      }
      if (
        filters.taluk !== 'All' &&
        r.taluk.trim().toLowerCase() !== filters.taluk.toLowerCase()
      ) {
        return false
      }
      return true
    })
    return extractUniqueValues(scope, (r) => r.hobli)
  }, [records, filters.district, filters.taluk])

  const villages = useMemo(() => {
    const scope = records.filter((r) => {
      if (
        filters.district !== 'All' &&
        r.district.trim().toLowerCase() !== filters.district.toLowerCase()
      ) {
        return false
      }
      if (
        filters.taluk !== 'All' &&
        r.taluk.trim().toLowerCase() !== filters.taluk.toLowerCase()
      ) {
        return false
      }
      if (
        filters.hobli !== 'All' &&
        r.hobli.trim().toLowerCase() !== filters.hobli.toLowerCase()
      ) {
        return false
      }
      return true
    })
    return extractUniqueValues(scope, (r) => r.village)
  }, [records, filters.district, filters.taluk, filters.hobli])

  const documentTypes = useMemo(
    () => extractUniqueValues(records, (r) => r.documentType),
    [records]
  )

  const hasUnspecifiedDocType = useMemo(
    () => records.some((r) => r.documentType.trim() === ''),
    [records]
  )

  const filteredRecords = useMemo(
    () => filterGisRecords(records, filters),
    [records, filters]
  )

  const geotaggedRecords = useMemo(
    () =>
      filteredRecords.filter(
        (rec) =>
          classifyCoordinates(rec.latitude, rec.longitude) === 'geotagged'
      ),
    [filteredRecords]
  )

  const clusters = useMemo(
    () => clusterGeoRecords(filteredRecords, mapZoom),
    [filteredRecords, mapZoom]
  )

  const quality = useMemo(
    () => computeGeospatialQuality(filteredRecords),
    [filteredRecords]
  )

  const selectedRecord = useMemo(
    () =>
      selectedRecordId
        ? filteredRecords.find((r) => r.id === selectedRecordId) || null
        : null,
    [filteredRecords, selectedRecordId]
  )

  const selectedCluster = useMemo(
    () =>
      selectedClusterId
        ? clusters.find((c) => c.id === selectedClusterId) || null
        : null,
    [clusters, selectedClusterId]
  )

  const drawerRecord = useMemo(
    () =>
      drawerRecordId
        ? records.find((r) => r.id === drawerRecordId) || null
        : null,
    [records, drawerRecordId]
  )

  const activeFilterCount = countActiveGisFilters(filters)

  const updateFilter = <K extends keyof GisFilterState>(
    key: K,
    value: GisFilterState[K]
  ) => {
    setSelectedRecordId(null)
    setSelectedClusterId(null)

    if (key === 'district') {
      setFilters((prev) => ({
        ...prev,
        district: value as string,
        taluk: 'All',
        hobli: 'All',
        village: 'All',
      }))
      return
    }
    if (key === 'taluk') {
      setFilters((prev) => ({
        ...prev,
        taluk: value as string,
        hobli: 'All',
        village: 'All',
      }))
      return
    }
    if (key === 'hobli') {
      setFilters((prev) => ({
        ...prev,
        hobli: value as string,
        village: 'All',
      }))
      return
    }

    setFilters((prev) => ({ ...prev, [key]: value }))
  }

  const resetFilters = () => {
    setFilters(DEFAULT_GIS_FILTERS)
    setSelectedRecordId(null)
    setSelectedClusterId(null)
  }

  
  const tileUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'

  const tileAttribution =
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

  const defaultCenter: [number, number] = [14.1, 77.27]

  const openDrawer = (record: LandRecord, editMode = false) => {
    setDrawerRecordId(record.id)
    setDrawerEditMode(editMode)
  }

  if (loading) {
    return (
      <div className="gis-page">
        <div className="ll-card" style={{ padding: '20px' }}>
          <Skeleton width="220px" height="22px" />
          <div style={{ marginTop: '12px' }}>
            <Skeleton width="100%" height="440px" />
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="gis-page">
        <EmptyState
          icon={<AlertCircle size={24} />}
          title="Unable to load GIS map data"
          description={error}
          action={
            onRetryLoad ? (
              <Button variant="secondary" onClick={onRetryLoad}>
                <RefreshCw size={15} />
                Retry
              </Button>
            ) : undefined
          }
        />
      </div>
    )
  }

  return (
    <div className="gis-page">
      {/* Header */}
      <div className="gis-header">
        <div>
          <span className="page-label">GEOSPATIAL INTELLIGENCE</span>
          <h1>GIS &amp; Land Record Map</h1>
          <p>
            Visualize land records with valid coordinates, filter by
            administrative hierarchy, and locate unmapped records.
          </p>
        </div>

        <div className="gis-header-actions">
          <div className="gis-basemap-toggle" role="group" aria-label="Map style">
            <button
              type="button"
              className={basemap === 'theme' ? 'is-active' : ''}
              onClick={() => setBasemap('theme')}
            >
              {isDark ? 'Dark Canvas' : 'Light Canvas'}
            </button>
            <button
              type="button"
              className={basemap === 'osm' ? 'is-active' : ''}
              onClick={() => setBasemap('osm')}
            >
              OSM Streets
            </button>
          </div>

          {geotaggedRecords.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setFitTrigger((k) => k + 1)}
            >
              <LocateFixed size={14} />
              Fit All Pins
            </Button>
          )}
        </div>
      </div>

      {/* Synchronized Search & Filter Bar */}
      <section className="ll-card gis-filter-card">
        <div className="gis-toolbar">
          <div className="gis-search-box">
            <Search size={16} />
            <input
              type="search"
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
              placeholder="Search owner name, survey number, record code, village, district..."
              aria-label="Search GIS land records"
            />
          </div>

          <div className="gis-toolbar-right">
            <span className="gis-match-count ll-tabular">
              {geotaggedRecords.length} plotted · {filteredRecords.length}{' '}
              matching
            </span>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowFilters((prev) => !prev)}
            >
              <SlidersHorizontal size={14} />
              Filters
              {activeFilterCount > 0 && (
                <span className="gis-filter-badge">{activeFilterCount}</span>
              )}
            </Button>

            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                <FilterX size={14} />
                Clear
              </Button>
            )}
          </div>
        </div>

        {showFilters && (
          <div className="gis-filters-grid">
            <div className="gis-filter-field">
              <label htmlFor="gis-district">District</label>
              <select
                id="gis-district"
                className="ll-select"
                value={filters.district}
                onChange={(e) => updateFilter('district', e.target.value)}
              >
                <option value="All">All Districts</option>
                {districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="gis-filter-field">
              <label htmlFor="gis-taluk">Taluk</label>
              <select
                id="gis-taluk"
                className="ll-select"
                value={filters.taluk}
                onChange={(e) => updateFilter('taluk', e.target.value)}
              >
                <option value="All">All Taluks</option>
                {taluks.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="gis-filter-field">
              <label htmlFor="gis-hobli">Hobli</label>
              <select
                id="gis-hobli"
                className="ll-select"
                value={filters.hobli}
                onChange={(e) => updateFilter('hobli', e.target.value)}
              >
                <option value="All">All Hoblis</option>
                {hoblis.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            <div className="gis-filter-field">
              <label htmlFor="gis-village">Village</label>
              <select
                id="gis-village"
                className="ll-select"
                value={filters.village}
                onChange={(e) => updateFilter('village', e.target.value)}
              >
                <option value="All">All Villages</option>
                {villages.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div className="gis-filter-field">
              <label htmlFor="gis-status">Verification Status</label>
              <select
                id="gis-status"
                className="ll-select"
                value={filters.status}
                onChange={(e) =>
                  updateFilter(
                    'status',
                    e.target.value as GisFilterState['status']
                  )
                }
              >
                <option value="All">All Statuses</option>
                <option value="Verified">Verified</option>
                <option value="Needs Review">Needs Review</option>
                <option value="Processing">Processing</option>
              </select>
            </div>

            <div className="gis-filter-field">
              <label htmlFor="gis-doctype">Document Type</label>
              <select
                id="gis-doctype"
                className="ll-select"
                value={filters.documentType}
                onChange={(e) => updateFilter('documentType', e.target.value)}
              >
                <option value="All">All Document Types</option>
                {documentTypes.map((dt) => (
                  <option key={dt} value={dt}>
                    {dt}
                  </option>
                ))}
                {hasUnspecifiedDocType && (
                  <option value="__unspecified__">Unspecified</option>
                )}
              </select>
            </div>
          </div>
        )}
      </section>

      {/* Main Split Workspace: Interactive Map + Selected Record GIS Panel */}
      <div className="gis-workspace-grid">
        <section className="ll-card gis-map-card">
          {records.length === 0 ? (
            <div style={{ padding: '24px' }}>
              <EmptyState
                icon={<MapIcon size={24} />}
                title="No land records in repository"
                description="Upload and save land records first. Records with valid latitude and longitude will appear on this interactive GIS map."
              />
            </div>
          ) : filteredRecords.length === 0 ? (
            <div style={{ padding: '24px' }}>
              <EmptyState
                icon={<Search size={24} />}
                title="No records match active GIS filters"
                description="Adjust your search query or reset filters to inspect records."
                action={
                  <Button variant="secondary" onClick={resetFilters}>
                    Clear Filters
                  </Button>
                }
              />
            </div>
          ) : geotaggedRecords.length === 0 ? (
            <div style={{ padding: '24px' }}>
              <EmptyState
                icon={<MapPinOff size={24} />}
                title="No geo-tagged records in current view"
                description={`${filteredRecords.length} matching record${
                  filteredRecords.length === 1 ? ' has' : 's have'
                } no valid coordinates yet. LandLens never invents parcel locations—add real coordinates in the Geospatial Quality panel below to plot them.`}
              />
            </div>
          ) : (
            <>
              <div className="gis-map-frame">
                <MapContainer
                  center={[
                    geotaggedRecords[0]?.latitude ?? defaultCenter[0],
                    geotaggedRecords[0]?.longitude ?? defaultCenter[1],
                  ]}
                  zoom={10}
                  scrollWheelZoom
                  className="gis-leaflet-map"
                >
                  <TileLayer attribution={tileAttribution} url={tileUrl} />
                  <MapEventsBridge onZoomChange={setMapZoom} />
                  <MapViewportController
                    geotaggedRecords={geotaggedRecords}
                    fitTrigger={fitTrigger}
                    clusterToZoom={clusterToZoom}
                  />

                  {clusters.map((cluster) => {
                    if (cluster.records.length === 1) {
                      const rec = cluster.records[0]
                      const isSelected = selectedRecord?.id === rec.id
                      return (
                        <Marker
                          key={rec.id}
                          position={[
                            rec.latitude as number,
                            rec.longitude as number,
                          ]}
                          icon={createRecordMarkerIcon(rec.status, isSelected)}
                          eventHandlers={{
                            click: () => {
                              setSelectedClusterId(null)
                              setSelectedRecordId(rec.id)
                            },
                          }}
                        >
                          <Popup>
                            <div className="gis-popup">
                              <span className="gis-popup-code ll-mono">
                                {rec.recordCode}
                              </span>
                              <strong>{rec.ownerName}</strong>
                              <div>
                                Survey{' '}
                                <span className="ll-mono">{rec.surveyNumber}</span>
                              </div>
                              <div>
                                {rec.village}, {rec.district}
                              </div>
                              <div className="gis-popup-status">
                                <StatusBadge status={rec.status} size="sm" />
                              </div>
                              <div className="gis-popup-coords ll-mono">
                                {rec.latitude}, {rec.longitude}
                              </div>
                            </div>
                          </Popup>
                        </Marker>
                      )
                    }

                    const isClusterSelected = selectedCluster?.id === cluster.id
                    return (
                      <Marker
                        key={cluster.id}
                        position={[cluster.latitude, cluster.longitude]}
                        icon={createClusterMarkerIcon(
                          cluster,
                          isClusterSelected
                        )}
                        eventHandlers={{
                          click: () => {
                            setSelectedRecordId(null)
                            setSelectedClusterId(cluster.id)
                            if (mapZoom < 15) {
                              setClusterToZoom({
                                id: cluster.id,
                                records: cluster.records,
                              })
                            }
                          },
                        }}
                      />
                    )
                  })}
                </MapContainer>
              </div>

              {/* Map Legend & Boundary Disclaimer */}
              <div className="gis-map-footer">
                <div className="gis-legend" aria-label="Map marker legend">
                  <span className="gis-legend-item">
                    <span className="gis-legend-dot is-verified" />
                    Verified
                  </span>
                  <span className="gis-legend-item">
                    <span className="gis-legend-dot is-review" />
                    Needs Review
                  </span>
                  <span className="gis-legend-item">
                    <span className="gis-legend-dot is-processing" />
                    Processing
                  </span>
                  <span className="gis-legend-item">
                    <span className="gis-legend-cluster">N</span>
                    Clustered Pins
                  </span>
                </div>

                <p className="gis-disclaimer">
                  Markers plot recorded WGS84 point coordinates only—they do not
                  represent legally surveyed parcel boundaries.
                </p>
              </div>
            </>
          )}
        </section>

        {/* Right Column: Selected Marker / Cluster Detail Panel */}
        <GisRecordPanel
          selectedRecord={selectedRecord}
          selectedCluster={selectedCluster}
          onSelectRecord={(rec) => setSelectedRecordId(rec.id)}
          onZoomToCluster={(cluster) =>
            setClusterToZoom({ id: cluster.id, records: cluster.records })
          }
          onOpenRecordDetail={openDrawer}
          onSaveCoordinates={onSaveRecord}
        />
      </div>

      {/* Geospatial Data Quality & Unlocated Records Management */}
      <GeospatialQualityPanel
        quality={quality}
        records={filteredRecords}
        onOpenRecordDetail={openDrawer}
        onSaveCoordinates={onSaveRecord}
      />

      {/* Complete Phase 4 7-Section Record Detail Drawer */}
      {drawerRecord && (
        <RecordDetailDrawer
          key={`${drawerRecord.id}-${drawerEditMode ? 'edit' : 'view'}`}
          record={drawerRecord}
          initialEditMode={drawerEditMode}
          onClose={() => setDrawerRecordId(null)}
          onSaveRecord={onSaveRecord}
          onOpenInVerificationCenter={(rec) => {
            setDrawerRecordId(null)
            onOpenInVerificationCenter(rec)
          }}
        />
      )}
    </div>
  )
}
