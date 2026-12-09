import { useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  ExternalLink,
  MapPinOff,
  Save,
} from 'lucide-react'
import type { EditableFields, LandRecord, RecordStatus } from '../../types/landRecord'
import { editableFieldsFromRecord } from '../../types/landRecord'
import {
  type GeospatialQualityMetrics,
  classifyCoordinates,
  validateCoordinateStrings,
} from '../../utils/geospatial'
import Button from '../ui/Button'
import StatusBadge from '../ui/StatusBadge'

type GeospatialQualityPanelProps = {
  quality: GeospatialQualityMetrics
  records: LandRecord[]
  onOpenRecordDetail: (record: LandRecord, editMode?: boolean) => void
  onSaveCoordinates: (
    id: string,
    status: RecordStatus,
    fields: EditableFields
  ) => Promise<void>
}

export default function GeospatialQualityPanel({
  quality,
  records,
  onOpenRecordDetail,
  onSaveCoordinates,
}: GeospatialQualityPanelProps) {
  const [activeEditorId, setActiveEditorId] = useState<string | null>(null)
  const [latInput, setLatInput] = useState('')
  const [lngInput, setLngInput] = useState('')
  const [savingId, setSavingId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState('')

  const needsCoordinates = records.filter(
    (record) =>
      classifyCoordinates(record.latitude, record.longitude) !== 'geotagged'
  )

  const openEditor = (record: LandRecord) => {
    setActiveEditorId(record.id)
    setLatInput(record.latitude !== null ? String(record.latitude) : '')
    setLngInput(record.longitude !== null ? String(record.longitude) : '')
    setErrorMsg('')
  }

  const handleSave = async (record: LandRecord) => {
    const check = validateCoordinateStrings(latInput, lngInput)
    if (!check.valid) {
      setErrorMsg(check.message)
      return
    }

    setSavingId(record.id)
    setErrorMsg('')

    try {
      const base = editableFieldsFromRecord(record)
      await onSaveCoordinates(record.id, record.status, {
        ...base,
        owner_name: base.owner_name || 'Not detected',
        survey_number: base.survey_number || 'Not detected',
        village: base.village || 'Not detected',
        district: base.district || 'Not detected',
        latitude: String(check.latitude),
        longitude: String(check.longitude),
      })
      setActiveEditorId(null)
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : 'Failed to update coordinates.'
      )
    } finally {
      setSavingId(null)
    }
  }

  return (
    <section className="ll-card gis-quality-card" aria-label="Geospatial data quality">
      <div className="gis-quality-header">
        <div>
          <span className="gis-kicker">GEOSPATIAL DATA QUALITY</span>
          <h3>Coordinate Coverage &amp; Unlocated Records</h3>
        </div>

        <span className="gis-coverage-pill ll-tabular">
          {quality.coveragePercentage}% Geo-Tagged
        </span>
      </div>

      <div className="gis-quality-metrics">
        <div className="gis-quality-metric">
          <span className="ll-tabular">{quality.totalRecords}</span>
          <small>Total Records</small>
        </div>
        <div className="gis-quality-metric is-good">
          <span className="ll-tabular">{quality.geotaggedCount}</span>
          <small>Geo-Tagged</small>
        </div>
        <div className="gis-quality-metric is-warn">
          <span className="ll-tabular">{quality.unlocatedCount}</span>
          <small>Without Coordinates</small>
        </div>
        <div className="gis-quality-metric is-bad">
          <span className="ll-tabular">{quality.invalidCount}</span>
          <small>Invalid Coordinates</small>
        </div>
      </div>

      <div
        className="gis-coverage-track"
        aria-label={`Geo-tagging coverage ${quality.coveragePercentage}%`}
      >
        <div
          className="gis-coverage-fill"
          style={{ width: `${quality.coveragePercentage}%` }}
        />
      </div>

      {needsCoordinates.length === 0 ? (
        <div className="gis-unlocated-clear">
          <CheckCircle2 size={17} />
          <span>
            All {quality.totalRecords} matching records have valid latitude and
            longitude coordinates.
          </span>
        </div>
      ) : (
        <div className="gis-unlocated-wrap">
          <div className="gis-unlocated-title">
            <MapPinOff size={15} />
            <strong>
              {needsCoordinates.length} unlocated / invalid-coordinate record
              {needsCoordinates.length === 1 ? '' : 's'}
            </strong>
          </div>

          <div className="gis-unlocated-list">
            {needsCoordinates.map((record) => {
              const coordState = classifyCoordinates(
                record.latitude,
                record.longitude
              )
              const isOpen = activeEditorId === record.id

              return (
                <div key={record.id} className="gis-unlocated-row">
                  <div className="gis-unlocated-main">
                    <div className="gis-unlocated-info">
                      <div className="gis-unlocated-top">
                        <strong>{record.ownerName}</strong>
                        <span className="gis-record-code ll-mono">
                          {record.recordCode}
                        </span>
                        <StatusBadge status={record.status} size="sm" />
                        <span
                          className={`gis-coord-tag ${
                            coordState === 'invalid' ? 'is-invalid' : 'is-missing'
                          }`}
                        >
                          {coordState === 'invalid'
                            ? 'Invalid coordinates'
                            : 'Unlocated'}
                        </span>
                      </div>

                      <p>
                        Survey <code className="ll-mono">{record.surveyNumber}</code>{' '}
                        · {record.village}, {record.district}
                      </p>
                    </div>

                    <div className="gis-unlocated-btns">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          isOpen ? setActiveEditorId(null) : openEditor(record)
                        }
                      >
                        <Compass size={14} />
                        {isOpen ? 'Close' : 'Add Coordinates'}
                      </Button>

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onOpenRecordDetail(record, false)}
                      >
                        <ExternalLink size={14} />
                        Details
                      </Button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="gis-unlocated-editor">
                      {errorMsg && (
                        <div className="gis-inline-banner is-error" role="alert">
                          <AlertCircle size={14} />
                          <span>{errorMsg}</span>
                        </div>
                      )}

                      <div className="gis-unlocated-inputs">
                        <div>
                          <label htmlFor={`lat-${record.id}`}>
                            Latitude (-90 to 90)
                          </label>
                          <input
                            id={`lat-${record.id}`}
                            type="number"
                            step="any"
                            className="ll-input ll-mono"
                            value={latInput}
                            placeholder="e.g. 14.1000"
                            onChange={(e) => setLatInput(e.target.value)}
                          />
                        </div>

                        <div>
                          <label htmlFor={`lng-${record.id}`}>
                            Longitude (-180 to 180)
                          </label>
                          <input
                            id={`lng-${record.id}`}
                            type="number"
                            step="any"
                            className="ll-input ll-mono"
                            value={lngInput}
                            placeholder="e.g. 77.2700"
                            onChange={(e) => setLngInput(e.target.value)}
                          />
                        </div>

                        <Button
                          size="sm"
                          onClick={() => void handleSave(record)}
                          disabled={savingId === record.id}
                        >
                          <Save size={14} />
                          {savingId === record.id
                            ? 'Saving...'
                            : 'Save Coordinates'}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
