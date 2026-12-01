import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  BookOpen,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ThemeToggle } from '../layout/ThemeToggle';
import { cn } from '../../lib/utils';

export type AdminTab = 'dashboard' | 'students' | 'skills' | 'exchanges' | 'settings';

interface AdminNavItem {
  id: AdminTab;
  label: string;
  icon: typeof Users;
}

export const ADMIN_NAV: AdminNavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'skills', label: 'Skills', icon: BookOpen },
  { id: 'exchanges', label: 'Exchanges', icon: ArrowLeftRight },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const adminInitials = (name: string): string =>
  name
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();

interface AdminShellProps {
  name: string;
  designation?: string | null;
  email: string;
  active: AdminTab;
  onNavigate: (tab: AdminTab) => void;
  title: string;
  description: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Dedicated administrator chrome. Deliberately different from the student
 * workspace: no skills/profile navigation, an ink brand block, and a single
 * console with section tabs instead of separate routes.
 */
export const AdminShell: React.FC<AdminShellProps> = ({
  name,
  designation,
  email,
  active,
  onNavigate,
  title,
  description,
  actions,
  children,
}) => {
  const { logout } = useAuth();
  const initials = adminInitials(name);
  const mobileNavRef = useRef<HTMLElement>(null);

  useEffect(() => {
    mobileNavRef.current
      ?.querySelector<HTMLButtonElement>('[aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }, [active]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* ---------- Desktop console rail ---------- */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-border bg-background lg:flex">
        <div className="flex h-14 items-center gap-3 border-b border-border px-5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ShieldCheck className="h-[1.15rem] w-[1.15rem]" strokeWidth={2.2} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[0.95rem] font-semibold leading-tight tracking-[-0.02em]">SkillSwap</p>
            <p className="eyebrow text-micro leading-tight">Administration</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Administration sections">
          <p className="eyebrow px-3 pb-1 pt-2 text-micro">Console</p>
          {ADMIN_NAV.map(({ id, label, icon: Icon }) => {
            const isActive = id === active;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'group flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-fast',
                  isActive
                    ? 'bg-secondary text-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                )}
              >
                <Icon className={cn('h-[1.05rem] w-[1.05rem] shrink-0', isActive && 'stroke-[2.3]')} />
                <span className="flex-1 text-left">{label}</span>
                {isActive && <span className="h-1.5 w-1.5 rounded-full bg-foreground" aria-hidden />}
              </button>
            );
          })}

          <div className="pt-4">
            <p className="eyebrow px-3 pb-1 text-micro">Shortcuts</p>
            <Link
              to="/dashboard"
              className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors duration-fast hover:bg-accent hover:text-foreground"
            >
              <UserRound className="h-[1.05rem] w-[1.05rem] shrink-0" />
              Student view
            </Link>
          </div>
        </nav>

        <div className="border-t border-border p-3">
          <div className="flex items-center gap-2.5 px-3 py-1.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-caption font-semibold text-secondary-foreground">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-caption font-medium text-foreground">{name}</p>
              <p className="truncate text-caption-sm text-muted-foreground">{designation || email}</p>
            </div>
          </div>
          <div className="mt-1 flex items-center justify-between px-3">
            <ThemeToggle />
            <button
              type="button"
              onClick={logout}
              className="inline-flex h-9 items-center gap-2 rounded-md px-2.5 text-caption font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* ---------- Mobile console header ---------- */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-md lg:hidden">
        <div className="flex h-14 items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-foreground text-background">
              <ShieldCheck className="h-4 w-4" strokeWidth={2.2} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-caption font-semibold leading-tight">SkillSwap Admin</p>
              <p className="truncate text-caption-sm leading-tight text-muted-foreground">{designation || email}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        <nav
          ref={mobileNavRef}
          className="flex snap-x snap-mandatory gap-1 overflow-x-auto scroll-smooth scroll-px-4 px-4 pb-2"
          aria-label="Administration sections"
        >
          {ADMIN_NAV.map(({ id, label, icon: Icon }) => {
            const isActive = id === active;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'inline-flex shrink-0 snap-start items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-caption font-medium transition-colors',
                  isActive
                    ? 'border-border bg-secondary text-foreground'
                    : 'border-transparent text-muted-foreground hover:bg-accent hover:text-foreground'
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* ---------- Console content ---------- */}
      <div className="lg:pl-60">
        <main className="app-main">
          <header className="page-header flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="eyebrow">Administration</p>
              <h1 className="mt-2 text-display-sm font-semibold text-foreground">{title}</h1>
              <p className="page-description">{description}</p>
            </div>
            {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
          </header>

          <div className="mt-6 animate-in">{children}</div>
        </main>
      </div>
    </div>
  );
};
