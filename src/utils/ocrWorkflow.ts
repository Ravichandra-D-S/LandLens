import type { EditableFields, LandRecord } from '../types/landRecord'

export type WorkflowStepNumber = 1 | 2 | 3 | 4 | 5 | 6

export type WorkflowStepDef = {
  step: WorkflowStepNumber
  title: string
  description: string
}

export const WORKFLOW_STEPS: WorkflowStepDef[] = [
  {
    step: 1,
    title: 'Select Document',
    description: 'Choose image, PDF, or camera photo',
  },
  {
    step: 2,
    title: 'Upload Document',
    description: 'Send file securely to Flask API',
  },
  {
    step: 3,
    title: 'OCR Processing',
    description: 'Extract English & Kannada text',
  },
  {
    step: 4,
    title: 'Extracted Information',
    description: 'Inspect structured fields & raw text',
  },
  {
    step: 5,
    title: 'Review and Correct',
    description: 'Verify or edit detected values',
  },
  {
    step: 6,
    title: 'Save Record',
    description: 'Store in Supabase as Needs Review',
  },
]

export type FieldProvenance =
  | 'auto-extracted'
  | 'user-edited'
  | 'missing'
  | 'saved'
  | 'verified'

export type FieldSpec = {
  key: keyof EditableFields
  label: string
  placeholder: string
  required?: boolean
  inputType?: 'text' | 'date' | 'number'
  monospace?: boolean
}

export const OCR_FIELD_SPECS: FieldSpec[] = [
  {
    key: 'owner_name',
    label: 'Owner Name',
    placeholder: 'Enter landholder / owner name',
    required: true,
  },
  {
    key: 'survey_number',
    label: 'Survey Number',
    placeholder: 'e.g. 125/3',
    required: true,
    monospace: true,
  },
  {
    key: 'village',
    label: 'Village',
    placeholder: 'Enter village name',
    required: true,
  },
  {
    key: 'hobli',
    label: 'Hobli',
    placeholder: 'Enter hobli',
  },
  {
    key: 'taluk',
    label: 'Taluk',
    placeholder: 'Enter taluk',
  },
  {
    key: 'district',
    label: 'District',
    placeholder: 'Enter district',
    required: true,
  },
  {
    key: 'area',
    label: 'Area',
    placeholder: 'e.g. 2.50',
  },
  {
    key: 'area_unit',
    label: 'Area Unit',
    placeholder: 'e.g. Acres, Guntas, Hectares',
  },
  {
    key: 'document_type',
    label: 'Document Type',
    placeholder: 'e.g. RTC, Pahani, Mutation',
  },
  {
    key: 'document_date',
    label: 'Document Date',
    placeholder: 'YYYY-MM-DD',
    inputType: 'date',
  },
  {
    key: 'latitude',
    label: 'Latitude',
    placeholder: 'Optional (-90 to 90)',
    inputType: 'number',
    monospace: true,
  },
  {
    key: 'longitude',
    label: 'Longitude',
    placeholder: 'Optional (-180 to 180)',
    inputType: 'number',
    monospace: true,
  },
]

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/jpg',
  'image/webp',
  'image/bmp',
  'image/tiff',
])

const ALLOWED_EXTENSIONS = [
  '.pdf',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.bmp',
  '.tif',
  '.tiff',
]

export function validateUploadFile(file: File): string | null {
  const lowerName = file.name.toLowerCase()
  const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext)
  )
  const hasAllowedMime = file.type ? ALLOWED_MIME_TYPES.has(file.type) : false

  if (!hasAllowedMime && !hasAllowedExt) {
    return 'Please upload a supported PDF, JPG, PNG, WEBP, BMP, or TIFF file.'
  }

  if (file.size === 0) {
    return 'The selected file is empty.'
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return 'File size must be 10 MB or less.'
  }

  return null
}

export function isPdfFile(file: File | null, fileName?: string): boolean {
  if (file) {
    return (
      file.type === 'application/pdf' ||
      file.name.toLowerCase().endsWith('.pdf')
    )
  }
  return Boolean(fileName && fileName.toLowerCase().endsWith('.pdf'))
}

export function isPdfUnavailableMessage(message: string): boolean {
  const lower = message.toLowerCase()
  return (
    lower.includes('pymupdf') ||
    lower.includes('pdf ocr is temporarily unavailable')
  )
}

export function getRecordFieldValue(
  record: LandRecord,
  key: keyof EditableFields
): string {
  switch (key) {
    case 'owner_name':
      return record.ownerName === 'Not detected' ? '' : record.ownerName
    case 'survey_number':
      return record.surveyNumber === 'Not detected' ? '' : record.surveyNumber
    case 'village':
      return record.village === 'Not detected' ? '' : record.village
    case 'district':
      return record.district === 'Not detected' ? '' : record.district
    case 'taluk':
      return record.taluk
    case 'hobli':
      return record.hobli
    case 'area':
      return record.area
    case 'area_unit':
      return record.areaUnit
    case 'document_type':
      return record.documentType
    case 'document_date':
      return record.documentDate
    case 'latitude':
      return record.latitude === null ? '' : String(record.latitude)
    case 'longitude':
      return record.longitude === null ? '' : String(record.longitude)
  }
}

export function computeFieldProvenance(
  key: keyof EditableFields,
  currentValue: string,
  autoExtractedFields: Partial<EditableFields> | null,
  savedRecord: LandRecord | null
): FieldProvenance {
  const trimmed = currentValue.trim()
  if (!trimmed) {
    return 'missing'
  }

  if (savedRecord) {
    const savedVal = getRecordFieldValue(savedRecord, key).trim()
    if (trimmed !== savedVal) {
      return 'user-edited'
    }
    return savedRecord.status === 'Verified' ? 'verified' : 'saved'
  }

  const autoVal = (autoExtractedFields?.[key] ?? '').trim()
  if (autoVal && trimmed === autoVal) {
    return 'auto-extracted'
  }

  return 'user-edited'
}

export function getProvenanceLabel(provenance: FieldProvenance): string {
  switch (provenance) {
    case 'auto-extracted':
      return 'Auto-Extracted'
    case 'user-edited':
      return 'User-Edited'
    case 'missing':
      return 'Missing'
    case 'saved':
      return 'Saved'
    case 'verified':
      return 'Verified'
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}
