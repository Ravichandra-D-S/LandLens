import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  FileText,
} from 'lucide-react'
import type { OverviewMetrics } from '../../utils/analytics'
import { Skeleton } from '../ui/Skeleton'

type OverviewKpiGridProps = {
  metrics: OverviewMetrics
  loading: boolean
  onOpenRecords: () => void
  onOpenVerification: () => void
}

export default function OverviewKpiGrid({
  metrics,
  loading,
  onOpenRecords,
  onOpenVerification,
}: OverviewKpiGridProps) {
  if (loading) {
    return (
      <section className="ov-kpi-grid" aria-label="Loading overview metrics">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="ov-kpi-card">
            <div className="ov-kpi-top">
              <Skeleton width="36px" height="36px" />
              <Skeleton width="76px" height="12px" />
            </div>
            <Skeleton width="68px" height="28px" />
            <div style={{ marginTop: '10px' }}>
              <Skeleton width="130px" height="12px" />
            </div>
          </div>
        ))}
      </section>
    )
  }

  const deltaLabel =
    metrics.recentDelta !== null
      ? `${metrics.recentDelta >= 0 ? '+' : ''}${metrics.recentDelta} vs prior 7d`
      : 'Last 7 days'

  return (
    <section className="ov-kpi-grid" aria-label="Key land record metrics">
      <button
        type="button"
        className="ov-kpi-card ov-kpi-interactive"
        onClick={onOpenRecords}
      >
        <div className="ov-kpi-top">
          <span className="ov-kpi-icon ov-kpi-icon-navy">
            <FileText size={18} />
          </span>
          <span className="ov-kpi-kicker">TOTAL RECORDS</span>
        </div>

        <div className="ov-kpi-value-row">
          <strong className="ov-kpi-value">{metrics.totalRecords}</strong>
          <span className="ov-kpi-pill ov-kpi-pill-neutral">
            {metrics.ocrExtractedCount} OCR parsed
          </span>
        </div>

        <p className="ov-kpi-desc">
          Digitized records stored in Supabase database.
        </p>
      </button>

      <button
        type="button"
        className="ov-kpi-card ov-kpi-interactive ov-kpi-accent-emerald"
        onClick={onOpenRecords}
      >
        <div className="ov-kpi-top">
          <span className="ov-kpi-icon ov-kpi-icon-emerald">
            <CheckCircle2 size={18} />
          </span>
          <span className="ov-kpi-kicker">VERIFIED</span>
        </div>

        <div className="ov-kpi-value-row">
          <strong className="ov-kpi-value">{metrics.verifiedCount}</strong>
          <span className="ov-kpi-pill ov-kpi-pill-success">
            {metrics.verificationRate}% verified
          </span>
        </div>

        <p className="ov-kpi-desc">
          Explicitly reviewed and confirmed by an operator.
        </p>
      </button>

      <button
        type="button"
        className="ov-kpi-card ov-kpi-interactive"
        onClick={onOpenVerification}
      >
        <div className="ov-kpi-top">
          <span className="ov-kpi-icon ov-kpi-icon-amber">
            <AlertCircle size={18} />
          </span>
          <span className="ov-kpi-kicker">NEEDS REVIEW</span>
        </div>

        <div className="ov-kpi-value-row">
          <strong className="ov-kpi-value">{metrics.needsReviewCount}</strong>
          <span className="ov-kpi-pill ov-kpi-pill-warning">
            {metrics.needsReviewCount > 0 ? 'Action needed' : 'Queue clear'}
          </span>
        </div>

        <p className="ov-kpi-desc">
          Awaiting human inspection or field correction.
        </p>
      </button>

      <div className="ov-kpi-card">
        <div className="ov-kpi-top">
          <span className="ov-kpi-icon ov-kpi-icon-blue">
            <Clock3 size={18} />
          </span>
          <span className="ov-kpi-kicker">PROCESSING</span>
        </div>

        <div className="ov-kpi-value-row">
          <strong className="ov-kpi-value">{metrics.processingCount}</strong>
          <span className="ov-kpi-pill ov-kpi-pill-info">Active queue</span>
        </div>

        <p className="ov-kpi-desc">
          Records currently marked in processing state.
        </p>
      </div>

      <div className="ov-kpi-card">
        <div className="ov-kpi-top">
          <span className="ov-kpi-icon ov-kpi-icon-sage">
            <CalendarPlus size={18} />
          </span>
          <span className="ov-kpi-kicker">ADDED RECENTLY</span>
        </div>

        <div className="ov-kpi-value-row">
          <strong className="ov-kpi-value">{metrics.recent7DaysCount}</strong>
          <span className="ov-kpi-pill ov-kpi-pill-neutral">{deltaLabel}</span>
        </div>

        <p className="ov-kpi-desc">
          Records created in the past 7 calendar days.
        </p>
      </div>
    </section>
  )
}
