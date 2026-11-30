import React, { FormEvent, useCallback, useEffect, useState } from 'react';
import { BookOpen, Loader2, Plus, Search } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Textarea } from '../../components/ui/textarea';
import { Badge } from '../../components/ui/badge';
import { Alert } from '../../components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Skeleton } from '../../components/ui/skeleton';
import type { AdminSkill } from '../../types';

interface SkillsSectionProps {
  token: string | null;
}

export const SkillsSection: React.FC<SkillsSectionProps> = ({ token }) => {
  const [skills, setSkills] = useState<AdminSkill[]>([]);
  const [categories, setCategories] = useState<Array<{ name: string; count: number }>>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [name, setName] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ limit: '200' });
      if (query.trim()) params.set('search', query.trim());
      if (category !== 'all') params.set('category', category);
      const res = await fetch(`/api/admin/skills?${params}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load the skill catalog');
      setSkills(data.skills);
      setCategories(data.categories);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the skill catalog');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, query, category]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 220);
    return () => window.clearTimeout(timer);
  }, [load]);

  const addSkill = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/admin/skills', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: name.trim(),
          category: newCategory.trim(),
          description: description.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not add the skill');
      setName('');
      setDescription('');
      setNotice(`${data.skill.name} was added to the system catalog.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the skill');
    } finally {
      setSaving(false);
    }
  };

  const adopted = skills.filter((skill) => skill._count.offeredBy + skill._count.wantedBy > 0).length;

  return (
    <div className="space-y-4">
      {error && <Alert variant="destructive">{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <Card className="overflow-hidden">
          <CardHeader className="gap-4 border-b border-border pb-4">
            <div>
              <CardTitle>Skill catalog</CardTitle>
              <CardDescription className="mt-1">
                {loading
                  ? 'Loading catalog…'
                  : `${total} skill${total === 1 ? '' : 's'} · ${adopted} adopted by at least one student`}
              </CardDescription>
            </div>
            <div className="grid gap-2 sm:grid-cols-[minmax(12rem,1fr)_11rem]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  aria-label="Search skills"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search skills…"
                  className="pl-9"
                />
              </div>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger aria-label="Filter by category">
                  <SelectValue placeholder="All categories" />
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="all">All categories</SelectItem>
                  {categories.map((item) => (
                    <SelectItem key={item.name} value={item.name}>
                      {item.name} ({item.count})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>

          {loading ? (
            <div className="space-y-2 p-5">
              {Array.from({ length: 7 }, (_, i) => (
                <Skeleton key={i} className="h-12 rounded-md" />
              ))}
            </div>
          ) : skills.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-5 py-14 text-center">
              <BookOpen className="h-5 w-5 text-muted-foreground" />
              <p className="text-body-sm text-muted-foreground">No skills match this search.</p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {skills.map((skill) => (
                <li key={skill.id} className="flex items-start justify-between gap-4 px-5 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-caption font-medium text-foreground">{skill.name}</p>
                      <Badge variant="muted" className="font-normal">
                        {skill.category}
                      </Badge>
                    </div>
                    {skill.description && (
                      <p className="mt-0.5 truncate text-caption-sm text-muted-foreground">{skill.description}</p>
                    )}
                  </div>
                  <div className="shrink-0 text-right text-caption-sm text-muted-foreground">
                    <p>
                      <span className="font-medium text-foreground">{skill._count.offeredBy}</span> teach
                    </p>
                    <p>
                      <span className="font-medium text-foreground">{skill._count.wantedBy}</span> learn
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="h-fit lg:sticky lg:top-6">
          <CardHeader className="pb-3">
            <CardTitle>Add a skill</CardTitle>
            <CardDescription className="mt-1">
              New skills become selectable for every student on campus.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={addSkill} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="skill-name">Skill name</Label>
                <Input
                  id="skill-name"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. Kotlin"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="skill-category">Category</Label>
                <Input
                  id="skill-category"
                  required
                  minLength={2}
                  maxLength={80}
                  list="admin-skill-categories"
                  value={newCategory}
                  onChange={(event) => setNewCategory(event.target.value)}
                  placeholder="e.g. Programming & Web"
                />
                <datalist id="admin-skill-categories">
                  {categories.map((item) => (
                    <option key={item.name} value={item.name} />
                  ))}
                </datalist>
              </div>
              <div className="space-y-2">
                <Label htmlFor="skill-description">Description</Label>
                <Textarea
                  id="skill-description"
                  maxLength={300}
                  rows={2}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Optional one-line summary."
                />
              </div>
              <Button type="submit" disabled={saving} className="w-full gap-1.5">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Add to catalog
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
