import { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, EmptyState, LoadingSpinner, PageHeader } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';

interface NotificationItem {
  NotificationID: number;
  Message: string;
  Date: string;
  Status: 'Unread' | 'Read';
}

export function NotificationsPage() {
  const { refreshMe } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const d = await api<{ notifications: NotificationItem[] }>('/notifications');
    setNotifications(d.notifications);
  };

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const markRead = async (id: number) => {
    await api(`/notifications/${id}/read`, { method: 'PATCH' });
    await Promise.all([load(), refreshMe()]);
  };

  const markAllRead = async () => {
    await api('/notifications/read-all', { method: 'PATCH' });
    await Promise.all([load(), refreshMe()]);
  };

  if (loading) return <LoadingSpinner label="Loading notifications..." />;

  const unreadCount = notifications.filter((n) => n.Status === 'Unread').length;

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Stay updated on graded assignments, newly published lessons, quizzes, and enrollments."
        action={
          unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <CheckCheck className="h-4 w-4 text-indigo-600" />
              Mark all as read ({unreadCount})
            </button>
          )
        }
      />

      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="All caught up"
          description="You do not have any notifications right now."
        />
      ) : (
        <Card className="divide-y divide-slate-100 overflow-hidden">
          {notifications.map((n) => {
            const isUnread = n.Status === 'Unread';
            return (
              <div
                key={n.NotificationID}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 ${
                  isUnread ? 'bg-indigo-50/40' : 'bg-white'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                      isUnread ? 'bg-indigo-600' : 'bg-slate-200'
                    }`}
                  />
                  <div>
                    <p className={`text-sm ${isUnread ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>
                      {n.Message}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">{n.Date.slice(0, 16)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isUnread ? (
                    <button
                      type="button"
                      onClick={() => markRead(n.NotificationID)}
                      className="rounded-lg border border-indigo-200 bg-white px-3 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                    >
                      Mark Read
                    </button>
                  ) : (
                    <Badge variant="slate">Read</Badge>
                  )}
                </div>
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}
