import React, { FormEvent, useState } from 'react';
import { Building2, Loader2, LogOut, MapPin, Phone, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { FeedbackToast } from '../ui/feedback-toast';
import { Card, CardContent } from '../ui/card';
import type { AdminProfile } from '../../types';

interface AdminOnboardingProps {
  profile: AdminProfile;
  onComplete: (profile: AdminProfile) => void;
}

interface FormState {
  name: string;
  designation: string;
  department: string;
  phone: string;
  officeLocation: string;
  bio: string;
}

/**
 * First-run setup. The administrator's public-facing details are asked for
 * here rather than being hardcoded by the provisioning script, so every
 * college supplies its own.
 */
export const AdminOnboarding: React.FC<AdminOnboardingProps> = ({ profile, onComplete }) => {
  const { token, logout } = useAuth();
  const [form, setForm] = useState<FormState>({
    name: profile.name ?? '',
    designation: profile.designation ?? '',
    department: profile.department ?? '',
    phone: profile.phone ?? '',
    officeLocation: profile.officeLocation ?? '',
    bio: profile.bio ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const update = (field: keyof FormState) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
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
      onComplete(data.profile as AdminProfile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your administrator profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <ShieldCheck className="h-[1.15rem] w-[1.15rem]" strokeWidth={2.2} />
            </span>
            <div>
              <p className="text-[0.95rem] font-semibold leading-tight tracking-[-0.02em]">SkillSwap</p>
              <p className="eyebrow text-micro leading-tight">Administration</p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="inline-flex h-9 items-center gap-2 rounded-md px-2.5 text-caption font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-5 py-6 sm:px-8 sm:py-8">
        <div className="animate-slide-up">
          <p className="eyebrow">One-time setup</p>
          <h1 className="mt-2 text-display-sm font-semibold text-foreground">Tell us who is administering.</h1>
          <p className="page-description">
            This is your first visit to the administration console. The details below become your administrator profile — the
            record shown alongside the moderation actions you take on this campus. You can change them any time in Settings.
          </p>

          <Card className="mt-6">
            <CardContent className="p-5 sm:p-6">
            <div className="mb-6 flex items-start gap-3 rounded-lg border border-border bg-muted/60 p-4">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                <UserRound className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="break-words text-caption font-medium text-foreground">Signing in as {profile.email}</p>
                <p className="text-caption-sm text-muted-foreground">
                  Staff ID <span className="font-mono">{profile.rollNumber}</span>. Your email and staff ID cannot be edited here.
                </p>
              </div>
            </div>

            <FeedbackToast message={error} variant="destructive" />

            <form onSubmit={submit} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="admin-name">Full name</Label>
                  <Input
                    id="admin-name"
                    required
                    minLength={2}
                    maxLength={120}
                    value={form.name}
                    onChange={update('name')}
                    placeholder="e.g. Dr. Rakesh Sharma"
                    autoComplete="name"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="admin-designation">Designation</Label>
                  <Input
                    id="admin-designation"
                    required
                    minLength={2}
                    maxLength={120}
                    value={form.designation}
                    onChange={update('designation')}
                    placeholder="e.g. Dean of Student Affairs"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="admin-department">Office / department</Label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="admin-department"
                      required
                      minLength={2}
                      maxLength={120}
                      value={form.department}
                      onChange={update('department')}
                      placeholder="e.g. Student Welfare Office"
                      className="pl-9"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="admin-phone">Contact number</Label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="admin-phone"
                      required
                      minLength={6}
                      maxLength={24}
                      value={form.phone}
                      onChange={update('phone')}
                      placeholder="e.g. +91 98110 22334"
                      inputMode="tel"
                      className="pl-9"
                    />
                  </div>
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="admin-office">Office location</Label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="admin-office"
                      required
                      minLength={2}
                      maxLength={160}
                      value={form.officeLocation}
                      onChange={update('officeLocation')}
                      placeholder="e.g. Administrative Block, Room 204"
                      className="pl-9"
                    />
                  </div>
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <Label htmlFor="admin-bio">Short bio</Label>
                    <span className="text-caption-sm text-muted-foreground">Optional · {form.bio.length}/600</span>
                  </div>
                  <Textarea
                    id="admin-bio"
                    maxLength={600}
                    rows={3}
                    value={form.bio}
                    onChange={update('bio')}
                    placeholder="A sentence about your role and how students should reach you."
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-caption-sm text-muted-foreground">
                  You can edit these details later under <span className="font-medium text-foreground">Settings</span>.
                </p>
                <Button type="submit" disabled={saving} className="w-full sm:w-auto">
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    'Save and open console'
                  )}
                </Button>
              </div>
            </form>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
};
