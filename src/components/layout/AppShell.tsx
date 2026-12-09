import { type ReactNode, useEffect, useState } from 'react'
import type { BackendHealthState } from '../../hooks/useBackendHealth'
import type { AppPage, ToastItem } from '../../types/landRecord'
import ToastContainer from '../ui/ToastContainer'
import Sidebar from './Sidebar'
import TopBar from './TopBar'

const SIDEBAR_STORAGE_KEY = 'landlens-sidebar-collapsed'

function getInitialCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

type AppShellProps = {
  activePage: AppPage
  globalSearch: string
  needsReviewCount: number
  missingCoordsCount: number
  health: BackendHealthState
  toasts: ToastItem[]
  onDismissToast: (id: string) => void
  onGlobalSearchChange: (value: string) => void
  onGlobalSearchSubmit: () => void
  onNavigate: (page: AppPage) => void
  onStartUpload: () => void
  onLogout: () => void
  children: ReactNode
}

export default function AppShell({
  activePage,
  globalSearch,
  needsReviewCount,
  missingCoordsCount,
  health,
  toasts,
  onDismissToast,
  onGlobalSearchChange,
  onGlobalSearchSubmit,
  onNavigate,
  onStartUpload,
  onLogout,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState<boolean>(getInitialCollapsed)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed))
    } catch {
      // Non-blocking if storage is restricted.
    }
  }, [collapsed])

  const handleSelectPage = (page: AppPage) => {
    onNavigate(page)
    setMobileOpen(false)
  }

  return (
    <div
      className={`ll-shell ${collapsed ? 'is-sidebar-collapsed' : ''}`.trim()}
    >
      <Sidebar
        activePage={activePage}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        needsReviewCount={needsReviewCount}
        onSelectPage={handleSelectPage}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        onCloseMobile={() => setMobileOpen(false)}
        onLogout={onLogout}
      />

      {mobileOpen && (
        <button
          type="button"
          className="ll-mobile-overlay"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <div className="ll-main-wrap">
        <TopBar
          activePage={activePage}
          globalSearch={globalSearch}
          needsReviewCount={needsReviewCount}
          missingCoordsCount={missingCoordsCount}
          health={health}
          onGlobalSearchChange={onGlobalSearchChange}
          onGlobalSearchSubmit={onGlobalSearchSubmit}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onNavigate={handleSelectPage}
          onStartUpload={onStartUpload}
          onLogout={onLogout}
        />

        <main className="ll-page-content">{children}</main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={onDismissToast} />
    </div>
  )
}
