import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  BadgeCheck,
  Check,
  Clock3,
  Compass,
  Coins,
  Loader2,
  Mail,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { RequestSkeleton } from '../components/LoadingSkeleton';
import { Button } from '../components/ui/button';
import { Badge, type BadgeProps } from '../components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/tabs';
import { FeedbackToast } from '../components/ui/feedback-toast';

type BadgeVariant = BadgeProps['variant'];

type ExchangeStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELED';
type ExchangeTab = 'incoming' | 'sent';

interface ExchangeRequest {
  id: string;
  senderId: string;
  receiverId: string;
  message: string;
  status: ExchangeStatus;
  creditAmount: number;
  createdAt: string;
  contactEmail?: string;
  sender: { id: string; name: string; department: string; semester: number };
  receiver: { id: string; name: string; department: string; semester: number };
  offeredSkill: { skill: { name: string; category: string }; proficiency: string; description?: string | null } | null;
  wantedSkill: { skill: { name: string; category: string }; priority: string; notes?: string | null };
}

interface CreditSummary {
  credits: number;
  earnedCredits: number;
  lessonsTaught: number;
}

const statusConfig: Record<ExchangeStatus, { label: string; variant: BadgeVariant }> = {
  PENDING: { label: 'Pending', variant: 'warning' },
  ACCEPTED: { label: 'Accepted', variant: 'success' },
  REJECTED: { label: 'Declined', variant: 'destructive' },
  CANCELED: { label: 'Canceled', variant: 'muted' },
};

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

const ExchangeCard: React.FC<{
  request: ExchangeRequest;
  perspective: ExchangeTab;
  userId?: string;
  busy: boolean;
  onStatus: (id: string, status: 'ACCEPTED' | 'REJECTED' | 'CANCELED') => void;
}> = ({ request, perspective, userId, busy, onStatus }) => {
  const incoming = perspective === 'incoming';
  const other = incoming ? request.sender : request.receiver;
  const config = statusConfig[request.status];
  const isPending = request.status === 'PENDING';

  return (
    <article className="flex h-full flex-col py-5 transition-colors duration-normal md:rounded-xl md:border md:border-border md:bg-card md:p-5 md:shadow-card md:hover:border-foreground/20">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-caption font-semibold text-secondary-foreground">
            {other.name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h2 className="break-words text-caption font-semibold leading-snug text-foreground">{other.name}</h2>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-caption-sm text-muted-foreground">
              <span className="break-words">{other.department}</span>
              <span className="text-muted-foreground/50">·</span>
              <span className="whitespace-nowrap">Semester {other.semester}</span>
            </p>
            <p className="mt-0.5 text-caption-sm text-muted-foreground">
              {incoming ? 'sent you this request' : 'received your request'}
            </p>
          </div>
        </div>
        <Badge variant={config.variant} className="shrink-0 font-normal">
          {config.label}
        </Badge>
      </div>

      {request.creditAmount > 0 ? (
        <div className="mt-4 rounded-lg border border-warning/25 bg-warning-muted p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-caption-sm font-medium uppercase tracking-[0.1em] text-muted-foreground">
                {incoming ? 'Lesson they’re requesting' : 'Lesson you requested'}
              </p>
              <p className="mt-1.5 break-words text-body-sm font-semibold text-foreground">
                {request.wantedSkill.skill.name}
              </p>
              <p className="mt-0.5 text-caption-sm text-muted-foreground">
                {request.wantedSkill.priority} priority · no skill offered in return
              </p>
            </div>
            <Badge variant="warning" className="shrink-0">
              <Coins className="h-3.5 w-3.5" />
              {request.creditAmount} Swap Credit{request.creditAmount === 1 ? '' : 's'}
            </Badge>
          </div>
        </div>
      ) : (
        <div className="mt-4 divide-y divide-border md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-stretch md:gap-2 md:divide-y-0">
          <div className="py-2 first:pt-0 md:rounded-lg md:border md:border-border md:bg-muted/30 md:p-4">
            <p className="text-caption-sm font-medium uppercase tracking-[0.1em] text-muted-foreground">
              {incoming ? 'They offer' : 'You offer'}
            </p>
            <p className="mt-1.5 break-words text-caption font-semibold text-foreground">
              {request.offeredSkill?.skill.name ?? 'Skill no longer available'}
            </p>
            {request.offeredSkill && (
              <p className="mt-0.5 text-caption-sm text-muted-foreground">{request.offeredSkill.proficiency} proficiency</p>
            )}
          </div>

          <div className="hidden items-center justify-center text-muted-foreground md:flex">
            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-background">
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </span>
          </div>

          <div className="py-2 md:rounded-lg md:border md:border-border md:bg-muted/30 md:p-4">
            <p className="text-caption-sm font-medium uppercase tracking-[0.1em] text-muted-foreground">
              {incoming ? 'They want to learn' : 'You want to learn'}
            </p>
            <p className="mt-1.5 break-words text-caption font-semibold text-foreground">{request.wantedSkill.skill.name}</p>
            <p className="mt-0.5 text-caption-sm text-muted-foreground">{request.wantedSkill.priority} priority</p>
          </div>
        </div>
      )}

      {request.message && (
        <p className="mt-3 rounded-md bg-muted/50 p-3 text-caption leading-relaxed text-muted-foreground md:rounded-lg md:border md:border-border md:bg-background">
          {request.message}
        </p>
      )}

      {request.creditAmount > 0 && (
        request.status === 'ACCEPTED' ? (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-success/20 bg-success-muted p-3.5 text-success sm:p-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background/70">
                {incoming ? <BadgeCheck className="h-5 w-5" /> : <Coins className="h-5 w-5" />}
              </span>
              <div className="min-w-0">
                <p className="text-caption font-semibold">{incoming ? 'Swap credit earned' : 'Swap credit used'}</p>
                <p className="mt-0.5 text-caption-sm leading-relaxed opacity-80">
                  {incoming ? 'Awarded for accepting this lesson request.' : 'Paid for the one-way lesson you requested.'}
                </p>
              </div>
            </div>
            <span className="shrink-0 text-lg font-semibold">{incoming ? '+' : '−'}{request.creditAmount}</span>
          </div>
        ) : (
          <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-caption-sm leading-relaxed text-muted-foreground">
            <Coins className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {request.status === 'PENDING'
                ? incoming
                  ? `Accepting earns you ${request.creditAmount} Swap Credit${request.creditAmount === 1 ? '' : 's'}. It is refunded to the sender if you decline.`
                  : `${request.creditAmount} Swap Credit${request.creditAmount === 1 ? '' : 's'} reserved; it is returned if declined or canceled.`
                : `${request.creditAmount} Swap Credit${request.creditAmount === 1 ? '' : 's'} returned because the request did not go ahead.`}
            </span>
          </div>
        )
      )}

      {request.status === 'CANCELED' && (
        <p className="mt-3 text-caption-sm leading-relaxed text-muted-foreground">
          {incoming
            ? 'Closed — this student is no longer pursuing the exchange.'
            : 'Closed — you withdrew this proposal, or another exchange involving you was accepted first.'}
        </p>
      )}

      {request.status === 'ACCEPTED' && request.contactEmail && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-success/20 bg-success-muted p-3.5 text-caption text-success">
          <Mail className="h-4 w-4 shrink-0" />
          <span className="font-semibold">Contact unlocked</span>
          <a className="break-all underline underline-offset-2" href={`mailto:${request.contactEmail}`}>
            {request.contactEmail}
          </a>
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 md:mt-4">
        <span className="inline-flex items-center gap-1.5 text-caption-sm text-muted-foreground">
          <Clock3 className="h-3.5 w-3.5" />
          {formatDate(request.createdAt)}
        </span>

        {isPending && incoming && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => onStatus(request.id, 'REJECTED')}
              className="text-muted-foreground hover:text-destructive"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
              Decline
            </Button>
            <Button size="sm" disabled={busy} onClick={() => onStatus(request.id, 'ACCEPTED')}>
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              Accept
            </Button>
          </div>
        )}

        {isPending && !incoming && request.senderId === userId && (
          <Button variant="outline" size="sm" disabled={busy} onClick={() => onStatus(request.id, 'CANCELED')}>
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Cancel request
          </Button>
        )}
      </div>
    </article>
  );
};

export const ExchangesPage: React.FC = () => {
  const { token, user, updateCurrentUser } = useAuth();
  const [tab, setTab] = useState<ExchangeTab>('incoming');
  const requestsCache = useRef<Record<ExchangeTab, ExchangeRequest[] | null>>({ incoming: null, sent: null });
  const requestListsInitialized = useRef(false);
  const [requestsByTab, setRequestsByTab] = useState(requestsCache.current);
  const [creditSummary, setCreditSummary] = useState<CreditSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadRequests = useCallback(async (options?: { silent?: boolean }) => {
    const targetTab = tab;
    if (!options?.silent && requestsCache.current[targetTab] === null) setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/exchanges/${targetTab}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load exchange requests');
      const next = { ...requestsCache.current, [targetTab]: data.requests || [] };
      requestsCache.current = next;
      setRequestsByTab(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load exchange requests');
    } finally {
      setLoading(false);
    }
  }, [tab, token]);

  const loadBothRequestLists = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [incomingResponse, sentResponse] = await Promise.all([
        fetch('/api/exchanges/incoming', { headers }),
        fetch('/api/exchanges/sent', { headers }),
      ]);
      const [incomingData, sentData] = await Promise.all([incomingResponse.json(), sentResponse.json()]);
      if (!incomingResponse.ok) throw new Error(incomingData.error || 'Could not load incoming requests');
      if (!sentResponse.ok) throw new Error(sentData.error || 'Could not load sent requests');
      const next = {
        incoming: incomingData.requests || [],
        sent: sentData.requests || [],
      };
      requestsCache.current = next;
      setRequestsByTab(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load exchange requests');
    } finally {
      setLoading(false);
      requestListsInitialized.current = true;
    }
  }, [token]);

  const loadCreditSummary = useCallback(async () => {
    if (!token) return;
    try {
      const response = await fetch('/api/exchanges/credits', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) return;
      const summary: CreditSummary = {
        credits: Number(data.credits) || 0,
        earnedCredits: Number(data.earnedCredits) || 0,
        lessonsTaught: Number(data.lessonsTaught) || 0,
      };
      setCreditSummary(summary);
    } catch {
      // The exchange inbox remains usable if the optional credit summary fails.
    }
  }, [token]);

  useEffect(() => {
    void loadBothRequestLists();
  }, [loadBothRequestLists]);

  useEffect(() => {
    if (requestListsInitialized.current && requestsCache.current[tab] === null) {
      void loadRequests();
    }
  }, [tab, loadRequests]);

  useEffect(() => {
    void loadCreditSummary();
  }, [loadCreditSummary]);

  const updateStatus = async (requestId: string, status: 'ACCEPTED' | 'REJECTED' | 'CANCELED') => {
    setBusyId(requestId);
    setActionError(null);
    setActionNotice(null);
    try {
      const response = await fetch(`/api/exchanges/${requestId}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update this request');
      const sessionResponse = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
      if (sessionResponse.ok) {
        const sessionData = await sessionResponse.json();
        if (sessionData.user) updateCurrentUser(sessionData.user);
      }
      await loadCreditSummary();
      if (status === 'ACCEPTED') {
        const closed = Number(data.closedRequests) || 0;
        setActionNotice(
          closed > 0
            ? `Request accepted. ${closed} other open request${closed === 1 ? ' was' : 's were'} closed automatically. Contact details are now visible.`
            : 'Request accepted. Contact details are now visible.'
        );
      } else {
        setActionNotice(`Request ${status.toLowerCase()}.`);
      }
      if (status === 'ACCEPTED') {
        const otherTab: ExchangeTab = tab === 'incoming' ? 'sent' : 'incoming';
        const next = { ...requestsCache.current, [otherTab]: null };
        requestsCache.current = next;
        setRequestsByTab(next);
      }
      await loadRequests({ silent: true });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update this request');
    } finally {
      setBusyId(null);
    }
  };

  const renderList = (perspective: ExchangeTab) => {
    const requests = requestsByTab[perspective];

    if (requests === null && loading) return <RequestSkeleton />;

    if (requests === null && error) {
      return (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border px-5 py-14 text-center sm:py-16">
          <p className="text-body-sm font-medium text-foreground">Could not load requests</p>
          <p className="mt-1 text-caption text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" onClick={() => void loadRequests()} className="mt-4">
            <RefreshCw className="h-3.5 w-3.5" />
            Try again
          </Button>
        </div>
      );
    }

    if (requests === null) return <RequestSkeleton />;

    if (requests.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center border-y border-dashed border-border px-2 py-14 text-center sm:rounded-xl sm:border sm:px-6 sm:py-16">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background text-muted-foreground">
            {perspective === 'incoming' ? <Send className="h-4 w-4" /> : <Compass className="h-4 w-4" />}
          </span>
          <h2 className="mt-3 text-heading-sm font-semibold text-foreground">
            {perspective === 'incoming' ? 'No incoming requests' : 'No sent requests'}
          </h2>
          <p className="mt-1 max-w-sm text-body-sm leading-relaxed text-muted-foreground">
            {perspective === 'incoming'
              ? 'When a classmate proposes an exchange, it will show up here.'
              : 'Find a peer with a complementary skill and send your first proposal.'}
          </p>
          <Button asChild variant="outline" size="sm" className="mt-4">
            <Link to="/discover">
              Discover peers
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      );
    }

    return (
      <div className="divide-y divide-border md:space-y-4 md:divide-y-0 xl:grid xl:grid-cols-2 xl:gap-4 xl:space-y-0">
        {requests.map((request) => (
          <ExchangeCard
            key={request.id}
            request={request}
            perspective={perspective}
            userId={user?.id}
            busy={busyId === request.id}
            onStatus={(id, status) => void updateStatus(id, status)}
          />
        ))}
      </div>
    );
  };

  const activeRequests = requestsByTab[tab] ?? [];

  return (
    <div className="space-y-6">
      <header className="page-header">
        <p className="eyebrow">Exchanges</p>
        <h1 className="mt-2 text-display-sm font-semibold text-foreground">Your learning partnerships.</h1>
        <p className="page-description">
          Review mutual swaps or accept a one-way lesson. Contact details unlock once a request is accepted.
        </p>
      </header>

      <section className="overflow-hidden rounded-xl border border-border bg-card" aria-label="Swap credit balance">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground">
              <Coins className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="eyebrow">Swap credit balance</p>
              <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5">
                <span className="text-heading-lg font-semibold leading-none text-foreground">
                  {creditSummary ? creditSummary.credits : '—'}
                </span>
                <span className="text-caption font-medium text-muted-foreground">
                  {creditSummary?.credits === 1 ? 'credit available' : 'credits available'}
                </span>
              </p>
              <p className="mt-1.5 text-caption-sm text-muted-foreground">In-app lesson credits; they have no cash value.</p>
            </div>
          </div>

          <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-border sm:min-w-[17rem]">
            <div className="p-4">
              <p className="text-caption-sm text-muted-foreground">Earned by teaching</p>
              <p className="mt-1 text-body-sm font-semibold text-success">
                {creditSummary ? `+${creditSummary.earnedCredits}` : '—'} credits
              </p>
            </div>
            <div className="border-l border-border p-4">
              <p className="text-caption-sm text-muted-foreground">Lessons accepted</p>
              <p className="mt-1 text-body-sm font-semibold text-foreground">
                {creditSummary ? creditSummary.lessonsTaught : '—'}
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-start gap-2.5 border-t border-border bg-muted/30 px-5 py-3 text-caption-sm leading-relaxed text-muted-foreground sm:px-6">
          <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
          <p>Accept a one-way lesson to earn a credit for teaching. Mutual skill swaps are free; declined or canceled requests return any reserved credit.</p>
        </div>
      </section>

      <Tabs value={tab} onValueChange={(value: ExchangeTab) => setTab(value)} className="w-full">
        <TabsList className="w-full justify-start bg-muted p-1 sm:w-fit">
          <TabsTrigger value="incoming" className="flex-1 gap-2 sm:flex-none">
            Incoming
            {!loading && tab === 'incoming' && activeRequests.length > 0 && (
              <span className="rounded-full bg-foreground/10 px-1.5 py-0.5 text-micro font-medium tabular-nums text-muted-foreground">
                {activeRequests.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="sent" className="flex-1 gap-2 sm:flex-none">
            Sent
            {!loading && tab === 'sent' && activeRequests.length > 0 && (
              <span className="rounded-full bg-foreground/10 px-1.5 py-0.5 text-micro font-medium tabular-nums text-muted-foreground">
                {activeRequests.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <FeedbackToast
          message={actionError || actionNotice}
          variant={actionError ? 'destructive' : 'success'}
          className="bottom-24 lg:bottom-6"
        />

        <TabsContent value="incoming" className="mt-4">
          {renderList('incoming')}
        </TabsContent>
        <TabsContent value="sent" className="mt-4">
          {renderList('sent')}
        </TabsContent>
      </Tabs>
    </div>
  );
};
