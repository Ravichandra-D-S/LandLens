import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  FileText,
  FolderSearch,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react'
import type { BackendHealthState } from '../../hooks/useBackendHealth'
import type { AppPage, LandRecord, RecordStatus } from '../../types/landRecord'
import {
  computeOverviewMetrics,
  deriveRecentActivity,
  getTimeGreeting,
} from '../../utils/analytics'
import Button from '../ui/Button'
import EmptyState from '../ui/EmptyState'
import { Skeleton } from '../ui/Skeleton'
import StatusBadge from '../ui/StatusBadge'
import OverviewCharts from './OverviewCharts'
import OverviewKpiGrid from './OverviewKpiGrid'
import './OverviewPage.css'

type OverviewPageProps = {
  records: LandRecord[]
  loading: boolean
  error: string
  health: BackendHealthState
  onRetryLoad: () => void
  onNavigate: (page: AppPage) => void
  onStartUpload: () => void
  onOpenRecord: (record: LandRecord) => void
  onFilterByStatus: (status: RecordStatus) => void
  onFilterByDistrict: (district: string) => void
}

export default function OverviewPage({
  records,
  loading,
  error,
  health,
  onRetryLoad,
  onNavigate,
  onStartUpload,
  onOpenRecord,
  onFilterByStatus,
  onFilterByDistrict,
}: OverviewPageProps) {
  const greeting = getTimeGreeting()
  const metrics = computeOverviewMetrics(records)
  const recentActivity = deriveRecentActivity(records, 7)

  const openNextPending = () => {
    const nextPending =
      records.find((record) => record.status === 'Needs Review') || records[0]
    if (nextPending) {
      onOpenRecord(nextPending)
    } else {
      onNavigate('verification')
    }
  }

  return (
    <div className="ov-container">
      {/* 1. Welcome Banner */}
      <section className="ov-welcome-card">
        <div className="ov-welcome-copy">
          <div className="ov-welcome-eyebrow-row">
            <span className="ov-eyebrow-pill">LAND RECORD WORKSPACE</span>
            <span className="ov-health-inline">
              <span className={`ll-status-dot is-${health.status}`} />
              {health.status === 'online'
                ? 'OCR & Supabase Ready'
                : health.status === 'degraded'
                  ? 'API Online · Check DB'
                  : health.status === 'offline'
                    ? 'Backend Offline'
                    : 'Checking Services'}
            </span>
          </div>

          <h1>
            {greeting}. Your land records, organized and verifiable.
          </h1>

          <p>
            Digitize scanned land documents with English and Kannada OCR, review
            structured ownership and survey fields, and track geographic parcel
            records across your repository.
          </p>

          <div className="ov-welcome-meta">
            <span>
              <strong>{metrics.totalRecords}</strong> records indexed
            </span>
            <span className="ov-meta-sep" />
            <span>
              <strong>{metrics.verificationRate}%</strong> verified
            </span>
            <span className="ov-meta-sep" />
            <span>
              <strong>{metrics.coordinatesCount}</strong> geo-tagged
            </span>
          </div>
        </div>

        <div className="ov-welcome-actions">
          <Button size="lg" onClick={onStartUpload}>
            <Upload size={17} />
            Upload Land Document
          </Button>

          <Button
            variant="secondary"
            size="lg"
            onClick={openNextPending}
            disabled={records.length === 0}
          >
            <ShieldCheck size={17} />
            Review Pending ({metrics.needsReviewCount})
          </Button>
        </div>
      </section>

      {/* Error banner if records failed to load */}
      {error && (
        <section className="ov-error-banner" role="alert">
          <div className="ov-error-banner-copy">
            <AlertCircle size={18} />
            <div>
              <strong>Unable to fetch live database records</strong>
              <p>{error}</p>
            </div>
          </div>

          <Button variant="secondary" size="sm" onClick={onRetryLoad}>
            <RefreshCw size={14} />
            Retry
          </Button>
        </section>
      )}

      {/* 2. KPI Summary Cards */}
      <OverviewKpiGrid
        metrics={metrics}
        loading={loading}
        onOpenRecords={() => onNavigate('records')}
        onOpenVerification={() => onNavigate('verification')}
      />

      {/* 3. Real-Data Charts */}
      <OverviewCharts
        records={records}
        loading={loading}
        verificationRate={metrics.verificationRate}
        onFilterByStatus={onFilterByStatus}
        onFilterByDistrict={onFilterByDistrict}
      />

      {/* 4. Bottom Grid: Recent Activity + Quick Actions */}
      <section className="ov-bottom-grid">
        {/* Recent Activity */}
        <article className="ll-card ov-activity-card">
          <div className="ov-panel-head">
            <div>
              <span className="ov-chart-kicker">RECENT ACTIVITY</span>
              <h2>Latest Document & Verification Events</h2>
            </div>

            <button
              type="button"
              className="text-button"
              onClick={() => onNavigate('activity')}
            >
              Full history <ArrowRight size={14} />
            </button>
          </div>

          {loading ? (
            <div className="ov-activity-skeletons">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="ov-activity-skeleton-row">
                  <Skeleton width="34px" height="34px" />
                  <div style={{ flex: 1 }}>
                    <Skeleton width="60%" height="14px" />
                    <div style={{ marginTop: '6px' }}>
                      <Skeleton width="42%" height="12px" />
                    </div>
                  </div>
                  <Skeleton width="78px" height="22px" />
                </div>
              ))}
            </div>
          ) : recentActivity.length === 0 ? (
            <div style={{ padding: '16px' }}>
              <EmptyState
                icon={<FileText size={22} />}
                title="No activity recorded yet"
                description="Upload your first land-record image or PDF to start building a real ingestion and verification timeline."
                action={
                  <Button size="sm" onClick={onStartUpload}>
                    <Upload size={15} />
                    Upload Land Document
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="ov-activity-list">
              {recentActivity.map((event) => {
                const record = records.find((r) => r.id === event.recordId)
                return (
                  <button
                    key={event.id}
                    type="button"
                    className="ov-activity-row"
                    onClick={() => {
                      if (record) onOpenRecord(record)
                    }}
                  >
                    <span
                      className={`ov-activity-icon ov-activity-${event.kind}`}
                    >
                      {event.kind === 'verified' ? (
                        <CheckCircle2 size={16} />
                      ) : event.kind === 'updated' ? (
                        <FileCheck2 size={16} />
                      ) : (
                        <Upload size={16} />
                      )}
                    </span>

                    <div className="ov-activity-info">
                      <strong>
                        {event.title} · {event.ownerName}
                      </strong>
                      <span>
                        <code className="ll-mono">{event.recordCode}</code> ·
                        Survey {event.surveyNumber} · {event.village}
                      </span>
                    </div>

                    <div className="ov-activity-right">
                      <StatusBadge status={event.status} size="sm" />
                      <time dateTime={event.timestampIso}>
                        {event.formattedTime}
                      </time>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </article>

        {/* Quick Actions & Verification Progress */}
        <aside className="ll-card ov-actions-card">
          <div className="ov-panel-head">
            <div>
              <span className="ov-chart-kicker">QUICK ACTIONS</span>
              <h2>Workflow Shortcuts</h2>
            </div>
          </div>

          <div className="ov-actions-list">
            <button
              type="button"
              className="ov-action-tile"
              onClick={onStartUpload}
            >
              <span className="ov-action-icon">
                <Upload size={17} />
              </span>
              <span className="ov-action-text">
                <strong>Upload Document</strong>
                <span>Run English/Kannada OCR on PDF or image</span>
              </span>
              <ArrowRight size={15} className="ov-action-arrow" />
            </button>

            <button
              type="button"
              className="ov-action-tile"
              onClick={() => onNavigate('records')}
            >
              <span className="ov-action-icon">
                <FolderSearch size={17} />
              </span>
              <span className="ov-action-text">
                <strong>Manage Records</strong>
                <span>Search, filter, and inspect all records</span>
              </span>
              <ArrowRight size={15} className="ov-action-arrow" />
            </button>

            <button
              type="button"
              className="ov-action-tile"
              onClick={openNextPending}
            >
              <span className="ov-action-icon">
                <ShieldCheck size={17} />
              </span>
              <span className="ov-action-text">
                <strong>Verification Center</strong>
                <span>
                  {metrics.needsReviewCount > 0
                    ? `${metrics.needsReviewCount} pending human verification`
                    : 'Review & verify extracted fields'}
                </span>
              </span>
              <ArrowRight size={15} className="ov-action-arrow" />
            </button>

            <button
              type="button"
              className="ov-action-tile"
              onClick={() => onNavigate('map')}
            >
              <span className="ov-action-icon">
                <MapPin size={17} />
              </span>
              <span className="ov-action-text">
                <strong>Explore Map</strong>
                <span>View village & geo-tagged record pins</span>
              </span>
              <ArrowRight size={15} className="ov-action-arrow" />
            </button>
          </div>

          <div className="ov-progress-box">
            <div className="ov-progress-top">
              <div>
                <strong>Verification Coverage</strong>
                <span>
                  {metrics.verifiedCount} of {metrics.totalRecords} records
                  explicitly verified
                </span>
              </div>
              <strong className="ov-progress-pct">
                {metrics.verificationRate}%
              </strong>
            </div>

            <div
              className="ov-progress-track"
              aria-label={`Verification coverage ${metrics.verificationRate}%`}
            >
              <div
                className="ov-progress-fill"
                style={{ width: `${metrics.verificationRate}%` }}
              />
            </div>

            <div className="ov-progress-note">
              Records require manual verification—OCR completeness alone never
              auto-verifies a record.
            </div>
          </div>
        </aside>
      </section>
    </div>
  )
}
