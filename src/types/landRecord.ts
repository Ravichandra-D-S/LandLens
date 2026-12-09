import type {
  LandRecord as ApiLandRecord,
  LandRecordFields as ApiLandRecordFields,
  RecordStatus,
} from '../services/api'

export type { RecordStatus }

export type AppPage =
  | 'overview'
  | 'records'
  | 'upload'
  | 'ocr'
  | 'verification'
  | 'map'
  | 'analytics'
  | 'activity'
  | 'settings'
  | 'help'

export type LandRecord = {
  id: string
  recordCode: string
  ownerName: string
  surveyNumber: string
  village: string
  district: string
  taluk: string
  hobli: string
  area: string
  areaUnit: string
  documentType: string
  documentDate: string
  latitude: number | null
  longitude: number | null
  status: RecordStatus
  fileName: string
  ocrText: string
  createdAtRaw: string
  createdAt: string
  updatedAtRaw: string
}

export type EditableFields = {
  owner_name: string
  survey_number: string
  village: string
  district: string
  taluk: string
  hobli: string
  area: string
  area_unit: string
  document_type: string
  document_date: string
  latitude: string
  longitude: string
}

export type ValidationResult = {
  status: string
  is_valid: boolean
  message: string
  missing_fields: string[]
}

export type ToastType = 'success' | 'warning' | 'error' | 'info'

export type ToastItem = {
  id: string
  type: ToastType
  title: string
  message?: string
}

export function formatRecordDate(isoValue: string | null | undefined): string {
  if (!isoValue) return '—'
  const parsed = new Date(isoValue)
  if (Number.isNaN(parsed.getTime())) return isoValue
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function mapApiRecord(record: ApiLandRecord): LandRecord {
  return {
    id: record.id,
    recordCode: record.record_code || record.id,
    ownerName: record.owner_name,
    surveyNumber: record.survey_number,
    village: record.village,
    district: record.district,
    taluk: record.taluk || '',
    hobli: record.hobli || '',
    area: record.area || '',
    areaUnit: record.area_unit || '',
    documentType: record.document_type || '',
    documentDate: record.document_date || '',
    latitude: record.latitude ?? null,
    longitude: record.longitude ?? null,
    status: record.status,
    fileName: record.file_name || 'Unknown document',
    ocrText: record.ocr_text || '',
    createdAtRaw: record.created_at,
    createdAt: formatRecordDate(record.created_at),
    updatedAtRaw: record.updated_at || record.created_at,
  }
}

export function editableFieldsFromOCR(
  fields: ApiLandRecordFields | null | undefined
): EditableFields {
  return {
    owner_name: fields?.owner_name || '',
    survey_number: fields?.survey_number || '',
    village: fields?.village || '',
    district: fields?.district || '',
    taluk: fields?.taluk || '',
    hobli: fields?.hobli || '',
    area: fields?.area || '',
    area_unit: fields?.area_unit || '',
    document_type: fields?.document_type || '',
    document_date: fields?.document_date || '',
    latitude:
      fields?.latitude !== null && fields?.latitude !== undefined
        ? String(fields.latitude)
        : '',
    longitude:
      fields?.longitude !== null && fields?.longitude !== undefined
        ? String(fields.longitude)
        : '',
  }
}

export function editableFieldsFromRecord(record: LandRecord): EditableFields {
  return {
    owner_name: record.ownerName === 'Not detected' ? '' : record.ownerName,
    survey_number:
      record.surveyNumber === 'Not detected' ? '' : record.surveyNumber,
    village: record.village === 'Not detected' ? '' : record.village,
    district: record.district === 'Not detected' ? '' : record.district,
    taluk: record.taluk,
    hobli: record.hobli,
    area: record.area,
    area_unit: record.areaUnit,
    document_type: record.documentType,
    document_date: record.documentDate,
    latitude: record.latitude === null ? '' : String(record.latitude),
    longitude: record.longitude === null ? '' : String(record.longitude),
  }
}

export function toApiEditableFields(fields: EditableFields) {
  const latitude = fields.latitude.trim()
  const longitude = fields.longitude.trim()

  return {
    owner_name: fields.owner_name.trim(),
    survey_number: fields.survey_number.trim(),
    village: fields.village.trim(),
    district: fields.district.trim(),
    taluk: fields.taluk.trim() || null,
    hobli: fields.hobli.trim() || null,
    area: fields.area.trim() || null,
    area_unit: fields.area_unit.trim() || null,
    document_type: fields.document_type.trim() || null,
    document_date: fields.document_date.trim() || null,
    latitude:
      latitude && Number.isFinite(Number(latitude)) ? Number(latitude) : null,
    longitude:
      longitude && Number.isFinite(Number(longitude)) ? Number(longitude) : null,
  }
}
