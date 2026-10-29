export interface AlertNotificationLike {
  id: number | string;
  title?: string;
  message: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  timestamp?: string | null;
  link_type?: string | null;
  link_id?: number | null;
}

export interface AlertPresentation {
  icon: string;
  title: string;
  message: string;
}

const ALERT_META: Record<string, { icon: string; title: string }> = {
  DISPATCH_JOB: { icon: '🚚', title: 'Dispatch Job' },
  JOB_DISPATCHED: { icon: '🚚', title: 'Dispatch Job' },
  JOB_BLOCKED: { icon: '🛑', title: 'Job Blocked' },
  QC_FAILED: { icon: '❌', title: 'Job QC Failed' },
  QC_REJECTED: { icon: '❌', title: 'Job QC Failed' },
  LOW_INVENTORY: { icon: '⚠️', title: 'Low Inventory' },
  CUSTOMER_BLOCKED: { icon: '🚫', title: 'Customer Blocked' },
  CUSTOMER_ACTIVATED: { icon: '✅', title: 'Customer Activated' },
  JOB_ACTIVATED: { icon: '🔓', title: 'Job Activated' },
  CHARGES_ADDED: { icon: '💰', title: 'Charges Added' },
};

export function presentAlertNotification(
  notification: AlertNotificationLike,
  label?: (value: string) => string
): AlertPresentation {
  const meta = ALERT_META[String(notification.type || '')];
  return {
    icon: meta?.icon || '🔔',
    title: meta?.title || notification.title || 'Notification',
    message: maskStoredCustomerName(notification, label),
  };
}

function maskStoredCustomerName(
  notification: AlertNotificationLike,
  label?: (value: string) => string
): string {
  if (!label) {
    return notification.message;
  }
  const type = String(notification.type || '');
  const suffix = type === 'CUSTOMER_BLOCKED'
    ? ' is blocked'
    : type === 'CUSTOMER_ACTIVATED'
      ? ' is activated'
      : '';
  if (!suffix || !notification.message.endsWith(suffix)) {
    return notification.message;
  }
  const name = notification.message.slice(0, -suffix.length);
  return `${label(name)}${suffix}`;
}

export function relativeTimeLabel(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const diffMs = Date.now() - date.getTime();
  const minutes = Math.max(0, Math.floor(diffMs / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`;

  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;

  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
