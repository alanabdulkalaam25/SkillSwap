import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, Search, Users } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { FeedbackToast } from '../../components/ui/feedback-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui/table';
import { Pagination } from '../../components/ui/pagination';
import { Skeleton } from '../../components/ui/skeleton';
import { adminInitials } from '../../components/admin/AdminShell';

type Student = {
  id: string;
  name: string;
  email: string;
  department: string;
  semester: number;
  rollNumber: string;
  isActive: boolean;
  createdAt: string;
  _count: { offeredSkills: number; wantedSkills: number; sentExchanges: number; receivedExchanges: number };
};

interface StudentsSectionProps {
  token: string | null;
}

export const StudentsSection: React.FC<StudentsSectionProps> = ({ token }) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState('');
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ status, page: String(page), limit: '20' });
      if (query.trim()) params.set('search', query.trim());
      const res = await fetch(`/api/admin/students?${params}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load the student roster');
      setStudents(data.students);
      setTotal(data.total);
      setTotalPages(data.totalPages);
      setHasLoaded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the student roster');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, query, status, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 220);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [query, status]);

  const toggleStudent = async (student: Student) => {
    setBusyId(student.id);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/admin/students/${student.id}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: student.isActive ? 'suspended' : 'active' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update student status');
      setNotice(`${student.name} is now ${data.student.isActive ? 'active' : 'suspended'}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update student status');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-5">
      <FeedbackToast message={error || notice} variant={error ? 'destructive' : 'success'} />

      <Card className="overflow-hidden">
        <CardHeader className="gap-4 border-b border-border pb-4 sm:pb-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <CardTitle>Student roster</CardTitle>
            <CardDescription className="mt-1">
              {loading && !hasLoaded ? 'Loading accounts…' : `${total} account${total === 1 ? '' : 's'} · search and manage access`}
            </CardDescription>
          </div>
          <div className="grid gap-2 sm:grid-cols-[minmax(13rem,1fr)_9rem_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Search students"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Name, email, roll number…"
                className="pl-9"
              />
            </div>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger aria-label="Filter by account status">
                <SelectValue placeholder="All accounts" />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="all">All accounts</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="default" onClick={() => void load()} className="gap-1.5">
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>
        </CardHeader>

        {loading && !hasLoaded ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-12 rounded-md" />
            ))}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden lg:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead className="hidden xl:table-cell">Department</TableHead>
                    <TableHead className="hidden xl:table-cell">Skills</TableHead>
                    <TableHead>Exchanges</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {students.map((student) => (
                    <TableRow key={student.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-caption-sm font-semibold text-secondary-foreground">
                            {adminInitials(student.name)}
                          </span>
                          <div className="min-w-0 max-w-[16rem]">
                            <p className="truncate text-caption font-medium text-foreground">{student.name}</p>
                            <p className="truncate text-caption-sm text-muted-foreground">
                              {student.email} · <span className="font-mono">{student.rollNumber}</span>
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden xl:table-cell">
                        <p className="text-caption text-muted-foreground">{student.department}</p>
                        <p className="text-caption-sm text-muted-foreground">Semester {student.semester}</p>
                      </TableCell>
                      <TableCell className="hidden whitespace-nowrap text-caption text-muted-foreground xl:table-cell">
                        {student._count.offeredSkills} offered · {student._count.wantedSkills} wanted
                      </TableCell>
                      <TableCell className="text-caption text-muted-foreground">
                        {student._count.sentExchanges + student._count.receivedExchanges}
                      </TableCell>
                      <TableCell>
                        <Badge variant={student.isActive ? 'success' : 'destructive'} className="font-normal">
                          {student.isActive ? 'Active' : 'Suspended'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyId === student.id}
                          onClick={() => void toggleStudent(student)}
                        >
                          {busyId === student.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : student.isActive ? (
                            'Suspend'
                          ) : (
                            'Activate'
                          )}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {students.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="px-5 py-12 text-center text-body-sm text-muted-foreground">
                        No students match this search.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-border lg:hidden">
              {students.length === 0 ? (
                <p className="px-5 py-12 text-center text-body-sm text-muted-foreground">No students match this search.</p>
              ) : (
                students.map((student) => (
                  <div key={student.id} className="space-y-3 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-caption-sm font-semibold text-secondary-foreground">
                          {adminInitials(student.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-caption font-medium text-foreground">{student.name}</p>
                          <p className="truncate text-caption-sm text-muted-foreground">{student.email}</p>
                        </div>
                      </div>
                      <Badge variant={student.isActive ? 'success' : 'destructive'} className="shrink-0 font-normal">
                        {student.isActive ? 'Active' : 'Suspended'}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-caption-sm text-muted-foreground">
                      <span>{student.department}</span>
                      <span>Semester {student.semester}</span>
                      <span className="font-mono">{student.rollNumber}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                      <span className="text-caption-sm text-muted-foreground">
                        {student._count.offeredSkills} offered · {student._count.wantedSkills} wanted
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busyId === student.id}
                        onClick={() => void toggleStudent(student)}
                      >
                        {busyId === student.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : student.isActive ? (
                          'Suspend'
                        ) : (
                          'Activate'
                        )}
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {!loading && totalPages > 1 && (
          <div className="border-t border-border px-5 py-3 sm:px-6">
            <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        )}
      </Card>

      <Card>
        <CardContent className="flex items-start gap-3 p-5 text-caption-sm text-muted-foreground sm:p-6">
          <Users className="mt-0.5 h-4 w-4 shrink-0" />
          Suspending an account blocks sign-in immediately and invalidates the student's existing session on their next request.
        </CardContent>
      </Card>
    </div>
  );
};
