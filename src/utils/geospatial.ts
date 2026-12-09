import type { LandRecord, RecordStatus } from '../types/landRecord'

export type CoordinateQualityStatus = 'geotagged' | 'unlocated' | 'invalid'

export type GeospatialQualityMetrics = {
  totalRecords: number
  geotaggedCount: number
  unlocatedCount: number
  invalidCount: number
  coveragePercentage: number
}

export type GisFilterState = {
  search: string
  district: string
  taluk: string
  hobli: string
  village: string
  status: 'All' | RecordStatus
  documentType: string
}

export const DEFAULT_GIS_FILTERS: GisFilterState = {
  search: '',
  district: 'All',
  taluk: 'All',
  hobli: 'All',
  village: 'All',
  status: 'All',
  documentType: 'All',
}

export type MapCluster = {
  id: string
  latitude: number
  longitude: number
  records: LandRecord[]
  verifiedCount: number
  needsReviewCount: number
  processingCount: number
}

export function classifyCoordinates(
  latitude: number | null,
  longitude: number | null
): CoordinateQualityStatus {
  if (latitude === null && longitude === null) {
    return 'unlocated'
  }

  if (latitude === null || longitude === null) {
    return 'invalid'
  }

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return 'invalid'
  }

  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return 'invalid'
  }

  return 'geotagged'
}

export function validateCoordinateStrings(
  latText: string,
  lngText: string
):
  | { valid: true; latitude: number; longitude: number }
  | { valid: false; message: string } {
  const latTrim = latText.trim()
  const lngTrim = lngText.trim()

  if (!latTrim || !lngTrim) {
    return {
      valid: false,
      message: 'Both latitude and longitude are required.',
    }
  }

  const lat = Number(latTrim)
  const lng = Number(lngTrim)

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return {
      valid: false,
      message: 'Coordinates must be valid decimal numbers.',
    }
  }

  if (lat < -90 || lat > 90) {
    return {
      valid: false,
      message: 'Latitude must be between -90 and 90 degrees.',
    }
  }

  if (lng < -180 || lng > 180) {
    return {
      valid: false,
      message: 'Longitude must be between -180 and 180 degrees.',
    }
  }

  return {
    valid: true,
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lng.toFixed(6)),
  }
}

export function computeGeospatialQuality(
  records: LandRecord[]
): GeospatialQualityMetrics {
  let geotaggedCount = 0
  let unlocatedCount = 0
  let invalidCount = 0

  for (const record of records) {
    const status = classifyCoordinates(record.latitude, record.longitude)
    if (status === 'geotagged') geotaggedCount += 1
    else if (status === 'invalid') invalidCount += 1
    else unlocatedCount += 1
  }

  const totalRecords = records.length
  const coveragePercentage =
    totalRecords > 0 ? Math.round((geotaggedCount / totalRecords) * 100) : 0

  return {
    totalRecords,
    geotaggedCount,
    unlocatedCount,
    invalidCount,
    coveragePercentage,
  }
}

export function filterGisRecords(
  records: LandRecord[],
  filters: GisFilterState
): LandRecord[] {
  const query = filters.search.trim().toLowerCase()

  return records.filter((record) => {
    if (query) {
      const haystack = [
        record.ownerName,
        record.surveyNumber,
        record.recordCode,
        record.village,
        record.district,
        record.taluk,
        record.hobli,
      ]
        .join(' ')
        .toLowerCase()

      if (!haystack.includes(query)) return false
    }

    if (
      filters.district !== 'All' &&
      record.district.trim().toLowerCase() !== filters.district.toLowerCase()
    ) {
      return false
    }

    if (
      filters.taluk !== 'All' &&
      record.taluk.trim().toLowerCase() !== filters.taluk.toLowerCase()
    ) {
      return false
    }

    if (
      filters.hobli !== 'All' &&
      record.hobli.trim().toLowerCase() !== filters.hobli.toLowerCase()
    ) {
      return false
    }

    if (
      filters.village !== 'All' &&
      record.village.trim().toLowerCase() !== filters.village.toLowerCase()
    ) {
      return false
    }

    if (filters.status !== 'All' && record.status !== filters.status) {
      return false
    }

    if (filters.documentType !== 'All') {
      if (filters.documentType === '__unspecified__') {
        if (record.documentType.trim() !== '') return false
      } else if (
        record.documentType.trim().toLowerCase() !==
        filters.documentType.toLowerCase()
      ) {
        return false
      }
    }

    return true
  })
}

export function countActiveGisFilters(filters: GisFilterState): number {
  let count = 0
  if (filters.search.trim()) count += 1
  if (filters.district !== 'All') count += 1
  if (filters.taluk !== 'All') count += 1
  if (filters.hobli !== 'All') count += 1
  if (filters.village !== 'All') count += 1
  if (filters.status !== 'All') count += 1
  if (filters.documentType !== 'All') count += 1
  return count
}

export function clusterGeoRecords(
  records: LandRecord[],
  zoom: number
): MapCluster[] {
  const validRecords = records.filter(
    (record) =>
      classifyCoordinates(record.latitude, record.longitude) === 'geotagged'
  )

  if (validRecords.length === 0) return []

  const clampedZoom = Math.max(2, Math.min(19, Math.round(zoom)))
  const cellDeg =
    clampedZoom >= 16 ? 0.0001 : 120 / Math.pow(2, clampedZoom)

  const buckets = new Map<string, LandRecord[]>()

  for (const record of validRecords) {
    const lat = record.latitude as number
    const lng = record.longitude as number
    const row = Math.floor((lat + 90) / cellDeg)
    const col = Math.floor((lng + 180) / cellDeg)
    const key = `${row}:${col}`
    const bucket = buckets.get(key)
    if (bucket) {
      bucket.push(record)
    } else {
      buckets.set(key, [record])
    }
  }

  const clusters: MapCluster[] = []

  for (const [key, group] of buckets.entries()) {
    let latSum = 0
    let lngSum = 0
    let verifiedCount = 0
    let needsReviewCount = 0
    let processingCount = 0

    for (const rec of group) {
      latSum += rec.latitude as number
      lngSum += rec.longitude as number
      if (rec.status === 'Verified') verifiedCount += 1
      else if (rec.status === 'Needs Review') needsReviewCount += 1
      else processingCount += 1
    }

    clusters.push({
      id: group.length === 1 ? group[0].id : `cluster-${key}`,
      latitude: latSum / group.length,
      longitude: lngSum / group.length,
      records: group,
      verifiedCount,
      needsReviewCount,
      processingCount,
    })
  }

  return clusters
}
