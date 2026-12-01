import React, { useState } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import {
  Menu,
  Bell,
  Search,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useOperationalAlerts } from '../../hooks/useOperationalAlerts';

interface TopbarProps {
  onMobileToggle: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({
  onMobileToggle,
  isCollapsed,
  onToggleCollapse,
}) => {
  const { currentUser } = useAuth();
  const { alerts, unreadCount, readIds, refresh: refreshAlerts, markAsRead, markAllRead } =
    useOperationalAlerts();
  const location = useLocation();
  const navigate = useNavigate();
  const [showNotifications, setShowNotifications] = useState(false);

  // Generate breadcrumb titles from pathname
  const pathnames = location.pathname.split('/').filter((x) => x);

  const getBreadcrumbTitle = (path: string) => {
    switch (path) {
      case 'dashboard':
        return 'Dashboard';
      case 'employees':
        return 'Employee Management';
      case 'import':
        return 'Import Employees';
      case 'designations':
      case 'categories':
        return 'Staff Designations';
      case 'departments':
        return 'Department Management';
      case 'templates':
        return 'WhatsApp Templates';
      case 'vaati':
        return 'VAATI Studio';
      case 'gateway':
        return 'VAATI Gateway';
      case 'designer':
        return 'Template Designer';
      case 'media':
        return 'Media Library';
      case 'campaigns':
        return 'Campaign Management';
      case 'create':
        return 'Create Campaign';
      case 'drafts':
        return 'Draft Campaigns';
      case 'scheduled':
        return 'Schedule Campaigns';
      case 'history':
        return 'Campaign History';
      case 'approvals':
        return 'Campaign Approval';
      case 'reports':
        return 'Reports & Monitoring';
      case 'delivery':
        return 'Delivery Reports';
      case 'analytics':
        return 'Campaign Analytics';
      case 'failed':
        return 'Failed Messages';
      case 'export':
        return 'Export Reports';
      case 'admin':
        return 'Administration';
      case 'users':
        return 'Users & Roles';
      case 'wati':
        return 'WATI Integration';
      case 'audit':
        return 'Audit Logs';
      case 'consent':
        return 'Consent & Opt-Outs';
      default:
        return path;
    }
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200/90 px-4 md:px-6 flex items-center justify-between sticky top-0 z-20 shadow-2xs">
      {/* Left section: Hamburger / Collapse + Breadcrumbs */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMobileToggle}
          className="md:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          aria-label="Open mobile menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden md:flex p-1.5 text-slate-500 hover:text-[#1E3A8A] hover:bg-slate-100 rounded-lg transition-colors"
          title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {isCollapsed ? (
            <PanelLeftOpen className="w-5 h-5" />
          ) : (
            <PanelLeftClose className="w-5 h-5" />
          )}
        </button>

        {/* Breadcrumb nav */}
        <nav className="flex items-center gap-1.5 text-xs text-slate-500 font-medium overflow-hidden">
          <Link to="/dashboard" className="hover:text-[#1E3A8A] transition-colors truncate">
            APH Connect
          </Link>
          {pathnames.map((segment, index) => {
            const isLast = index === pathnames.length - 1;
            const routeTo = `/${pathnames.slice(0, index + 1).join('/')}`;
            return (
              <React.Fragment key={routeTo}>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                {isLast ? (
                  <span className="text-slate-900 font-semibold truncate capitalize">
                    {getBreadcrumbTitle(segment)}
                  </span>
                ) : (
                  <Link to={routeTo} className="hover:text-[#1E3A8A] transition-colors truncate capitalize">
                    {getBreadcrumbTitle(segment)}
                  </Link>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      {/* Right section: Search bar, Role Switcher, Notifications, Profile */}
      <div className="flex items-center gap-3">
        {/* Global Search simulation */}
        <div className="hidden lg:flex items-center relative w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Search employee, ID, campaign..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:border-[#1E3A8A]"
          />
        </div>

        {/* Safe Working Phase Sandbox Badge */}
        <div
          className="flex items-center gap-1.5 px-2.5 py-1.5 bg-amber-50 border border-amber-200/90 rounded-lg text-xs text-amber-900 font-semibold shadow-2xs"
          title="Safe Working Phase Sandbox Active: Hospital staff (1,046) are protected. All broadcasts & tests route to +91 95513 82296."
        >
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
          <span className="font-bold text-amber-800 text-[11px] sm:text-xs">TEST MODE</span>
          <span className="hidden md:inline text-[10px] text-amber-700 font-mono font-medium">
            (+91 95513 82296)
          </span>
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !showNotifications;
              setShowNotifications(next);
              if (next) refreshAlerts();
            }}
            className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg relative transition-colors"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#059669]" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-1.5rem))] bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-slate-800">Operational Alerts</h4>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-500">{unreadCount} Unread</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="text-[10px] font-semibold text-[#1E3A8A] hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
              </div>
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {alerts.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500">
                    No active operational alerts.
                  </div>
                ) : (
                  alerts.map((alert) => {
                    const isUnread = !readIds.has(alert.id);
                    return (
                      <div
                        key={alert.id}
                        onClick={() => {
                          markAsRead(alert.id);
                          setShowNotifications(false);
                          navigate(alert.route);
                        }}
                        className={`p-3 hover:bg-slate-50 transition-colors cursor-pointer ${
                          isUnread ? 'bg-slate-50/60' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={`text-xs font-semibold ${
                              alert.severity === 'danger'
                                ? 'text-rose-600'
                                : alert.severity === 'warning'
                                ? 'text-amber-700'
                                : 'text-slate-800'
                            }`}
                          >
                            {alert.title}
                          </p>
                          {isUnread && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#059669] mt-1 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">{alert.description}</p>
                        <span className="text-[10px] text-slate-400 mt-1 block">
                          {alert.timeLabel}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Avatar & Name */}
        <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
          <div className="w-8 h-8 rounded-full bg-[#1E3A8A] text-white flex items-center justify-center font-bold text-xs ring-2 ring-slate-100">
            {currentUser.name.charAt(0)}
          </div>
          <div className="hidden xl:block text-left">
            <p className="text-xs font-semibold text-slate-800 truncate max-w-[130px]">
              {currentUser.name}
            </p>
            <p className="text-[10px] text-slate-500 truncate max-w-[130px]">
              {currentUser.role}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
};
