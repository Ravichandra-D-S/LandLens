import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  FolderOpen,
  Info,
  RotateCcw,
  Save,
  ScanText,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import type { EditableFields, LandRecord, ValidationResult } from '../../types/landRecord'
import {
  type FieldProvenance,
  OCR_FIELD_SPECS,
  type WorkflowStepNumber,
  computeFieldProvenance,
  formatFileSize,
  getProvenanceLabel,
  isPdfUnavailableMessage,
} from '../../utils/ocrWorkflow'
import Button from '../ui/Button'
import EmptyState from '../ui/EmptyState'
import { Skeleton } from '../ui/Skeleton'
import StatusBadge from '../ui/StatusBadge'
import DocumentPreviewPane from './DocumentPreviewPane'
import WorkflowStepper from './WorkflowStepper'
import './OcrWorkspace.css'

type OcrWorkspacePageProps = {
  mode: 'upload' | 'ocr'
  records: LandRecord[]
  step: WorkflowStepNumber
  selectedFile: File | null
  previewUrl: string | null
  ocrText: string
  autoFields: EditableFields | null
  draftFields: EditableFields | null
  validation: ValidationResult | null
  savedRecord: LandRecord | null
  isProcessing: boolean
  isSaving: boolean
  ocrError: string
  saveError: string
  createCameraFileName: () => string
  onResetWorkflow: () => void
  onSelectFile: (file: File) => boolean
  onRunOcr: (fileOverride?: File) => Promise<void>
  onUpdateField: (field: keyof EditableFields, value: string) => void
  onResetFieldToOcr: (field: keyof EditableFields) => void
  onSaveNewRecord: () => Promise<LandRecord | null>
  onUpdateSavedRecord: () => Promise<LandRecord | null>
  onLoadExistingRecord: (record: LandRecord) => void
  onOpenVerificationCenter: (record: LandRecord) => void
  onGoToUpload: () => void
}

export default function OcrWorkspacePage({
  mode,
  records,
  step,
  selectedFile,
  previewUrl,
  ocrText,
  autoFields,
  draftFields,
  validation,
  savedRecord,
  isProcessing,
  isSaving,
  ocrError,
  saveError,
  createCameraFileName,
  onResetWorkflow,
  onSelectFile,
  onRunOcr,
  onUpdateField,
  onResetFieldToOcr,
  onSaveNewRecord,
  onUpdateSavedRecord,
  onLoadExistingRecord,
  onOpenVerificationCenter,
  onGoToUpload,
}: OcrWorkspacePageProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [rightTab, setRightTab] = useState<'fields' | 'raw'>('fields')
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [copiedRaw, setCopiedRaw] = useState(false)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const cameraStreamRef = useRef<MediaStream | null>(null)

  const stopCamera = useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop())
      cameraStreamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraOpen(false)
  }, [])

  useEffect(() => {
    return () => {
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((track) => track.stop())
      }
    }
  }, [])

  const startCamera = async () => {
    setCameraError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported by this browser.')
      return
    }

    try {
      stopCamera()
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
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
          : 'Unable to access the camera. Please check your device and try again.'
      )
    }
  }

  const captureCameraPhoto = async () => {
    const video = videoRef.current
    if (!video || video.readyState < 2) {
      setCameraError('Camera is not ready yet. Please wait a moment.')
      return
    }

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth || 1280
    canvas.height = video.videoHeight || 720
    const context = canvas.getContext('2d')
    if (!context) {
      setCameraError('Unable to capture photo. Please try again.')
      return
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.92)
    )

    if (!blob) {
      setCameraError('Unable to create image from camera frame.')
      return
    }

    const capturedFile = new File([blob], createCameraFileName(), {
      type: 'image/jpeg',
    })
    stopCamera()
    const valid = onSelectFile(capturedFile)
    if (valid) {
      await onRunOcr(capturedFile)
    }
  }

  const handleFileInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      onSelectFile(file)
    }
    if (event.target) {
      event.target.value = ''
    }
  }

  const handleDrop = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setIsDragging(false)
    if (isProcessing) return
    const file = event.dataTransfer.files?.[0]
    if (file) {
      onSelectFile(file)
    }
  }

  const handleCopyRaw = async () => {
    if (!ocrText) return
    try {
      await navigator.clipboard.writeText(ocrText)
      setCopiedRaw(true)
      window.setTimeout(() => setCopiedRaw(false), 1800)
    } catch {
      // Clipboard may be restricted.
    }
  }

  const provenanceCounts = useMemo(() => {
    const counts: Record<FieldProvenance, number> = {
      'auto-extracted': 0,
      'user-edited': 0,
      missing: 0,
      saved: 0,
      verified: 0,
    }

    if (!draftFields) return counts

    for (const spec of OCR_FIELD_SPECS) {
      const p = computeFieldProvenance(
        spec.key,
        draftFields[spec.key],
        autoFields,
        savedRecord
      )
      counts[p] += 1
    }
    return counts
  }, [autoFields, draftFields, savedRecord])

  const hasUnsavedPostSaveEdits = Boolean(
    savedRecord && provenanceCounts['user-edited'] > 0
  )

  const hasWorkspaceSession = Boolean(
    selectedFile || draftFields || ocrText || savedRecord || isProcessing
  )

  const showUploadDropzone =
    mode === 'upload' && !hasWorkspaceSession

  return (
    <div className="ocr-page">
      {/* Header */}
      <div className="ocr-header">
        <div>
          <span className="page-label">
            {mode === 'upload'
              ? 'DOCUMENT INGESTION'
              : 'INTELLIGENT OCR WORKSPACE'}
          </span>
          <h1>
            {mode === 'upload'
              ? 'Document Upload & Digitization'
              : 'OCR Extraction & Field Review'}
          </h1>
          <p>
            Upload scanned land records (image or PDF), inspect Tesseract
            English + Kannada extraction side-by-side, and save structured data.
          </p>
        </div>

        <div className="ocr-header-actions">
          {mode === 'ocr' && records.length > 0 && (
            <label className="ocr-record-picker">
              <span>Inspect Saved Record</span>
              <select
                value={savedRecord?.id || ''}
                onChange={(e) => {
                  const found = records.find((r) => r.id === e.target.value)
                  if (found) onLoadExistingRecord(found)
                }}
              >
                <option value="">Select a saved record...</option>
                {records.map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    {rec.recordCode} — {rec.ownerName} ({rec.surveyNumber})
                  </option>
                ))}
              </select>
            </label>
          )}

          {hasWorkspaceSession && (
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                stopCamera()
                onResetWorkflow()
              }}
              disabled={isProcessing || isSaving}
            >
              <RotateCcw size={15} />
              New Document
            </Button>
          )}
        </div>
      </div>

      {/* 6-Step Guided Stepper */}
      <WorkflowStepper
        currentStep={step}
        isProcessing={isProcessing}
        isSaved={Boolean(savedRecord)}
        hasError={Boolean(ocrError || saveError)}
      />

      {/* Empty state on OCR Processing tab when no document is active */}
      {mode === 'ocr' && !hasWorkspaceSession ? (
        <EmptyState
          icon={<ScanText size={24} />}
          title="No document loaded in OCR workspace"
          description="Upload a new land-record image or PDF, or choose a saved record from the selector above to review its OCR output and fields."
          action={
            <Button onClick={onGoToUpload}>
              <Upload size={16} />
              Go to Document Upload
            </Button>
          }
        />
      ) : showUploadDropzone ? (
        /* Step 1 Upload Intake Card */
        <section className="ll-card ocr-upload-card">
          <label
            htmlFor="ocr-file-input"
            className={`ocr-dropzone ${isDragging ? 'is-dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <div className="ocr-dropzone-icon">
              <Upload size={26} />
            </div>

            <strong>Drag and drop your land record here</strong>
            <span>
              Or click to browse files · PDF, JPG, PNG, WEBP, BMP, TIFF (max 10
              MB)
            </span>

            <span className="ocr-browse-pill">
              <FolderOpen size={14} />
              Browse Files
            </span>
          </label>

          <input
            ref={fileInputRef}
            id="ocr-file-input"
            type="file"
            hidden
            accept=".pdf,.jpg,.jpeg,.png,.webp,.bmp,.tif,.tiff,image/*,application/pdf"
            disabled={isProcessing}
            onChange={handleFileInput}
          />

          <div className="ocr-or-row">
            <span />
            <span>OR CAPTURE LIVE</span>
            <span />
          </div>

          {!cameraOpen ? (
            <Button
              variant="secondary"
              size="lg"
              onClick={() => void startCamera()}
              disabled={isProcessing}
              style={{ width: '100%' }}
            >
              <Camera size={17} />
              Take Photo with Camera
            </Button>
          ) : (
            <div className="ocr-camera-panel">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="ocr-camera-video"
              />
              <div className="ocr-camera-actions">
                <Button
                  size="md"
                  onClick={() => void captureCameraPhoto()}
                  style={{ flex: 1 }}
                >
                  <Camera size={16} />
                  Capture &amp; Extract OCR
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={stopCamera}
                  style={{ flex: 1 }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {cameraError && (
            <div className="ocr-alert ocr-alert-error" role="alert">
              <AlertCircle size={17} />
              <span>{cameraError}</span>
            </div>
          )}

          {ocrError && (
            <div className="ocr-alert ocr-alert-error" role="alert">
              <AlertCircle size={17} />
              <div>
                <strong>File validation error</strong>
                <p>{ocrError}</p>
              </div>
            </div>
          )}

          <div className="ocr-intake-note">
            <Info size={16} />
            <span>
              OCR runs locally through Flask + Tesseract (<code>eng+kan</code>).
              Uploaded records are always saved as <strong>Needs Review</strong>{' '}
              until explicitly verified by an operator.
            </span>
          </div>
        </section>
      ) : (
        /* Split-Screen Document Preview & Intelligent OCR Workspace */
        <div className="ocr-split-layout">
          {/* Left Panel: Original Document Preview + Metadata */}
          <DocumentPreviewPane
            file={selectedFile}
            previewUrl={previewUrl}
            fileName={savedRecord?.fileName || selectedFile?.name || ''}
            recordCode={savedRecord?.recordCode}
          />

          {/* Right Panel: Actions, OCR Status, Extracted Fields & Raw OCR Text */}
          <section className="ll-card ocr-editor-card">
            {/* Top Action Strip when file is selected but OCR hasn't run yet */}
            {selectedFile && !draftFields && !isProcessing && (
              <div className="ocr-ready-banner">
                <div>
                  <span className="ocr-pane-kicker">STEP 2 · READY TO UPLOAD</span>
                  <h2>{selectedFile.name}</h2>
                  <p>
                    {formatFileSize(selectedFile.size)} · Click below to send
                    to Flask Tesseract OCR.
                  </p>
                </div>

                <div className="ocr-ready-actions">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={onResetWorkflow}
                  >
                    <X size={14} />
                    Change File
                  </Button>
                  <Button size="md" onClick={() => void onRunOcr()}>
                    <Sparkles size={15} />
                    Upload &amp; Run OCR
                  </Button>
                </div>
              </div>
            )}

            {/* Real Processing Indicator */}
            {isProcessing && (
              <div className="ocr-processing-panel" role="status">
                <div className="ocr-processing-head">
                  <div className="dashboard-spinner" />
                  <div>
                    <strong>Uploading &amp; running Tesseract OCR...</strong>
                    <p>
                      Extracting English and Kannada text from{' '}
                      {selectedFile?.name}. Waiting for Flask API response.
                    </p>
                  </div>
                </div>

                <div className="ocr-skeleton-grid">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="ocr-skeleton-field">
                      <Skeleton width="85px" height="11px" />
                      <Skeleton width="100%" height="36px" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* OCR Error Handling (including PyMuPDF 503 graceful message) */}
            {ocrError && !isProcessing && (
              <div className="ocr-alert ocr-alert-error" role="alert">
                <AlertCircle size={18} />
                <div style={{ flex: 1 }}>
                  <strong>OCR extraction could not complete</strong>
                  <p>{ocrError}</p>
                  {isPdfUnavailableMessage(ocrError) && (
                    <p className="ocr-pdf-hint">
                      Tip: You can upload a scanned JPG/PNG image or capture a
                      photo with Camera while PyMuPDF PDF rendering is
                      unavailable on this host.
                    </p>
                  )}
                  {selectedFile && (
                    <div style={{ marginTop: '10px', display: 'flex', gap: '8px' }}>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void onRunOcr()}
                      >
                        Retry OCR
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={onResetWorkflow}
                      >
                        Choose Another File
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Extracted Fields & Raw OCR Tabs */}
            {draftFields && !isProcessing && (
              <>
                <div className="ocr-pane-header">
                  <div>
                    <span className="ocr-pane-kicker">
                      {savedRecord
                        ? `STEP 6 · SAVED (${savedRecord.recordCode})`
                        : 'STEPS 4 & 5 · REVIEW & CORRECT'}
                    </span>
                    <h2>Extracted Land Record Data</h2>
                  </div>

                  <div className="ocr-tabs" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={rightTab === 'fields'}
                      className={`ocr-tab-btn ${
                        rightTab === 'fields' ? 'is-active' : ''
                      }`}
                      onClick={() => setRightTab('fields')}
                    >
                      Structured Fields (12)
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={rightTab === 'raw'}
                      className={`ocr-tab-btn ${
                        rightTab === 'raw' ? 'is-active' : ''
                      }`}
                      onClick={() => setRightTab('raw')}
                    >
                      Raw OCR Text
                    </button>
                  </div>
                </div>

                {/* Provenance Legend Strip */}
                <div className="ocr-provenance-strip">
                  <span className="ocr-prov-chip prov-auto-extracted">
                    Auto-Extracted: {provenanceCounts['auto-extracted']}
                  </span>
                  <span className="ocr-prov-chip prov-user-edited">
                    User-Edited: {provenanceCounts['user-edited']}
                  </span>
                  <span className="ocr-prov-chip prov-missing">
                    Missing: {provenanceCounts.missing}
                  </span>
                  {savedRecord && (
                    <span className="ocr-prov-chip prov-saved">
                      Saved: {provenanceCounts.saved}
                    </span>
                  )}
                  {savedRecord?.status === 'Verified' && (
                    <span className="ocr-prov-chip prov-verified">
                      Verified: {provenanceCounts.verified}
                    </span>
                  )}
                </div>

                {/* Save Confirmation Banner */}
                {savedRecord && (
                  <div className="ocr-saved-banner">
                    <div className="ocr-saved-banner-left">
                      <CheckCircle2 size={18} />
                      <div>
                        <div className="ocr-saved-title-row">
                          <strong>Saved to Supabase</strong>
                          <span className="ll-mono">{savedRecord.recordCode}</span>
                          <StatusBadge status={savedRecord.status} size="sm" />
                        </div>
                        <p>
                          Initial status remains <strong>Needs Review</strong>{' '}
                          until explicitly verified in the Verification Center.
                        </p>
                      </div>
                    </div>

                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => onOpenVerificationCenter(savedRecord)}
                    >
                      <ShieldCheck size={14} />
                      Open in Verification Center
                    </Button>
                  </div>
                )}

                {saveError && (
                  <div className="ocr-alert ocr-alert-error" role="alert">
                    <AlertCircle size={17} />
                    <span>{saveError}</span>
                  </div>
                )}

                {rightTab === 'fields' ? (
                  <>
                    {/* Validation Completeness Notice */}
                    {validation && (
                      <div
                        className={`ocr-validation-strip ${
                          validation.is_valid ? 'is-valid' : 'is-incomplete'
                        }`}
                      >
                        {validation.is_valid ? (
                          <CheckCircle2 size={16} />
                        ) : (
                          <AlertCircle size={16} />
                        )}
                        <div>
                          <strong>
                            {validation.is_valid
                              ? 'Required fields complete'
                              : `Missing required fields: ${validation.missing_fields.join(', ')}`}
                          </strong>
                          <span>
                            {validation.is_valid
                              ? 'Ready to save as Needs Review. Verification remains an explicit operator action.'
                              : 'You can fill these in now, or save as Needs Review (blank required fields store as "Not detected").'}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* 12 Editable Fields Grid */}
                    <div className="ocr-fields-grid">
                      {OCR_FIELD_SPECS.map((spec) => {
                        const value = draftFields[spec.key]
                        const provenance = computeFieldProvenance(
                          spec.key,
                          value,
                          autoFields,
                          savedRecord
                        )
                        const canReset =
                          Boolean(autoFields?.[spec.key]) &&
                          value.trim() !== (autoFields?.[spec.key] ?? '').trim()

                        return (
                          <div key={spec.key} className="ocr-field-card">
                            <div className="ocr-field-top">
                              <label htmlFor={`ocr-field-${spec.key}`}>
                                {spec.label}
                                {spec.required && (
                                  <span className="ocr-req-star"> *</span>
                                )}
                              </label>

                              <div className="ocr-field-badges">
                                {canReset && (
                                  <button
                                    type="button"
                                    className="ocr-reset-field-btn"
                                    title="Restore OCR detected value"
                                    onClick={() => onResetFieldToOcr(spec.key)}
                                  >
                                    Reset
                                  </button>
                                )}
                                <span
                                  className={`ocr-prov-badge prov-${provenance}`}
                                >
                                  {getProvenanceLabel(provenance)}
                                </span>
                              </div>
                            </div>

                            <input
                              id={`ocr-field-${spec.key}`}
                              type={spec.inputType || 'text'}
                              step={spec.inputType === 'number' ? 'any' : undefined}
                              className={`ll-input ${
                                spec.monospace ? 'll-mono' : ''
                              }`.trim()}
                              value={value}
                              placeholder={spec.placeholder}
                              onChange={(e) =>
                                onUpdateField(spec.key, e.target.value)
                              }
                            />
                          </div>
                        )
                      })}
                    </div>
                  </>
                ) : (
                  /* Raw OCR Text View */
                  <div className="ocr-raw-panel">
                    <div className="ocr-raw-toolbar">
                      <span className="ll-tabular">
                        {ocrText
                          ? `${ocrText.length} characters · ${ocrText.split(/\r?\n/).length} lines`
                          : 'No text detected'}
                      </span>

                      {ocrText && (
                        <button
                          type="button"
                          className="ocr-tool-btn"
                          onClick={() => void handleCopyRaw()}
                        >
                          {copiedRaw ? <Check size={14} /> : <Copy size={14} />}
                          <span>{copiedRaw ? 'Copied' : 'Copy Text'}</span>
                        </button>
                      )}
                    </div>

                    {ocrText ? (
                      <pre className="ocr-raw-pre">{ocrText}</pre>
                    ) : (
                      <div className="ocr-raw-empty">
                        <FileText size={20} />
                        <p>
                          No text was extracted by Tesseract OCR for this
                          document. You can still enter structured fields
                          manually.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Footer Save Controls */}
                <footer className="ocr-editor-footer">
                  <div className="ocr-footer-note">
                    <ShieldCheck size={15} />
                    <span>
                      Records are saved as <strong>Needs Review</strong>.
                      Automatic verification is disabled by policy.
                    </span>
                  </div>

                  <div className="ocr-footer-actions">
                    {!savedRecord ? (
                      <Button
                        size="md"
                        onClick={() => void onSaveNewRecord()}
                        disabled={isSaving}
                      >
                        <Save size={15} />
                        {isSaving ? 'Saving Record...' : 'Save Record'}
                      </Button>
                    ) : (
                      <>
                        {hasUnsavedPostSaveEdits && (
                          <Button
                            size="md"
                            onClick={() => void onUpdateSavedRecord()}
                            disabled={isSaving}
                          >
                            <Save size={15} />
                            {isSaving ? 'Saving Updates...' : 'Save Field Updates'}
                          </Button>
                        )}
                        <Button
                          variant="secondary"
                          size="md"
                          onClick={onResetWorkflow}
                          disabled={isSaving}
                        >
                          <Upload size={15} />
                          Upload Another
                        </Button>
                      </>
                    )}
                  </div>
                </footer>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
