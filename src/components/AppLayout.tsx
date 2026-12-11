import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CalendarCheck,
  CheckSquare,
  ClipboardList,
  Compass,
  FileCheck2,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  PenSquare,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../lib/api';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export function AppLayout() {
  const { user, unreadCount, logout, demoLogin } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  if (!user) return null;

  const navByRole: Record<UserRole, NavItem[]> = {
    Admin: [
      { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/admin/users', label: 'Users', icon: Users },
      { to: '/admin/courses', label: 'Courses', icon: BookOpen },
      { to: '/admin/levels', label: 'Levels', icon: Layers },
      { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
    ],
    Instructor: [
      { to: '/instructor/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/instructor/courses', label: 'My Courses', icon: BookOpen },
      { to: '/instructor/lessons', label: 'Lessons Editor', icon: PenSquare },
      { to: '/instructor/assignments', label: 'Assignments', icon: ClipboardList },
      { to: '/instructor/submissions', label: 'Submissions Review', icon: FileCheck2 },
      { to: '/instructor/quizzes', label: 'Quizzes', icon: CheckSquare },
      { to: '/instructor/grades', label: 'Grades', icon: Award },
      { to: '/instructor/attendance', label: 'Attendance', icon: CalendarCheck },
    ],
    Student: [
      { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/student/courses', label: 'Browse Courses', icon: Compass },
      { to: '/student/assignments', label: 'My Assignments', icon: ClipboardList },
      { to: '/student/quizzes', label: 'Take Quiz', icon: CheckSquare },
      { to: '/student/grades', label: 'My Grades', icon: Award },
      { to: '/student/progress', label: 'Progress', icon: TrendingUp },
      { to: '/student/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    ],
  };

  const navItems = navByRole[user.Role];

  const handleSwitchDemo = async (role: UserRole) => {
    await demoLogin(role);
    const home =
      role === 'Admin'
        ? '/admin/dashboard'
        : role === 'Instructor'
        ? '/instructor/dashboard'
        : '/student/dashboard';
    navigate(home);
    setSidebarOpen(false);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const roleBadgeColor: Record<UserRole, string> = {
    Admin: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    Instructor: 'bg-sky-50 text-sky-700 border-sky-200',
    Student: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200/80">
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-100">
        <Link to="/" className="flex items-center gap-2.5" onClick={() => setSidebarOpen(false)}>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-slate-900">English CMS</span>
            <span className="block text-[11px] font-medium text-slate-400">Language Academy</span>
          </div>
        </Link>
        <button
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 pt-4 pb-2">
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${roleBadgeColor[user.Role]}`}
        >
          {user.Role} Portal
        </span>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-slate-100 p-4 space-y-3">
        <div className="rounded-lg bg-slate-50 p-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            Instant Demo Switch
          </p>
          <div className="grid grid-cols-3 gap-1">
            {(['Admin', 'Instructor', 'Student'] as UserRole[]).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => handleSwitchDemo(role)}
                className={`rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  user.Role === role
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {role}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{user.Name}</p>
            <p className="truncate text-xs text-slate-500">{user.Email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[85vw] h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-slate-500 hidden sm:inline">
              English Course Management System
            </span>
          </div>

          <div className="flex items-center gap-3">
            {user.Role === 'Student' && (
              <Link
                to="/student/notifications"
                className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                title="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>
            )}
            <div className="hidden sm:flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                {user.Name.charAt(0).toUpperCase()}
              </div>
              <span className="text-xs font-medium text-slate-700">{user.Name}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
