import React, { useState, useRef, useEffect } from 'react';
import { NavLink, useLocation, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  UserPlus,
  Layers,
  Building2,
  FileText,
  Palette,
  Image as ImageIcon,
  Send,
  FileEdit,
  CalendarClock,
  History,
  CheckSquare,
  BarChart3,
  TrendingUp,
  AlertOctagon,
  DownloadCloud,
  ShieldAlert,
  Radio,
  FileSearch,
  UserCheck,
  ChevronDown,
  Hospital,
  Bell,
  Menu,
  X,
  User,
  LogOut,
  ExternalLink,
  Maximize2,
  Minimize2,
  Link2,
  Zap,
  Sparkles,
  MessageSquare,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react';
import { cn } from '../../utils/cn';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useOperationalAlerts } from '../../hooks/useOperationalAlerts';
import { UserRole } from '../../types';

interface NavDropdownItem {
  title: string;
  description: string;
  path: string;
  icon: React.ElementType;
  badge?: string | number;
  badgeVariant?: 'maroon' | 'amber' | 'blue' | 'emerald';
  allowedRoles?: UserRole[];
}

interface NavGroup {
  key: string;
  label: string;
  basePath: string;
  allowedRoles?: UserRole[];
  items: NavDropdownItem[];
}

export const SimpleNavbar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser, logout } = useAuth();
  const { success, error: showError, warning } = useToast();
  const { alerts, unreadCount, readIds, refresh: refreshAlerts, markAsRead, markAllRead } =
    useOperationalAlerts();

  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTestMode, setIsTestMode] = useState<boolean>(true);
  const [isTogglingTestMode, setIsTogglingTestMode] = useState<boolean>(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState<boolean>(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwdFields, setShowPwdFields] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.trim().length < 6) {
      showError('Invalid Password', 'New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      showError('Mismatch', 'New password and confirmation do not match.');
      return;
    }
    setIsChangingPassword(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token') || ''}`,
        },
        body: JSON.stringify({
          currentPassword,
          newPassword: newPassword.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        success('Password Updated', json.message);
        setShowChangePasswordModal(false);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        showError('Update Failed', json.message || 'Could not update password.');
      }
    } catch (err: any) {
      showError('Network Error', err.message || 'Unable to reach server.');
    } finally {
      setIsChangingPassword(false);
    }
  };

  useEffect(() => {
    fetch('/api/system/mode')
      .then((res) => res.json())
      .then((json) => {
        if (json?.success && typeof json.isTestMode === 'boolean') {
          setIsTestMode(json.isTestMode);
        }
      })
      .catch(() => {});
  }, []);

  const handleToggleTestMode = async () => {
    if (currentUser.role !== 'Super Admin' || isTogglingTestMode) return;
    const nextTestMode = !isTestMode;
    if (
      !nextTestMode &&
      !window.confirm(
        'Switch to LIVE PRODUCTION MODE? Bulk broadcasts will be sent to real hospital staff instead of the test handset.'
      )
    ) {
      return;
    }
    setIsTogglingTestMode(true);
    try {
      const res = await fetch('/api/system/mode', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token') || ''}`,
        },
        body: JSON.stringify({ isTestMode: nextTestMode }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setIsTestMode(Boolean(json.isTestMode));
        refreshAlerts();
        if (json.isTestMode) {
          success('Test Mode ON', json.message);
        } else {
          warning('Live Production Mode ON', json.message);
        }
      } else {
        showError('Mode Switch Failed', json.message || 'Could not update system mode.');
      }
    } catch (err: any) {
      showError('Network Error', err.message || 'Failed to update system mode.');
    } finally {
      setIsTogglingTestMode(false);
    }
  };

  // Sync fullscreen state with native browser event
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch((err) => {
        console.warn('Could not enter fullscreen:', err);
      });
    } else {
      document.exitFullscreen?.().catch((err) => {
        console.warn('Could not exit fullscreen:', err);
      });
    }
  };

  const navRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setActiveDropdown(null);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setShowProfileMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setActiveDropdown(null);
  }, [location.pathname]);

  const navGroups: NavGroup[] = [
    {
      key: 'employees',
      label: 'Employees',
      basePath: '/employees',
      allowedRoles: ['Super Admin', 'HR', 'MS', 'MD'],
      items: [
        {
          title: 'Staff Directory',
          description: 'Search, add, bulk import Excel & export CSV',
          path: '/employees',
          icon: Users,
          allowedRoles: ['Super Admin', 'HR', 'MS', 'MD'],
        },
        {
          title: 'Staff Designations',
          description: '149 hospital roles across Teaching & Non-Teaching',
          path: '/employees/designations',
          icon: Layers,
          allowedRoles: ['Super Admin', 'HR', 'MD'],
        },
        {
          title: 'Departments & Divisions',
          description: '54 clinical specialties, wards & hospital divisions',
          path: '/employees/departments',
          icon: Building2,
          allowedRoles: ['Super Admin', 'HR', 'MD'],
        },
      ],
    },
    {
      key: 'templates',
      label: 'Templates',
      basePath: '/templates',
      allowedRoles: ['Super Admin', 'HR', 'MS', 'MD'],
      items: [
        {
          title: 'Template Library',
          description: 'Browse Meta-approved WhatsApp templates',
          path: '/templates',
          icon: FileText,
          allowedRoles: ['Super Admin', 'HR', 'MS', 'MD'],
        },
        {
          title: 'Template Designer',
          description: 'Compose message drafts with live phone preview',
          path: '/templates/designer',
          icon: Palette,
          allowedRoles: ['Super Admin', 'MS', 'MD'],
        },
      ],
    },
    {
      key: 'vaati',
      label: 'VAATI',
      basePath: '/vaati',
      allowedRoles: ['Super Admin', 'HR', 'MS', 'MD'],
      items: [
        {
          title: 'VAATI Templates',
          description: 'Create & manage custom VAATI WhatsApp templates',
          path: '/vaati/templates',
          icon: Zap,
          allowedRoles: ['Super Admin', 'HR', 'MS', 'MD'],
        },
        {
          title: 'Create VAATI Template',
          description: 'Build your custom hospital templates with live WhatsApp preview',
          path: '/vaati/templates/create',
          icon: Sparkles,
          allowedRoles: ['Super Admin', 'HR', 'MS', 'MD'],
        },
        {
          title: 'Template Replies Inbox',
          description: 'View staff replies saved to DB for reply-enabled questions',
          path: '/vaati/replies',
          icon: MessageSquare,
          badge: 'DB',
          badgeVariant: 'emerald',
          allowedRoles: ['Super Admin', 'HR', 'MS', 'MD'],
        },
        {
          title: 'Gateway & Node Status',
          description: 'Live WAHA VPS engine, phone link & master power switch',
          path: '/vaati/gateway',
          icon: Radio,
          badge: 'Live',
          badgeVariant: 'emerald',
          allowedRoles: ['Super Admin'],
        },
      ],
    },
    {
      key: 'campaigns',
      label: 'Campaigns',
      basePath: '/campaigns',
      allowedRoles: ['Super Admin', 'HR', 'MS', 'MD'],
      items: [
        {
          title: 'Create Broadcast',
          description: 'Target staff & broadcast WhatsApp alert',
          path: '/campaigns/create',
          icon: Send,
          allowedRoles: ['Super Admin', 'HR', 'MS', 'MD'],
        },
        {
          title: 'Broadcast History',
          description: 'Log of sent and scheduled broadcasts',
          path: '/campaigns/history',
          icon: History,
          allowedRoles: ['Super Admin', 'HR', 'MS', 'MD'],
        },
      ],
    },
    {
      key: 'reports',
      label: 'Reports',
      basePath: '/reports',
      allowedRoles: ['Super Admin', 'HR', 'MS', 'MD'],
      items: [
        {
          title: 'Delivery Reports',
          description: 'Real-time message telemetry, campaign status & recipient logs',
          path: '/reports/delivery',
          icon: BarChart3,
          allowedRoles: ['Super Admin', 'HR', 'MS', 'MD'],
        },
      ],
    },
    {
      key: 'admin',
      label: 'Admin',
      basePath: '/admin',
      allowedRoles: ['Super Admin'],
      items: [
        {
          title: 'Shortlink Creation',
          description: 'Create branded short URLs & track WhatsApp/QR analytics',
          path: '/admin/shortlinks',
          icon: Link2,
          allowedRoles: ['Super Admin'],
        },
        {
          title: 'Users & Roles',
          description: 'Staff accounts & RBAC permission matrix',
          path: '/admin/users',
          icon: ShieldAlert,
          allowedRoles: ['Super Admin'],
        },
        {
          title: 'WATI Integration',
          description: 'WhatsApp gateway health & template sync',
          path: '/admin/wati',
          icon: Radio,
          allowedRoles: ['Super Admin'],
        },
        {
          title: 'Audit Logs',
          description: 'Chronological security & dispatch trail',
          path: '/admin/audit',
          icon: FileSearch,
          allowedRoles: ['Super Admin'],
        },
        {
          title: 'Consent & Opt-Outs',
          description: 'Legal compliance & WhatsApp STOP suppression',
          path: '/admin/consent',
          icon: UserCheck,
          allowedRoles: ['Super Admin'],
        },
      ],
    },
  ];

  // Dynamically filter menu groups & items based on current active user role
  const visibleGroups = navGroups
    .filter((g) => !g.allowedRoles || g.allowedRoles.includes(currentUser.role))
    .map((g) => ({
      ...g,
      items: g.items.filter(
        (item) => !item.allowedRoles || item.allowedRoles.includes(currentUser.role)
      ),
    }))
    .filter((g) => g.items.length > 0);

  const isCurrentSection = (basePath: string) => {
    return location.pathname.startsWith(basePath);
  };

  const getBadgeStyle = (variant?: 'maroon' | 'amber' | 'blue' | 'emerald') => {
    switch (variant) {
      case 'maroon':
        return 'bg-[#059669] text-white';
      case 'amber':
        return 'bg-amber-100 text-amber-800 border border-amber-200';
      case 'emerald':
        return 'bg-emerald-100 text-emerald-800 border border-emerald-200';
      case 'blue':
      default:
        return 'bg-blue-100 text-[#1E3A8A] border border-blue-200';
    }
  };

  return (
    <>
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-2xs">
      <div className="w-full px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-2 h-16">
          {/* Left: Brand Identity */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink">
            <Link
              to="/dashboard"
              className="flex items-center gap-2 sm:gap-2.5 group focus:outline-none min-w-0"
            >
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white p-1 flex items-center justify-center shadow-xs border border-slate-200/90 group-hover:scale-105 transition-transform shrink-0">
                <img
                  src="/mapims-logo.png"
                  alt="MAPIMS Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5 leading-none">
                  <span className="font-extrabold text-sm tracking-tight text-slate-900 truncate">
                    APH Connect
                  </span>
                </div>
                <span className="hidden sm:block text-[10px] text-slate-500 font-medium leading-none mt-1 truncate">
                  Employee Communication Platform
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Desktop Navigation Bar Menu */}
          <nav
            ref={navRef}
            className="hidden lg:flex items-center gap-1 xl:gap-1.5"
            aria-label="Main Navigation"
          >
            {/* Dashboard Link - Clean subtle pill style */}
            <NavLink
              to="/dashboard"
              className={({ isActive }) =>
                cn(
                  'px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5',
                  isActive
                    ? 'bg-[#1E3A8A] text-white shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                )
              }
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </NavLink>

            {/* Dropdown Groups with unified sleek styling */}
            {visibleGroups.map((group) => {
              const isSectionActive = isCurrentSection(group.basePath);
              const isOpen = activeDropdown === group.key;

              return (
                <div key={group.key} className="relative">
                  <button
                    type="button"
                    onClick={() => setActiveDropdown(isOpen ? null : group.key)}
                    className={cn(
                      'px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1 focus:outline-none',
                      isSectionActive
                        ? 'bg-[#1E3A8A]/10 text-[#1E3A8A] font-bold'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80',
                      isOpen && 'bg-slate-100 text-slate-900'
                    )}
                  >
                    <span>{group.label}</span>
                    {group.key === 'vaati' && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded-md font-black bg-[#C76323] text-white shadow-2xs">
                        ⚡
                      </span>
                    )}
                    <ChevronDown
                      className={cn(
                        'w-3.5 h-3.5 transition-transform duration-200 opacity-60',
                        isOpen && 'rotate-180 opacity-100'
                      )}
                    />
                  </button>

                  {/* Dropdown Menu Popover */}
                  {isOpen && (
                    <div className="absolute left-0 mt-2 w-80 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-slate-200/90 p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                      <div className="px-3 py-2 border-b border-slate-100 flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          {group.label}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">
                          {group.items.length} options
                        </span>
                      </div>
                      <div className="py-1 space-y-0.5">
                        {group.items.map((item) => {
                          const isItemActive = location.pathname === item.path;
                          return (
                            <Link
                              key={item.path}
                              to={item.path}
                              onClick={() => setActiveDropdown(null)}
                              className={cn(
                                'flex items-start gap-3 p-2.5 rounded-xl transition-all group',
                                isItemActive
                                  ? 'bg-[#1E3A8A]/10 text-[#1E3A8A]'
                                  : 'hover:bg-slate-50 text-slate-700'
                              )}
                            >
                              <div
                                className={cn(
                                  'p-2 rounded-lg shrink-0 mt-0.5 transition-colors',
                                  isItemActive
                                    ? 'bg-[#1E3A8A] text-white'
                                    : 'bg-slate-100 text-slate-600 group-hover:bg-[#1E3A8A] group-hover:text-white'
                                )}
                              >
                                <item.icon className="w-4 h-4" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-1">
                                  <span
                                    className={cn(
                                      'text-xs font-bold truncate',
                                      isItemActive
                                        ? 'text-[#1E3A8A]'
                                        : 'text-slate-900 group-hover:text-[#1E3A8A]'
                                    )}
                                  >
                                    {item.title}
                                  </span>
                                  {item.badge && (
                                    <span
                                      className={cn(
                                        'text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0',
                                        getBadgeStyle(item.badgeVariant)
                                      )}
                                    >
                                      {item.badge}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                                  {item.description}
                                </p>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Right: Super Admin Test Mode, Alerts & Profile */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {currentUser.role === 'Super Admin' && (
              <button
                type="button"
                disabled={isTogglingTestMode}
                onClick={handleToggleTestMode}
                title={
                  isTestMode
                    ? 'Test Mode is ON (safe sandbox). Click to switch to LIVE mode.'
                    : 'LIVE Production Mode is active. Click to turn Test Mode ON.'
                }
                className={cn(
                  'flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer shadow-2xs',
                  isTestMode
                    ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300',
                  isTogglingTestMode && 'opacity-60 cursor-wait'
                )}
              >
                <span
                  className={cn(
                    'w-2 h-2 rounded-full',
                    isTestMode ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
                  )}
                />
                <span className="hidden sm:inline">
                  {isTestMode ? 'Test Mode: ON' : 'Test Mode: OFF (Live)'}
                </span>
                <span className="sm:hidden">{isTestMode ? 'TEST' : 'LIVE'}</span>
              </button>
            )}

            {/* Notifications Alert Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !showNotifications;
                  setShowNotifications(next);
                  if (next) refreshAlerts();
                }}
                className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl relative transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#059669] ring-2 ring-white" />
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-1.5rem))] bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-slate-800">Operational Alerts</h4>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-500 font-medium">
                        {unreadCount} Unread
                      </span>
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
                            className={cn(
                              'p-3 hover:bg-slate-50 transition-colors cursor-pointer',
                              isUnread ? 'bg-slate-50/60' : ''
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p
                                className={cn(
                                  'text-xs font-semibold',
                                  alert.severity === 'danger'
                                    ? 'text-rose-600'
                                    : alert.severity === 'warning'
                                    ? 'text-amber-700'
                                    : 'text-slate-800'
                                )}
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

            {/* Fullscreen Kiosk Mode Toggle */}
            <button
              type="button"
              onClick={toggleFullscreen}
              className="hidden sm:inline-flex p-2 text-slate-500 hover:text-[#1E3A8A] hover:bg-slate-100 rounded-xl transition-colors"
              title={isFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}
              aria-label={isFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4 text-[#059669]" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>

            {/* User Profile Avatar with sleek popover instead of cropped text */}
            <div ref={profileRef} className="relative pl-1 border-l border-slate-200">
              <button
                type="button"
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                className="w-8 h-8 rounded-full bg-gradient-to-br from-[#1E3A8A] to-[#172554] text-white flex items-center justify-center font-bold text-xs ring-2 ring-slate-100 shadow-2xs hover:ring-[#1E3A8A]/30 transition-all focus:outline-none"
                title={`${currentUser.name} (${currentUser.role})`}
              >
                {currentUser.name.charAt(0)}
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 mt-2 w-[min(15rem,calc(100vw-1.5rem))] bg-white rounded-2xl shadow-xl border border-slate-200 p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="p-3 bg-slate-50 rounded-xl mb-1 border border-slate-100">
                    <p className="text-xs font-bold text-slate-900">{currentUser.name}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{currentUser.role}</p>
                    <span className="inline-block mt-1 text-[10px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      Active Account
                    </span>
                  </div>
                  <div className="space-y-0.5 text-xs text-slate-700">
                    {currentUser.role === 'Super Admin' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setShowProfileMenu(false);
                            navigate('/admin/users');
                          }}
                          className="w-full flex items-center gap-2 p-2 hover:bg-slate-50 rounded-lg transition-colors text-left"
                        >
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          <span>User Permissions</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowProfileMenu(false);
                            navigate('/admin/audit');
                          }}
                          className="w-full flex items-center gap-2 p-2 hover:bg-slate-50 rounded-lg transition-colors text-left"
                        >
                          <FileSearch className="w-3.5 h-3.5 text-slate-400" />
                          <span>System Audit Activity</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        setShowChangePasswordModal(true);
                      }}
                      className="w-full flex items-center gap-2 p-2 hover:bg-slate-50 rounded-lg transition-colors text-left"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                      <span>Change Password</span>
                    </button>

                    <div className="pt-1 mt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileMenu(false);
                          logout();
                          navigate('/login');
                        }}
                        className="w-full flex items-center gap-2 p-2 hover:bg-rose-50 text-rose-700 rounded-lg transition-colors text-left font-semibold"
                      >
                        <LogOut className="w-3.5 h-3.5 text-rose-500" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition-colors"
              aria-label="Toggle mobile menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Slide-Over Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white shadow-xl max-h-[calc(100vh-4rem)] overflow-y-auto">
          <div className="p-4 space-y-4">
            {/* Dashboard Link */}
            <div>
              <NavLink
                to="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors',
                    isActive
                      ? 'bg-[#1E3A8A] text-white shadow-xs'
                      : 'text-slate-800 hover:bg-slate-100'
                  )
                }
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Dashboard</span>
              </NavLink>
            </div>

            {/* All Groups for Mobile (filtered by active role) */}
            {visibleGroups.map((group) => (
              <div key={group.key} className="space-y-1 pt-2 border-t border-slate-100">
                <div className="px-3 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  {group.label}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((item) => (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        'flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors',
                        location.pathname === item.path
                          ? 'bg-[#1E3A8A]/10 text-[#1E3A8A] font-bold'
                          : 'text-slate-700 hover:bg-slate-50'
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <item.icon className="w-4 h-4 text-slate-500" />
                        <span className="truncate">{item.title}</span>
                      </div>
                      {item.badge && (
                        <span
                          className={cn(
                            'text-[10px] font-bold px-1.5 py-0.5 rounded-full',
                            getBadgeStyle(item.badgeVariant)
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            ))}

            {/* Mobile Change Password & Sign Out */}
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowChangePasswordModal(true);
                }}
                className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl bg-slate-100 text-slate-800 hover:bg-slate-200 text-xs font-bold transition-colors"
              >
                <KeyRound className="w-4 h-4" />
                <span>Change Password</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                  navigate('/login');
                }}
                className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out of APH Connect</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>

      {/* Change Password Modal (rendered outside sticky/backdrop-blur header) */}
      {showChangePasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-[#1E3A8A]/10 text-[#1E3A8A] rounded-xl">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Change Password</h3>
                  <p className="text-[11px] text-slate-500">{currentUser.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowChangePasswordModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Current Password *</label>
                <input
                  type={showPwdFields ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:border-[#1E3A8A]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">New Password *</label>
                <input
                  type={showPwdFields ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:border-[#1E3A8A]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Confirm New Password *</label>
                <input
                  type={showPwdFields ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:border-[#1E3A8A]"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowPwdFields(!showPwdFields)}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-700"
              >
                {showPwdFields ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showPwdFields ? 'Hide passwords' : 'Show passwords'}</span>
              </button>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowChangePasswordModal(false)}
                  disabled={isChangingPassword}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isChangingPassword}
                  className="px-4 py-2 bg-[#1E3A8A] hover:bg-[#172554] text-white rounded-xl font-bold disabled:opacity-50"
                >
                  {isChangingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
