import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  Building2,
  Mail,
  MapPin,
  Phone,
  ShieldAlert,
  UserPlus,
  Users,
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Skeleton } from '../../components/ui/skeleton';
import { FeedbackToast } from '../../components/ui/feedback-toast';
import { cn } from '../../lib/utils';
import type { AdminExchange, AdminProfile, ExchangeStatus } from '../../types';
import type { AdminTab } from '../../components/admin/AdminShell';

type Stats = { students: number; skills: number; exchanges: number; pending: number; suspended: number };

type StudentRow = {
  id: string;
  name: string;
  email: string;
  department: string;
  semester: number;
  rollNumber: string;
  isActive: boolean;
  createdAt: string;
};

const blankStats: Stats = { students: 0, skills: 0, exchanges: 0, pending: 0, suspended: 0 };

const statusVariant: Record<ExchangeStatus, 'warning' | 'success' | 'destructive' | 'muted'> = {
  PENDING: 'warning',
  ACCEPTED: 'success',
  REJECTED: 'destructive',
  CANCELED: 'muted',
};

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

const initialsOf = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();

interface DashboardSectionProps {
  token: string | null;
  profile: AdminProfile;
  onNavigate: (tab: AdminTab) => void;
}

export const DashboardSection: React.FC<DashboardSectionProps> = ({ token, profile, onNavigate }) => {
  const [stats, setStats] = useState<Stats>(blankStats);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [exchanges, setExchanges] = useState<AdminExchange[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [statsRes, studentsRes, exchangesRes] = await Promise.all([
        fetch('/api/admin/stats', { headers }),
        fetch('/api/admin/students?limit=5', { headers }),
        fetch('/api/admin/exchanges?limit=5', { headers }),
      ]);
      const [statsData, studentsData, exchangesData] = await Promise.all([
        statsRes.json(),
        studentsRes.json(),
        exchangesRes.json(),
      ]);
      if (!statsRes.ok) throw new Error(statsData.error || 'Could not load campus statistics');
      setStats(statsData.stats);
      setStudents(studentsData.students ?? []);
      setExchanges(exchangesData.exchanges ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the console');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const cards = [
    { label: 'Students', value: stats.students, icon: Users, tab: 'students' as AdminTab },
    { label: 'Catalog skills', value: stats.skills, icon: BookOpen, tab: 'skills' as AdminTab },
    { label: 'Exchanges', value: stats.exchanges, icon: ArrowLeftRight, tab: 'exchanges' as AdminTab },
    { label: 'Pending review', value: stats.pending, icon: Activity, tab: 'exchanges' as AdminTab },
    { label: 'Suspended', value: stats.suspended, icon: ShieldAlert, tab: 'students' as AdminTab },
  ];

  const firstName = profile.name.split(' ').filter(Boolean)[0] ?? profile.name;

  return (
    <div className="space-y-5">
      <FeedbackToast message={error} variant="destructive" />

      {/* Identity strip: the admin's own record, collected during onboarding. */}
      <Card>
        <CardContent className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary text-body font-semibold text-secondary-foreground">
              {initialsOf(profile.name)}
            </span>
            <div className="min-w-0">
              <p className="eyebrow">Signed in as</p>
              <p className="mt-1 truncate text-heading-md text-foreground">Welcome back, {firstName}.</p>
              <p className="truncate text-caption text-muted-foreground">
                {profile.designation}
                {profile.designation && profile.department ? ' · ' : ''}
                {profile.department}
              </p>
              {profile.bio && (
                <p className="mt-2 line-clamp-2 max-w-xl break-words text-caption-sm text-muted-foreground">{profile.bio}</p>
              )}
            </div>
          </div>

          <div className="grid gap-2 border-t border-border pt-4 text-caption-sm text-muted-foreground sm:grid-cols-2 lg:min-w-[20rem] lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <span className="inline-flex min-w-0 items-center gap-2">
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{profile.email}</span>
            </span>
            <span className="inline-flex min-w-0 items-center gap-2">
              <Phone className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{profile.phone || 'No contact number'}</span>
            </span>
            <span className="inline-flex min-w-0 items-center gap-2 sm:col-span-2">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{profile.officeLocation || 'No office location'}</span>
            </span>
            <span className="inline-flex min-w-0 items-center gap-2 sm:col-span-2">
              <Building2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Staff ID {profile.rollNumber}</span>
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Campus metrics */}
      <section
        className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:grid sm:grid-cols-6 sm:gap-4 sm:divide-y-0 sm:overflow-visible sm:rounded-none sm:border-0 sm:bg-transparent xl:grid-cols-5"
        aria-label="Campus statistics"
      >
        {cards.map(({ label, value, icon: Icon, tab }, index) => (
          <button
            key={label}
            type="button"
            onClick={() => onNavigate(tab)}
            className={cn(
              'group flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 sm:block sm:rounded-xl sm:border sm:border-border sm:bg-card sm:p-4 sm:shadow-card sm:hover:border-foreground/25 sm:hover:bg-card',
              index < 3 ? 'sm:col-span-2' : 'sm:col-span-3',
              'xl:col-span-1'
            )}
          >
            <div className="flex min-w-0 items-center gap-2 sm:items-start sm:justify-between">
              <p className="text-caption-sm font-medium text-muted-foreground">{label}</p>
              <Icon className="hidden h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground sm:block" />
            </div>
            <p className="text-xl font-semibold tracking-tight text-foreground sm:mt-2.5 sm:text-2xl">
              {loading ? '—' : value}
            </p>
          </button>
        ))}
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {/* Newest students */}
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3 pb-3 sm:pb-3">
            <div>
              <CardTitle>Newest students</CardTitle>
              <CardDescription className="mt-1">The most recent accounts created on the platform.</CardDescription>
            </div>
            <Button variant="ghost" size="xs" onClick={() => onNavigate('students')} className="shrink-0 gap-1">
              Roster
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="pt-0">
            {loading ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-12 rounded-md" />
                ))}
              </div>
            ) : students.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-10 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background text-muted-foreground">
                  <Users className="h-4 w-4" />
                </span>
                <p className="text-body-sm text-muted-foreground">No student accounts yet.</p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {students.map((student) => (
                  <li key={student.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-caption-sm font-semibold text-secondary-foreground">
                      {initialsOf(student.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-caption font-medium text-foreground">{student.name}</p>
                      <p className="truncate text-caption-sm text-muted-foreground">
                        {student.department} · Sem {student.semester}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-caption-sm text-muted-foreground">{fmtDate(student.createdAt)}</p>
                      <Badge variant={student.isActive ? 'success' : 'destructive'} className="mt-1 font-normal">
                        {student.isActive ? 'Active' : 'Suspended'}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Latest exchanges */}
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3 pb-3 sm:pb-3">
            <div>
              <CardTitle>Latest exchanges</CardTitle>
              <CardDescription className="mt-1">Requests students created directly.</CardDescription>
            </div>
            <Button variant="ghost" size="xs" onClick={() => onNavigate('exchanges')} className="shrink-0 gap-1">
              All
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="pt-0">
            {loading ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-12 rounded-md" />
                ))}
              </div>
            ) : exchanges.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-10 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background text-muted-foreground">
                  <ArrowLeftRight className="h-4 w-4" />
                </span>
                <p className="text-body-sm text-muted-foreground">No exchange requests have been sent yet.</p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {exchanges.map((exchange) => (
                  <li key={exchange.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 truncate text-caption font-medium text-foreground">
                        {exchange.sender.name}
                        <span className="mx-1 text-muted-foreground">→</span>
                        {exchange.receiver.name}
                      </p>
                      <Badge variant={statusVariant[exchange.status]} className="shrink-0 font-normal">
                        {exchange.status.toLowerCase()}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-caption-sm text-muted-foreground">
                      {exchange.offeredSkill ? `${exchange.offeredSkill.skill.name} for ` : 'One-way lesson: '}
                      {exchange.wantedSkill.skill.name} · {fmtDate(exchange.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick actions */}
      <Card>
        <CardHeader className="pb-3 sm:pb-3">
          <CardTitle>Quick actions</CardTitle>
          <CardDescription className="mt-1">Jump straight to the task you need.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 pt-0 md:grid-cols-3">
          <Button variant="outline" className="h-auto min-h-10 justify-start gap-2 whitespace-normal py-2.5 text-left" onClick={() => onNavigate('students')}>
            <UserPlus className="h-4 w-4 shrink-0" />
            Review student access
          </Button>
          <Button variant="outline" className="h-auto min-h-10 justify-start gap-2 whitespace-normal py-2.5 text-left" onClick={() => onNavigate('skills')}>
            <BookOpen className="h-4 w-4 shrink-0" />
            Manage skill catalog
          </Button>
          <Button variant="outline" className="h-auto min-h-10 justify-start gap-2 whitespace-normal py-2.5 text-left" onClick={() => onNavigate('exchanges')}>
            <ArrowLeftRight className="h-4 w-4 shrink-0" />
            Inspect exchanges
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};
