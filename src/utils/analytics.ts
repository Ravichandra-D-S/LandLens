import type { LandRecord, RecordStatus } from '../types/landRecord'

const DAY_MS = 24 * 60 * 60 * 1000

export type OverviewMetrics = {
  totalRecords: number
  verifiedCount: number
  needsReviewCount: number
  processingCount: number
  recent7DaysCount: number
  previous7DaysCount: number
  recentDelta: number | null
  verificationRate: number
  ocrExtractedCount: number
  coordinatesCount: number
}

export type StatusBreakdownItem = {
  status: RecordStatus
  label: string
  count: number
  percentage: number
  colorVar: string
}

export type CategoryCount = {
  label: string
  count: number
  percentage: number
}

export type UploadTrendPoint = {
  dateKey: string
  shortLabel: string
  fullLabel: string
  count: number
}

export type ActivityKind = 'uploaded' | 'updated' | 'verified'

export type DerivedActivityItem = {
  id: string
  recordId: string
  recordCode: string
  ownerName: string
  surveyNumber: string
  village: string
  fileName: string
  status: RecordStatus
  kind: ActivityKind
  title: string
  timestampIso: string
  timestampMs: number
  formattedTime: string
}

export function getTimeGreeting(date: Date = new Date()): string {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function formatRelativeTimestamp(
  isoString: string,
  now: Date = new Date()
): string {
  const parsed = new Date(isoString)
  if (Number.isNaN(parsed.getTime())) return 'Unknown time'

  const diffMs = now.getTime() - parsed.getTime()
  const absSeconds = Math.floor(Math.abs(diffMs) / 1000)

  if (diffMs >= 0) {
    if (absSeconds < 60) return 'Just now'
    const mins = Math.floor(absSeconds / 60)
    if (mins < 60) return `${mins}m ago`
    const hours = Math.floor(mins / 60)
    if (hours < 24) return `${hours}h ago`
    const days = Math.floor(hours / 24)
    if (days < 7) return `${days}d ago`
  }

  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function computeOverviewMetrics(
  records: LandRecord[],
  now: Date = new Date()
): OverviewMetrics {
  const nowMs = now.getTime()
  const sevenDaysAgo = nowMs - 7 * DAY_MS
  const fourteenDaysAgo = nowMs - 14 * DAY_MS

  let verifiedCount = 0
  let needsReviewCount = 0
  let processingCount = 0
  let recent7DaysCount = 0
  let previous7DaysCount = 0
  let ocrExtractedCount = 0
  let coordinatesCount = 0

  for (const record of records) {
    if (record.status === 'Verified') verifiedCount += 1
    else if (record.status === 'Needs Review') needsReviewCount += 1
    else if (record.status === 'Processing') processingCount += 1

    if (record.ocrText.trim().length > 0) {
      ocrExtractedCount += 1
    }

    if (record.latitude !== null && record.longitude !== null) {
      coordinatesCount += 1
    }

    const createdMs = Date.parse(record.createdAtRaw)
    if (!Number.isNaN(createdMs)) {
      if (createdMs >= sevenDaysAgo && createdMs <= nowMs + 60_000) {
        recent7DaysCount += 1
      } else if (createdMs >= fourteenDaysAgo && createdMs < sevenDaysAgo) {
        previous7DaysCount += 1
      }
    }
  }

  const totalRecords = records.length
  const verificationRate =
    totalRecords > 0 ? Math.round((verifiedCount / totalRecords) * 100) : 0

  const recentDelta =
    previous7DaysCount > 0 ? recent7DaysCount - previous7DaysCount : null

  return {
    totalRecords,
    verifiedCount,
    needsReviewCount,
    processingCount,
    recent7DaysCount,
    previous7DaysCount,
    recentDelta,
    verificationRate,
    ocrExtractedCount,
    coordinatesCount,
  }
}

export function computeStatusBreakdown(
  records: LandRecord[]
): StatusBreakdownItem[] {
  const total = records.length
  const counts: Record<RecordStatus, number> = {
    Verified: 0,
    'Needs Review': 0,
    Processing: 0,
  }

  for (const record of records) {
    counts[record.status] = (counts[record.status] || 0) + 1
  }

  const defs: Array<{
    status: RecordStatus
    label: string
    colorVar: string
  }> = [
    { status: 'Verified', label: 'Verified', colorVar: 'var(--ll-success)' },
    {
      status: 'Needs Review',
      label: 'Needs Review',
      colorVar: 'var(--ll-warning)',
    },
    { status: 'Processing', label: 'Processing', colorVar: 'var(--ll-info)' },
  ]

  return defs.map((item) => {
    const count = counts[item.status]
    const percentage = total > 0 ? Math.round((count / total) * 100) : 0
    return {
      status: item.status,
      label: item.label,
      count,
      percentage,
      colorVar: item.colorVar,
    }
  })
}

export function computeDistrictDistribution(
  records: LandRecord[],
  limit = 6
): CategoryCount[] {
  if (records.length === 0) return []

  const counts = new Map<string, number>()

  for (const record of records) {
    const raw = record.district.trim()
    const label =
      !raw || raw.toLowerCase() === 'not detected' ? 'Unspecified' : raw
    counts.set(label, (counts.get(label) || 0) + 1)
  }

  const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])
  const top = sorted.slice(0, limit)
  const remainderCount = sorted
    .slice(limit)
    .reduce((sum, [, count]) => sum + count, 0)

  const combined =
    remainderCount > 0 ? [...top, ['Other Districts', remainderCount] as const] : top

  return combined.map(([label, count]) => ({
    label,
    count,
    percentage: Math.round((count / records.length) * 100),
  }))
}

export function computeDocumentTypeDistribution(
  records: LandRecord[],
  limit = 6
): CategoryCount[] {
  if (records.length === 0) return []

  const counts = new Map<string, number>()

  for (const record of records) {
    const raw = record.documentType.trim()
    const label = raw || 'Unspecified'
    counts.set(label, (counts.get(label) || 0) + 1)
  }

  const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])
  const top = sorted.slice(0, limit)
  const remainderCount = sorted
    .slice(limit)
    .reduce((sum, [, count]) => sum + count, 0)

  const combined =
    remainderCount > 0 ? [...top, ['Other Types', remainderCount] as const] : top

  return combined.map(([label, count]) => ({
    label,
    count,
    percentage: Math.round((count / records.length) * 100),
  }))
}

export function computeUploadTrend(
  records: LandRecord[],
  days = 14,
  now: Date = new Date()
): { points: UploadTrendPoint[]; totalInWindow: number; hasTimestamps: boolean } {
  const dayBuckets = new Map<string, UploadTrendPoint>()
  const baseDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date(baseDate.getTime() - offset * DAY_MS)
    const key = toLocalDateKey(d)
    dayBuckets.set(key, {
      dateKey: key,
      shortLabel: d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      }),
      fullLabel: d.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      count: 0,
    })
  }

  let hasTimestamps = false
  let totalInWindow = 0

  for (const record of records) {
    const parsed = new Date(record.createdAtRaw)
    if (Number.isNaN(parsed.getTime())) continue
    hasTimestamps = true

    const key = toLocalDateKey(parsed)
    const bucket = dayBuckets.get(key)
    if (bucket) {
      bucket.count += 1
      totalInWindow += 1
    }
  }

  return {
    points: Array.from(dayBuckets.values()),
    totalInWindow,
    hasTimestamps,
  }
}

export function deriveRecentActivity(
  records: LandRecord[],
  limit = 8,
  now: Date = new Date()
): DerivedActivityItem[] {
  const events: DerivedActivityItem[] = []

  for (const record of records) {
    const createdMs = Date.parse(record.createdAtRaw)
    const updatedMs = Date.parse(record.updatedAtRaw)

    if (!Number.isNaN(createdMs)) {
      events.push({
        id: `${record.id}-created`,
        recordId: record.id,
        recordCode: record.recordCode,
        ownerName: record.ownerName,
        surveyNumber: record.surveyNumber,
        village: record.village,
        fileName: record.fileName,
        status: record.status,
        kind: 'uploaded',
        title:
          record.ocrText.trim().length > 0
            ? 'Document digitized via OCR'
            : 'Land record created',
        timestampIso: record.createdAtRaw,
        timestampMs: createdMs,
        formattedTime: formatRelativeTimestamp(record.createdAtRaw, now),
      })
    }

    if (!Number.isNaN(updatedMs) && !Number.isNaN(createdMs)) {
      if (updatedMs - createdMs > 2000) {
        const isVerified = record.status === 'Verified'
        events.push({
          id: `${record.id}-updated`,
          recordId: record.id,
          recordCode: record.recordCode,
          ownerName: record.ownerName,
          surveyNumber: record.surveyNumber,
          village: record.village,
          fileName: record.fileName,
          status: record.status,
          kind: isVerified ? 'verified' : 'updated',
          title: isVerified
            ? 'Record verified by operator'
            : 'Record details updated',
          timestampIso: record.updatedAtRaw,
          timestampMs: updatedMs,
          formattedTime: formatRelativeTimestamp(record.updatedAtRaw, now),
        })
      }
    }
  }

  return events
    .sort((a, b) => b.timestampMs - a.timestampMs)
    .slice(0, limit)
}
