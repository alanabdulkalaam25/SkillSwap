import React, { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, IdCard, Loader2, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ThemeToggle } from '../../components/layout/ThemeToggle';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Textarea } from '../../components/ui/textarea';
import { FeedbackToast } from '../../components/ui/feedback-toast';
import type { AdminProfile } from '../../types';

interface SettingsSectionProps {
  token: string | null;
  profile: AdminProfile;
  onUpdated: (profile: AdminProfile) => void;
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

export const SettingsSection: React.FC<SettingsSectionProps> = ({ token, profile, onUpdated }) => {
  const { updateCurrentUser } = useAuth();
  const [form, setForm] = useState({
    name: profile.name ?? '',
    designation: profile.designation ?? '',
    department: profile.department ?? '',
    phone: profile.phone ?? '',
    officeLocation: profile.officeLocation ?? '',
    bio: profile.bio ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setForm({
      name: profile.name ?? '',
      designation: profile.designation ?? '',
      department: profile.department ?? '',
      phone: profile.phone ?? '',
      officeLocation: profile.officeLocation ?? '',
      bio: profile.bio ?? '',
    });
  }, [profile]);

  const update = (field: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/admin/profile', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          designation: form.designation.trim(),
          department: form.department.trim(),
          phone: form.phone.trim(),
          officeLocation: form.officeLocation.trim(),
          bio: form.bio.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save your administrator profile');
      onUpdated(data.profile as AdminProfile);
      updateCurrentUser({ name: data.profile.name, department: data.profile.department });
      setNotice('Administrator profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your administrator profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <FeedbackToast message={error || notice} variant={error ? 'destructive' : 'success'} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card>
            <CardHeader className="pb-3 sm:pb-3">
              <CardTitle>Administrator profile</CardTitle>
            <CardDescription className="mt-1">
              These details identify you as the campus administrator. They were collected during setup and stay editable here.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={save} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="settings-name">Full name</Label>
                  <Input id="settings-name" required minLength={2} maxLength={120} value={form.name} onChange={update('name')} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="settings-designation">Designation</Label>
                  <Input
                    id="settings-designation"
                    required
                    minLength={2}
                    maxLength={120}
                    value={form.designation}
                    onChange={update('designation')}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="settings-department">Office / department</Label>
                  <Input
                    id="settings-department"
                    required
                    minLength={2}
                    maxLength={120}
                    value={form.department}
                    onChange={update('department')}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="settings-phone">Contact number</Label>
                  <Input
                    id="settings-phone"
                    required
                    minLength={6}
                    maxLength={24}
                    inputMode="tel"
                    value={form.phone}
                    onChange={update('phone')}
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="settings-office">Office location</Label>
                  <Input
                    id="settings-office"
                    required
                    minLength={2}
                    maxLength={160}
                    value={form.officeLocation}
                    onChange={update('officeLocation')}
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <Label htmlFor="settings-bio">Short bio</Label>
                    <span className="text-caption-sm text-muted-foreground">Optional · {form.bio.length}/600</span>
                  </div>
                  <Textarea id="settings-bio" maxLength={600} rows={3} value={form.bio} onChange={update('bio')} />
                </div>
              </div>

              <div className="flex justify-end border-t border-border pt-5">
                <Button type="submit" disabled={saving} className="w-full sm:w-auto">
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    'Save changes'
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

    <div className="space-y-5">
          <Card>
            <CardHeader className="pb-3 sm:pb-3">
              <CardTitle>Account</CardTitle>
              <CardDescription className="mt-1">Managed by your college, not editable here.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-caption-sm">
              <div className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="text-muted-foreground">Sign-in email</p>
                  <p className="truncate font-medium text-foreground">{profile.email}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <IdCard className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="text-muted-foreground">Staff ID</p>
                  <p className="truncate font-mono font-medium text-foreground">{profile.rollNumber}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="text-muted-foreground">Access level</p>
                  <p className="font-medium text-foreground">Campus administrator</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="text-muted-foreground">Profile completed</p>
                  <p className="font-medium text-foreground">
                    {profile.adminOnboardedAt ? fmtDate(profile.adminOnboardedAt) : 'Not completed'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3 sm:pb-3">
              <CardTitle>Workspace</CardTitle>
              <CardDescription className="mt-1">Student-facing tools stay available when you need to check them.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button asChild variant="outline" className="w-full justify-start gap-2">
                <Link to="/dashboard">
                  <UserRound className="h-4 w-4" />
                  Open student view
                </Link>
              </Button>
              <div className="flex h-10 items-center justify-between rounded-md border border-border px-3">
                <span className="text-caption font-medium text-foreground">Appearance</span>
                <ThemeToggle />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
