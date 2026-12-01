import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ADMIN_NAV, AdminShell, type AdminTab } from '../components/admin/AdminShell';
import { AdminOnboarding } from '../components/admin/AdminOnboarding';
import { DashboardSection } from './admin/DashboardSection';
import { StudentsSection } from './admin/StudentsSection';
import { SkillsSection } from './admin/SkillsSection';
import { ExchangesSection } from './admin/ExchangesSection';
import { SettingsSection } from './admin/SettingsSection';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import type { AdminProfile } from '../types';

const TAB_META: Record<AdminTab, { title: string; description: string }> = {
  dashboard: {
    title: 'Campus overview.',
    description: 'Everything happening on SkillSwap across your college, in one place.',
  },
  students: {
    title: 'Student accounts.',
    description: 'Search the roster, review activity, and suspend or restore access.',
  },
  skills: {
    title: 'Skill catalog.',
    description: 'The master list of skills students can offer or request across campus.',
  },
  exchanges: {
    title: 'Exchange requests.',
    description: 'Every request students created, with its current status.',
  },
  settings: {
    title: 'Console settings.',
    description: 'Your administrator profile and workspace preferences.',
  },
};

const isAdminTab = (value: string | null): value is AdminTab =>
  ADMIN_NAV.some((item) => item.id === value);

export const AdminPage: React.FC = () => {
  const { token, logout } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const active: AdminTab = isAdminTab(rawTab) ? rawTab : 'dashboard';

  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProfile = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/profile', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load your administrator profile');
      setProfile(data.profile as AdminProfile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your administrator profile');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const navigate = (tab: AdminTab) => {
    setSearchParams(tab === 'dashboard' ? {} : { tab }, { replace: false });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-5">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <ShieldAlert className="h-5 w-5" />
        </span>
        <div className="flex items-center gap-2 text-caption text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Opening the administration console…
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-5">
        <Card className="w-full max-w-md">
          <CardContent className="space-y-4 p-6 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-destructive-muted text-destructive">
              <ShieldAlert className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-heading-sm text-foreground">Administration console unavailable</h1>
              <p className="mt-1 text-body-sm text-muted-foreground">
                {error || 'Your administrator profile could not be loaded.'}
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button onClick={() => void loadProfile()}>Try again</Button>
              <Button variant="outline" onClick={logout}>
                Sign out
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // First visit: collect the administrator's details before opening the console.
  if (!profile.onboarded) {
    return <AdminOnboarding profile={profile} onComplete={setProfile} />;
  }

  const meta = TAB_META[active];

  return (
    <AdminShell
      name={profile.name}
      designation={profile.designation}
      email={profile.email}
      active={active}
      onNavigate={navigate}
      title={meta.title}
      description={meta.description}
    >
      {active === 'dashboard' && <DashboardSection token={token} profile={profile} onNavigate={navigate} />}
      {active === 'students' && <StudentsSection token={token} />}
      {active === 'skills' && <SkillsSection token={token} />}
      {active === 'exchanges' && <ExchangesSection token={token} />}
      {active === 'settings' && <SettingsSection token={token} profile={profile} onUpdated={setProfile} />}
    </AdminShell>
  );
};
