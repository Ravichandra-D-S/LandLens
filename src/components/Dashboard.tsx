import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  FileText,
  HelpCircle,
  History,
  Settings,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react'

import {
  fetchLandRecords,
  updateLandRecordStatus,
} from '../services/api'
import { useBackendHealth } from '../hooks/useBackendHealth'
import { useOcrWorkflow } from '../hooks/useOcrWorkflow'
import { useTheme } from '../hooks/useTheme'
import {
  type AppPage,
  type EditableFields,
  type LandRecord,
  type RecordStatus,
  type ToastItem,
  type ValidationResult,
  editableFieldsFromRecord,
  mapApiRecord,
  toApiEditableFields,
} from '../types/landRecord'
import {
  DEFAULT_RECORDS_FILTER,
  type RecordsFilterState,
  validateEditableFields,
} from '../utils/recordsFilter'
import AppShell from './layout/AppShell'
import OcrWorkspacePage from './ocr/OcrWorkspacePage'
import OverviewPage from './overview/OverviewPage'
import RecordsPage from './records/RecordsPage'
import ThemeToggle from './ThemeToggle'
import Button from './ui/Button'
import StatusBadge from './ui/StatusBadge'
import VillageMap from './VillageMap'
import './Dashboard.css'

type OCRFields = {
  owner_name: string | null
  survey_number: string | null
  village: string | null
  district: string | null
  taluk?: string | null
  hobli?: string | null
  area?: string | null
  area_unit?: string | null
}

function createToastId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

type DashboardProps = {
  onExitWorkspace?: () => void
}

export default function Dashboard({ onExitWorkspace }: DashboardProps) {
  const [activePage, setActivePage] = useState<AppPage>('overview')

  const [records, setRecords] = useState<LandRecord[]>([])
  const [recordsLoading, setRecordsLoading] = useState(true)
  const [recordsError, setRecordsError] = useState('')

  const [recordsFilters, setRecordsFilters] = useState<RecordsFilterState>(
    DEFAULT_RECORDS_FILTER
  )

  const [ocrFields, setOCRFields] = useState<OCRFields | null>(null)
  const [editableFields, setEditableFields] = useState<EditableFields | null>(
    null
  )
  const [ocrText, setOCRText] = useState('')
  const [validation, setValidation] = useState<ValidationResult | null>(null)
  const [currentRecordId, setCurrentRecordId] = useState<string | null>(null)

  const [isSavingStatus, setIsSavingStatus] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [verificationMessage, setVerificationMessage] = useState('')
  const [verificationQueueSearch, setVerificationQueueSearch] = useState('')

  const [toasts, setToasts] = useState<ToastItem[]>([])

  const health = useBackendHealth()
  const { theme, setTheme } = useTheme()

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id))
  }, [])

  const pushToast = useCallback(
    (type: ToastItem['type'], title: string, message?: string) => {
      const id = createToastId()
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message }])
      window.setTimeout(() => {
        dismissToast(id)
      }, 4500)
    },
    [dismissToast]
  )

  const loadRecords = useCallback(async () => {
    setRecordsLoading(true)
    setRecordsError('')

    try {
      const savedRecords = await fetchLandRecords()
      setRecords(savedRecords.map(mapApiRecord))
      setRecordsError('')
    } catch (error) {
      console.error('Failed to load land records:', error)
      setRecordsError(
        error instanceof Error
          ? error.message
          : 'Unable to load saved records. Please check your backend connection.'
      )
    } finally {
      setRecordsLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadInitialRecords() {
      try {
        const savedRecords = await fetchLandRecords()
        if (!cancelled) {
          setRecords(savedRecords.map(mapApiRecord))
          setRecordsError('')
        }
      } catch (error) {
        console.error('Failed to load land records:', error)
        if (!cancelled) {
          setRecordsError(
            error instanceof Error
              ? error.message
              : 'Unable to load saved records. Please check your backend connection.'
          )
        }
      } finally {
        if (!cancelled) {
          setRecordsLoading(false)
        }
      }
    }

    void loadInitialRecords()

    return () => {
      cancelled = true
    }
  }, [])

  const verifiedCount = useMemo(
    () => records.filter((record) => record.status === 'Verified').length,
    [records]
  )

  const reviewCount = useMemo(
    () => records.filter((record) => record.status === 'Needs Review').length,
    [records]
  )

  const missingCoordsCount = useMemo(
    () =>
      records.filter(
        (record) => record.latitude === null || record.longitude === null
      ).length,
    [records]
  )

  const handleRecordCreatedFromOcr = useCallback((newRecord: LandRecord) => {
    setRecords((prev) => [newRecord, ...prev])
  }, [])

  const handleRecordUpdatedFromOcr = useCallback((updatedRecord: LandRecord) => {
    setRecords((prev) =>
      prev.map((rec) => (rec.id === updatedRecord.id ? updatedRecord : rec))
    )
  }, [])

  const ocrWorkflow = useOcrWorkflow({
    onRecordCreated: handleRecordCreatedFromOcr,
    onRecordUpdated: handleRecordUpdatedFromOcr,
    onNotify: pushToast,
  })

  const validateFields = (fields: EditableFields): ValidationResult => {
    return validateEditableFields(fields)
  }

  const handleFieldChange = (field: keyof EditableFields, value: string) => {
    if (!editableFields) return

    const updatedFields = {
      ...editableFields,
      [field]: value,
    }

    setEditableFields(updatedFields)
    setValidation(validateFields(updatedFields))

    if (currentRecordId) {
      setRecords((previousRecords) =>
        previousRecords.map((record) => {
          if (record.id !== currentRecordId) return record
          return {
            ...record,
            ownerName: updatedFields.owner_name || 'Not detected',
            surveyNumber: updatedFields.survey_number || 'Not detected',
            village: updatedFields.village || 'Not detected',
            district: updatedFields.district || 'Not detected',
            taluk: updatedFields.taluk,
            hobli: updatedFields.hobli,
            area: updatedFields.area,
            areaUnit: updatedFields.area_unit,
            documentType: updatedFields.document_type,
            documentDate: updatedFields.document_date,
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

    setIsSavingStatus(true)
    try {
      const updatedRecord = await updateLandRecordStatus(
        currentRecordId,
        'Verified',
        toApiEditableFields(editableFields)
      )

      const mapped = mapApiRecord(updatedRecord)
      setRecords((previousRecords) =>
        previousRecords.map((record) =>
          record.id === currentRecordId ? mapped : record
        )
      )

      setVerificationMessage(
        'Record verified successfully. All edited details have been saved.'
      )
      pushToast('success', 'Record verified', `${mapped.ownerName} marked as Verified.`)
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Failed to verify and save the record. Please try again.'
      setVerificationMessage('')
      setUploadError(msg)
      pushToast('error', 'Verification failed', msg)
    } finally {
      setIsSavingStatus(false)
    }
  }

  const handleMarkForReview = async () => {
    if (!currentRecordId) return

    setVerificationMessage('')
    setUploadError('')
    setIsSavingStatus(true)

    try {
      const updatedRecord = await updateLandRecordStatus(
        currentRecordId,
        'Needs Review',
        editableFields
          ? {
              ...toApiEditableFields(editableFields),
              owner_name: editableFields.owner_name.trim() || 'Not detected',
              survey_number:
                editableFields.survey_number.trim() || 'Not detected',
              village: editableFields.village.trim() || 'Not detected',
              district: editableFields.district.trim() || 'Not detected',
            }
          : undefined
      )

      const mapped = mapApiRecord(updatedRecord)
      setRecords((previousRecords) =>
        previousRecords.map((record) =>
          record.id === currentRecordId ? mapped : record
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
      pushToast('warning', 'Returned for review', `${mapped.recordCode} saved as Needs Review.`)
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Failed to mark the record for review. Please try again.'
      setVerificationMessage('')
      setUploadError(msg)
      pushToast('error', 'Update failed', msg)
    } finally {
      setIsSavingStatus(false)
    }
  }

  const handleOpenRecord = (
    record: LandRecord,
    targetPage: AppPage = 'verification'
  ) => {
    if (targetPage === 'ocr') {
      ocrWorkflow.loadExistingRecordIntoOcr(record)
      setActivePage('ocr')
      return
    }

    const fields = editableFieldsFromRecord(record)

    setCurrentRecordId(record.id)
    setOCRFields({
      owner_name: fields.owner_name || null,
      survey_number: fields.survey_number || null,
      village: fields.village || null,
      district: fields.district || null,
      taluk: fields.taluk || null,
      hobli: fields.hobli || null,
      area: fields.area || null,
      area_unit: fields.area_unit || null,
    })
    setEditableFields(fields)
    setOCRText(record.ocrText || '')
    setValidation(validateFields(fields))
    setUploadError('')
    setVerificationMessage('')
    setActivePage(targetPage)
  }

  const handleNewUpload = () => {
    ocrWorkflow.resetWorkflow()
    setActivePage('upload')
  }

 

  const handleSaveRecordChanges = useCallback(
    async (id: string, status: RecordStatus, fields: EditableFields) => {
      const updatedRecord = await updateLandRecordStatus(
        id,
        status,
        toApiEditableFields(fields)
      )

      const mapped = mapApiRecord(updatedRecord)
      setRecords((previousRecords) =>
        previousRecords.map((record) => (record.id === id ? mapped : record))
      )

      pushToast(
        status === 'Verified' ? 'success' : 'info',
        status === 'Verified' ? 'Record verified' : 'Record updated',
        `${mapped.recordCode} (${mapped.ownerName}) saved.`
      )
    },
    [pushToast]
  )

  const handleClearRecordFilters = () => {
    setRecordsFilters(DEFAULT_RECORDS_FILTER)
  }

  const handleLogout = () => {
    if (onExitWorkspace) {
      onExitWorkspace()
    } else {
      window.location.reload()
    }
  }

  const currentRecord = currentRecordId
    ? records.find((record) => record.id === currentRecordId) || null
    : null

  const pendingVerificationRecords = useMemo(() => {
    const query = verificationQueueSearch.trim().toLowerCase()
    return records
      .filter((record) => record.status === 'Needs Review')
      .filter((record) => {
        if (!query) return true
        return [
          record.recordCode,
          record.ownerName,
          record.surveyNumber,
          record.village,
          record.district,
        ].some((value) => (value || '').toLowerCase().includes(query))
      })
      .sort((a, b) => b.createdAtRaw.localeCompare(a.createdAtRaw))
  }, [records, verificationQueueSearch])

  const renderOverviewPage = () => (
    <OverviewPage
      records={records}
      loading={recordsLoading}
      error={recordsError}
      health={health}
      onRetryLoad={() => void loadRecords()}
      onNavigate={setActivePage}
      onStartUpload={handleNewUpload}
      onOpenRecord={(record) => handleOpenRecord(record, 'verification')}
      onFilterByStatus={(status) => {
        setRecordsFilters({
          ...DEFAULT_RECORDS_FILTER,
          status,
        })
        setActivePage('records')
      }}
      onFilterByDistrict={(district) => {
        setRecordsFilters({
          ...DEFAULT_RECORDS_FILTER,
          district,
        })
        setActivePage('records')
      }}
    />
  )

  const renderUploadOrOcrPage = (mode: 'upload' | 'ocr') => (
    <OcrWorkspacePage
      mode={mode}
      records={records}
      step={ocrWorkflow.step}
      selectedFile={ocrWorkflow.selectedFile}
      previewUrl={ocrWorkflow.previewUrl}
      ocrText={ocrWorkflow.ocrText}
      autoFields={ocrWorkflow.autoFields}
      draftFields={ocrWorkflow.draftFields}
      validation={ocrWorkflow.validation}
      savedRecord={ocrWorkflow.savedRecord}
      isProcessing={ocrWorkflow.isProcessing}
      isSaving={ocrWorkflow.isSaving}
      ocrError={ocrWorkflow.ocrError}
      saveError={ocrWorkflow.saveError}
      createCameraFileName={ocrWorkflow.createCameraFileName}
      onResetWorkflow={ocrWorkflow.resetWorkflow}
      onSelectFile={ocrWorkflow.selectFile}
      onRunOcr={ocrWorkflow.runOcr}
      onUpdateField={ocrWorkflow.updateDraftField}
      onResetFieldToOcr={ocrWorkflow.resetFieldToOcr}
      onSaveNewRecord={ocrWorkflow.saveNewRecord}
      onUpdateSavedRecord={ocrWorkflow.updateSavedRecordFields}
      onLoadExistingRecord={ocrWorkflow.loadExistingRecordIntoOcr}
      onOpenVerificationCenter={(record) =>
        handleOpenRecord(record, 'verification')
      }
      onGoToUpload={() => setActivePage('upload')}
    />
  )

  const renderRecordsPage = () => (
    <RecordsPage
      records={records}
      loading={recordsLoading}
      error={recordsError}
      filters={recordsFilters}
      onFiltersChange={setRecordsFilters}
      onResetFilters={handleClearRecordFilters}
      onRetryLoad={() => void loadRecords()}
      onStartUpload={handleNewUpload}
      onSaveRecord={handleSaveRecordChanges}
      onOpenInVerificationCenter={(record) =>
        handleOpenRecord(record, 'verification')
      }
    />
  )

  const renderValidationPage = () => (
    <>
      <div className="dashboard-header">
        <div>
          <span className="page-label">
            {currentRecord
              ? `RECORD ${currentRecord.recordCode}`
              : 'VERIFICATION CENTER'}
          </span>
          <h1>{currentRecord ? 'Record Details & Verification' : 'Verification Center'}</h1>
          <p>
            {currentRecord
              ? 'Review, correct, and explicitly verify the selected land record.'
              : 'Review and correct information extracted from land-record documents.'}
          </p>
        </div>

        <div className="validation-header-actions">
          {currentRecord && (
            <button
              type="button"
              className="dashboard-secondary-btn"
              onClick={() => setActivePage('records')}
            >
              <ArrowLeft size={16} />
              Back to Records
            </button>
          )}

          <button
            type="button"
            className="dashboard-primary-btn"
            onClick={handleNewUpload}
          >
            <Upload size={16} />
            Process Another
          </button>
        </div>
      </div>

      {!ocrFields && !validation ? (
        <section className="verification-queue">
          <div className="verification-queue-heading">
            <div>
              <span className="record-details-label">REVIEW WORKFLOW</span>
              <h2>Pending Verification</h2>
              <p>Inspect records awaiting review before explicitly verifying them.</p>
            </div>
            <div className="verification-queue-count">
              <strong>{records.filter((record) => record.status === 'Needs Review').length}</strong>
              <span>Pending</span>
            </div>
          </div>

          <label className="verification-queue-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              value={verificationQueueSearch}
              onChange={(event) => setVerificationQueueSearch(event.target.value)}
              placeholder="Search owner, record code, survey, village, or district…"
              aria-label="Search pending verification records"
            />
          </label>

          {recordsLoading ? (
            <div className="verification-queue-empty">Loading land records…</div>
          ) : recordsError ? (
            <div className="verification-queue-empty" role="alert">
              {recordsError}
              <button type="button" className="dashboard-secondary-btn" onClick={() => void loadRecords()}>Retry</button>
            </div>
          ) : pendingVerificationRecords.length > 0 ? (
            <div className="verification-queue-list">
              {pendingVerificationRecords.map((record) => (
                <article className="verification-queue-item" key={record.id}>
                  <div className="verification-queue-item-main">
                    <div className="verification-queue-record-title">
                      <strong>{record.ownerName || 'Owner name missing'}</strong>
                      <StatusBadge status={record.status} />
                    </div>
                    <div className="verification-queue-meta">
                      <span><b>Record</b> {record.recordCode || '—'}</span>
                      <span><b>Survey</b> {record.surveyNumber || '—'}</span>
                      <span><b>Village</b> {record.village || '—'}</span>
                      <span><b>District</b> {record.district || '—'}</span>
                      <span><b>Submitted</b> {record.createdAt || '—'}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="verification-queue-review-btn"
                    onClick={() => handleOpenRecord(record, 'verification')}
                  >
                    Review Record <ArrowLeft size={15} className="verification-queue-arrow" />
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="verification-queue-empty">
              <div className="validation-empty-icon"><ShieldCheck size={25} /></div>
              <h3>{verificationQueueSearch ? 'No matching pending records' : 'All caught up'}</h3>
              <p>{verificationQueueSearch ? 'Try another search term.' : 'There are no records awaiting verification right now.'}</p>
              {verificationQueueSearch && (
                <button type="button" className="dashboard-secondary-btn" onClick={() => setVerificationQueueSearch('')}>Clear search</button>
              )}
              <Button onClick={handleNewUpload}><Upload size={16} /> Upload Land Record</Button>
            </div>
          )}
        </section>
      ) : (
        <div className="validation-grid">
          {currentRecord && (
            <section className="record-details-card full-width">
              <div className="record-details-heading">
                <div className="record-details-icon">
                  <FileText size={20} />
                </div>
                <div>
                  <span className="record-details-label">SELECTED RECORD</span>
                  <h2>{currentRecord.ownerName}</h2>
                  <p>
                    {currentRecord.recordCode} · {currentRecord.fileName}
                  </p>
                </div>
                <div className="record-details-status">
                  <StatusBadge status={currentRecord.status} />
                </div>
              </div>

              <div className="record-details-meta">
                <div>
                  <span>Survey Number</span>
                  <strong className="ll-mono">{currentRecord.surveyNumber}</strong>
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
                  <span>Taluk</span>
                  <strong>{currentRecord.taluk || '—'}</strong>
                </div>
                <div>
                  <span>Hobli</span>
                  <strong>{currentRecord.hobli || '—'}</strong>
                </div>
                <div>
                  <span>Land Area</span>
                  <strong>
                    {currentRecord.area
                      ? `${currentRecord.area} ${currentRecord.areaUnit}`.trim()
                      : '—'}
                  </strong>
                </div>
                <div>
                  <span>Document Type</span>
                  <strong>{currentRecord.documentType || '—'}</strong>
                </div>
                <div>
                  <span>Document Date</span>
                  <strong>{currentRecord.documentDate || '—'}</strong>
                </div>
                <div>
                  <span>Added</span>
                  <strong>{currentRecord.createdAt}</strong>
                </div>
              </div>

              <div className="record-details-summary">
                <div>
                  <span>Record Code</span>
                  <strong className="ll-mono">{currentRecord.recordCode}</strong>
                </div>
                <div>
                  <span>Source Document</span>
                  <strong>{currentRecord.fileName}</strong>
                </div>
                <div>
                  <span>Coordinates</span>
                  <strong className="ll-mono">
                    {currentRecord.latitude !== null &&
                    currentRecord.longitude !== null
                      ? `${currentRecord.latitude}, ${currentRecord.longitude}`
                      : 'Not provided'}
                  </strong>
                </div>
                <div>
                  <span>Verification</span>
                  <strong>
                    {currentRecord.status === 'Verified'
                      ? 'Verified by operator'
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
                <h2>Extracted Information</h2>
                <p>Review and correct the structured land-record fields.</p>
              </div>
              <FileText size={20} />
            </div>

            {editableFields && (
              <div className="validation-fields">
                <div className="validation-field">
                  <label htmlFor="owner-name">Owner Name</label>
                  <input
                    id="owner-name"
                    type="text"
                    value={editableFields.owner_name}
                    placeholder="Enter owner name"
                    onChange={(event) =>
                      handleFieldChange('owner_name', event.target.value)
                    }
                  />
                </div>

                <div className="validation-field">
                  <label htmlFor="survey-number">Survey Number</label>
                  <input
                    id="survey-number"
                    type="text"
                    value={editableFields.survey_number}
                    placeholder="Enter survey number"
                    onChange={(event) =>
                      handleFieldChange('survey_number', event.target.value)
                    }
                  />
                </div>

                <div className="validation-field">
                  <label htmlFor="village">Village</label>
                  <input
                    id="village"
                    type="text"
                    value={editableFields.village}
                    placeholder="Enter village"
                    onChange={(event) =>
                      handleFieldChange('village', event.target.value)
                    }
                  />
                </div>

                <div className="validation-field">
                  <label htmlFor="district">District</label>
                  <input
                    id="district"
                    type="text"
                    value={editableFields.district}
                    placeholder="Enter district"
                    onChange={(event) =>
                      handleFieldChange('district', event.target.value)
                    }
                  />
                </div>

                <div className="validation-field">
                  <label htmlFor="taluk">Taluk</label>
                  <input
                    id="taluk"
                    type="text"
                    value={editableFields.taluk}
                    placeholder="Enter taluk"
                    onChange={(event) =>
                      handleFieldChange('taluk', event.target.value)
                    }
                  />
                </div>

                <div className="validation-field">
                  <label htmlFor="hobli">Hobli</label>
                  <input
                    id="hobli"
                    type="text"
                    value={editableFields.hobli}
                    placeholder="Enter hobli"
                    onChange={(event) =>
                      handleFieldChange('hobli', event.target.value)
                    }
                  />
                </div>

                <div className="validation-field">
                  <label htmlFor="area">Land Area</label>
                  <input
                    id="area"
                    type="text"
                    value={editableFields.area}
                    placeholder="Enter land area"
                    onChange={(event) =>
                      handleFieldChange('area', event.target.value)
                    }
                  />
                </div>

                <div className="validation-field">
                  <label htmlFor="area-unit">Area Unit</label>
                  <input
                    id="area-unit"
                    type="text"
                    value={editableFields.area_unit}
                    placeholder="e.g. acres, guntas, sq. ft."
                    onChange={(event) =>
                      handleFieldChange('area_unit', event.target.value)
                    }
                  />
                </div>

                <div className="validation-field">
                  <label htmlFor="document-type">Document Type</label>
                  <input
                    id="document-type"
                    type="text"
                    value={editableFields.document_type}
                    placeholder="e.g. RTC, Pahani"
                    onChange={(event) =>
                      handleFieldChange('document_type', event.target.value)
                    }
                  />
                </div>

                <div className="validation-field">
                  <label htmlFor="document-date">Document Date</label>
                  <input
                    id="document-date"
                    type="date"
                    value={editableFields.document_date}
                    onChange={(event) =>
                      handleFieldChange('document_date', event.target.value)
                    }
                  />
                </div>

                <div className="validation-field">
                  <label htmlFor="latitude">Latitude</label>
                  <input
                    id="latitude"
                    type="number"
                    step="any"
                    value={editableFields.latitude}
                    placeholder="Optional coordinates"
                    onChange={(event) =>
                      handleFieldChange('latitude', event.target.value)
                    }
                  />
                </div>

                <div className="validation-field">
                  <label htmlFor="longitude">Longitude</label>
                  <input
                    id="longitude"
                    type="number"
                    step="any"
                    value={editableFields.longitude}
                    placeholder="Optional coordinates"
                    onChange={(event) =>
                      handleFieldChange('longitude', event.target.value)
                    }
                  />
                </div>
              </div>
            )}

            <div className="validation-edit-note">
              <AlertCircle size={16} />
              <span>
                OCR completeness does not equal verification. Review all fields
                before clicking Verify Record.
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
                <h2>Validation Result</h2>
                <p>Automated completeness check.</p>
              </div>
              {validation?.is_valid ? (
                <CheckCircle2 size={22} />
              ) : (
                <AlertCircle size={22} />
              )}
            </div>

            {verificationMessage && (
              <div className="verification-success-message">
                <CheckCircle2 size={17} />
                <span>{verificationMessage}</span>
              </div>
            )}

            {uploadError && (
              <div
                className="dashboard-error"
                role="alert"
                style={{ margin: '14px 20px 0' }}
              >
                <AlertCircle size={17} />
                <span>{uploadError}</span>
              </div>
            )}

            <div className="validation-main-result">
              {validation?.is_valid ? (
                <CheckCircle2 size={38} />
              ) : (
                <AlertCircle size={38} />
              )}
              <strong>
                {validation?.is_valid ? 'Record Complete' : 'Record Incomplete'}
              </strong>
              <p>
                {validation?.message || 'Validation result is not available.'}
              </p>
            </div>

            {validation && validation.missing_fields.length > 0 && (
              <div className="missing-fields-box">
                <strong>Fields requiring attention</strong>
                <ul>
                  {validation.missing_fields.map((field) => (
                    <li key={field}>{field}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="validation-actions">
              <button
                type="button"
                className="validation-review-btn"
                onClick={() => void handleMarkForReview()}
                disabled={isSavingStatus}
              >
                <AlertCircle size={16} />
                Mark for Review
              </button>

              <button
                type="button"
                className="validation-verify-btn"
                onClick={() => void handleVerifyRecord()}
                disabled={
                  isSavingStatus || !editableFields || !validation?.is_valid
                }
              >
                <CheckCircle2 size={16} />
                Verify Record
              </button>
            </div>
          </section>

          {ocrText && (
            <section className="validation-panel full-width">
              <details open>
                <summary>
                  <strong>Raw OCR Text</strong>
                  <span>Toggle</span>
                </summary>
                <pre className="ocr-text">{ocrText}</pre>
              </details>
            </section>
          )}
        </div>
      )}
    </>
  )

  const renderMapPage = () => (
    <VillageMap
      records={records}
      loading={recordsLoading}
      error={recordsError}
      onRetryLoad={() => void loadRecords()}
      onSaveRecord={handleSaveRecordChanges}
      onOpenInVerificationCenter={(record) =>
        handleOpenRecord(record, 'verification')
      }
    />
  )

  const renderAnalyticsPage = () => (
    <div className="ll-placeholder-card">
      <span className="ll-placeholder-tag">
        <BarChart3 size={13} />
        Phase 7 Implementation Target
      </span>
      <h2 style={{ marginBottom: '8px' }}>Analytics & Reports</h2>
      <p style={{ color: 'var(--ll-text-secondary)', maxWidth: '640px' }}>
        This section will present live charts computed directly from your
        Supabase records ({records.length} loaded: {verifiedCount} verified,{' '}
        {reviewCount} needing review) including district distribution, document
        type breakdown, and CSV export.
      </p>
    </div>
  )

  const renderActivityPage = () => (
    <div className="ll-placeholder-card">
      <span className="ll-placeholder-tag">
        <History size={13} />
        Phase 8 Implementation Target
      </span>
      <h2 style={{ marginBottom: '8px' }}>Activity History</h2>
      <p style={{ color: 'var(--ll-text-secondary)', maxWidth: '640px' }}>
        Activity timelines will be derived strictly from real database{' '}
        <code>created_at</code> and <code>updated_at</code> timestamps plus
        current-session verification events without synthetic logs.
      </p>
    </div>
  )

  const renderSettingsPage = () => (
    <div className="ll-placeholder-card">
      <span className="ll-placeholder-tag">
        <Settings size={13} />
        Workspace Preferences
      </span>
      <h2 style={{ marginBottom: '8px' }}>Settings</h2>
      <p style={{ color: 'var(--ll-text-secondary)', marginBottom: '20px' }}>
        Configure appearance and verify backend service status. Additional
        preferences will be expanded in Phase 8.
      </p>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '16px',
        }}
      >
        <div className="ll-card" style={{ padding: '18px' }}>
          <h3 style={{ fontSize: '15px', marginBottom: '6px' }}>
            Appearance Theme
          </h3>
          <p
            style={{
              fontSize: '13px',
              color: 'var(--ll-text-secondary)',
              marginBottom: '14px',
            }}
          >
            Current active theme: <strong>{theme}</strong>
          </p>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <Button
              size="sm"
              variant={theme === 'light' ? 'primary' : 'secondary'}
              onClick={() => setTheme('light')}
            >
              Light Mode
            </Button>
            <Button
              size="sm"
              variant={theme === 'dark' ? 'primary' : 'secondary'}
              onClick={() => setTheme('dark')}
            >
              Dark Mode
            </Button>
            <ThemeToggle compact />
          </div>
        </div>

        <div className="ll-card" style={{ padding: '18px' }}>
          <h3 style={{ fontSize: '15px', marginBottom: '6px' }}>
            Service Connectivity
          </h3>
          <p
            style={{
              fontSize: '13px',
              color: 'var(--ll-text-secondary)',
              marginBottom: '14px',
            }}
          >
            {health.detail}
          </p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void health.refresh()}
          >
            Re-check Backend Health
          </Button>
        </div>
      </div>
    </div>
  )

  const renderHelpPage = () => (
    <div className="ll-placeholder-card">
      <span className="ll-placeholder-tag">
        <HelpCircle size={13} />
        Platform Guide
      </span>
      <h2 style={{ marginBottom: '8px' }}>Help & Support</h2>
      <p style={{ color: 'var(--ll-text-secondary)', maxWidth: '680px' }}>
        LandLens digitizes scanned land-record images and PDFs using Tesseract
        OCR (English + Kannada), stores extracted records in Supabase with
        status <strong>Needs Review</strong>, and requires explicit operator
        verification before marking a record <strong>Verified</strong>.
      </p>
    </div>
  )

  return (
    <AppShell
      activePage={activePage}
      globalSearch={recordsFilters.globalQuery}
      needsReviewCount={reviewCount}
      missingCoordsCount={missingCoordsCount}
      health={health}
      toasts={toasts}
      onDismissToast={dismissToast}
      onGlobalSearchChange={(value) =>
        setRecordsFilters((prev) => ({ ...prev, globalQuery: value }))
      }
      onGlobalSearchSubmit={() => setActivePage('records')}
      onNavigate={setActivePage}
      onStartUpload={handleNewUpload}
      onLogout={handleLogout}
    >
      {activePage === 'overview' && renderOverviewPage()}
      {activePage === 'records' && renderRecordsPage()}
      {activePage === 'upload' && renderUploadOrOcrPage('upload')}
      {activePage === 'ocr' && renderUploadOrOcrPage('ocr')}
      {activePage === 'verification' && renderValidationPage()}
      {activePage === 'map' && renderMapPage()}
      {activePage === 'analytics' && renderAnalyticsPage()}
      {activePage === 'activity' && renderActivityPage()}
      {activePage === 'settings' && renderSettingsPage()}
      {activePage === 'help' && renderHelpPage()}
    </AppShell>
  )
}
