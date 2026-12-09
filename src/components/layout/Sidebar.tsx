import {
  ChevronsLeft,
  ChevronsRight,
  LogOut,
  X,
} from 'lucide-react'
import type { AppPage } from '../../types/landRecord'
import BrandLogo from '../ui/BrandLogo'
import { NAV_GROUPS, NAV_ITEMS } from './navigation'

type SidebarProps = {
  activePage: AppPage
  collapsed: boolean
  mobileOpen: boolean
  needsReviewCount: number
  onSelectPage: (page: AppPage) => void
  onToggleCollapse: () => void
  onCloseMobile: () => void
  onLogout: () => void
}

export default function Sidebar({
  activePage,
  collapsed,
  mobileOpen,
  needsReviewCount,
  onSelectPage,
  onToggleCollapse,
  onCloseMobile,
  onLogout,
}: SidebarProps) {
  return (
    <aside
      className={`ll-sidebar ${collapsed ? 'is-collapsed' : ''} ${
        mobileOpen ? 'is-mobile-open' : ''
      }`.trim()}
      aria-label="Primary navigation"
    >
      <div className="ll-sidebar-header">
        <BrandLogo compact={collapsed} showTagline={!collapsed} />

        <button
          type="button"
          className="ll-sidebar-collapse-btn"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
        </button>

        {mobileOpen && (
          <button
            type="button"
            className="ll-icon-btn ll-mobile-menu-btn"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            <X size={17} />
          </button>
        )}
      </div>

      <div className="ll-sidebar-scroll">
        {NAV_GROUPS.map((group) => {
          const items = NAV_ITEMS.filter((item) => item.group === group)
          return (
            <div key={group} className="ll-nav-group">
              <div className="ll-nav-group-label">{group}</div>
              <nav className="ll-nav-list">
                {items.map((item) => {
                  const Icon = item.icon
                  const isActive = activePage === item.id
                  const badgeCount =
                    item.id === 'verification' && needsReviewCount > 0
                      ? needsReviewCount
                      : null

                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`ll-nav-item ${isActive ? 'is-active' : ''}`.trim()}
                      onClick={() => onSelectPage(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                    >
                      <Icon size={17} />
                      {!collapsed && (
                        <span className="ll-nav-label">{item.label}</span>
                      )}
                      {!collapsed && badgeCount !== null && (
                        <span className="ll-nav-badge">{badgeCount}</span>
                      )}
                      {collapsed && (
                        <span className="ll-nav-tooltip" role="tooltip">
                          {item.label}
                          {badgeCount !== null ? ` (${badgeCount})` : ''}
                        </span>
                      )}
                    </button>
                  )
                })}
              </nav>
            </div>
          )
        })}
      </div>

      <div className="ll-sidebar-footer">
        <div className="ll-sidebar-user">
          <div className="ll-user-avatar" aria-hidden="true">
            LR
          </div>

          {!collapsed && (
            <div className="ll-sidebar-user-meta">
              <strong>Records Officer</strong>
              <span>Workspace Session</span>
            </div>
          )}
        </div>

        <button
          type="button"
          className="ll-sidebar-logout"
          onClick={onLogout}
          title={collapsed ? 'Exit to Home' : undefined}
        >
          <LogOut size={16} />
          {!collapsed && <span>Exit Workspace</span>}
        </button>
      </div>
    </aside>
  )
}
