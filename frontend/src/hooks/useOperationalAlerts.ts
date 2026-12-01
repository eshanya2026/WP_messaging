import { useState, useEffect, useCallback } from 'react';

export interface OperationalAlert {
  id: string;
  title: string;
  description: string;
  timeLabel: string;
  severity: 'info' | 'danger' | 'warning';
  route: string;
}

const READ_STORAGE_KEY = 'aph_read_operational_alerts';

function loadReadIds(): Set<string> {
  try {
    const raw = localStorage.getItem(READ_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function saveReadIds(ids: Set<string>): void {
  try {
    localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(Array.from(ids).slice(-50)));
  } catch {
    // ignore storage errors
  }
}

function formatRelativeTime(dateInput?: string): string {
  if (!dateInput) return 'Recently';
  const normalized = dateInput.includes('T') ? dateInput : dateInput.replace(' ', 'T');
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return dateInput;

  const diffMs = Date.now() - parsed.getTime();
  if (diffMs < 60_000) return 'Just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  return parsed.toLocaleDateString();
}

export function useOperationalAlerts() {
  const [alerts, setAlerts] = useState<OperationalAlert[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(loadReadIds);
  const [isLoading, setIsLoading] = useState(false);

  const fetchAlerts = useCallback(async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('token') || '';
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

      const [campaignsRes, deliveryRes, modeRes] = await Promise.all([
        fetch('/api/campaigns', { headers }).catch(() => null),
        fetch('/api/reports/delivery', { headers }).catch(() => null),
        fetch('/api/system/mode', { headers }).catch(() => null),
      ]);

      const nextAlerts: OperationalAlert[] = [];

      if (campaignsRes && campaignsRes.ok) {
        const cmpJson = await campaignsRes.json();
        const campaigns: any[] = Array.isArray(cmpJson?.data) ? cmpJson.data : [];
        for (const c of campaigns.slice(0, 3)) {
          const total = c.submittedCount || c.selectedRecipientsCount || 0;
          const delivered = c.deliveredCount || 0;
          const status = c.status || 'Sent';
          nextAlerts.push({
            id: `cmp-${c.campaignId || c.id}-${status}-${delivered}`,
            title: `${c.title || c.campaignId || 'Campaign'} (${status})`,
            description:
              total > 0
                ? `${c.campaignId || 'Broadcast'}: ${delivered}/${total} delivered.`
                : `${c.campaignId || 'Broadcast'} registered in campaign log.`,
            timeLabel: formatRelativeTime(c.createdAt),
            severity: 'info',
            route: '/campaigns/history',
          });
        }
      }

      if (deliveryRes && deliveryRes.ok) {
        const delJson = await deliveryRes.json();
        const summary = delJson?.summary;
        if (summary && typeof summary.failed === 'number' && summary.failed > 0) {
          nextAlerts.push({
            id: `failed-${summary.failed}-${summary.total || 0}`,
            title: `${summary.failed} Failed Messages Detected`,
            description: `${summary.delivered || 0} of ${summary.total || 0} tracked messages delivered (${summary.deliveryRate ?? 0}%). Review & retry failed recipients.`,
            timeLabel: 'Live telemetry',
            severity: 'danger',
            route: '/reports/delivery',
          });
        }
      }

      if (modeRes && modeRes.ok) {
        const modeJson = await modeRes.json();
        if (modeJson?.isTestMode) {
          nextAlerts.push({
            id: 'system-test-mode-on',
            title: 'Test Mode Active',
            description: 'Bulk broadcasts are safely diverted to the authorized test handset.',
            timeLabel: 'System mode',
            severity: 'warning',
            route: '/campaigns/create',
          });
        }
      }

      setAlerts(nextAlerts);
    } catch {
      // Keep existing alerts on transient network error
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAlerts();
    const timer = setInterval(fetchAlerts, 30_000);
    return () => clearInterval(timer);
  }, [fetchAlerts]);

  const markAsRead = useCallback((id: string) => {
    setReadIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      saveReadIds(next);
      return next;
    });
  }, []);

  const markAllRead = useCallback(() => {
    setReadIds((prev) => {
      const next = new Set(prev);
      alerts.forEach((a) => next.add(a.id));
      saveReadIds(next);
      return next;
    });
  }, [alerts]);

  const unreadCount = alerts.filter((a) => !readIds.has(a.id)).length;

  return {
    alerts,
    unreadCount,
    readIds,
    isLoading,
    refresh: fetchAlerts,
    markAsRead,
    markAllRead,
  };
}

