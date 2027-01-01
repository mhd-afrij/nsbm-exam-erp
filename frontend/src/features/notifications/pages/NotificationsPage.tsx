import * as React from 'react';
import { Bell, Check, CheckCheck, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import {
  ApiError,
  apiGet,
  apiPatch,
  apiPost,
  buildQuery,
} from '@/lib/api-client';
import { formatCount, formatDateTime } from '@/lib/utils';
import { PageHeader } from '@/layouts/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, MetricCard } from '@/components/ui/Card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';

interface NotificationRecord {
  id: string;
  title: string;
  body: string;
  channel: string;
  readAt?: string | null;
  createdAt: string;
}

interface NotificationsResponse {
  items: NotificationRecord[];
  total: number;
  page?: number;
  pageSize?: number;
  unreadCount: number;
}

export function NotificationsPage() {
  const { success, error: showError } = useToast();

  const [items, setItems] = React.useState<NotificationRecord[]>([]);
  const [total, setTotal] = React.useState(0);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [filter, setFilter] = React.useState<'all' | 'unread'>('all');
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [markingAll, setMarkingAll] = React.useState(false);
  const [markingId, setMarkingId] = React.useState<string | null>(null);

  const pageSize = 25;

  const loadNotifications = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiGet<NotificationsResponse>(
        `/api/v1/notifications${buildQuery({
          page,
          pageSize,
          unreadOnly: filter === 'unread' ? true : undefined,
        })}`,
      );
      setItems(res.items ?? []);
      setTotal(res.total ?? 0);
      setUnreadCount(res.unreadCount ?? 0);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load notifications.');
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, [page, filter]);

  React.useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id: string) => {
    setMarkingId(id);
    try {
      await apiPatch(`/api/v1/notifications/${id}/read`);
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      showError(
        'Action failed',
        err instanceof ApiError ? err.message : 'Unable to mark notification as read.',
      );
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await apiPost('/api/v1/notifications/read-all');
      success('All notifications marked read');
      await loadNotifications();
    } catch (err) {
      showError(
        'Action failed',
        err instanceof ApiError ? err.message : 'Unable to mark all notifications as read.',
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const visibleItems =
    filter === 'unread' ? items.filter((item) => !item.readAt) : items;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Updates on exam schedules, grade verifications, published results, appeals, and transcripts."
        action={
          <Button
            variant="outline"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0}
            isLoading={markingAll}
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Mark all read
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCard
          label="Unread notifications"
          value={formatCount(unreadCount)}
          icon={<Bell className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Total notifications"
          value={formatCount(total)}
          icon={<Inbox className="h-5 w-5" aria-hidden="true" />}
        />
      </div>

      <Tabs
        value={filter}
        onValueChange={(v) => {
          setFilter(v as 'all' | 'unread');
          setPage(1);
        }}
      >
        <TabsList>
          <TabsTrigger value="all">All ({formatCount(total)})</TabsTrigger>
          <TabsTrigger value="unread">Unread ({formatCount(unreadCount)})</TabsTrigger>
        </TabsList>
      </Tabs>

      <Card>
        {isLoading ? (
          <CardContent className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-16 animate-pulse rounded-control bg-surface" />
            ))}
          </CardContent>
        ) : error ? (
          <CardContent className="py-10 text-center">
            <p className="text-[14px] font-medium text-ink-primary">{error}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={loadNotifications}>
              Retry
            </Button>
          </CardContent>
        ) : visibleItems.length === 0 ? (
          <CardContent className="py-12 text-center">
            <Inbox className="mx-auto h-8 w-8 text-ink-muted" aria-hidden="true" />
            <p className="mt-2 text-[14px] font-medium text-ink-primary">
              {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
            </p>
            <p className="mt-1 text-[13px] text-ink-secondary">
              {filter === 'unread'
                ? 'You are caught up on all examination updates.'
                : 'System alerts and workflow updates will appear here.'}
            </p>
          </CardContent>
        ) : (
          <ul className="divide-y divide-border">
            {visibleItems.map((item) => {
              const isUnread = !item.readAt;
              return (
                <li
                  key={item.id}
                  className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between ${
                    isUnread ? 'bg-brand-primary-light/30' : 'bg-card'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                        isUnread ? 'bg-brand-primary' : 'bg-border-strong'
                      }`}
                      aria-label={isUnread ? 'Unread' : 'Read'}
                    />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[14px] font-semibold text-ink-primary">
                          {item.title}
                        </p>
                        <Badge variant={isUnread ? 'submitted' : 'neutral'}>
                          {item.channel.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      <p className="text-[13px] text-ink-secondary max-w-2xl">{item.body}</p>
                      <p className="text-[12px] text-ink-muted">
                        {formatDateTime(item.createdAt)}
                      </p>
                    </div>
                  </div>
                  {isUnread && (
                    <Button
                      variant="ghost"
                      size="sm"
                      isLoading={markingId === item.id}
                      onClick={() => handleMarkRead(item.id)}
                      className="shrink-0 self-start"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Mark read
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {total > pageSize && (
        <div className="flex items-center justify-between">
          <span className="text-[13px] text-ink-secondary tabular-nums">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
