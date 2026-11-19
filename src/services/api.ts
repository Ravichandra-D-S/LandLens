
const API_BASE_URL = 'http://127.0.0.1:5000'

export type LandRecordFields = {
  owner_name: string | null
  survey_number: string | null
  village: string | null
  district: string | null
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
  status: RecordStatus
  file_name: string
  ocr_text: string
}

export async function checkBackendHealth(): Promise<BackendHealthResponse> {
  const response = await fetch(`${API_BASE_URL}/api/health`)

  if (!response.ok) {
    throw new Error('Backend health check failed')
  }

  return response.json()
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

  if (!response.ok) {
    const errorData = await response.json().catch(() => null)

    throw new Error(
      errorData?.message || 'OCR processing failed'
    )
  }

  const data: OCRResponse = await response.json()

  return data
}

export async function fetchLandRecords(): Promise<LandRecord[]> {
  const response = await fetch(`${API_BASE_URL}/api/records`)

  const data = await response.json().catch(() => null)

  if (!response.ok || data?.status !== 'success') {
    throw new Error(
      data?.message || 'Failed to fetch land records'
    )
  }

  return data.records as LandRecord[]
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

  const data = await response.json().catch(() => null)

  if (!response.ok || data?.status !== 'success') {
    throw new Error(
      data?.message || 'Failed to save land record'
    )
  }

  return data.record as LandRecord
}


export async function updateLandRecordStatus(
  id: string,
  status: RecordStatus,
  fields?: {
    owner_name?: string
    survey_number?: string
    village?: string
    district?: string
  }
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

  const data = await response.json().catch(() => null)

  if (!response.ok || data?.status !== 'success') {
    throw new Error(
      data?.message || 'Failed to update land record'
    )
  }

  return data.record as LandRecord
}
