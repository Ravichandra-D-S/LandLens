import { useEffect, useState } from 'react'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Edit3,
  FileText,
  Layers,
  MapPin,
  Save,
  ScanText,
  ShieldCheck,
  User,
  X,
} from 'lucide-react'
import {
  type EditableFields,
  type LandRecord,
  type RecordStatus,
  editableFieldsFromRecord,
} from '../../types/landRecord'
import { validateEditableFields } from '../../utils/recordsFilter'
import Button from '../ui/Button'
import StatusBadge from '../ui/StatusBadge'

type RecordDetailDrawerProps = {
  record: LandRecord | null
  initialEditMode?: boolean
  onClose: () => void
  onSaveRecord: (
    id: string,
    status: RecordStatus,
    fields: EditableFields
  ) => Promise<void>
  onOpenInVerificationCenter: (record: LandRecord) => void
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso
  return parsed.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function RecordDetailDrawer({
  record,
  initialEditMode = false,
  onClose,
  onSaveRecord,
  onOpenInVerificationCenter,
}: RecordDetailDrawerProps) {
  const [isEditing, setIsEditing] = useState(initialEditMode)
  const [draft, setDraft] = useState<EditableFields>(() =>
    record
      ? editableFieldsFromRecord(record)
      : {
          owner_name: '',
          survey_number: '',
          village: '',
          district: '',
          taluk: '',
          hobli: '',
          area: '',
          area_unit: '',
          document_type: '',
          document_date: '',
          latitude: '',
          longitude: '',
        }
  )
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveSuccess, setSaveSuccess] = useState('')
  const [copiedOcr, setCopiedOcr] = useState(false)

  useEffect(() => {
    if (!record) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [record, saving, onClose])

  if (!record) return null

  const validation = validateEditableFields(draft)

  const updateDraft = (field: keyof EditableFields, value: string) => {
    setDraft((prev) => ({ ...prev, [field]: value }))
    setSaveError('')
    setSaveSuccess('')
  }

  const handleSave = async (targetStatus: RecordStatus) => {
    if (targetStatus === 'Verified' && !validation.is_valid) {
      setSaveError(
        `Complete required fields before verifying: ${validation.missing_fields.join(', ')}`
      )
      return
    }

    if (
      !draft.owner_name.trim() ||
      !draft.survey_number.trim() ||
      !draft.village.trim() ||
      !draft.district.trim()
    ) {
      if (targetStatus !== 'Needs Review') {
        setSaveError(
          'Owner Name, Survey Number, Village, and District cannot be empty.'
        )
        return
      }
    }

    const sanitizedDraft: EditableFields = {
      ...draft,
      owner_name: draft.owner_name.trim() || 'Not detected',
      survey_number: draft.survey_number.trim() || 'Not detected',
      village: draft.village.trim() || 'Not detected',
      district: draft.district.trim() || 'Not detected',
    }

    setSaving(true)
    setSaveError('')
    setSaveSuccess('')

    try {
      await onSaveRecord(record.id, targetStatus, sanitizedDraft)
      setIsEditing(false)
      setSaveSuccess(
        targetStatus === 'Verified'
          ? 'Changes saved and record marked Verified.'
          : targetStatus === 'Needs Review' && record.status !== 'Needs Review'
            ? 'Changes saved and record marked Needs Review.'
            : 'Record changes saved to Supabase.'
      )
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : 'Failed to save changes. Please try again.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleCopyOcr = async () => {
    if (!record.ocrText) return
    try {
      await navigator.clipboard.writeText(record.ocrText)
      setCopiedOcr(true)
      window.setTimeout(() => setCopiedOcr(false), 1800)
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  }

  return (
    <div className="rec-drawer-backdrop" onClick={() => !saving && onClose()}>
      <aside
        className="rec-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={`Record details for ${record.ownerName}`}
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <header className="rec-drawer-header">
          <div className="rec-drawer-title-group">
            <div className="rec-drawer-code-row">
              <span className="rec-code-pill ll-mono">{record.recordCode}</span>
              <StatusBadge status={record.status} size="sm" />
            </div>
            <h2>{record.ownerName}</h2>
            <p>
              Survey <strong className="ll-mono">{record.surveyNumber}</strong>{' '}
              · {record.village}, {record.district}
            </p>
          </div>

          <div className="rec-drawer-header-actions">
            <Button
              size="sm"
              variant={isEditing ? 'secondary' : 'primary'}
              onClick={() => {
                if (isEditing) {
                  setDraft(editableFieldsFromRecord(record))
                }
                setSaveError('')
                setSaveSuccess('')
                setIsEditing((prev) => !prev)
              }}
              disabled={saving}
            >
              <Edit3 size={14} />
              {isEditing ? 'Cancel Edit' : 'Edit Fields'}
            </Button>

            <button
              type="button"
              className="ll-icon-btn"
              onClick={onClose}
              disabled={saving}
              aria-label="Close record details"
            >
              <X size={17} />
            </button>
          </div>
        </header>

        {/* Feedback Banners */}
        {(saveError || saveSuccess) && (
          <div className="rec-drawer-feedback">
            {saveError && (
              <div className="rec-banner rec-banner-error" role="alert">
                <AlertCircle size={16} />
                <span>{saveError}</span>
              </div>
            )}
            {saveSuccess && (
              <div className="rec-banner rec-banner-success" role="status">
                <CheckCircle2 size={16} />
                <span>{saveSuccess}</span>
              </div>
            )}
          </div>
        )}

        {/* Scrollable 7-Section Body */}
        <div className="rec-drawer-body">
          {/* 1. Ownership Information */}
          <section className="rec-detail-section">
            <div className="rec-section-title">
              <User size={15} />
              <h3>1. Ownership Information</h3>
            </div>

            <div className="rec-fields-grid rec-fields-single">
              <div className="rec-field-item">
                <label htmlFor="drawer-owner">Owner Name *</label>
                {isEditing ? (
                  <input
                    id="drawer-owner"
                    className="ll-input"
                    value={draft.owner_name}
                    placeholder="Enter owner name"
                    onChange={(e) => updateDraft('owner_name', e.target.value)}
                  />
                ) : (
                  <div className="rec-field-value">{record.ownerName || '—'}</div>
                )}
              </div>
            </div>
          </section>

          {/* 2. Survey Information */}
          <section className="rec-detail-section">
            <div className="rec-section-title">
              <Compass size={15} />
              <h3>2. Survey Information</h3>
            </div>

            <div className="rec-fields-grid">
              <div className="rec-field-item">
                <label htmlFor="drawer-survey">Survey Number *</label>
                {isEditing ? (
                  <input
                    id="drawer-survey"
                    className="ll-input ll-mono"
                    value={draft.survey_number}
                    placeholder="e.g. 125/3"
                    onChange={(e) =>
                      updateDraft('survey_number', e.target.value)
                    }
                  />
                ) : (
                  <div className="rec-field-value ll-mono">
                    {record.surveyNumber || '—'}
                  </div>
                )}
              </div>

              <div className="rec-field-item">
                <span>Record Code</span>
                <div className="rec-field-value ll-mono">
                  {record.recordCode}
                </div>
              </div>

              <div className="rec-field-item rec-field-span-2">
                <span>Database UUID</span>
                <div className="rec-field-value ll-mono rec-muted-val">
                  {record.id}
                </div>
              </div>
            </div>
          </section>

          {/* 3. Location Information */}
          <section className="rec-detail-section">
            <div className="rec-section-title">
              <MapPin size={15} />
              <h3>3. Location Information</h3>
            </div>

            <div className="rec-fields-grid">
              <div className="rec-field-item">
                <label htmlFor="drawer-village">Village *</label>
                {isEditing ? (
                  <input
                    id="drawer-village"
                    className="ll-input"
                    value={draft.village}
                    placeholder="Enter village"
                    onChange={(e) => updateDraft('village', e.target.value)}
                  />
                ) : (
                  <div className="rec-field-value">{record.village || '—'}</div>
                )}
              </div>

              <div className="rec-field-item">
                <label htmlFor="drawer-hobli">Hobli</label>
                {isEditing ? (
                  <input
                    id="drawer-hobli"
                    className="ll-input"
                    value={draft.hobli}
                    placeholder="Enter hobli"
                    onChange={(e) => updateDraft('hobli', e.target.value)}
                  />
                ) : (
                  <div className="rec-field-value">{record.hobli || '—'}</div>
                )}
              </div>

              <div className="rec-field-item">
                <label htmlFor="drawer-taluk">Taluk</label>
                {isEditing ? (
                  <input
                    id="drawer-taluk"
                    className="ll-input"
                    value={draft.taluk}
                    placeholder="Enter taluk"
                    onChange={(e) => updateDraft('taluk', e.target.value)}
                  />
                ) : (
                  <div className="rec-field-value">{record.taluk || '—'}</div>
                )}
              </div>

              <div className="rec-field-item">
                <label htmlFor="drawer-district">District *</label>
                {isEditing ? (
                  <input
                    id="drawer-district"
                    className="ll-input"
                    value={draft.district}
                    placeholder="Enter district"
                    onChange={(e) => updateDraft('district', e.target.value)}
                  />
                ) : (
                  <div className="rec-field-value">{record.district || '—'}</div>
                )}
              </div>

              <div className="rec-field-item">
                <label htmlFor="drawer-lat">Latitude</label>
                {isEditing ? (
                  <input
                    id="drawer-lat"
                    type="number"
                    step="any"
                    className="ll-input ll-mono"
                    value={draft.latitude}
                    placeholder="-90 to 90"
                    onChange={(e) => updateDraft('latitude', e.target.value)}
                  />
                ) : (
                  <div className="rec-field-value ll-mono">
                    {record.latitude !== null ? record.latitude : '—'}
                  </div>
                )}
              </div>

              <div className="rec-field-item">
                <label htmlFor="drawer-lng">Longitude</label>
                {isEditing ? (
                  <input
                    id="drawer-lng"
                    type="number"
                    step="any"
                    className="ll-input ll-mono"
                    value={draft.longitude}
                    placeholder="-180 to 180"
                    onChange={(e) => updateDraft('longitude', e.target.value)}
                  />
                ) : (
                  <div className="rec-field-value ll-mono">
                    {record.longitude !== null ? record.longitude : '—'}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 4. Land Area Details */}
          <section className="rec-detail-section">
            <div className="rec-section-title">
              <Layers size={15} />
              <h3>4. Land Area Details</h3>
            </div>

            <div className="rec-fields-grid">
              <div className="rec-field-item">
                <label htmlFor="drawer-area">Area</label>
                {isEditing ? (
                  <input
                    id="drawer-area"
                    className="ll-input"
                    value={draft.area}
                    placeholder="e.g. 2.50"
                    onChange={(e) => updateDraft('area', e.target.value)}
                  />
                ) : (
                  <div className="rec-field-value">{record.area || '—'}</div>
                )}
              </div>

              <div className="rec-field-item">
                <label htmlFor="drawer-area-unit">Area Unit</label>
                {isEditing ? (
                  <input
                    id="drawer-area-unit"
                    className="ll-input"
                    value={draft.area_unit}
                    placeholder="e.g. Acres, Guntas, Hectares"
                    onChange={(e) => updateDraft('area_unit', e.target.value)}
                  />
                ) : (
                  <div className="rec-field-value">
                    {record.areaUnit || '—'}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 5. Document Information */}
          <section className="rec-detail-section">
            <div className="rec-section-title">
              <FileText size={15} />
              <h3>5. Document Information</h3>
            </div>

            <div className="rec-fields-grid">
              <div className="rec-field-item">
                <label htmlFor="drawer-doctype">Document Type</label>
                {isEditing ? (
                  <input
                    id="drawer-doctype"
                    className="ll-input"
                    value={draft.document_type}
                    placeholder="e.g. RTC, Pahani, Mutation"
                    onChange={(e) =>
                      updateDraft('document_type', e.target.value)
                    }
                  />
                ) : (
                  <div className="rec-field-value">
                    {record.documentType || '—'}
                  </div>
                )}
              </div>

              <div className="rec-field-item">
                <label htmlFor="drawer-docdate">Document Date</label>
                {isEditing ? (
                  <input
                    id="drawer-docdate"
                    type="date"
                    className="ll-input"
                    value={draft.document_date}
                    onChange={(e) =>
                      updateDraft('document_date', e.target.value)
                    }
                  />
                ) : (
                  <div className="rec-field-value">
                    {record.documentDate || '—'}
                  </div>
                )}
              </div>

              <div className="rec-field-item rec-field-span-2">
                <span>Source File Name</span>
                <div className="rec-field-value">{record.fileName || '—'}</div>
              </div>

              <div className="rec-field-item">
                <span>Created At</span>
                <div className="rec-field-value ll-tabular">
                  {formatDateTime(record.createdAtRaw)}
                </div>
              </div>

              <div className="rec-field-item">
                <span>Last Updated</span>
                <div className="rec-field-value ll-tabular">
                  {formatDateTime(record.updatedAtRaw)}
                </div>
              </div>
            </div>
          </section>

          {/* 6. OCR Extracted Information */}
          <section className="rec-detail-section">
            <div className="rec-section-title rec-section-title-spread">
              <span className="rec-section-title-left">
                <ScanText size={15} />
                <h3>6. OCR Extracted Information</h3>
              </span>

              {record.ocrText && (
                <button
                  type="button"
                  className="rec-copy-btn"
                  onClick={() => void handleCopyOcr()}
                >
                  {copiedOcr ? <Check size={13} /> : <Copy size={13} />}
                  {copiedOcr ? 'Copied' : 'Copy text'}
                </button>
              )}
            </div>

            {record.ocrText ? (
              <pre className="rec-ocr-pre">{record.ocrText}</pre>
            ) : (
              <div className="rec-ocr-empty">
                No raw OCR text was stored for this record.
              </div>
            )}
          </section>

          {/* 7. Verification Information */}
          <section className="rec-detail-section">
            <div className="rec-section-title">
              <ShieldCheck size={15} />
              <h3>7. Verification Information</h3>
            </div>

            <div
              className={`rec-verification-box ${
                validation.is_valid ? 'is-complete' : 'is-incomplete'
              }`}
            >
              <div className="rec-verification-top">
                <StatusBadge status={record.status} />
                <span>
                  {validation.is_valid
                    ? 'Required fields complete'
                    : `Missing: ${validation.missing_fields.join(', ')}`}
                </span>
              </div>

              <p>{validation.message}</p>
              <small>
                Verification is an explicit operator action inside LandLens and
                does not constitute official government certification.
              </small>
            </div>
          </section>
        </div>

        {/* Sticky Footer Actions */}
        <footer className="rec-drawer-footer">
          <div className="rec-drawer-footer-left">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onOpenInVerificationCenter(record)}
              disabled={saving}
            >
              <ShieldCheck size={14} />
              Verification Workspace
            </Button>
          </div>

          <div className="rec-drawer-footer-right">
            {isEditing && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleSave(record.status)}
                disabled={saving}
              >
                <Save size={14} />
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            )}

            {record.status !== 'Needs Review' && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleSave('Needs Review')}
                disabled={saving}
              >
                <AlertCircle size={14} />
                Flag for Review
              </Button>
            )}

            <Button
              size="sm"
              onClick={() => void handleSave('Verified')}
              disabled={saving || !validation.is_valid}
            >
              <CheckCircle2 size={14} />
              {saving ? 'Saving...' : 'Verify Record'}
            </Button>
          </div>
        </footer>
      </aside>
    </div>
  )
}
