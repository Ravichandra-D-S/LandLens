import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  HelpCircle,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Upload,
} from 'lucide-react'
import type { BackendHealthState } from '../../hooks/useBackendHealth'
import type { AppPage } from '../../types/landRecord'
import ThemeToggle from '../ThemeToggle'
import Button from '../ui/Button'
import { getNavItem } from './navigation'

type TopBarProps = {
  activePage: AppPage
  globalSearch: string
  needsReviewCount: number
  missingCoordsCount: number
  health: BackendHealthState
  onGlobalSearchChange: (value: string) => void
  onGlobalSearchSubmit: () => void
  onOpenMobileMenu: () => void
  onNavigate: (page: AppPage) => void
  onStartUpload: () => void
  onLogout: () => void
}

type OpenPopover = 'health' | 'notifications' | 'profile' | null

export default function TopBar({
  activePage,
  globalSearch,
  needsReviewCount,
  missingCoordsCount,
  health,
  onGlobalSearchChange,
  onGlobalSearchSubmit,
  onOpenMobileMenu,
  onNavigate,
  onStartUpload,
  onLogout,
}: TopBarProps) {
  const [openPopover, setOpenPopover] = useState<OpenPopover>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const rightAreaRef = useRef<HTMLDivElement | null>(null)

  const currentNav = getNavItem(activePage)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'k'
      ) {
        event.preventDefault()
        searchInputRef.current?.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        rightAreaRef.current &&
        !rightAreaRef.current.contains(event.target as Node)
      ) {
        setOpenPopover(null)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const statusLabel =
    health.status === 'online'
      ? 'API & DB Online'
      : health.status === 'degraded'
        ? 'DB Degraded'
        : health.status === 'offline'
          ? 'Backend Offline'
          : 'Checking...'

  const hasAlerts =
    needsReviewCount > 0 ||
    health.status === 'offline' ||
    health.status === 'degraded'

  const togglePopover = (target: Exclude<OpenPopover, null>) => {
    setOpenPopover((prev) => (prev === target ? null : target))
  }

  return (
    <header className="ll-topbar">
      <div className="ll-topbar-left">
        <button
          type="button"
          className="ll-icon-btn ll-mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={18} />
        </button>

        <div className="ll-breadcrumb-block">
          <div className="ll-breadcrumbs" aria-label="Breadcrumb">
            <button type="button" onClick={() => onNavigate('overview')}>
              LandLens
            </button>
            <ChevronRight size={12} aria-hidden="true" />
            <span>{currentNav.group}</span>
            <ChevronRight size={12} aria-hidden="true" />
            <span>{currentNav.label}</span>
          </div>

          <h1 className="ll-topbar-page-title">{currentNav.label}</h1>
        </div>
      </div>

      <form
        className="ll-topbar-center"
        onSubmit={(event) => {
          event.preventDefault()
          onGlobalSearchSubmit()
        }}
      >
        <div className="ll-global-search">
          <Search size={15} className="ll-global-search-icon" />
          <input
            ref={searchInputRef}
            type="search"
            value={globalSearch}
            onChange={(event) => onGlobalSearchChange(event.target.value)}
            placeholder="Search owner, survey no., village..."
            aria-label="Global record search"
          />
          <kbd className="ll-kbd">Ctrl K</kbd>
        </div>
      </form>

      <div className="ll-topbar-right" ref={rightAreaRef}>
        <div className="ll-popover-anchor">
          <button
            type="button"
            className="ll-status-pill"
            onClick={() => togglePopover('health')}
            aria-expanded={openPopover === 'health'}
            title={health.detail}
          >
            <span className={`ll-status-dot is-${health.status}`} />
            <span className="ll-status-label">{statusLabel}</span>
          </button>

          {openPopover === 'health' && (
            <div className="ll-popover" role="dialog" aria-label="System connectivity">
              <div className="ll-popover-header">
                <strong>Backend Connectivity</strong>
                {health.lastCheckedAt && <span>{health.lastCheckedAt}</span>}
              </div>

              <div className="ll-popover-body">
                <div className="ll-popover-item" style={{ cursor: 'default' }}>
                  {health.apiConnected ? (
                    <CheckCircle2 size={16} color="var(--ll-success)" />
                  ) : (
                    <AlertCircle size={16} color="var(--ll-danger)" />
                  )}
                  <div>
                    <strong>Flask OCR API</strong>
                    <span>
                      {health.apiConnected
                        ? 'Reachable at http://127.0.0.1:5000'
                        : 'Offline or unreachable'}
                    </span>
                  </div>
                </div>

                <div className="ll-popover-item" style={{ cursor: 'default' }}>
                  {health.dbConnected ? (
                    <CheckCircle2 size={16} color="var(--ll-success)" />
                  ) : (
                    <AlertCircle size={16} color="var(--ll-warning)" />
                  )}
                  <div>
                    <strong>Supabase PostgreSQL</strong>
                    <span>
                      {health.dbConnected
                        ? 'Connected to land_records table'
                        : 'Database check failed or API offline'}
                    </span>
                  </div>
                </div>

                <div className="ll-popover-divider" />

                <button
                  type="button"
                  className="ll-popover-item"
                  onClick={() => void health.refresh()}
                >
                  <RefreshCw size={15} />
                  <div>
                    <strong>Re-check Connection</strong>
                    <span>Verify Flask and Supabase status now</span>
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="ll-popover-anchor">
          <button
            type="button"
            className="ll-icon-btn"
            onClick={() => togglePopover('notifications')}
            aria-label="Workspace notifications"
            aria-expanded={openPopover === 'notifications'}
          >
            <Bell size={16} />
            {hasAlerts && <span className="ll-notif-dot" />}
          </button>

          {openPopover === 'notifications' && (
            <div className="ll-popover" role="dialog" aria-label="Notifications">
              <div className="ll-popover-header">
                <strong>Workspace Alerts</strong>
                <span>Live state</span>
              </div>

              <div className="ll-popover-body">
                {health.status !== 'online' && (
                  <button
                    type="button"
                    className="ll-popover-item"
                    onClick={() => {
                      void health.refresh()
                      setOpenPopover(null)
                    }}
                  >
                    <ShieldAlert size={16} color="var(--ll-danger)" />
                    <div>
                      <strong>Backend Attention Required</strong>
                      <span>{health.detail}</span>
                    </div>
                  </button>
                )}

                {needsReviewCount > 0 ? (
                  <button
                    type="button"
                    className="ll-popover-item"
                    onClick={() => {
                      onNavigate('verification')
                      setOpenPopover(null)
                    }}
                  >
                    <AlertCircle size={16} color="var(--ll-warning)" />
                    <div>
                      <strong>
                        {needsReviewCount} record
                        {needsReviewCount === 1 ? '' : 's'} pending review
                      </strong>
                      <span>
                        Open Verification Center to inspect and verify extracted data.
                      </span>
                    </div>
                  </button>
                ) : (
                  <div className="ll-popover-item" style={{ cursor: 'default' }}>
                    <CheckCircle2 size={16} color="var(--ll-success)" />
                    <div>
                      <strong>Verification queue clear</strong>
                      <span>No records are currently waiting for review.</span>
                    </div>
                  </div>
                )}

                {missingCoordsCount > 0 && (
                  <button
                    type="button"
                    className="ll-popover-item"
                    onClick={() => {
                      onNavigate('map')
                      setOpenPopover(null)
                    }}
                  >
                    <AlertCircle size={16} color="var(--ll-text-muted)" />
                    <div>
                      <strong>
                        {missingCoordsCount} record
                        {missingCoordsCount === 1 ? '' : 's'} without coordinates
                      </strong>
                      <span>
                        Add latitude & longitude in record details for precise map placement.
                      </span>
                    </div>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <ThemeToggle />

        <Button size="sm" onClick={onStartUpload}>
          <Upload size={14} />
          <span className="ll-topbar-cta-label">Upload Document</span>
        </Button>

        <div className="ll-popover-anchor">
          <button
            type="button"
            className="ll-profile-btn"
            onClick={() => togglePopover('profile')}
            aria-expanded={openPopover === 'profile'}
            aria-label="User profile menu"
          >
            <span className="ll-profile-btn-avatar">LR</span>
            <span className="ll-profile-name">Officer</span>
            <ChevronDown size={14} />
          </button>

          {openPopover === 'profile' && (
            <div
              className="ll-popover ll-popover-sm"
              role="menu"
              aria-label="Account menu"
            >
              <div className="ll-popover-header">
                <div>
                  <strong>Records Officer</strong>
                  <span style={{ display: 'block' }}>Demo Session</span>
                </div>
              </div>

              <div className="ll-popover-body">
                <button
                  type="button"
                  className="ll-popover-item"
                  onClick={() => {
                    onNavigate('settings')
                    setOpenPopover(null)
                  }}
                >
                  <Settings size={15} />
                  <div>
                    <strong>Settings</strong>
                  </div>
                </button>

                <button
                  type="button"
                  className="ll-popover-item"
                  onClick={() => {
                    onNavigate('help')
                    setOpenPopover(null)
                  }}
                >
                  <HelpCircle size={15} />
                  <div>
                    <strong>Help & Support</strong>
                  </div>
                </button>

                <div className="ll-popover-divider" />

                <button
                  type="button"
                  className="ll-popover-item"
                  onClick={() => {
                    setOpenPopover(null)
                    onLogout()
                  }}
                >
                  <LogOut size={15} />
                  <div>
                    <strong>Exit Workspace</strong>
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
