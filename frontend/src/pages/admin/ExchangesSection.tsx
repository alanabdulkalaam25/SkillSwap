import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeftRight, Search } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { FeedbackToast } from '../../components/ui/feedback-toast';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui/table';
import { Pagination } from '../../components/ui/pagination';
import { Skeleton } from '../../components/ui/skeleton';
import type { AdminExchange, ExchangeStatus } from '../../types';

type StatusFilter = 'all' | ExchangeStatus;

const FILTERS: Array<{ id: StatusFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'ACCEPTED', label: 'Accepted' },
  { id: 'REJECTED', label: 'Rejected' },
  { id: 'CANCELED', label: 'Canceled' },
];

const statusVariant: Record<ExchangeStatus, 'warning' | 'success' | 'destructive' | 'muted'> = {
  PENDING: 'warning',
  ACCEPTED: 'success',
  REJECTED: 'destructive',
  CANCELED: 'muted',
};

const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

interface ExchangesSectionProps {
  token: string | null;
}

export const ExchangesSection: React.FC<ExchangesSectionProps> = ({ token }) => {
  const [exchanges, setExchanges] = useState<AdminExchange[]>([]);
  const [counts, setCounts] = useState<Record<ExchangeStatus, number>>({
    PENDING: 0,
    ACCEPTED: 0,
    REJECTED: 0,
    CANCELED: 0,
  });
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ status, page: String(page), limit: '20' });
      if (query.trim()) params.set('search', query.trim());
      const res = await fetch(`/api/admin/exchanges?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load exchange requests');
      setExchanges(data.exchanges);
      setCounts(data.counts);
      setTotal(data.total);
      setTotalPages(data.totalPages);
      setHasLoaded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load exchange requests');
    } finally {
      setLoading(false);
    }
  }, [token, status, query, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 220);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [status, query]);

  const allCount = counts.PENDING + counts.ACCEPTED + counts.REJECTED + counts.CANCELED;

  return (
    <div className="space-y-5">
      <FeedbackToast message={error} variant="destructive" />

      <Card className="overflow-hidden">
        <CardHeader className="gap-4 border-b border-border pb-4 sm:pb-4">
          <div>
            <CardTitle>Exchange requests</CardTitle>
            <CardDescription className="mt-1">
              {loading && !hasLoaded ? 'Loading requests…' : `${total} request${total === 1 ? '' : 's'} shown · created directly by students`}
            </CardDescription>
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-1" role="group" aria-label="Filter exchanges by status">
              {FILTERS.map((filter) => {
                const count = filter.id === 'all' ? allCount : counts[filter.id];
                const isActive = status === filter.id;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => setStatus(filter.id)}
                    aria-pressed={isActive}
                    className={
                      'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-caption font-medium transition-colors ' +
                      (isActive
                        ? 'border-border bg-secondary text-foreground'
                        : 'border-transparent text-muted-foreground hover:bg-accent hover:text-foreground')
                    }
                  >
                    {filter.label}
                    <span className="text-caption-sm tabular-nums text-muted-foreground">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Search exchange requests"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Student or skill…"
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>

        {loading && !hasLoaded ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-14 rounded-md" />
            ))}
          </div>
        ) : exchanges.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background text-muted-foreground">
              <ArrowLeftRight className="h-4 w-4" />
            </span>
            <p className="text-body-sm text-muted-foreground">
              {query.trim() || status !== 'all'
                ? 'No exchange requests match this filter.'
                : 'No exchange requests have been created yet.'}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden lg:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>From → To</TableHead>
                    <TableHead className="hidden xl:table-cell">Skills</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden 2xl:table-cell">Message</TableHead>
                    <TableHead className="text-right">Sent</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {exchanges.map((exchange) => (
                    <TableRow key={exchange.id}>
                      <TableCell>
                        <div className="min-w-0 max-w-[17rem]">
                          <p className="line-clamp-2 text-caption font-medium text-foreground">
                            {exchange.sender.name}
                            <span className="mx-1.5 text-muted-foreground">→</span>
                            {exchange.receiver.name}
                          </p>
                          <p className="truncate text-caption-sm text-muted-foreground">
                            {exchange.sender.email} · {exchange.receiver.email}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden xl:table-cell">
                        <p className="text-caption text-foreground">{exchange.offeredSkill?.skill.name ?? 'One-way lesson'}</p>
                        <p className="text-caption-sm text-muted-foreground">{exchange.offeredSkill ? 'for ' : 'teaching '}{exchange.wantedSkill.skill.name}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusVariant[exchange.status]} className="font-normal">
                          {exchange.status.toLowerCase()}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden 2xl:table-cell">
                        <p className="max-w-[16rem] truncate text-caption-sm text-muted-foreground">
                          {exchange.message || '—'}
                        </p>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right text-caption-sm text-muted-foreground">
                        {fmtDateTime(exchange.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-border lg:hidden">
              {exchanges.map((exchange) => (
                <div key={exchange.id} className="space-y-2 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-caption font-medium text-foreground">
                        {exchange.sender.name} → {exchange.receiver.name}
                      </p>
                      <p className="truncate text-caption-sm text-muted-foreground">
                        {exchange.offeredSkill ? `${exchange.offeredSkill.skill.name} for ` : 'Lesson: '}{exchange.wantedSkill.skill.name}
                      </p>
                    </div>
                    <Badge variant={statusVariant[exchange.status]} className="shrink-0 font-normal">
                      {exchange.status.toLowerCase()}
                    </Badge>
                  </div>
                  {exchange.message && (
                    <p className="line-clamp-2 text-caption-sm text-muted-foreground">{exchange.message}</p>
                  )}
                  <p className="text-caption-sm text-muted-foreground">{fmtDateTime(exchange.createdAt)}</p>
                </div>
              ))}
            </div>
          </>
        )}

        {!loading && totalPages > 1 && (
          <div className="border-t border-border p-3">
            <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        )}
      </Card>

      <Card>
        <CardContent className="flex items-start gap-3 p-4 text-caption-sm text-muted-foreground sm:p-4">
          <ArrowLeftRight className="mt-0.5 h-4 w-4 shrink-0" />
          This is a read-only audit view. Accepting, rejecting, and canceling stays with the two students involved.
        </CardContent>
      </Card>
    </div>
  );
};
