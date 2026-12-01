import VillageMap from './VillageMap'


import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react'

import {
  uploadLandRecordImage,
  fetchLandRecords,
  saveLandRecord,
  updateLandRecordStatus,
  type LandRecord as ApiLandRecord,
} from '../services/api'

import './Dashboard.css'
import './LandLensTheme.css'
import ThemeToggle from './ThemeToggle'

type Page =
  | 'dashboard'
  | 'upload'
  | 'records'
  | 'validation'

type RecordStatus =
  | 'Verified'
  | 'Needs Review'
  | 'Processing'

type RecordFilter = 'All' | RecordStatus
type RecordSort = 'newest' | 'oldest' | 'owner-asc' | 'owner-desc'

type LandRecord = {
  id: string
  ownerName: string
  surveyNumber: string
  village: string
  district: string
  status: RecordStatus
  createdAt: string
  fileName: string
}


function mapApiRecord(record: ApiLandRecord): LandRecord {
  return {
    id: record.id,
    ownerName: record.owner_name,
    surveyNumber: record.survey_number,
    village: record.village,
    district: record.district,
    status: record.status,
    createdAt: new Date(record.created_at).toLocaleDateString(),
    fileName: record.file_name,
  }
}


type OCRFields = {
  owner_name: string | null
  survey_number: string | null
  village: string | null
  district: string | null
}

type EditableFields = {
  owner_name: string
  survey_number: string
  village: string
  district: string
}

type ValidationResult = {
  status: string
  is_valid: boolean
  message: string
  missing_fields: string[]
}


const MAX_FILE_SIZE = 10 * 1024 * 1024

function Dashboard() {
  const [activePage, setActivePage] =
    useState<Page>('dashboard')

 const [records, setRecords] = useState<LandRecord[]>([])
const [recordsLoading, setRecordsLoading] = useState(true)
const [recordsError, setRecordsError] = useState('')


useEffect(() => {
  let cancelled = false

  async function loadRecords() {
    try {
      setRecordsError('')

      const savedRecords = await fetchLandRecords()

      if (!cancelled) {
        setRecords(savedRecords.map(mapApiRecord))
      }
    } catch (error) {
      console.error('Failed to load land records:', error)

      if (!cancelled) {
        setRecordsError('Unable to load saved records. Please check your backend connection.')
      }
    } finally {
      if (!cancelled) {
        setRecordsLoading(false)
      }
    }
  }

  loadRecords()

  return () => {
    cancelled = true
  }
}, [])


  const [searchQuery, setSearchQuery] =
    useState('')

  const [recordFilter, setRecordFilter] =
    useState<RecordFilter>('All')

  const [recordSort, setRecordSort] =
    useState<RecordSort>('newest')

  const [selectedFile, setSelectedFile] =
    useState<File | null>(null)

  const [ocrFields, setOCRFields] =
    useState<OCRFields | null>(null)

  const [editableFields, setEditableFields] =
    useState<EditableFields | null>(null)

  const [ocrText, setOCRText] =
    useState('')

  const [validation, setValidation] =
    useState<ValidationResult | null>(null)

  const [currentRecordId, setCurrentRecordId] =
    useState<string | null>(null)

  const [isProcessing, setIsProcessing] =
    useState(false)

  const [uploadError, setUploadError] =
    useState('')

  const [verificationMessage, setVerificationMessage] =
    useState('')

  const [mobileMenuOpen, setMobileMenuOpen] =
    useState(false)

  const fileInputRef =
    useRef<HTMLInputElement | null>(null)

  const videoRef =
    useRef<HTMLVideoElement | null>(null)

  const cameraStreamRef =
    useRef<MediaStream | null>(null)

  const [cameraOpen, setCameraOpen] =
    useState(false)

  const [cameraError, setCameraError] =
    useState('')

  const filteredRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    const filtered = records.filter((record) => {
      const matchesSearch =
        !query ||
        [
          record.ownerName,
          record.surveyNumber,
          record.village,
          record.district,
          record.status,
          record.id,
          record.fileName,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query)

      const matchesStatus =
        recordFilter === 'All' ||
        record.status === recordFilter

      return matchesSearch && matchesStatus
    })

    return [...filtered].sort((a, b) => {
      if (recordSort === 'owner-asc') {
        return a.ownerName.localeCompare(b.ownerName)
      }

      if (recordSort === 'owner-desc') {
        return b.ownerName.localeCompare(a.ownerName)
      }

      const aIndex = records.findIndex((record) => record.id === a.id)
      const bIndex = records.findIndex((record) => record.id === b.id)

      return recordSort === 'newest'
        ? aIndex - bIndex
        : bIndex - aIndex
    })
  }, [records, searchQuery, recordFilter, recordSort])

  const verifiedCount = records.filter(
    (record) => record.status === 'Verified'
  ).length

  const reviewCount = records.filter(
    (record) => record.status === 'Needs Review'
  ).length

  const processingCount = records.filter(
    (record) => record.status === 'Processing'
  ).length

  const completionPercentage =
    records.length > 0
      ? Math.round(
          (verifiedCount / records.length) * 100
        )
      : 0

  const stopCamera = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop())
      cameraStreamRef.current = null
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null
    }

    setCameraOpen(false)
  }

  const startCamera = async () => {
    setCameraError('')

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Camera access is not supported by this browser.'
      )
      return
    }

    try {
      stopCamera()

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
        },
        audio: false,
      })

      cameraStreamRef.current = stream
      setCameraOpen(true)

      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          void videoRef.current.play()
        }
      })
    } catch (error) {
      setCameraError(
        error instanceof DOMException && error.name === 'NotAllowedError'
          ? 'Camera permission was denied. Please allow camera access and try again.'
          : 'Unable to access the camera. Please check your camera and try again.'
      )
    }
  }


  

  const captureCameraPhoto = async () => {
    const video = videoRef.current

    if (!video || video.readyState < 2) {
      setCameraError('Camera is not ready yet. Please wait a moment and try again.')
      return
    }

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth || 1280
    canvas.height = video.videoHeight || 720

    const context = canvas.getContext('2d')

    if (!context) {
      setCameraError('Unable to capture the photo. Please try again.')
      return
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.92)
    )

    if (!blob) {
      setCameraError('Unable to create the captured image. Please try again.')
      return
    }

    const file = new File(
      [blob],
      `land-record-camera-${Date.now()}.jpg`,
      { type: 'image/jpeg' }
    )

    stopCamera()
    await handleFileUpload(file)
  }

  useEffect(() => {
    return () => {
      if (cameraStreamRef.current) {
        cameraStreamRef.current
          .getTracks()
          .forEach((track) => track.stop())
      }
    }
  }, [])

  const clearUpload = () => {
    stopCamera()
    setCameraError('')
    setSelectedFile(null)
    setOCRFields(null)
    setEditableFields(null)
    setOCRText('')
    setValidation(null)
    setCurrentRecordId(null)
    setUploadError('')
    setVerificationMessage('')

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const validateFile = (file: File) => {
    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/jpg',
      'image/webp',
      'image/bmp',
      'image/tiff',
    ]

    if (!allowedTypes.includes(file.type)) {
      return 'Please upload a PDF, JPG, PNG, WEBP, BMP, or TIFF file.'
    }

    if (file.size > MAX_FILE_SIZE) {
      return 'File size must be 10 MB or less.'
    }

    return null
  }

  const validateFields = (
    fields: EditableFields
  ): ValidationResult => {
    const requiredFields: {
      key: keyof EditableFields
      label: string
    }[] = [
      {
        key: 'owner_name',
        label: 'Owner Name',
      },
      {
        key: 'survey_number',
        label: 'Survey Number',
      },
      {
        key: 'village',
        label: 'Village',
      },
      {
        key: 'district',
        label: 'District',
      },
    ]

    const missingFields = requiredFields
      .filter(
        (field) =>
          !fields[field.key].trim()
      )
      .map((field) => field.label)

    if (missingFields.length > 0) {
      return {
        status: 'incomplete',
        is_valid: false,
        message:
          'Some required fields need to be completed before verification.',
        missing_fields: missingFields,
      }
    }

    return {
      status: 'valid',
      is_valid: true,
      message:
        'All required land-record fields are complete.',
      missing_fields: [],
    }
  }

  const handleFieldChange = (
    field: keyof EditableFields,
    value: string
  ) => {
    if (!editableFields) {
      return
    }

    const updatedFields = {
      ...editableFields,
      [field]: value,
    }

    setEditableFields(updatedFields)

    const updatedValidation =
      validateFields(updatedFields)

    setValidation(updatedValidation)

    if (currentRecordId) {
      setRecords((previousRecords) =>
        previousRecords.map((record) => {
          if (record.id !== currentRecordId) {
            return record
          }

          return {
            ...record,
            ownerName:
              updatedFields.owner_name ||
              'Not detected',
            surveyNumber:
              updatedFields.survey_number ||
              'Not detected',
            village:
              updatedFields.village ||
              'Not detected',
            district:
              updatedFields.district ||
              'Not detected',
            status:
              updatedValidation.is_valid
                ? 'Verified'
                : 'Needs Review',
          }
        })
      )
    }
  }


const handleVerifyRecord = async () => {
  if (!editableFields || !currentRecordId) return

  const finalValidation = validateFields(editableFields)
  setValidation(finalValidation)
  setVerificationMessage('')
  setUploadError('')

  if (!finalValidation.is_valid) return

  try {
    const updatedRecord = await updateLandRecordStatus(
      currentRecordId,
      'Verified',
      {
        owner_name: editableFields.owner_name.trim(),
        survey_number: editableFields.survey_number.trim(),
        village: editableFields.village.trim(),
        district: editableFields.district.trim(),
      }
    )

    setRecords((previousRecords) =>
      previousRecords.map((record) =>
        record.id === currentRecordId
          ? mapApiRecord(updatedRecord)
          : record
      )
    )

    setVerificationMessage(
      'Record verified successfully. All edited details have been saved.'
    )
  } catch (error) {
    setVerificationMessage('')
    setUploadError(
      error instanceof Error
        ? error.message
        : 'Failed to verify and save the record. Please try again.'
    )
  }
}



const handleMarkForReview = async () => {
  if (!currentRecordId) return

  setVerificationMessage('')
  setUploadError('')

  try {
    const updatedRecord = await updateLandRecordStatus(
      currentRecordId,
      'Needs Review',
      editableFields
        ? {
            owner_name: editableFields.owner_name.trim() || 'Not detected',
            survey_number: editableFields.survey_number.trim() || 'Not detected',
            village: editableFields.village.trim() || 'Not detected',
            district: editableFields.district.trim() || 'Not detected',
          }
        : undefined
    )

    setRecords((previousRecords) =>
      previousRecords.map((record) =>
        record.id === currentRecordId
          ? mapApiRecord(updatedRecord)
          : record
      )
    )

    setVerificationMessage(
      'Record marked for manual review. Your changes have been saved.'
    )

    setValidation((previousValidation) =>
      previousValidation
        ? {
            ...previousValidation,
            message: 'Record has been marked for manual review.',
          }
        : previousValidation
    )
  } catch (error) {
    setVerificationMessage('')
    setUploadError(
      error instanceof Error
        ? error.message
        : 'Failed to mark the record for review. Please try again.'
    )
  }
}


  
const handleFileUpload = async (file: File) => {
  const error = validateFile(file)

  setSelectedFile(file)
  setOCRFields(null)
  setEditableFields(null)
  setOCRText('')
  setValidation(null)
  setUploadError('')
  setCurrentRecordId(null)

  if (error) {
    setUploadError(error)
    return
  }

  setIsProcessing(true)

  try {
    const result = await uploadLandRecordImage(file)

    const extractedFields = result.fields || null
    const validationResult = result.validation || null

    setOCRFields(extractedFields)
    setOCRText(result.text || '')
    setValidation(validationResult)

    const editableData: EditableFields = {
      owner_name: extractedFields?.owner_name || '',
      survey_number: extractedFields?.survey_number || '',
      village: extractedFields?.village || '',
      district: extractedFields?.district || '',
    }

    setEditableFields(editableData)

    const savedRecord = await saveLandRecord({
      owner_name: editableData.owner_name || 'Not detected',
      survey_number: editableData.survey_number || 'Not detected',
      village: editableData.village || 'Not detected',
      district: editableData.district || 'Not detected',
      status: validationResult?.is_valid
        ? 'Verified'
        : 'Needs Review',
      file_name: file.name,
      ocr_text: result.text || '',
    })

    const newRecord = mapApiRecord(savedRecord)

    setCurrentRecordId(newRecord.id)

    setRecords((previousRecords) => [
      newRecord,
      ...previousRecords,
    ])

    setActivePage('validation')
  } catch (error) {
    setUploadError(
      error instanceof Error
        ? error.message
        : 'OCR processing or saving failed. Please try again.'
    )
  } finally {
    setIsProcessing(false)
  }
}


  const handleFileChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]

    if (file) {
      void handleFileUpload(file)
    }
  }

  const handleOpenRecord = (record: LandRecord) => {
    const fields: EditableFields = {
      owner_name: record.ownerName === 'Not detected' ? '' : record.ownerName,
      survey_number: record.surveyNumber === 'Not detected' ? '' : record.surveyNumber,
      village: record.village === 'Not detected' ? '' : record.village,
      district: record.district === 'Not detected' ? '' : record.district,
    }

    setCurrentRecordId(record.id)
    setSelectedFile(null)
    setOCRFields({
      owner_name: fields.owner_name || null,
      survey_number: fields.survey_number || null,
      village: fields.village || null,
      district: fields.district || null,
    })
    setEditableFields(fields)
    setOCRText('')
    setValidation(validateFields(fields))
    setUploadError('')
    setVerificationMessage('')
    setActivePage('validation')
    setMobileMenuOpen(false)
  }

  const handleNewUpload = () => {
    clearUpload()
    setActivePage('upload')
    setMobileMenuOpen(false)
  }

  const handleNavigation = (page: Page) => {
    setActivePage(page)
    setMobileMenuOpen(false)
  }

  const handleReviewLatestRecord = () => {
    if (records.length === 0) {
      handleNewUpload()
      return
    }

    handleOpenRecord(records[0])
  }

  const handleClearRecordFilters = () => {
    setSearchQuery('')
    setRecordFilter('All')
    setRecordSort('newest')
  }

  const handleLogout = () => {
    window.location.reload()
  }

  const renderStatus = (
    status: RecordStatus
  ) => {
    if (status === 'Verified') {
      return (
        <span className="record-status status-verified">
          <CheckCircle2 size={14} />
          Verified
        </span>
      )
    }

    if (status === 'Processing') {
      return (
        <span className="record-status status-processing">
          <Clock3 size={14} />
          Processing
        </span>
      )
    }

    return (
      <span className="record-status status-review">
        <AlertCircle size={14} />
        Needs Review
      </span>
    )
  }

  const renderDashboardHome = () => (
    <>
      <div className="dashboard-header dashboard-home-header">
        <div className="dashboard-header-copy">
          <span className="page-label">
            OVERVIEW
          </span>

          <div className="dashboard-title-row">
            <div>
              <h1>
                Land Records Dashboard
              </h1>

              <p>
                Manage, digitize, and verify your land records from one place.
              </p>
            </div>
          </div>

          <div className="dashboard-header-meta">
            <span className="dashboard-meta-item">
              <span className="dashboard-meta-dot" />
              {records.length} total records
            </span>

            <span className="dashboard-meta-divider" />

            <span className="dashboard-meta-item">
              {verifiedCount} verified
            </span>
          </div>
        </div>

        <button
          type="button"
          className="dashboard-primary-btn dashboard-home-upload-btn"
          onClick={handleNewUpload}
        >
          <Plus size={18} />
          Upload Record
        </button>
      </div>

      <section className="dashboard-stat-grid dashboard-home-stats">
        <div className="dashboard-stat-card dashboard-stat-primary">
          <div className="stat-card-topline">
            <div className="stat-icon stat-blue">
              <FileText size={21} />
            </div>

            <span className="stat-card-label">
              RECORDS
            </span>
          </div>

          <div className="stat-card-value-row">
            <strong>{records.length}</strong>
            <span className="stat-card-caption">
              Total records
            </span>
          </div>

          <p className="stat-card-description">
            All land records currently in the workspace.
          </p>
        </div>

        <div className="dashboard-stat-card">
          <div className="stat-card-topline">
            <div className="stat-icon stat-green">
              <CheckCircle2 size={21} />
            </div>

            <span className="stat-card-label">
              VERIFIED
            </span>
          </div>

          <div className="stat-card-value-row">
            <strong>{verifiedCount}</strong>
            <span className="stat-card-caption">
              {completionPercentage}% complete
            </span>
          </div>

          <p className="stat-card-description">
            Records ready for use after verification.
          </p>
        </div>

        <div className="dashboard-stat-card">
          <div className="stat-card-topline">
            <div className="stat-icon stat-orange">
              <AlertCircle size={21} />
            </div>

            <span className="stat-card-label">
              ATTENTION
            </span>
          </div>

          <div className="stat-card-value-row">
            <strong>{reviewCount}</strong>
            <span className="stat-card-caption">
              Needs review
            </span>
          </div>

          <p className="stat-card-description">
            Records that may require manual correction.
          </p>
        </div>

        <div className="dashboard-stat-card">
          <div className="stat-card-topline">
            <div className="stat-icon stat-purple">
              <Clock3 size={21} />
            </div>

            <span className="stat-card-label">
              PROCESSING
            </span>
          </div>

          <div className="stat-card-value-row">
            <strong>{processingCount}</strong>
            <span className="stat-card-caption">
              In progress
            </span>
          </div>

          <p className="stat-card-description">
            Documents currently being processed.
          </p>
        </div>
      </section>


<VillageMap
  records={records.map((record) => ({
    id: String(record.id),
    ownerName: record.ownerName,
    surveyNumber: record.surveyNumber,
    village: record.village,
    district: record.district,
    status: record.status,
  }))}
/>

      <div className="dashboard-content-grid dashboard-home-content">
        <section className="dashboard-panel dashboard-recent-panel">
          <div className="panel-header dashboard-section-header">
            <div>
              <span className="dashboard-section-kicker">
                ACTIVITY
              </span>

              <h2>
                Recent Records
              </h2>

              <p>
                The latest land records in your workspace.
              </p>
            </div>

            <button
              type="button"
              className="text-button dashboard-view-all-btn"
              onClick={() =>
                handleNavigation('records')
              }
            >
              View all
              <span aria-hidden="true">→</span>
            </button>
          </div>

          {records.length === 0 ? (
            <div className="empty-state dashboard-empty-state">
              <div className="dashboard-empty-icon">
                <FileText size={28} />
              </div>

              <h3>
                No records yet
              </h3>

              <p>
                Upload your first land record to begin digitizing your workspace.
              </p>

              <button
                type="button"
                className="dashboard-primary-btn"
                onClick={handleNewUpload}
              >
                <Upload size={17} />
                Upload Record
              </button>
            </div>
          ) : (
            <div className="recent-record-list dashboard-recent-list">
              {records.slice(0, 5).map((record) => (
                <button
                  type="button"
                  className="recent-record recent-record-button dashboard-recent-record"
                  key={record.id}
                  onClick={() => handleOpenRecord(record)}
                  aria-label={`Open ${record.ownerName} record`}
                >
                  <div className="recent-record-icon">
                    <FileText size={19} />
                  </div>

                  <div className="recent-record-info">
                    <strong>
                      {record.ownerName}
                    </strong>

                    <span>
                      {record.id} · Survey No. {record.surveyNumber} · {record.village}
                    </span>
                  </div>

                  <div className="recent-record-meta">
                    {renderStatus(record.status)}

                    <small>
                      {record.createdAt}
                    </small>
                  </div>

                  <span
                    className="dashboard-record-arrow"
                    aria-hidden="true"
                  >
                    →
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="dashboard-panel quick-actions-panel dashboard-actions-panel">
          <div className="panel-header dashboard-section-header">
            <div>
              <span className="dashboard-section-kicker">
                WORKFLOW
              </span>

              <h2>
                Quick Actions
              </h2>

              <p>
                Common tasks for managing your records.
              </p>
            </div>
          </div>

          <div className="dashboard-quick-actions">
            <button
              type="button"
              className="quick-action"
              onClick={handleNewUpload}
            >
              <div className="quick-action-icon">
                <Upload size={20} />
              </div>

              <div>
                <strong>
                  Upload Land Record
                </strong>

                <span>
                  Scan and extract information from a document.
                </span>
              </div>

              <span className="quick-action-arrow" aria-hidden="true">
                →
              </span>
            </button>

            <button
              type="button"
              className="quick-action"
              onClick={handleReviewLatestRecord}
            >
              <div className="quick-action-icon">
                <ShieldCheck size={20} />
              </div>

              <div>
                <strong>
                  Review Validation
                </strong>

                <span>
                  Check the latest extracted record.
                </span>
              </div>

              <span className="quick-action-arrow" aria-hidden="true">
                →
              </span>
            </button>

            <button
              type="button"
              className="quick-action"
              onClick={() =>
                handleNavigation('records')
              }
            >
              <div className="quick-action-icon">
                <Search size={20} />
              </div>

              <div>
                <strong>
                  Search Records
                </strong>

                <span>
                  Find and review existing records quickly.
                </span>
              </div>

              <span className="quick-action-arrow" aria-hidden="true">
                →
              </span>
            </button>
          </div>

          <div className="dashboard-progress-card">
            <div className="dashboard-progress-heading">
              <div>
                <span>
                  Verification Progress
                </span>

                <small>
                  Keep your records complete and verified.
                </small>
              </div>

              <strong>
                {completionPercentage}%
              </strong>
            </div>

            <div
              className="progress-track"
              aria-label={`Verification progress ${completionPercentage}%`}
            >
              <div
                className="progress-fill"
                style={{
                  width: `${completionPercentage}%`,
                }}
              />
            </div>

            <div className="dashboard-progress-footer">
              <span>
                {verifiedCount} verified
              </span>

              <span>
                {reviewCount} need review
              </span>
            </div>
          </div>
        </section>
      </div>
    </>
  )

  const renderUploadPage = () => (
    <>
      <div className="dashboard-header">
        <div>
          <span className="page-label">
            DOCUMENT PROCESSING
          </span>

          <h1>
            Upload Land Record
          </h1>

          <p>
            Upload a scanned land-record PDF or image to extract
            structured information.
          </p>
        </div>
      </div>

      <section className="upload-panel">
        <div className="upload-panel-inner">
          <div className="upload-large-icon">
            <Upload size={30} />
          </div>

          <h2>
            Upload your document
          </h2>

          <p>
            Supported formats: PDF, JPG, PNG, WEBP, BMP and TIFF.
            Maximum file size is 10 MB.
          </p>

          <label
            htmlFor="dashboard-file-upload"
            className={`large-upload-zone ${
              isProcessing
                ? 'large-upload-zone-loading'
                : ''
            }`}
          >
            <FileText size={30} />

            <strong>
              {isProcessing
                ? 'Processing document...'
                : selectedFile
                  ? selectedFile.name
                  : 'Choose a land-record document'}
            </strong>

            <span>
              {isProcessing
                ? 'OCR is extracting information. Please wait.'
                : 'Click here to browse files'}
            </span>
          </label>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '12px',
              margin: '18px 0',
              color: '#64748b',
              fontSize: '14px',
            }}
          >
            <span
              style={{
                height: '1px',
                flex: 1,
                background: '#e2e8f0',
              }}
            />
            <span>OR</span>
            <span
              style={{
                height: '1px',
                flex: 1,
                background: '#e2e8f0',
              }}
            />
          </div>

          {!cameraOpen ? (
            <button
              type="button"
              className="dashboard-secondary-btn"
              onClick={() => void startCamera()}
              disabled={isProcessing}
              style={{
                width: '100%',
                justifyContent: 'center',
                marginBottom: '14px',
              }}
            >
              <span aria-hidden="true">📷</span>
              Take Photo with Camera
            </button>
          ) : (
            <div
              style={{
                marginBottom: '16px',
                border: '1px solid #dbe3ef',
                borderRadius: '16px',
                padding: '14px',
                background: '#f8fafc',
              }}
            >
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{
                  display: 'block',
                  width: '100%',
                  maxHeight: '420px',
                  objectFit: 'cover',
                  borderRadius: '12px',
                  background: '#0f172a',
                }}
              />

              <div
                style={{
                  display: 'flex',
                  gap: '10px',
                  marginTop: '12px',
                }}
              >
                <button
                  type="button"
                  className="dashboard-primary-btn"
                  onClick={() => void captureCameraPhoto()}
                  style={{ flex: 1, justifyContent: 'center' }}
                >
                  📸 Capture Photo
                </button>

                <button
                  type="button"
                  className="dashboard-secondary-btn"
                  onClick={stopCamera}
                  style={{ flex: 1, justifyContent: 'center' }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {cameraError && (
            <div className="dashboard-error">
              <AlertCircle size={18} />
              <span>{cameraError}</span>
            </div>
          )}

          <input
            ref={fileInputRef}
            id="dashboard-file-upload"
            type="file"
            hidden
            accept=".pdf,.jpg,.jpeg,.png,.webp,.bmp,.tif,.tiff,image/*,application/pdf"
            disabled={isProcessing}
            onChange={handleFileChange}
          />

          {uploadError && (
            <div className="dashboard-error">
              <AlertCircle size={18} />

              <span>
                {uploadError}
              </span>
            </div>
          )}

          {isProcessing && (
            <div className="dashboard-processing">
              <div className="dashboard-spinner" />

              <span>
                Reading document and extracting fields...
              </span>
            </div>
          )}

          {selectedFile && !isProcessing && (
            <div className="upload-selected">
              <div>
                <FileText size={18} />

                <div>
                  <strong>
                    {selectedFile.name}
                  </strong>

                  <span>
                    {(
                      selectedFile.size /
                      1024 /
                      1024
                    ).toFixed(2)}{' '}
                    MB
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={clearUpload}
                aria-label="Remove selected file"
              >
                <X size={18} />
              </button>
            </div>
          )}

          <div className="upload-note">
            <ShieldCheck size={17} />

            <span>
              Your document will be processed locally by the
              LandLens OCR service during this prototype stage.
            </span>
          </div>
        </div>
      </section>
    </>
  )

  const renderRecordsPage = () => (
    <>
      <div className="dashboard-header">
        <div>
          <span className="page-label">
            RECORD MANAGEMENT
          </span>

          <h1>
            Land Records
          </h1>

          <p>
            Search and review your digitized land records.
          </p>
        </div>

        <button
          type="button"
          className="dashboard-primary-btn"
          onClick={handleNewUpload}
        >
          <Plus size={18} />
          Upload Record
        </button>
      </div>

      <section className="records-panel">
        <div className="records-toolbar">
          <div className="records-toolbar-left">
            <div className="search-box">
              <Search size={18} />

              <input
                type="search"
                placeholder="Search owner, survey number, village..."
                value={searchQuery}
                onChange={(event) =>
                  setSearchQuery(event.target.value)
                }
              />
            </div>

            <label className="records-control">
              <span>Status</span>
              <select
                value={recordFilter}
                onChange={(event) =>
                  setRecordFilter(event.target.value as RecordFilter)
                }
              >
                <option value="All">All Status</option>
                <option value="Verified">Verified</option>
                <option value="Needs Review">Needs Review</option>
                <option value="Processing">Processing</option>
              </select>
            </label>

            <label className="records-control">
              <span>Sort</span>
              <select
                value={recordSort}
                onChange={(event) =>
                  setRecordSort(event.target.value as RecordSort)
                }
              >
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
                <option value="owner-asc">Owner A–Z</option>
                <option value="owner-desc">Owner Z–A</option>
              </select>
            </label>
          </div>

          <span className="record-count">
            {filteredRecords.length} record
            {filteredRecords.length === 1
              ? ''
              : 's'}
          </span>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="empty-state records-empty">
            <Search size={30} />

            <h3>
              No records found
            </h3>

            <p>
              Try a different search term or clear the active filters.
            </p>

            <button
              type="button"
              className="dashboard-secondary-btn"
              onClick={handleClearRecordFilters}
            >
              Clear Filters
            </button>
          </div>
      
) : recordsLoading ? (
  <div className="records-table-wrapper">
    <p>Loading saved land records...</p>
  </div>
) : recordsError ? (
  <div className="records-table-wrapper">
    <p role="alert">{recordsError}</p>
    <button
      type="button"
      onClick={() => window.location.reload()}
    >
      Retry
    </button>
  </div>
) : (
  <div className="records-table-wrapper">

            <table className="records-table">
              <thead>
                <tr>
                  <th>
                    Owner
                  </th>

                  <th>
                    Survey Number
                  </th>

                  <th>
                    Village
                  </th>

                  <th>
                    District
                  </th>

                  <th>
                    Status
                  </th>

                  <th>
                    Added
                  </th>

                  <th>
                    Action
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredRecords.map((record) => (
                  <tr
                    key={record.id}
                    className="record-table-row"
                    onClick={() => handleOpenRecord(record)}
                  >
                    <td>
                      <div className="table-owner">
                        <div className="table-avatar">
                          {record.ownerName
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <div>
                          <strong>
                            {record.ownerName}
                          </strong>

                          <span>
                            {record.id}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td>
                      {record.surveyNumber}
                    </td>

                    <td>
                      {record.village}
                    </td>

                    <td>
                      {record.district}
                    </td>

                    <td>
                      {renderStatus(record.status)}
                    </td>

                    <td>
                      {record.createdAt}
                    </td>

                    <td>
                      <button
                        type="button"
                        className="record-open-btn"
                        onClick={(event) => {
                          event.stopPropagation()
                          handleOpenRecord(record)
                        }}
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )

  const currentRecord = currentRecordId
    ? records.find((record) => record.id === currentRecordId) || null
    : null

  const renderValidationPage = () => (
    <>
      <div className="dashboard-header">
        <div>
          <span className="page-label">
            {currentRecord
              ? `RECORD ${currentRecord.id}`
              : 'VALIDATION'}
          </span>

          <h1>
            {currentRecord
              ? 'Record Details'
              : 'Record Validation'}
          </h1>

          <p>
            {currentRecord
              ? 'Review, correct, and verify the selected land record.'
              : 'Review and correct the information extracted from the latest land-record document.'}
          </p>
        </div>

        <div className="validation-header-actions">
          {currentRecord && (
            <button
              type="button"
              className="dashboard-secondary-btn"
              onClick={() => {
                setActivePage('records')
                setMobileMenuOpen(false)
              }}
            >
              <ArrowLeft size={17} />
              Back to Records
            </button>
          )}

          <button
            type="button"
            className="dashboard-primary-btn"
            onClick={handleNewUpload}
          >
            <Upload size={18} />
            Process Another
          </button>
        </div>
      </div>

      {!ocrFields && !validation ? (
        <section className="validation-empty">
          <div className="validation-empty-icon">
            <ShieldCheck size={30} />
          </div>

          <h2>
            No record to validate
          </h2>

          <p>
            Upload a land record first. The extracted fields
            and validation result will appear here.
          </p>

          <button
            type="button"
            className="dashboard-primary-btn"
            onClick={handleNewUpload}
          >
            <Upload size={17} />
            Upload Land Record
          </button>
        </section>
      ) : (
        <div className="validation-grid">
          {currentRecord && (
            <section className="record-details-card full-width">
              <div className="record-details-heading">
                <div className="record-details-icon">
                  <FileText size={22} />
                </div>

                <div>
                  <span className="record-details-label">
                    SELECTED RECORD
                  </span>

                  <h2>
                    {currentRecord.ownerName}
                  </h2>

                  <p>
                    {currentRecord.id} · {currentRecord.fileName}
                  </p>
                </div>

                <div className="record-details-status">
                  {renderStatus(currentRecord.status)}
                </div>
              </div>

              <div className="record-details-meta">
                <div>
                  <span>Survey Number</span>
                  <strong>{currentRecord.surveyNumber}</strong>
                </div>

                <div>
                  <span>Village</span>
                  <strong>{currentRecord.village}</strong>
                </div>

                <div>
                  <span>District</span>
                  <strong>{currentRecord.district}</strong>
                </div>

                <div>
                  <span>Added</span>
                  <strong>{currentRecord.createdAt}</strong>
                </div>
              </div>

              <div className="record-details-summary">
                <div>
                  <span>Record ID</span>
                  <strong>{currentRecord.id}</strong>
                </div>

                <div>
                  <span>Source Document</span>
                  <strong>{currentRecord.fileName}</strong>
                </div>

                <div>
                  <span>Verification</span>
                  <strong>
                    {currentRecord.status === 'Verified'
                      ? 'Ready for use'
                      : currentRecord.status === 'Needs Review'
                        ? 'Manual review required'
                        : 'Processing in progress'}
                  </strong>
                </div>
              </div>
            </section>
          )}

          <section className="validation-panel">
            <div className="panel-header">
              <div>
                <h2>
                  Extracted Information
                </h2>

                <p>
                  Review and correct the information identified
                  by OCR.
                </p>
              </div>

              <FileText size={22} />
            </div>

            {editableFields && (
              <div className="validation-fields">
                <div className="validation-field">
                  <label htmlFor="owner-name">
                    Owner Name
                  </label>

                  <input
                    id="owner-name"
                    type="text"
                    value={
                      editableFields.owner_name
                    }
                    placeholder="Enter owner name"
                    onChange={(event) =>
                      handleFieldChange(
                        'owner_name',
                        event.target.value
                      )
                    }
                  />
                </div>

                <div className="validation-field">
                  <label htmlFor="survey-number">
                    Survey Number
                  </label>

                  <input
                    id="survey-number"
                    type="text"
                    value={
                      editableFields.survey_number
                    }
                    placeholder="Enter survey number"
                    onChange={(event) =>
                      handleFieldChange(
                        'survey_number',
                        event.target.value
                      )
                    }
                  />
                </div>

                <div className="validation-field">
                  <label htmlFor="village">
                    Village
                  </label>

                  <input
                    id="village"
                    type="text"
                    value={
                      editableFields.village
                    }
                    placeholder="Enter village"
                    onChange={(event) =>
                      handleFieldChange(
                        'village',
                        event.target.value
                      )
                    }
                  />
                </div>

                <div className="validation-field">
                  <label htmlFor="district">
                    District
                  </label>

                  <input
                    id="district"
                    type="text"
                    value={
                      editableFields.district
                    }
                    placeholder="Enter district"
                    onChange={(event) =>
                      handleFieldChange(
                        'district',
                        event.target.value
                      )
                    }
                  />
                </div>
              </div>
            )}

            <div className="validation-edit-note">
              <AlertCircle size={16} />

              <span>
                OCR may occasionally produce incorrect or
                incomplete values. Review the fields before
                verification.
              </span>
            </div>
          </section>

          <section
            className={`validation-panel validation-summary ${
              validation?.is_valid
                ? 'validation-panel-success'
                : 'validation-panel-warning'
            }`}
          >
            <div className="panel-header">
              <div>
                <h2>
                  Validation Result
                </h2>

                <p>
                  Automated completeness check.
                </p>
              </div>

              {validation?.is_valid ? (
                <CheckCircle2 size={25} />
              ) : (
                <AlertCircle size={25} />
              )}
            </div>

            {verificationMessage && (
              <div className="verification-success-message">
                <CheckCircle2 size={18} />
                <span>{verificationMessage}</span>
              </div>
            )}

            <div className="validation-main-result">
              {validation?.is_valid ? (
                <CheckCircle2 size={42} />
              ) : (
                <AlertCircle size={42} />
              )}

              <strong>
                {validation?.is_valid
                  ? 'Record Complete'
                  : 'Record Incomplete'}
              </strong>

              <p>
                {validation?.message ||
                  'Validation result is not available.'}
              </p>
            </div>

            {validation &&
              validation.missing_fields.length > 0 && (
                <div className="missing-fields-box">
                  <strong>
                    Fields requiring attention
                  </strong>

                  <ul>
                    {validation.missing_fields.map(
                      (field) => (
                        <li key={field}>
                          {field}
                        </li>
                      )
                    )}
                  </ul>
                </div>
              )}

            <div className="validation-actions">
              <button
                type="button"
                className="validation-review-btn"
                onClick={handleMarkForReview}
              >
                <AlertCircle size={17} />
                Mark for Review
              </button>

              <button
                type="button"
                className="validation-verify-btn"
                onClick={handleVerifyRecord}
                disabled={
                  !editableFields ||
                  !validation?.is_valid
                }
              >
                <CheckCircle2 size={17} />
                Verify Record
              </button>
            </div>
          </section>

          {ocrText && (
            <section className="validation-panel full-width">
              <details>
                <summary>
                  <strong>
                    View Raw OCR Text
                  </strong>

                  <span>
                    Expand
                  </span>
                </summary>

                <pre className="ocr-text">
                  {ocrText}
                </pre>
              </details>
            </section>
          )}
        </div>
      )}
    </>
  )

  return (
    <div className="dashboard-app">
      <aside
        className={`dashboard-sidebar ${
          mobileMenuOpen
            ? 'dashboard-sidebar-open'
            : ''
        }`}
      >
        <div className="sidebar-logo">
          <span className="sidebar-logo-icon">
            L
          </span>

          <span>
            LandLens
          </span>
        </div>

        <div className="sidebar-section-title">
          WORKSPACE
        </div>

        <nav className="sidebar-nav">
          <button
            type="button"
            className={
              activePage === 'dashboard'
                ? 'sidebar-link sidebar-link-active'
                : 'sidebar-link'
            }
            onClick={() =>
              handleNavigation('dashboard')
            }
          >
            <LayoutDashboard size={19} />
            Dashboard
          </button>

          <button
            type="button"
            className={
              activePage === 'upload'
                ? 'sidebar-link sidebar-link-active'
                : 'sidebar-link'
            }
            onClick={handleNewUpload}
          >
            <Upload size={19} />
            Upload Record
          </button>

          <button
            type="button"
            className={
              activePage === 'records'
                ? 'sidebar-link sidebar-link-active'
                : 'sidebar-link'
            }
            onClick={() =>
              handleNavigation('records')
            }
          >
            <FileText size={19} />
            Records
          </button>

          <button
            type="button"
            className={
              activePage === 'validation'
                ? 'sidebar-link sidebar-link-active'
                : 'sidebar-link'
            }
            onClick={() =>
              handleNavigation('validation')
            }
          >
            <ShieldCheck size={19} />
            Validation
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="user-card">
            <div className="user-avatar">
              R
            </div>

            <div>
              <strong>
                User
              </strong>

              <span>
                Land Records Officer
              </span>
            </div>
          </div>

          <button
            type="button"
            className="sidebar-logout"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            Logout
          </button>


          


        </div>
      </aside>

      {mobileMenuOpen && (
        <button
          type="button"
          className="mobile-overlay"
          aria-label="Close menu"
          onClick={() =>
            setMobileMenuOpen(false)
          }
        />
      )}

      <div className="dashboard-main">
        <header className="dashboard-topbar">
          <button
            type="button"
            className="mobile-menu-button"
            onClick={() =>
              setMobileMenuOpen(true)
            }
            aria-label="Open menu"
          >
            <Menu size={22} />
          </button>

          <div className="topbar-title">
            Land Record Management
          </div>

          <div className="topbar-right">
  <ThemeToggle />

  <span className="system-status">
    <span className="system-status-dot" />
    System Online
  </span>
</div>
        </header>

        <main className="dashboard-page">
          {activePage === 'dashboard' &&
            renderDashboardHome()}

          {activePage === 'upload' &&
            renderUploadPage()}

          {activePage === 'records' &&
            renderRecordsPage()}

          {activePage === 'validation' &&
            renderValidationPage()}
        </main>
      </div>
    </div>
  )
}

export default Dashboard