import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { DirectorySkeleton } from '../components/LoadingSkeleton';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  Compass,
  GraduationCap,
  Hash,
  Layers,
  Loader2,
  MailCheck,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Target,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Pagination } from '../components/ui/pagination';
import { FeedbackToast } from '../components/ui/feedback-toast';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { cn } from '../lib/utils';

/* ---------- Types ---------- */
interface MatchedSkill {
  skillId: string;
  skillName: string;
  category: string;
  theirProficiency?: string;
  yourPriority?: string;
  yourProficiency?: string;
  theirPriority?: string;
  description?: string | null;
  notes?: string | null;
}

interface MatchResult {
  score: number;
  isMutual: boolean;
  theyCanTeachYou: MatchedSkill[];
  youCanTeachThem: MatchedSkill[];
  commonInterests: Array<{ skillId: string; skillName: string; category: string }>;
  reasons: string[];
}

interface DiscoverSkill {
  id: string;
  skillId: string;
  proficiency?: string;
  priority?: string;
  description?: string | null;
  notes?: string | null;
  skill: {
    id: string;
    name: string;
    category: string;
    description?: string | null;
  };
}

interface DiscoverStudent {
  id: string;
  name: string;
  department: string;
  semester: number;
  rollNumber: string;
  bio?: string | null;
  role: string;
  createdAt: string;
  offeredSkills: DiscoverSkill[];
  wantedSkills: DiscoverSkill[];
  match: MatchResult;
  /** Open or accepted request between you and this student, if any. */
  exchange?: {
    id: string;
    status: string;
    direction: 'sent' | 'received';
    createdAt: string;
  } | null;
}

interface DiscoverResponse {
  success: boolean;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  stats: {
    totalFound: number;
    mutualMatches: number;
    highMatches: number;
  };
  /** Learning goals still open, and goals already covered by an accepted exchange. */
  focus?: {
    openSkills: Array<{ skillId: string; name: string; priority?: string }>;
    coveredSkills: Array<{ skillId: string; name: string }>;
    matchedPartners: number;
    offeredSkillCount: number;
  };
  students: DiscoverStudent[];
}

const ALL = 'all';

const matchTone = (score: number) =>
  score >= 50 ? 'border-foreground/20 bg-secondary text-foreground' : 'border-border bg-background text-muted-foreground';

const MatchScore: React.FC<{ score: number; label: string }> = ({ score, label }) => (
  <span
    className={cn(
      'flex shrink-0 flex-col items-center rounded-lg border px-2.5 py-1.5 text-center',
      matchTone(score)
    )}
  >
    <span className="text-sm font-semibold leading-none tabular-nums">{score}%</span>
    <span className="mt-1 text-micro uppercase tracking-[0.08em] opacity-70">{label}</span>
  </span>
);

const proficiencyBadge = (level?: string) => {
  const map: Record<string, string> = {
    EXPERT: 'border-success/20 bg-success-muted text-success',
    ADVANCED: 'border-foreground/20 bg-secondary text-foreground',
    INTERMEDIATE: 'border-warning/20 bg-warning-muted text-warning',
    BEGINNER: 'border-border bg-muted text-muted-foreground',
  };
  return (level && map[level]) || 'border-border bg-muted text-muted-foreground';
};

const priorityBadge = (level?: string) => {
  const map: Record<string, string> = {
    HIGH: 'border-destructive/20 bg-destructive-muted text-destructive',
    MEDIUM: 'border-warning/20 bg-warning-muted text-warning',
    LOW: 'border-border bg-muted text-muted-foreground',
  };
  return (level && map[level]) || 'border-border bg-muted text-muted-foreground';
};

/* ---------- Filter panel ---------- */
interface FilterProps {
  departments: string[];
  dept: string;
  sem: string;
  skill: string;
  mutual: boolean;
  active: boolean;
  onDept: (value: string) => void;
  onSem: (value: string) => void;
  onSkill: (value: string) => void;
  onMutual: (value: boolean) => void;
  onClear: () => void;
}

const FiltersPanel: React.FC<FilterProps> = ({
  departments,
  dept,
  sem,
  skill,
  mutual,
  active,
  onDept,
  onSem,
  onSkill,
  onMutual,
  onClear,
}) => (
  <div className="space-y-4">
    <div className="flex items-center justify-between">
      <p className="text-caption font-medium text-foreground">Filters</p>
      {active && (
        <button
          type="button"
          onClick={onClear}
          className="text-caption-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Clear all
        </button>
      )}
    </div>

    <div className="space-y-2">
      <Label className="text-caption-sm text-muted-foreground">Department</Label>
      <Select value={dept} onValueChange={onDept}>
        <SelectTrigger>
          <SelectValue placeholder="All departments" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>All departments</SelectItem>
          {departments.map((department) => (
            <SelectItem key={department} value={department}>
              {department}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>

    <div className="space-y-2">
      <Label className="text-caption-sm text-muted-foreground">Semester</Label>
      <Select value={sem} onValueChange={onSem}>
        <SelectTrigger>
          <SelectValue placeholder="All semesters" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>All semesters</SelectItem>
          {Array.from({ length: 10 }, (_, index) => index + 1).map((semester) => (
            <SelectItem key={semester} value={String(semester)}>
              Semester {semester}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>

    <div className="space-y-2">
      <Label htmlFor="skill-filter" className="text-caption-sm text-muted-foreground">
        Skill
      </Label>
      <Input
        id="skill-filter"
        placeholder="React, Python, Figma…"
        value={skill}
        onChange={(event) => onSkill(event.target.value)}
      />
    </div>

    <button
      type="button"
      aria-pressed={mutual}
      onClick={() => onMutual(!mutual)}
      className={cn(
        'flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-caption font-medium transition-colors',
        mutual
          ? 'border-foreground/30 bg-secondary text-foreground'
          : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
      )}
    >
      <span className="inline-flex items-center gap-2">
        <ArrowLeftRight className="h-3.5 w-3.5" />
        Mutual matches only
      </span>
      <span className={cn('flex h-4 w-4 items-center justify-center rounded-sm border', mutual ? 'border-foreground bg-foreground text-background' : 'border-border')}>
        {mutual && <CheckCircle2 className="h-3 w-3" />}
      </span>
    </button>
  </div>
);

/* ---------- Page ---------- */
export const DiscoverPage: React.FC = () => {
  const { token, user, updateCurrentUser } = useAuth();

  const [students, setStudents] = useState<DiscoverStudent[]>([]);
  const [stats, setStats] = useState<DiscoverResponse['stats'] | null>(null);
  const [focus, setFocus] = useState<DiscoverResponse['focus'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState(ALL);
  const [semFilter, setSemFilter] = useState(ALL);
  const [skillFilter, setSkillFilter] = useState('');
  const [mutualOnly, setMutualOnly] = useState(false);
  const [sortBy, setSortBy] = useState('score_desc');

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [departments, setDepartments] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);

  const [selectedStudent, setSelectedStudent] = useState<DiscoverStudent | null>(null);
  const [modalStudent, setModalStudent] = useState<DiscoverStudent | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [showRequestComposer, setShowRequestComposer] = useState(false);
  const [mySkills, setMySkills] = useState<{ offeredSkills: DiscoverSkill[]; wantedSkills: DiscoverSkill[]; credits: number } | null>(null);
  const [requestOfferedId, setRequestOfferedId] = useState('');
  const [requestWantedId, setRequestWantedId] = useState('');
  const [requestMessage, setRequestMessage] = useState('');
  const [requestLoading, setRequestLoading] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [requestSent, setRequestSent] = useState(false);

  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const response = await fetch('/api/students/departments', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          const data = await response.json();
          setDepartments(data.departments || []);
        }
      } catch {
        /* department filter is optional */
      }
    };
    void fetchDepartments();
  }, [token]);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.set('search', searchQuery);
      if (deptFilter !== ALL) params.set('department', deptFilter);
      if (semFilter !== ALL) params.set('semester', semFilter);
      if (skillFilter.trim()) params.set('skill', skillFilter.trim());
      if (mutualOnly) params.set('mutualOnly', 'true');
      params.set('sort', sortBy);
      params.set('page', page.toString());
      params.set('limit', '20');

      const response = await fetch(`/api/students/discover?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error('Failed to fetch student directory');
      const data: DiscoverResponse = await response.json();
      setStudents(data.students);
      setStats(data.stats);
      setFocus(data.focus ?? null);
      setTotalPages(data.totalPages);
      setTotalCount(data.total);
      setHasLoaded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load discover directory');
    } finally {
      setLoading(false);
    }
  }, [token, searchQuery, deptFilter, semFilter, skillFilter, mutualOnly, sortBy, page]);

  useEffect(() => {
    void fetchStudents();
  }, [fetchStudents]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearchQuery(searchInput);
      setPage(1);
    }, 350);
    return () => clearTimeout(timeout);
  }, [searchInput]);

  const openProfile = async (student: DiscoverStudent) => {
    setSelectedStudent(student);
    setModalLoading(true);
    try {
      const response = await fetch(`/api/students/${student.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setModalStudent(data.student);
      } else {
        setModalStudent(student);
      }
    } catch {
      setModalStudent(student);
    } finally {
      setModalLoading(false);
    }
  };

  const closeModal = () => {
    setSelectedStudent(null);
    setModalStudent(null);
    setShowRequestComposer(false);
    setRequestSent(false);
    setRequestError(null);
    setRequestMessage('');
    setRequestOfferedId('');
    setRequestWantedId('');
  };

  const openRequestComposer = async () => {
    if (!modalStudent) return;
    setRequestLoading(true);
    setRequestError(null);
    setRequestSent(false);
    try {
      const response = await fetch('/api/profile/me', { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load your skills');
      const profile = data.profile as { offeredSkills: DiscoverSkill[]; wantedSkills: DiscoverSkill[]; credits: number };
      setMySkills(profile);
      const reciprocalOffer = profile.offeredSkills.find((offered) =>
        modalStudent.wantedSkills.some((wanted) => wanted.skillId === offered.skillId)
      );
      setRequestOfferedId(reciprocalOffer?.id || '');
      const matchingWant = profile.wantedSkills.find((wanted) =>
        modalStudent.offeredSkills.some((offered) => offered.skillId === wanted.skillId)
      );
      setRequestWantedId(matchingWant?.id || '');
      setShowRequestComposer(true);
    } catch (err) {
      setRequestError(err instanceof Error ? err.message : 'Could not load your skills');
    } finally {
      setRequestLoading(false);
    }
  };

  const requestableWantedSkills =
    mySkills?.wantedSkills.filter((wanted) =>
      modalStudent?.offeredSkills.some((offered) => offered.skillId === wanted.skillId)
    ) || [];

  const requestCreditCost =
    mySkills && modalStudent && mySkills.offeredSkills.some((offered) =>
      modalStudent.wantedSkills.some((wanted) => wanted.skillId === offered.skillId)
    ) ? 0 : 1;

  const sendExchangeRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!modalStudent) return;
    setRequestLoading(true);
    setRequestError(null);
    try {
      const response = await fetch('/api/exchanges', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiverId: modalStudent.id,
          offeredSkillId: requestCreditCost === 0 ? requestOfferedId : null,
          wantedSkillId: requestWantedId,
          message: requestMessage,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not send exchange request');
      const nextCredits = Math.max(0, (mySkills?.credits ?? user?.credits ?? 0) - Number(data.request?.creditAmount || 0));
      updateCurrentUser({ credits: nextCredits });
      setMySkills((current) => current ? { ...current, credits: nextCredits } : current);
      setRequestSent(true);
    } catch (err) {
      setRequestError(err instanceof Error ? err.message : 'Could not send exchange request');
    } finally {
      setRequestLoading(false);
    }
  };

  const clearAllFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setDeptFilter(ALL);
    setSemFilter(ALL);
    setSkillFilter('');
    setMutualOnly(false);
    setSortBy('score_desc');
    setPage(1);
  };

  const hasActiveFilters =
    Boolean(searchQuery) || deptFilter !== ALL || semFilter !== ALL || Boolean(skillFilter.trim()) || mutualOnly || sortBy !== 'score_desc';

  const filterProps: FilterProps = {
    departments,
    dept: deptFilter,
    sem: semFilter,
    skill: skillFilter,
    mutual: mutualOnly,
    active: hasActiveFilters,
    onDept: (value) => {
      setDeptFilter(value);
      setPage(1);
    },
    onSem: (value) => {
      setSemFilter(value);
      setPage(1);
    },
    onSkill: (value) => {
      setSkillFilter(value);
      setPage(1);
    },
    onMutual: (value) => {
      setMutualOnly(value);
      setPage(1);
    },
    onClear: clearAllFilters,
  };

  return (
    <div className="space-y-6">
      <header className="page-header">
        <p className="eyebrow">Discover</p>
        <h1 className="mt-2 text-display-sm font-semibold text-foreground">Find a peer, not a profile.</h1>
        <p className="page-description">
          Search your campus for students whose skills complement yours — then propose a fair exchange.
        </p>
      </header>

      <FeedbackToast
        message={requestError || (hasLoaded ? error : null)}
        variant="destructive"
        className="bottom-24 lg:bottom-6"
      />

      <div
        className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0"
        aria-label="Directory summary"
      >
        <div className="flex items-baseline justify-between gap-3 px-4 py-4 sm:block sm:p-5">
          <p className="text-caption-sm text-muted-foreground">Peers found</p>
          <p className="text-xl font-semibold tracking-tight text-foreground sm:mt-1 sm:text-2xl">
            {stats ? stats.totalFound : <span className="text-muted-foreground">—</span>}
          </p>
        </div>
        <div className="flex items-baseline justify-between gap-3 px-4 py-4 sm:block sm:p-5">
          <p className="text-caption-sm text-muted-foreground">Mutual matches</p>
          <p className="text-xl font-semibold tracking-tight text-foreground sm:mt-1 sm:text-2xl">
            {stats ? stats.mutualMatches : <span className="text-muted-foreground">—</span>}
          </p>
        </div>
        <div className="flex items-baseline justify-between gap-3 px-4 py-4 sm:block sm:p-5">
          <p className="text-caption-sm text-muted-foreground">High match</p>
          <p className="text-xl font-semibold tracking-tight text-foreground sm:mt-1 sm:text-2xl">
            {stats ? stats.highMatches : <span className="text-muted-foreground">—</span>}
          </p>
        </div>
      </div>

      {focus && focus.coveredSkills.length > 0 && (
        <div className="flex flex-col gap-1 rounded-xl border border-border bg-card px-4 py-3 text-caption sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <p className="text-muted-foreground">
            {focus.openSkills.length === 0 ? (
              'Every skill on your list now has a partner.'
            ) : (
              <>
                Still looking for{' '}
                <span className="font-medium text-foreground">
                  {focus.openSkills.map((skill) => skill.name).join(', ')}
                </span>
              </>
            )}
          </p>
          <p className="text-caption-sm text-muted-foreground sm:max-w-[45%] sm:text-right">
            {focus.coveredSkills.length} of {focus.coveredSkills.length + focus.openSkills.length} skills matched
            {focus.matchedPartners > 0 &&
              ` · ${focus.matchedPartners} matched ${focus.matchedPartners === 1 ? 'peer' : 'peers'} hidden`}
          </p>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[17rem_minmax(0,1fr)] xl:items-start">
        {/* Desktop filter rail */}
        <aside className="hidden xl:block">
          <div className="sticky top-6 rounded-xl border border-border bg-card p-4">
            <FiltersPanel {...filterProps} />
          </div>
        </aside>

        <div className="min-w-0 space-y-4">
          {/* Toolbar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                aria-label="Search peers"
                placeholder="Search by name, skill, department, or roll number…"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                className="pl-9"
              />
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => setShowFilters(!showFilters)}
                className="gap-2 xl:hidden"
                aria-expanded={showFilters}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Filters
                {hasActiveFilters && <span className="h-1.5 w-1.5 rounded-full bg-foreground" />}
              </Button>

              <Select
                value={sortBy}
                onValueChange={(value) => {
                  setSortBy(value);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-auto min-w-[9.5rem] gap-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="score_desc">Highest match</SelectItem>
                  <SelectItem value="score_asc">Lowest match</SelectItem>
                  <SelectItem value="name_asc">Name (A–Z)</SelectItem>
                  <SelectItem value="skills_desc">Most skills</SelectItem>
                  <SelectItem value="newest">Newest first</SelectItem>
                </SelectContent>
              </Select>

              {hasActiveFilters && (
                <Button variant="ghost" onClick={clearAllFilters} className="hidden gap-1.5 px-2.5 text-muted-foreground sm:inline-flex">
                  <X className="h-3.5 w-3.5" />
                  Clear
                </Button>
              )}
            </div>
          </div>

          {/* Mobile filter panel — sits directly on the page, no nested box. */}
          {showFilters && (
            <div className="border-y border-border py-4 sm:rounded-xl sm:border sm:bg-card sm:p-4 xl:hidden">
              <FiltersPanel {...filterProps} />
            </div>
          )}

          {/* Results */}
          {loading && !hasLoaded ? (
            <DirectorySkeleton />
          ) : error && !hasLoaded ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border px-5 py-14 text-center sm:py-16">
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
                <AlertCircle className="h-5 w-5" />
              </span>
              <p className="mt-4 text-heading-sm font-semibold text-foreground">Could not load the directory</p>
              <p className="mt-1 max-w-sm text-caption leading-relaxed text-muted-foreground">{error}</p>
              <Button variant="outline" size="sm" onClick={() => void fetchStudents()} className="mt-5">
                <RefreshCw className="h-3.5 w-3.5" />
                Try again
              </Button>
            </div>
          ) : students.length === 0 ? (
            focus && focus.openSkills.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border px-5 py-14 text-center sm:py-16">
                <span className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-success">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <p className="mt-4 text-heading-sm font-semibold text-foreground">Every skill on your list has a partner</p>
                <p className="mt-1 max-w-sm text-caption leading-relaxed text-muted-foreground">
                  Nothing left to match on. Add a new skill you want to learn, or pick up where you left off with your
                  current exchanges.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Button size="sm" asChild>
                    <Link to="/profile">Add a learning goal</Link>
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/exchanges">View exchanges</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border px-5 py-14 text-center sm:py-16">
                <span className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
                  <Compass className="h-5 w-5" />
                </span>
                <p className="mt-4 text-heading-sm font-semibold text-foreground">
                  {hasActiveFilters ? 'No peers match these filters' : 'No one available for what you still need'}
                </p>
                <p className="mt-1 max-w-sm text-caption leading-relaxed text-muted-foreground">
                  {hasActiveFilters
                    ? 'Try widening your search, or check back once more students have listed their skills.'
                    : focus && focus.offeredSkillCount === 0
                      ? 'Exchanges are two-way: add at least one skill you can teach, then peers have a reason to swap with you.'
                      : focus && focus.openSkills.length > 0
                        ? `Nobody on campus lists ${focus.openSkills.map((skill) => skill.name).join(', ')} as something they can teach yet. Add another learning goal, or check back as more students join.`
                        : 'Check back once more students have listed their skills.'}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {hasActiveFilters ? (
                    <Button variant="outline" size="sm" onClick={clearAllFilters}>
                      Clear filters
                    </Button>
                  ) : (
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/profile">Update your skills</Link>
                    </Button>
                  )}
                </div>
              </div>
            )
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 text-caption text-muted-foreground">
                <span>
                  Showing <span className="font-medium text-foreground">{students.length}</span> of{' '}
                  <span className="font-medium text-foreground">{totalCount}</span> peers
                </span>
                <span className="font-mono text-caption-sm">
                  {page} / {totalPages}
                </span>
              </div>

              <div className="divide-y divide-border md:grid md:grid-cols-2 md:gap-4 md:divide-y-0">
                {students.map((student) => (
                  <button
                    key={student.id}
                    type="button"
                    onClick={() => void openProfile(student)}
                    className={cn(
                      'group flex h-full w-full flex-col py-5 text-left outline-none transition-colors duration-normal md:rounded-xl md:border md:bg-card md:p-5',
                      'md:hover:border-foreground/25 md:hover:shadow-card-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                      student.match.isMutual ? 'md:border-success/30' : 'md:border-border'
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-caption font-semibold text-secondary-foreground">
                          {student.name.charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <h2 className="break-words text-caption font-semibold leading-snug text-foreground transition-colors group-hover:underline group-hover:decoration-border group-hover:underline-offset-4">
                            {student.name}
                          </h2>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-caption-sm text-muted-foreground">
                            <span className="inline-flex min-w-0 items-center gap-1">
                              <GraduationCap className="h-3.5 w-3.5 shrink-0" />
                              <span className="break-words">{student.department}</span>
                            </span>
                            <span className="text-muted-foreground/50">·</span>
                            <span className="shrink-0">Sem {student.semester}</span>
                          </p>
                        </div>
                      </div>

                      <MatchScore score={student.match.score} label="match" />
                    </div>

                    {student.match.isMutual ? (
                      <Badge variant="success" className="mt-3 w-fit font-normal">
                        <ArrowLeftRight className="h-3 w-3" />
                        Mutual exchange available
                      </Badge>
                    ) : student.match.theyCanTeachYou.length > 0 ? (
                      <Badge variant="outline" className="mt-3 w-fit font-normal text-muted-foreground">
                        One-way · they teach you
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="mt-3 w-fit font-normal text-muted-foreground">
                        One-way · they need your skill
                      </Badge>
                    )}

                    {student.bio && (
                      <p className="mt-3 line-clamp-4 text-caption leading-relaxed text-muted-foreground">{student.bio}</p>
                    )}

                    <div className="mt-3 space-y-2 border-t border-border pt-3 text-caption">
                      {student.match.theyCanTeachYou.length > 0 && (
                        <div className="flex items-start gap-2">
                          <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          <p className="min-w-0 text-muted-foreground">
                            <span className="text-muted-foreground">Can teach you </span>
                            <span className="font-medium text-foreground">
                              {student.match.theyCanTeachYou.map((skill) => skill.skillName).join(', ')}
                            </span>
                          </p>
                        </div>
                      )}
                      {student.match.youCanTeachThem.length > 0 && (
                        <div className="flex items-start gap-2">
                          <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          <p className="min-w-0 text-muted-foreground">
                            <span className="text-muted-foreground">You can teach </span>
                            <span className="font-medium text-foreground">
                              {student.match.youCanTeachThem.map((skill) => skill.skillName).join(', ')}
                            </span>
                          </p>
                        </div>
                      )}
                      {student.match.theyCanTeachYou.length === 0 && student.match.youCanTeachThem.length === 0 && (
                        <div className="flex items-start gap-2 text-muted-foreground">
                          <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>No direct skill overlap — academic affinity only</span>
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {student.offeredSkills.slice(0, 6).map((skill) => (
                        <Badge key={skill.id} variant="outline" className="max-w-full break-words font-normal text-muted-foreground">
                          {skill.skill.name}
                        </Badge>
                      ))}
                      {student.offeredSkills.length > 6 && (
                        <Badge variant="muted" className="font-normal">
                          +{student.offeredSkills.length - 6}
                        </Badge>
                      )}
                    </div>

                    <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-3 text-caption-sm">
                      <span className="min-w-0 break-all font-mono text-muted-foreground">{student.rollNumber}</span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-medium text-foreground">
                        View profile
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} showFirstLast className="pt-2" />
            </>
          )}
        </div>
      </div>

      {/* ===== Student profile dialog ===== */}
      <Dialog open={!!selectedStudent} onOpenChange={(open) => !open && closeModal()}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto p-0 sm:max-w-3xl">
          {modalLoading ? (
            <div className="flex items-center justify-center py-24">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : modalStudent ? (
            <div className="p-5 sm:p-7">
              <DialogHeader className="pr-8 text-left">
                <div className="flex items-start gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary text-body font-semibold text-secondary-foreground">
                    {modalStudent.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <DialogTitle className="text-heading-lg font-semibold">{modalStudent.name}</DialogTitle>
                    <DialogDescription className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption">
                      <span className="inline-flex items-center gap-1">
                        <GraduationCap className="h-3.5 w-3.5" />
                        {modalStudent.department}
                      </span>
                      <span className="text-muted-foreground/50">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Layers className="h-3.5 w-3.5" />
                        Semester {modalStudent.semester}
                      </span>
                      <span className="text-muted-foreground/50">·</span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Hash className="h-3.5 w-3.5" />
                        {modalStudent.rollNumber}
                      </span>
                    </DialogDescription>
                  </div>
                  <MatchScore
                    score={modalStudent.match.score}
                    label={
                      modalStudent.match.isMutual
                        ? 'mutual'
                        : modalStudent.match.theyCanTeachYou.length > 0 || modalStudent.match.youCanTeachThem.length > 0
                          ? 'one-way'
                          : 'match'
                    }
                  />
                </div>
              </DialogHeader>

              <div className="mt-6 space-y-6">
                {modalStudent.bio && (
                  <p className="rounded-lg border border-border bg-muted/40 p-4 text-caption leading-relaxed text-muted-foreground">
                    {modalStudent.bio}
                  </p>
                )}

                {requestSent ? (
                  <div className="flex items-start gap-2 rounded-lg border border-success/20 bg-success-muted p-3 text-caption text-success">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Request sent. Track its status in{' '}
                      <Link to="/exchanges" className="font-semibold underline underline-offset-2">
                        Exchange requests
                      </Link>
                      .
                    </span>
                  </div>
                ) : modalStudent.exchange ? (
                  <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-caption">
                    {modalStudent.exchange.status === 'ACCEPTED' ? (
                      <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    ) : (
                      <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="leading-relaxed text-muted-foreground">
                      {modalStudent.exchange.status === 'ACCEPTED' ? (
                        <>
                          You are already in an exchange with {modalStudent.name}. Contact details are unlocked in{' '}
                          <Link to="/exchanges" className="font-medium text-foreground underline underline-offset-2">
                            Exchange requests
                          </Link>
                          .
                        </>
                      ) : modalStudent.exchange.direction === 'sent' ? (
                        <>
                          You already have a pending request with {modalStudent.name}. Only one request can be open per
                          student at a time — track this one in{' '}
                          <Link to="/exchanges" className="font-medium text-foreground underline underline-offset-2">
                            Exchange requests
                          </Link>
                          .
                        </>
                      ) : (
                        <>
                          {modalStudent.name} has already sent you a request. Answer it from{' '}
                          <Link to="/exchanges" className="font-medium text-foreground underline underline-offset-2">
                            Exchange requests
                          </Link>
                          .
                        </>
                      )}
                    </span>
                  </div>
                ) : showRequestComposer ? (
                  <form onSubmit={sendExchangeRequest} className="space-y-4 rounded-xl border border-border bg-muted/30 p-4 sm:p-5">
                    <div>
                      <h3 className="text-heading-sm font-semibold text-foreground">
                        {requestCreditCost === 0 ? 'Propose a mutual skill swap' : 'Request a one-way lesson'}
                      </h3>
                      <p className="mt-1 text-caption leading-relaxed text-muted-foreground">
                        {requestCreditCost === 0
                          ? `Choose a skill ${modalStudent.name} wants from you, and one of your learning goals they teach.`
                          : `Choose a lesson ${modalStudent.name} offers. You do not need to offer a skill they do not want.`}
                      </p>
                    </div>

                    {requestCreditCost > 0 && (
                      <p className="rounded-lg border border-warning/20 bg-warning-muted px-3 py-2 text-caption-sm leading-relaxed text-warning">
                        {modalStudent.name} does not want any of your offered skills, so no return skill is listed.
                      </p>
                    )}

                    <p className="rounded-lg border border-border bg-background px-3 py-2 text-caption-sm leading-relaxed text-muted-foreground">
                      {requestCreditCost === 0
                        ? `Mutual swap — no credits needed. Balance: ${mySkills?.credits ?? user?.credits ?? 0} Swap Credits.`
                        : `One-way lesson — 1 Swap Credit is reserved now and returned if the request is declined or canceled. If accepted, ${modalStudent.name} earns it. Balance: ${mySkills?.credits ?? user?.credits ?? 0}.`}
                    </p>

                    <div className={cn('grid gap-3', requestCreditCost === 0 && 'sm:grid-cols-2 sm:items-end')}>
                      {requestCreditCost === 0 && (
                        <div className="space-y-2">
                          <Label htmlFor="request-offered" className="text-caption-sm text-muted-foreground">
                            Skill you’ll teach in return
                          </Label>
                          <Select value={requestOfferedId} onValueChange={setRequestOfferedId}>
                            <SelectTrigger id="request-offered">
                              <SelectValue placeholder="Choose a skill they want" />
                            </SelectTrigger>
                            <SelectContent>
                              {mySkills?.offeredSkills
                                .filter((offered) => modalStudent.wantedSkills.some((wanted) => wanted.skillId === offered.skillId))
                                .map((skill) => (
                                  <SelectItem key={skill.id} value={skill.id}>
                                    {skill.skill.name} · {skill.proficiency}
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      <div className="space-y-2">
                        <Label htmlFor="request-wanted" className="text-caption-sm text-muted-foreground">
                          You want to learn
                        </Label>
                        <Select value={requestWantedId} onValueChange={setRequestWantedId}>
                          <SelectTrigger id="request-wanted">
                            <SelectValue placeholder={`A skill ${modalStudent.name} offers`} />
                          </SelectTrigger>
                          <SelectContent>
                            {requestableWantedSkills.map((skill) => (
                              <SelectItem key={skill.id} value={skill.id}>
                                {skill.skill.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {!requestableWantedSkills.length && (
                      <p className="text-caption leading-relaxed text-warning">
                        Add a learning goal that this student teaches to your profile first.
                      </p>
                    )}

                    <div className="space-y-2">
                      <Label htmlFor="request-message" className="text-caption-sm text-muted-foreground">
                        Message (optional)
                      </Label>
                      <Textarea
                        id="request-message"
                        value={requestMessage}
                        onChange={(event) => setRequestMessage(event.target.value)}
                        maxLength={1000}
                        rows={3}
                        placeholder="Introduce yourself and suggest how you could exchange skills…"
                      />
                    </div>

                    <DialogFooter>
                      <Button type="button" variant="ghost" onClick={() => setShowRequestComposer(false)}>
                        Back
                      </Button>
                      <Button
                        type="submit"
                        disabled={
                          requestLoading ||
                          (requestCreditCost === 0 && !requestOfferedId) ||
                          !requestWantedId ||
                          (requestCreditCost > 0 && (mySkills?.credits ?? user?.credits ?? 0) < requestCreditCost)
                        }
                      >
                        {requestLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowLeftRight className="h-4 w-4" />}
                        Send request
                      </Button>
                    </DialogFooter>
                  </form>
                ) : (
                  <div className="space-y-2">
                    <Button className="w-full" onClick={() => void openRequestComposer()} disabled={requestLoading}>
                      {requestLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowLeftRight className="h-4 w-4" />}
                      Propose a skill exchange
                    </Button>
                  </div>
                )}

                {/* Compatibility */}
                <div className="space-y-4 rounded-xl border border-border bg-muted/30 p-4 sm:p-5">
                  <h3 className="eyebrow flex items-center gap-2">
                    <Zap className="h-3.5 w-3.5" />
                    Compatibility
                  </h3>

                  {modalStudent.match.theyCanTeachYou.length > 0 && (
                    <div className="space-y-2">
                      <p className="flex items-center gap-1.5 text-caption font-medium text-foreground">
                        <BookOpen className="h-3.5 w-3.5 text-muted-foreground" />
                        They can teach you
                      </p>
                      <div className="space-y-1.5">
                        {modalStudent.match.theyCanTeachYou.map((skill) => (
                          <div key={skill.skillId} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2">
                            <span className="text-caption font-medium text-foreground">{skill.skillName}</span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {skill.theirProficiency && (
                                <Badge variant="outline" className={cn('font-normal', proficiencyBadge(skill.theirProficiency))}>
                                  {skill.theirProficiency}
                                </Badge>
                              )}
                              {skill.yourPriority && (
                                <Badge variant="outline" className={cn('font-normal', priorityBadge(skill.yourPriority))}>
                                  Your {skill.yourPriority.toLowerCase()} priority
                                </Badge>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {modalStudent.match.youCanTeachThem.length > 0 && (
                    <div className="space-y-2">
                      <p className="flex items-center gap-1.5 text-caption font-medium text-foreground">
                        <Target className="h-3.5 w-3.5 text-muted-foreground" />
                        You can teach them
                      </p>
                      <div className="space-y-1.5">
                        {modalStudent.match.youCanTeachThem.map((skill) => (
                          <div key={skill.skillId} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2">
                            <span className="text-caption font-medium text-foreground">{skill.skillName}</span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {skill.yourProficiency && (
                                <Badge variant="outline" className={cn('font-normal', proficiencyBadge(skill.yourProficiency))}>
                                  Your {skill.yourProficiency.toLowerCase()}
                                </Badge>
                              )}
                              {skill.theirPriority && (
                                <Badge variant="outline" className={cn('font-normal', priorityBadge(skill.theirPriority))}>
                                  Their {skill.theirPriority.toLowerCase()} priority
                                </Badge>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {modalStudent.match.commonInterests.length > 0 && (
                    <div className="space-y-2">
                      <p className="flex items-center gap-1.5 text-caption font-medium text-foreground">
                        <Sparkles className="h-3.5 w-3.5 text-muted-foreground" />
                        Shared learning goals
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {modalStudent.match.commonInterests.map((skill) => (
                          <Badge key={skill.skillId} variant="outline" className="max-w-full break-words font-normal text-muted-foreground">
                            {skill.skillName}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {modalStudent.match.reasons.length > 0 && (
                    <div className="space-y-1.5 border-t border-border pt-3">
                      {modalStudent.match.reasons.map((reason, index) => (
                        <p key={index} className="flex items-start gap-2 text-caption leading-relaxed text-muted-foreground">
                          <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-success" />
                          {reason}
                        </p>
                      ))}
                    </div>
                  )}
                </div>

                {/* Full skill portfolio */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-border p-4">
                    <h3 className="text-caption font-medium text-foreground">Skills they teach</h3>
                    <div className="mt-3 space-y-2">
                      {modalStudent.offeredSkills.length === 0 ? (
                        <p className="text-caption text-muted-foreground">No offered skills listed.</p>
                      ) : (
                        modalStudent.offeredSkills.map((skill) => (
                          <div key={skill.id} className="flex items-start justify-between gap-2">
                            <span className="min-w-0 break-words text-caption text-foreground">{skill.skill.name}</span>
                            <Badge variant="outline" className={cn('shrink-0 font-normal', proficiencyBadge(skill.proficiency))}>
                              {skill.proficiency}
                            </Badge>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-border p-4">
                    <h3 className="text-caption font-medium text-foreground">Skills they want</h3>
                    <div className="mt-3 space-y-2">
                      {modalStudent.wantedSkills.length === 0 ? (
                        <p className="text-caption text-muted-foreground">No wanted skills listed.</p>
                      ) : (
                        modalStudent.wantedSkills.map((skill) => (
                          <div key={skill.id} className="flex items-start justify-between gap-2">
                            <span className="min-w-0 break-words text-caption text-foreground">{skill.skill.name}</span>
                            <Badge variant="outline" className={cn('shrink-0 font-normal', priorityBadge(skill.priority))}>
                              {skill.priority}
                            </Badge>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <Users className="h-6 w-6 text-muted-foreground" />
              <p className="mt-3 text-body-sm text-muted-foreground">Could not load this profile.</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
