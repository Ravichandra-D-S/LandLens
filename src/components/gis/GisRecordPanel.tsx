import { useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  ExternalLink,
  Layers,
  MapPin,
  Save,
  ZoomIn,
} from 'lucide-react'
import type { EditableFields, LandRecord, RecordStatus } from '../../types/landRecord'
import { editableFieldsFromRecord } from '../../types/landRecord'
import {
  type MapCluster,
  classifyCoordinates,
  validateCoordinateStrings,
} from '../../utils/geospatial'
import Button from '../ui/Button'
import StatusBadge from '../ui/StatusBadge'

type GisRecordPanelProps = {
  selectedRecord: LandRecord | null
  selectedCluster: MapCluster | null
  onSelectRecord: (record: LandRecord) => void
  onZoomToCluster: (cluster: MapCluster) => void
  onOpenRecordDetail: (record: LandRecord, editMode?: boolean) => void
  onSaveCoordinates: (
    id: string,
    status: RecordStatus,
    fields: EditableFields
  ) => Promise<void>
}

export default function GisRecordPanel({
  selectedRecord,
  selectedCluster,
  onSelectRecord,
  onZoomToCluster,
  onOpenRecordDetail,
  onSaveCoordinates,
}: GisRecordPanelProps) {
  const [editingCoords, setEditingCoords] = useState(false)
  const [latInput, setLatInput] = useState('')
  const [lngInput, setLngInput] = useState('')
  const [saving, setSaving] = useState(false)
  const [coordError, setCoordError] = useState('')
  const [coordSuccess, setCoordSuccess] = useState('')

  const startEditCoords = (record: LandRecord) => {
    setLatInput(record.latitude !== null ? String(record.latitude) : '')
    setLngInput(record.longitude !== null ? String(record.longitude) : '')
    setCoordError('')
    setCoordSuccess('')
    setEditingCoords(true)
  }

  const handleSaveCoords = async (record: LandRecord) => {
    const check = validateCoordinateStrings(latInput, lngInput)
    if (!check.valid) {
      setCoordError(check.message)
      return
    }

    setSaving(true)
    setCoordError('')
    setCoordSuccess('')

    try {
      const baseFields = editableFieldsFromRecord(record)
      await onSaveCoordinates(record.id, record.status, {
        ...baseFields,
        owner_name: baseFields.owner_name || 'Not detected',
        survey_number: baseFields.survey_number || 'Not detected',
        village: baseFields.village || 'Not detected',
        district: baseFields.district || 'Not detected',
        latitude: String(check.latitude),
        longitude: String(check.longitude),
      })
      setEditingCoords(false)
      setCoordSuccess('Coordinates saved to Supabase.')
    } catch (error) {
      setCoordError(
        error instanceof Error
          ? error.message
          : 'Failed to save coordinates.'
      )
    } finally {
      setSaving(false)
    }
  }

  if (selectedCluster && selectedCluster.records.length > 1 && !selectedRecord) {
    return (
      <section className="ll-card gis-panel-card" aria-label="Selected map cluster">
        <div className="gis-panel-header">
          <div>
            <span className="gis-kicker">CLUSTER SELECTION</span>
            <h3>{selectedCluster.records.length} Nearby Records</h3>
            <p className="ll-mono">
              Center: {selectedCluster.latitude.toFixed(4)},{' '}
              {selectedCluster.longitude.toFixed(4)}
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onZoomToCluster(selectedCluster)}
          >
            <ZoomIn size={14} />
            Zoom In
          </Button>
        </div>

        <div className="gis-cluster-summary">
          <span className="gis-chip gis-chip-verified">
            {selectedCluster.verifiedCount} Verified
          </span>
          <span className="gis-chip gis-chip-review">
            {selectedCluster.needsReviewCount} Needs Review
          </span>
          {selectedCluster.processingCount > 0 && (
            <span className="gis-chip gis-chip-processing">
              {selectedCluster.processingCount} Processing
            </span>
          )}
        </div>

        <div className="gis-cluster-list">
          {selectedCluster.records.map((rec) => (
            <button
              key={rec.id}
              type="button"
              className="gis-cluster-item"
              onClick={() => {
                setEditingCoords(false)
                setCoordError('')
                setCoordSuccess('')
                onSelectRecord(rec)
              }}
            >
              <div>
                <strong>{rec.ownerName}</strong>
                <span>
                  <code className="ll-mono">{rec.recordCode}</code> · Survey{' '}
                  {rec.surveyNumber} · {rec.village}
                </span>
              </div>
              <StatusBadge status={rec.status} size="sm" />
            </button>
          ))}
        </div>
      </section>
    )
  }

  if (!selectedRecord) {
    return (
      <section className="ll-card gis-panel-card gis-panel-empty">
        <div className="gis-empty-icon">
          <MapPin size={22} />
        </div>
        <h3>Select a Map Marker</h3>
        <p>
          Click any status pin or cluster on the map to inspect ownership,
          survey, location, area, and coordinate metadata, or open the full
          7-section record drawer.
        </p>
      </section>
    )
  }

  const coordStatus = classifyCoordinates(
    selectedRecord.latitude,
    selectedRecord.longitude
  )

  return (
    <section className="ll-card gis-panel-card" aria-label="Selected land record details">
      <div className="gis-panel-header">
        <div>
          <div className="gis-code-row">
            <span className="gis-record-code ll-mono">
              {selectedRecord.recordCode}
            </span>
            <StatusBadge status={selectedRecord.status} size="sm" />
          </div>
          <h3>{selectedRecord.ownerName}</h3>
          <p>
            Survey <strong className="ll-mono">{selectedRecord.surveyNumber}</strong>
          </p>
        </div>
      </div>

      {coordSuccess && (
        <div className="gis-inline-banner is-success" role="status">
          <CheckCircle2 size={15} />
          <span>{coordSuccess}</span>
        </div>
      )}

      {coordError && (
        <div className="gis-inline-banner is-error" role="alert">
          <AlertCircle size={15} />
          <span>{coordError}</span>
        </div>
      )}

      <div className="gis-detail-grid">
        <div>
          <span>Owner Name</span>
          <strong>{selectedRecord.ownerName || '—'}</strong>
        </div>
        <div>
          <span>Survey Number</span>
          <strong className="ll-mono">{selectedRecord.surveyNumber || '—'}</strong>
        </div>
        <div>
          <span>Village</span>
          <strong>{selectedRecord.village || '—'}</strong>
        </div>
        <div>
          <span>Hobli</span>
          <strong>{selectedRecord.hobli || '—'}</strong>
        </div>
        <div>
          <span>Taluk</span>
          <strong>{selectedRecord.taluk || '—'}</strong>
        </div>
        <div>
          <span>District</span>
          <strong>{selectedRecord.district || '—'}</strong>
        </div>
        <div>
          <span>Land Area</span>
          <strong>
            {selectedRecord.area
              ? `${selectedRecord.area} ${selectedRecord.areaUnit}`.trim()
              : '—'}
          </strong>
        </div>
        <div>
          <span>Document Type</span>
          <strong>{selectedRecord.documentType || '—'}</strong>
        </div>
        <div className="gis-detail-span-2">
          <span>Coordinates (WGS84)</span>
          <strong className="ll-mono">
            {coordStatus === 'geotagged'
              ? `${selectedRecord.latitude}, ${selectedRecord.longitude}`
              : coordStatus === 'invalid'
                ? 'Invalid or incomplete coordinate pair'
                : 'Unlocated (no coordinates recorded)'}
          </strong>
        </div>
      </div>

      {editingCoords && (
        <div className="gis-coord-editor">
          <div className="gis-coord-editor-head">
            <Compass size={14} />
            <strong>Update Record Coordinates</strong>
          </div>
          <div className="gis-coord-inputs">
            <div>
              <label htmlFor="gis-edit-lat">Latitude</label>
              <input
                id="gis-edit-lat"
                type="number"
                step="any"
                className="ll-input ll-mono"
                value={latInput}
                placeholder="e.g. 14.1000"
                onChange={(e) => setLatInput(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="gis-edit-lng">Longitude</label>
              <input
                id="gis-edit-lng"
                type="number"
                step="any"
                className="ll-input ll-mono"
                value={lngInput}
                placeholder="e.g. 77.2700"
                onChange={(e) => setLngInput(e.target.value)}
              />
            </div>
          </div>
          <div className="gis-coord-actions">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setEditingCoords(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => void handleSaveCoords(selectedRecord)}
              disabled={saving}
            >
              <Save size={14} />
              {saving ? 'Saving...' : 'Save Coordinates'}
            </Button>
          </div>
        </div>
      )}

      <div className="gis-panel-footer">
        <Button
          size="sm"
          variant="secondary"
          onClick={() =>
            editingCoords
              ? setEditingCoords(false)
              : startEditCoords(selectedRecord)
          }
        >
          <Layers size={14} />
          {editingCoords ? 'Close Coord Editor' : 'Edit Coordinates'}
        </Button>

        <Button
          size="sm"
          onClick={() => onOpenRecordDetail(selectedRecord, false)}
        >
          <ExternalLink size={14} />
          Open Full Record Details
        </Button>
      </div>
    </section>
  )
}
