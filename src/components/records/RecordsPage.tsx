import { useMemo, useState } from 'react'
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  FileText,
  FilterX,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Upload,
} from 'lucide-react'
import type {
  EditableFields,
  LandRecord,
  RecordStatus,
} from '../../types/landRecord'
import {
  type RecordFilterStatus,
  type RecordSortKey,
  type RecordsFilterState,
  countActiveFilters,
  extractUniqueValues,
  filterAndSortRecords,
  paginateRecords,
} from '../../utils/recordsFilter'
import Button from '../ui/Button'
import EmptyState from '../ui/EmptyState'
import { TableSkeleton } from '../ui/Skeleton'
import StatusBadge from '../ui/StatusBadge'
import RecordDetailDrawer from './RecordDetailDrawer'
import './RecordsPage.css'

type RecordsPageProps = {
  records: LandRecord[]
  loading: boolean
  error: string
  filters: RecordsFilterState
  onFiltersChange: (next: RecordsFilterState) => void
  onResetFilters: () => void
  onRetryLoad: () => void
  onStartUpload: () => void
  onSaveRecord: (
    id: string,
    status: RecordStatus,
    fields: EditableFields
  ) => Promise<void>
  onOpenInVerificationCenter: (record: LandRecord) => void
}

export default function RecordsPage({
  records,
  loading,
  error,
  filters,
  onFiltersChange,
  onResetFilters,
  onRetryLoad,
  onStartUpload,
  onSaveRecord,
  onOpenInVerificationCenter,
}: RecordsPageProps) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(true)
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null)
  const [openInEditMode, setOpenInEditMode] = useState(false)

  const districts = useMemo(
    () => extractUniqueValues(records, (r) => r.district),
    [records]
  )

  const villages = useMemo(() => {
    const scope =
      filters.district !== 'All'
        ? records.filter(
            (r) =>
              r.district.trim().toLowerCase() === filters.district.toLowerCase()
          )
        : records
    return extractUniqueValues(scope, (r) => r.village)
  }, [records, filters.district])

  const documentTypes = useMemo(
    () => extractUniqueValues(records, (r) => r.documentType),
    [records]
  )

  const hasUnspecifiedDocType = useMemo(
    () => records.some((r) => r.documentType.trim() === ''),
    [records]
  )

  const filteredRecords = useMemo(
    () => filterAndSortRecords(records, filters),
    [records, filters]
  )

  const { pageItems, safePage, totalPages, startIndex, endIndex } = useMemo(
    () => paginateRecords(filteredRecords, page, pageSize),
    [filteredRecords, page, pageSize]
  )

  const activeFilterCount = countActiveFilters(filters)

  const selectedRecord = useMemo(
    () =>
      selectedRecordId
        ? records.find((r) => r.id === selectedRecordId) || null
        : null,
    [records, selectedRecordId]
  )

  const updateFilter = <K extends keyof RecordsFilterState>(
    key: K,
    value: RecordsFilterState[K]
  ) => {
    setPage(1)
    if (key === 'district') {
      onFiltersChange({
        ...filters,
        district: value as string,
        village: 'All',
      })
      return
    }
    onFiltersChange({ ...filters, [key]: value })
  }

  const handleReset = () => {
    setPage(1)
    onResetFilters()
  }

  const openRecordDrawer = (record: LandRecord, editMode: boolean) => {
    setSelectedRecordId(record.id)
    setOpenInEditMode(editMode)
  }

  return (
    <div className="rec-page">
      {/* Header */}
      <div className="rec-header">
        <div>
          <span className="page-label">RECORD MANAGEMENT</span>
          <h1>Land Records Registry</h1>
          <p>
            Search, filter, inspect, and update digitized land records stored in
            Supabase.
          </p>
        </div>

        <div className="rec-header-actions">
          <Button
            variant="secondary"
            size="md"
            onClick={onRetryLoad}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </Button>
          <Button size="md" onClick={onStartUpload}>
            <Plus size={16} />
            Upload Document
          </Button>
        </div>
      </div>

      {/* Main Table Card */}
      <section className="ll-card rec-card">
        {/* Primary Toolbar */}
        <div className="rec-toolbar-top">
          <div className="rec-global-search-wrap">
            <Search size={16} />
            <input
              type="search"
              value={filters.globalQuery}
              onChange={(e) => updateFilter('globalQuery', e.target.value)}
              placeholder="Search record ID, owner, survey no., village, taluk, district..."
              aria-label="Global records search"
            />
          </div>

          <div className="rec-toolbar-controls">
            <label className="rec-inline-select">
              <span>Sort</span>
              <select
                value={filters.sort}
                onChange={(e) =>
                  updateFilter('sort', e.target.value as RecordSortKey)
                }
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="owner-asc">Owner A–Z</option>
                <option value="owner-desc">Owner Z–A</option>
                <option value="survey-asc">Survey No.</option>
                <option value="district-asc">District A–Z</option>
              </select>
            </label>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowAdvancedFilters((prev) => !prev)}
            >
              <SlidersHorizontal size={14} />
              Filters
              {activeFilterCount > 0 && (
                <span className="rec-filter-badge">{activeFilterCount}</span>
              )}
            </Button>

            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={handleReset}>
                <FilterX size={14} />
                Clear all
              </Button>
            )}
          </div>
        </div>

        {/* Dedicated Search & Filter Grid */}
        {showAdvancedFilters && (
          <div className="rec-filters-panel">
            <div className="rec-filter-field">
              <label htmlFor="filter-owner">Owner Name</label>
              <input
                id="filter-owner"
                type="search"
                className="ll-input"
                placeholder="Filter by owner..."
                value={filters.ownerQuery}
                onChange={(e) => updateFilter('ownerQuery', e.target.value)}
              />
            </div>

            <div className="rec-filter-field">
              <label htmlFor="filter-survey">Survey Number</label>
              <input
                id="filter-survey"
                type="search"
                className="ll-input ll-mono"
                placeholder="e.g. 125/3"
                value={filters.surveyQuery}
                onChange={(e) => updateFilter('surveyQuery', e.target.value)}
              />
            </div>

            <div className="rec-filter-field">
              <label htmlFor="filter-district">District</label>
              <select
                id="filter-district"
                className="ll-select"
                value={filters.district}
                onChange={(e) => updateFilter('district', e.target.value)}
              >
                <option value="All">All Districts</option>
                {districts.map((district) => (
                  <option key={district} value={district}>
                    {district}
                  </option>
                ))}
              </select>
            </div>

            <div className="rec-filter-field">
              <label htmlFor="filter-village">Village</label>
              <select
                id="filter-village"
                className="ll-select"
                value={filters.village}
                onChange={(e) => updateFilter('village', e.target.value)}
              >
                <option value="All">All Villages</option>
                {villages.map((village) => (
                  <option key={village} value={village}>
                    {village}
                  </option>
                ))}
              </select>
            </div>

            <div className="rec-filter-field">
              <label htmlFor="filter-status">Verification Status</label>
              <select
                id="filter-status"
                className="ll-select"
                value={filters.status}
                onChange={(e) =>
                  updateFilter('status', e.target.value as RecordFilterStatus)
                }
              >
                <option value="All">All Statuses</option>
                <option value="Verified">Verified</option>
                <option value="Needs Review">Needs Review</option>
                <option value="Processing">Processing</option>
              </select>
            </div>

            <div className="rec-filter-field">
              <label htmlFor="filter-doctype">Document Type</label>
              <select
                id="filter-doctype"
                className="ll-select"
                value={filters.documentType}
                onChange={(e) => updateFilter('documentType', e.target.value)}
              >
                <option value="All">All Types</option>
                {documentTypes.map((docType) => (
                  <option key={docType} value={docType}>
                    {docType}
                  </option>
                ))}
                {hasUnspecifiedDocType && (
                  <option value="__unspecified__">Unspecified</option>
                )}
              </select>
            </div>
          </div>
        )}

        {/* Summary & Page Size Bar */}
        <div className="rec-summary-bar">
          <div className="rec-summary-text">
            {loading ? (
              <span>Loading land records...</span>
            ) : (
              <>
                Showing{' '}
                <strong className="ll-tabular">
                  {startIndex}–{endIndex}
                </strong>{' '}
                of <strong className="ll-tabular">{filteredRecords.length}</strong>{' '}
                matching record{filteredRecords.length === 1 ? '' : 's'}
                {filteredRecords.length !== records.length && (
                  <span> ({records.length} total in repository)</span>
                )}
              </>
            )}
          </div>

          <label className="rec-inline-select">
            <span>Rows</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value))
                setPage(1)
              }}
            >
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </label>
        </div>

        {/* Table / Loading / Error / Empty */}
        {loading ? (
          <TableSkeleton rows={6} />
        ) : error ? (
          <div className="rec-state-pad">
            <EmptyState
              icon={<AlertCircle size={22} />}
              title="Unable to load land records"
              description={error}
              action={
                <Button variant="secondary" onClick={onRetryLoad}>
                  <RefreshCw size={15} />
                  Retry
                </Button>
              }
            />
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="rec-state-pad">
            <EmptyState
              icon={<FileText size={22} />}
              title={
                records.length === 0
                  ? 'No land records saved yet'
                  : 'No matching land records'
              }
              description={
                records.length === 0
                  ? 'Upload a scanned land-record document or PDF to extract data and create your first record.'
                  : 'No records match your current search or filter combination. Try clearing filters.'
              }
              action={
                records.length === 0 ? (
                  <Button onClick={onStartUpload}>
                    <Upload size={15} />
                    Upload Document
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={handleReset}>
                    <FilterX size={15} />
                    Clear All Filters
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <>
            <div className="rec-table-scroll">
              <table className="rec-table">
                <thead>
                  <tr>
                    <th>Record ID</th>
                    <th>Owner Name</th>
                    <th>Survey No.</th>
                    <th>Village</th>
                    <th>Hobli</th>
                    <th>Taluk</th>
                    <th>District</th>
                    <th>Land Area</th>
                    <th>Document Type</th>
                    <th>Verification Status</th>
                    <th>Date Added</th>
                    <th className="rec-col-actions">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {pageItems.map((record) => (
                    <tr
                      key={record.id}
                      className="rec-row"
                      onClick={() => openRecordDrawer(record, false)}
                    >
                      <td>
                        <span className="rec-id-pill ll-mono">
                          {record.recordCode}
                        </span>
                      </td>

                      <td>
                        <div className="rec-owner-cell">
                          <span className="rec-owner-avatar" aria-hidden="true">
                            {record.ownerName.charAt(0).toUpperCase()}
                          </span>
                          <span className="rec-owner-name">
                            {record.ownerName}
                          </span>
                        </div>
                      </td>

                      <td className="ll-mono rec-strong-cell">
                        {record.surveyNumber}
                      </td>
                      <td>{record.village}</td>
                      <td>{record.hobli || '—'}</td>
                      <td>{record.taluk || '—'}</td>
                      <td>{record.district}</td>
                      <td className="ll-tabular">
                        {record.area
                          ? `${record.area} ${record.areaUnit}`.trim()
                          : '—'}
                      </td>
                      <td>
                        {record.documentType ? (
                          <span className="rec-type-pill">
                            {record.documentType}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <StatusBadge status={record.status} size="sm" />
                      </td>
                      <td className="ll-tabular">{record.createdAt}</td>
                      <td className="rec-col-actions">
                        <div
                          className="rec-row-actions"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="rec-action-btn"
                            title="View 7-section record details"
                            aria-label={`View ${record.ownerName}`}
                            onClick={() => openRecordDrawer(record, false)}
                          >
                            <Eye size={14} />
                            <span>View</span>
                          </button>

                          <button
                            type="button"
                            className="rec-action-btn"
                            title="Edit record fields"
                            aria-label={`Edit ${record.ownerName}`}
                            onClick={() => openRecordDrawer(record, true)}
                          >
                            <Edit3 size={14} />
                            <span>Edit</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Bar */}
            <div className="rec-pagination">
              <span className="rec-pagination-meta ll-tabular">
                Page {safePage} of {totalPages}
              </span>

              <div className="rec-pagination-buttons">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={14} />
                  Previous
                </Button>

                <Button
                  variant="secondary"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                  <ChevronRight size={14} />
                </Button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* 7-Section Record Detail & Edit Drawer */}
      {selectedRecord && (
        <RecordDetailDrawer
          key={`${selectedRecord.id}-${openInEditMode ? 'edit' : 'view'}`}
          record={selectedRecord}
          initialEditMode={openInEditMode}
          onClose={() => setSelectedRecordId(null)}
          onSaveRecord={onSaveRecord}
          onOpenInVerificationCenter={(record) => {
            setSelectedRecordId(null)
            onOpenInVerificationCenter(record)
          }}
        />
      )}
    </div>
  )
}
