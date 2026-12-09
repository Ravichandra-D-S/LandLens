import { useState } from 'react'
import {
  BarChart3,
  FileSpreadsheet,
  MapPinned,
  PieChart,
  TrendingUp,
} from 'lucide-react'
import type { LandRecord, RecordStatus } from '../../types/landRecord'
import {
  computeDistrictDistribution,
  computeDocumentTypeDistribution,
  computeStatusBreakdown,
  computeUploadTrend,
} from '../../utils/analytics'
import { Skeleton } from '../ui/Skeleton'

type OverviewChartsProps = {
  records: LandRecord[]
  loading: boolean
  verificationRate: number
  onFilterByStatus: (status: RecordStatus) => void
  onFilterByDistrict: (district: string) => void
}

const DONUT_RADIUS = 54
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS

export default function OverviewCharts({
  records,
  loading,
  verificationRate,
  onFilterByStatus,
  onFilterByDistrict,
}: OverviewChartsProps) {
  const [hoveredStatus, setHoveredStatus] = useState<RecordStatus | null>(null)
  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null)
  const [hoveredDistrict, setHoveredDistrict] = useState<string | null>(null)
  const [hoveredDocType, setHoveredDocType] = useState<string | null>(null)

  if (loading) {
    return (
      <section className="ov-charts-grid" aria-label="Loading analytics charts">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="ll-card ov-chart-card">
            <Skeleton width="140px" height="14px" />
            <div style={{ marginTop: '8px', marginBottom: '20px' }}>
              <Skeleton width="210px" height="12px" />
            </div>
            <Skeleton width="100%" height="150px" />
          </div>
        ))}
      </section>
    )
  }

  const statusBreakdown = computeStatusBreakdown(records)
  const districtDist = computeDistrictDistribution(records, 5)
  const docTypeDist = computeDocumentTypeDistribution(records, 5)
  const uploadTrend = computeUploadTrend(records, 14)

  const maxTrendCount = Math.max(
    1,
    ...uploadTrend.points.map((point) => point.count)
  )
  const maxDistrictCount = Math.max(
    1,
    ...districtDist.map((item) => item.count)
  )
  const maxDocTypeCount = Math.max(1, ...docTypeDist.map((item) => item.count))

  // Compute cumulative offsets for SVG donut segments
  const donutSegments = statusBreakdown.reduce<
    Array<{
      status: RecordStatus
      label: string
      count: number
      percentage: number
      colorVar: string
      length: number
      offset: number
    }>
  >((acc, item) => {
    const prevLength = acc.reduce((sum, seg) => sum + seg.length, 0)
    const length =
      records.length > 0
        ? (item.count / records.length) * DONUT_CIRCUMFERENCE
        : 0
    acc.push({
      ...item,
      length,
      offset: -prevLength,
    })
    return acc
  }, [])

  const activeDonutItem = hoveredStatus
    ? statusBreakdown.find((item) => item.status === hoveredStatus) || null
    : null

  const activeTrendPoint =
    hoveredDayIndex !== null ? uploadTrend.points[hoveredDayIndex] || null : null

  return (
    <section className="ov-charts-grid" aria-label="Land record analytics">
      {/* 1. Verification Status Breakdown */}
      <article className="ll-card ov-chart-card">
        <div className="ov-chart-header">
          <div>
            <span className="ov-chart-kicker">STATUS DISTRIBUTION</span>
            <h3>Records by Verification</h3>
          </div>
          <span className="ov-chart-icon">
            <PieChart size={16} />
          </span>
        </div>

        {records.length === 0 ? (
          <div className="ov-chart-empty">
            <p>
              No records available yet. Upload a document to track verification
              status distribution.
            </p>
          </div>
        ) : (
          <div className="ov-donut-layout">
            <div className="ov-donut-wrap">
              <svg
                viewBox="0 0 140 140"
                className="ov-donut-svg"
                role="img"
                aria-label={`Verification breakdown: ${verificationRate}% verified`}
              >
                <circle
                  cx="70"
                  cy="70"
                  r={DONUT_RADIUS}
                  fill="none"
                  stroke="var(--ll-border-subtle)"
                  strokeWidth="16"
                />
                {donutSegments.map((seg) =>
                  seg.length > 0 ? (
                    <circle
                      key={seg.status}
                      cx="70"
                      cy="70"
                      r={DONUT_RADIUS}
                      fill="none"
                      stroke={seg.colorVar}
                      strokeWidth={hoveredStatus === seg.status ? 19 : 16}
                      strokeDasharray={`${seg.length} ${DONUT_CIRCUMFERENCE}`}
                      strokeDashoffset={seg.offset}
                      transform="rotate(-90 70 70)"
                      style={{
                        transition: 'stroke-width 150ms ease, opacity 150ms ease',
                        opacity:
                          hoveredStatus && hoveredStatus !== seg.status
                            ? 0.45
                            : 1,
                        cursor: 'pointer',
                      }}
                      onMouseEnter={() => setHoveredStatus(seg.status)}
                      onMouseLeave={() => setHoveredStatus(null)}
                      onClick={() => onFilterByStatus(seg.status)}
                    />
                  ) : null
                )}
              </svg>

              <div className="ov-donut-center">
                <strong>
                  {activeDonutItem
                    ? `${activeDonutItem.percentage}%`
                    : `${verificationRate}%`}
                </strong>
                <span>
                  {activeDonutItem ? activeDonutItem.label : 'Verified'}
                </span>
              </div>
            </div>

            <div className="ov-donut-legend">
              {statusBreakdown.map((item) => (
                <button
                  key={item.status}
                  type="button"
                  className={`ov-legend-row ${
                    hoveredStatus === item.status ? 'is-active' : ''
                  }`}
                  onMouseEnter={() => setHoveredStatus(item.status)}
                  onMouseLeave={() => setHoveredStatus(null)}
                  onClick={() => onFilterByStatus(item.status)}
                >
                  <span className="ov-legend-left">
                    <span
                      className="ov-legend-dot"
                      style={{ background: item.colorVar }}
                    />
                    <span>{item.label}</span>
                  </span>
                  <span className="ov-legend-right">
                    <strong>{item.count}</strong>
                    <small>{item.percentage}%</small>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </article>

      {/* 2. Upload Activity (Last 14 Days) */}
      <article className="ll-card ov-chart-card">
        <div className="ov-chart-header">
          <div>
            <span className="ov-chart-kicker">INGESTION TIMELINE</span>
            <h3>Upload Activity (14 Days)</h3>
          </div>
          <span className="ov-chart-meta-pill">
            <TrendingUp size={13} />
            {uploadTrend.totalInWindow} in window
          </span>
        </div>

        {!uploadTrend.hasTimestamps || records.length === 0 ? (
          <div className="ov-chart-empty">
            <p>
              No timestamped upload activity recorded yet. Newly uploaded
              documents will plot across this 14-day timeline.
            </p>
          </div>
        ) : (
          <div className="ov-trend-container">
            <div className="ov-trend-tooltip-bar">
              {activeTrendPoint ? (
                <span>
                  <strong>{activeTrendPoint.fullLabel}:</strong>{' '}
                  {activeTrendPoint.count} record
                  {activeTrendPoint.count === 1 ? '' : 's'}
                </span>
              ) : (
                <span>Hover a day bar to inspect daily upload count</span>
              )}
            </div>

            <div
              className="ov-trend-bars"
              role="img"
              aria-label="Daily upload counts for the last 14 days"
            >
              {uploadTrend.points.map((point, index) => {
                const heightPct =
                  point.count > 0
                    ? Math.max(10, Math.round((point.count / maxTrendCount) * 100))
                    : 4
                const isHovered = hoveredDayIndex === index

                return (
                  <button
                    key={point.dateKey}
                    type="button"
                    className={`ov-trend-col ${isHovered ? 'is-active' : ''}`}
                    onMouseEnter={() => setHoveredDayIndex(index)}
                    onMouseLeave={() => setHoveredDayIndex(null)}
                    onFocus={() => setHoveredDayIndex(index)}
                    onBlur={() => setHoveredDayIndex(null)}
                    aria-label={`${point.fullLabel}: ${point.count} records`}
                  >
                    <span className="ov-trend-bar-track">
                      <span
                        className={`ov-trend-bar-fill ${
                          point.count === 0 ? 'is-zero' : ''
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </span>
                    <span className="ov-trend-label">
                      {index % 3 === 0 || index === uploadTrend.points.length - 1
                        ? point.shortLabel
                        : ''}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </article>

      {/* 3. Records by District */}
      <article className="ll-card ov-chart-card">
        <div className="ov-chart-header">
          <div>
            <span className="ov-chart-kicker">GEOGRAPHIC SPREAD</span>
            <h3>Records by District</h3>
          </div>
          <span className="ov-chart-icon">
            <MapPinned size={16} />
          </span>
        </div>

        {districtDist.length === 0 ? (
          <div className="ov-chart-empty">
            <p>
              District distribution will appear automatically once land records
              are stored in the database.
            </p>
          </div>
        ) : (
          <div className="ov-bar-list">
            {districtDist.map((item) => {
              const barPct = Math.max(
                6,
                Math.round((item.count / maxDistrictCount) * 100)
              )
              const canFilter =
                item.label !== 'Other Districts' && item.label !== 'Unspecified'
              return (
                <button
                  key={item.label}
                  type="button"
                  className={`ov-bar-row ${
                    hoveredDistrict === item.label ? 'is-active' : ''
                  }`}
                  onMouseEnter={() => setHoveredDistrict(item.label)}
                  onMouseLeave={() => setHoveredDistrict(null)}
                  onClick={() => {
                    if (canFilter) onFilterByDistrict(item.label)
                  }}
                  disabled={!canFilter}
                  title={
                    canFilter
                      ? `Filter records in ${item.label}`
                      : undefined
                  }
                >
                  <div className="ov-bar-row-top">
                    <span className="ov-bar-label">{item.label}</span>
                    <span className="ov-bar-val">
                      <strong>{item.count}</strong>
                      <small>{item.percentage}%</small>
                    </span>
                  </div>
                  <div className="ov-bar-track">
                    <div
                      className="ov-bar-fill ov-bar-fill-emerald"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </article>

      {/* 4. Document Type Distribution */}
      <article className="ll-card ov-chart-card">
        <div className="ov-chart-header">
          <div>
            <span className="ov-chart-kicker">DOCUMENT TAXONOMY</span>
            <h3>Document Types</h3>
          </div>
          <span className="ov-chart-icon">
            {docTypeDist.length > 0 ? (
              <FileSpreadsheet size={16} />
            ) : (
              <BarChart3 size={16} />
            )}
          </span>
        </div>

        {docTypeDist.length === 0 ? (
          <div className="ov-chart-empty">
            <p>
              Document categories (such as RTC or Pahani) will appear here once
              records are saved.
            </p>
          </div>
        ) : (
          <div className="ov-bar-list">
            {docTypeDist.map((item) => {
              const barPct = Math.max(
                6,
                Math.round((item.count / maxDocTypeCount) * 100)
              )
              return (
                <div
                  key={item.label}
                  className={`ov-bar-row ov-bar-static ${
                    hoveredDocType === item.label ? 'is-active' : ''
                  }`}
                  onMouseEnter={() => setHoveredDocType(item.label)}
                  onMouseLeave={() => setHoveredDocType(null)}
                >
                  <div className="ov-bar-row-top">
                    <span className="ov-bar-label">{item.label}</span>
                    <span className="ov-bar-val">
                      <strong>{item.count}</strong>
                      <small>{item.percentage}%</small>
                    </span>
                  </div>
                  <div className="ov-bar-track">
                    <div
                      className="ov-bar-fill ov-bar-fill-sage"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </article>
    </section>
  )
}
