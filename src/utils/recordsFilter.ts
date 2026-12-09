import type {
  EditableFields,
  LandRecord,
  RecordStatus,
  ValidationResult,
} from '../types/landRecord'

export type RecordFilterStatus = 'All' | RecordStatus

export type RecordSortKey =
  | 'newest'
  | 'oldest'
  | 'owner-asc'
  | 'owner-desc'
  | 'survey-asc'
  | 'district-asc'

export type RecordsFilterState = {
  globalQuery: string
  ownerQuery: string
  surveyQuery: string
  district: string
  village: string
  status: RecordFilterStatus
  documentType: string
  sort: RecordSortKey
}

export const DEFAULT_RECORDS_FILTER: RecordsFilterState = {
  globalQuery: '',
  ownerQuery: '',
  surveyQuery: '',
  district: 'All',
  village: 'All',
  status: 'All',
  documentType: 'All',
  sort: 'newest',
}

export function extractUniqueValues(
  records: LandRecord[],
  selector: (record: LandRecord) => string
): string[] {
  const seen = new Map<string, string>()

  for (const record of records) {
    const raw = selector(record).trim()
    if (!raw || raw.toLowerCase() === 'not detected') continue
    const key = raw.toLowerCase()
    if (!seen.has(key)) {
      seen.set(key, raw)
    }
  }

  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b))
}

export function filterAndSortRecords(
  records: LandRecord[],
  filters: RecordsFilterState
): LandRecord[] {
  const globalQ = filters.globalQuery.trim().toLowerCase()
  const ownerQ = filters.ownerQuery.trim().toLowerCase()
  const surveyQ = filters.surveyQuery.trim().toLowerCase()
  const districtFilter = filters.district
  const villageFilter = filters.village
  const statusFilter = filters.status
  const docTypeFilter = filters.documentType

  const filtered = records.filter((record) => {
    if (globalQ) {
      const haystack = [
        record.recordCode,
        record.id,
        record.ownerName,
        record.surveyNumber,
        record.village,
        record.hobli,
        record.taluk,
        record.district,
        record.area,
        record.areaUnit,
        record.documentType,
        record.documentDate,
        record.status,
        record.fileName,
      ]
        .join(' ')
        .toLowerCase()

      if (!haystack.includes(globalQ)) return false
    }

    if (ownerQ && !record.ownerName.toLowerCase().includes(ownerQ)) {
      return false
    }

    if (surveyQ && !record.surveyNumber.toLowerCase().includes(surveyQ)) {
      return false
    }

    if (
      districtFilter !== 'All' &&
      record.district.trim().toLowerCase() !== districtFilter.toLowerCase()
    ) {
      return false
    }

    if (
      villageFilter !== 'All' &&
      record.village.trim().toLowerCase() !== villageFilter.toLowerCase()
    ) {
      return false
    }

    if (statusFilter !== 'All' && record.status !== statusFilter) {
      return false
    }

    if (docTypeFilter !== 'All') {
      if (docTypeFilter === '__unspecified__') {
        if (record.documentType.trim() !== '') return false
      } else if (
        record.documentType.trim().toLowerCase() !==
        docTypeFilter.toLowerCase()
      ) {
        return false
      }
    }

    return true
  })

  return [...filtered].sort((a, b) => {
    switch (filters.sort) {
      case 'owner-asc':
        return a.ownerName.localeCompare(b.ownerName)
      case 'owner-desc':
        return b.ownerName.localeCompare(a.ownerName)
      case 'survey-asc':
        return a.surveyNumber.localeCompare(b.surveyNumber, undefined, {
          numeric: true,
        })
      case 'district-asc':
        return a.district.localeCompare(b.district)
      case 'oldest': {
        const aTime = Date.parse(a.createdAtRaw) || 0
        const bTime = Date.parse(b.createdAtRaw) || 0
        return aTime - bTime
      }
      case 'newest':
      default: {
        const aTime = Date.parse(a.createdAtRaw) || 0
        const bTime = Date.parse(b.createdAtRaw) || 0
        return bTime - aTime
      }
    }
  })
}

export function paginateRecords<T>(
  items: T[],
  page: number,
  pageSize: number
): {
  pageItems: T[]
  safePage: number
  totalPages: number
  startIndex: number
  endIndex: number
} {
  const total = items.length
  const safeSize = Math.max(1, pageSize)
  const totalPages = Math.max(1, Math.ceil(total / safeSize))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const start = (safePage - 1) * safeSize
  const end = Math.min(start + safeSize, total)

  return {
    pageItems: items.slice(start, end),
    safePage,
    totalPages,
    startIndex: total === 0 ? 0 : start + 1,
    endIndex: end,
  }
}

export function validateEditableFields(
  fields: EditableFields
): ValidationResult {
  const requiredFields: { key: keyof EditableFields; label: string }[] = [
    { key: 'owner_name', label: 'Owner Name' },
    { key: 'survey_number', label: 'Survey Number' },
    { key: 'village', label: 'Village' },
    { key: 'district', label: 'District' },
  ]

  const missingFields = requiredFields
    .filter((field) => !fields[field.key].trim())
    .map((field) => field.label)

  if (missingFields.length > 0) {
    return {
      status: 'incomplete',
      is_valid: false,
      message:
        'Owner Name, Survey Number, Village, and District must be completed before verification.',
      missing_fields: missingFields,
    }
  }

  return {
    status: 'valid',
    is_valid: true,
    message: 'All required fields are present. Ready for explicit verification.',
    missing_fields: [],
  }
}

export function countActiveFilters(filters: RecordsFilterState): number {
  let count = 0
  if (filters.globalQuery.trim()) count += 1
  if (filters.ownerQuery.trim()) count += 1
  if (filters.surveyQuery.trim()) count += 1
  if (filters.district !== 'All') count += 1
  if (filters.village !== 'All') count += 1
  if (filters.status !== 'All') count += 1
  if (filters.documentType !== 'All') count += 1
  return count
}
