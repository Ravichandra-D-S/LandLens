
const API_BASE_URL = 'http://127.0.0.1:5000'

/**
 * Fields extracted by the current OCR backend.
 * Additional fields can be entered or updated manually.
 */
export type LandRecordFields = {
  owner_name: string | null
  survey_number: string | null
  village: string | null
  district: string | null
  taluk?: string | null
  hobli?: string | null
  area?: string | null
  area_unit?: string | null
  document_type?: string | null
  document_date?: string | null
  latitude?: number | null
  longitude?: number | null
}

export type ValidationResult = {
  status: string
  is_valid: boolean
  message: string
  missing_fields: string[]
}

export type OCRResponse = {
  status: string
  text: string
  fields: LandRecordFields
  validation: ValidationResult
}

export type BackendHealthResponse = {
  status: string
  service: string
}

export type RecordStatus =
  | 'Verified'
  | 'Needs Review'
  | 'Processing'

export type LandRecord = {
  id: string
  record_code: string
  owner_name: string
  survey_number: string
  village: string
  district: string
  taluk: string | null
  hobli: string | null
  area: string | null
  area_unit: string | null
  document_type: string | null
  document_date: string | null
  latitude: number | null
  longitude: number | null
  status: RecordStatus
  file_name: string
  ocr_text: string
  created_at: string
  updated_at: string
}

export type SaveLandRecordInput = {
  owner_name: string
  survey_number: string
  village: string
  district: string
  status?: RecordStatus
  file_name?: string
  ocr_text?: string
  taluk?: string | null
  hobli?: string | null
  area?: string | null
  area_unit?: string | null
  document_type?: string | null
  document_date?: string | null
  latitude?: number | null
  longitude?: number | null
}

export type UpdateLandRecordFields = Partial<{
  owner_name: string
  survey_number: string
  village: string
  district: string
  taluk: string | null
  hobli: string | null
  area: string | null
  area_unit: string | null
  document_type: string | null
  document_date: string | null
  latitude: number | null
  longitude: number | null
  file_name: string
  ocr_text: string
}>

async function readApiResponse<T>(
  response: Response,
  fallbackMessage: string
): Promise<T> {
  const data = await response.json().catch(() => null)

  if (!response.ok || data?.status === 'error') {
    throw new Error(data?.message || fallbackMessage)
  }

  return data as T
}

export async function checkBackendHealth(): Promise<BackendHealthResponse> {
  const response = await fetch(`${API_BASE_URL}/api/health`)

  return readApiResponse<BackendHealthResponse>(
    response,
    'Backend health check failed'
  )
}

export async function checkDatabaseHealth(): Promise<{
  status: string
  message: string
}> {
  const response = await fetch(`${API_BASE_URL}/api/db-health`)

  return readApiResponse<{ status: string; message: string }>(
    response,
    'Database health check failed'
  )
}
export async function uploadLandRecordImage(
  file: File
): Promise<OCRResponse> {
  const formData = new FormData()
  formData.append('image', file)

  const response = await fetch(`${API_BASE_URL}/api/ocr`, {
    method: 'POST',
    body: formData,
  })

  const data = await readApiResponse<OCRResponse>(
    response,
    'OCR processing failed'
  )

  const date = data.fields.document_date

  if (date) {
    const match = date.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)

    if (match) {
      data.fields.document_date = `${match[3]}-${match[2]}-${match[1]}`
    }
  }

  return data
}

export async function fetchLandRecords(): Promise<LandRecord[]> {
  const response = await fetch(`${API_BASE_URL}/api/records`)

  const data = await readApiResponse<{
    status: string
    records: LandRecord[]
  }>(response, 'Failed to fetch land records')

  if (!Array.isArray(data.records)) {
    throw new Error('The records API returned an invalid response')
  }

  return data.records
}

export async function saveLandRecord(
  record: SaveLandRecordInput
): Promise<LandRecord> {
  const response = await fetch(`${API_BASE_URL}/api/records`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(record),
  })

  const data = await readApiResponse<{
    status: string
    record: LandRecord
  }>(response, 'Failed to save land record')

  return data.record
}

export async function updateLandRecordStatus(
  id: string,
  status: RecordStatus,
  fields?: UpdateLandRecordFields
): Promise<LandRecord> {
  const response = await fetch(
    `${API_BASE_URL}/api/records/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        status,
        ...fields,
      }),
    }
  )

  const data = await readApiResponse<{
    status: string
    record: LandRecord
  }>(response, 'Failed to update land record')

  return data.record
}
