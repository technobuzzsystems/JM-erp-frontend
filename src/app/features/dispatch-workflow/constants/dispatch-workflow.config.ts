export type DispatchTab = 'ready_for_dispatch' | 'ready_to_dispatch' | 'dispatched';

export interface DispatchTabConfig {
  key: DispatchTab;
  label: string;
  assignLabel?: string;
  subtitle: string;
  assignSubtitle?: string;
  badgeClass: string;
  emptyMessage: string;
}

export const DISPATCH_TAB_ROUTES: Record<DispatchTab, string> = {
  ready_for_dispatch: '/production/dispatch/ready-for-dispatch',
  ready_to_dispatch: '/production/dispatch/ready-to-dispatch',
  dispatched: '/production/dispatch/dispatched',
};

export const DISPATCH_TABS: DispatchTabConfig[] = [
  {
    key: 'ready_for_dispatch',
    label: 'Ready for Dispatch',
    assignLabel: 'Assign Dispatch User',
    subtitle: 'Invoiced jobs assigned to you, waiting for delivery challan.',
    assignSubtitle: 'Assign invoiced jobs to a dispatch user.',
    badgeClass: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    emptyMessage: 'No invoiced jobs waiting for assignment or challan.',
  },
  {
    key: 'ready_to_dispatch',
    label: 'Ready to Dispatch',
    subtitle: 'Generate challan, print documents, and mark jobs as dispatched.',
    badgeClass: 'bg-teal-500/10 text-teal-400 border-teal-500/20',
    emptyMessage: 'No jobs with challan ready for final dispatch.',
  },
  {
    key: 'dispatched',
    label: 'Dispatched Jobs',
    subtitle: 'Completed jobs that have been dispatched to the customer.',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    emptyMessage: 'No dispatched jobs yet.',
  },
];

export const DISPATCH_PRODUCTION_MENU = [
  {
    label: 'Ready for Dispatch',
    assignLabel: 'Assign Dispatch User',
    path: '/production/dispatch/ready-for-dispatch',
    icon: '📋',
    dispatchTab: 'ready_for_dispatch' as DispatchTab,
    permission: ['production.dispatch.view', 'production.dispatch.assign'],
  },
  {
    label: 'Ready to Dispatch',
    path: '/production/dispatch/ready-to-dispatch',
    icon: '🚚',
    dispatchTab: 'ready_to_dispatch' as DispatchTab,
    permission: 'production.dispatch.view',
  },
  {
    label: 'Dispatched Jobs',
    path: '/production/dispatch/dispatched',
    icon: '✅',
    dispatchTab: 'dispatched' as DispatchTab,
    permission: 'production.dispatch.view',
  },
];

export function customerLabel(job: { customer?: { company_name?: string; name?: string } | null }): string {
  return job.customer?.company_name || job.customer?.name || 'N/A';
}

export function invoiceNumber(job: { taxInvoice?: { invoice_number?: string } | null }): string {
  return job.taxInvoice?.invoice_number || 'N/A';
}

export function invoiceDate(job: { taxInvoice?: { invoice_date?: string } | null; billing_date?: string | null }): string {
  const raw = job.taxInvoice?.invoice_date || job.billing_date;
  if (!raw) return 'N/A';
  return new Date(raw).toLocaleDateString('en-IN');
}

export function invoiceAmount(job: { taxInvoice?: { total_amount?: string | number } | null }): string {
  const amount = job.taxInvoice?.total_amount;
  if (amount === undefined || amount === null) return 'N/A';
  return `₹${Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function challanNumber(job: {
  challan_number?: string | null;
  our_bill_challan?: string | null;
  deliveryChallanInvoice?: { invoice_number?: string } | null;
}): string {
  return job.challan_number || job.deliveryChallanInvoice?.invoice_number || job.our_bill_challan || 'N/A';
}

export function dispatchStatusLabel(job: { dispatch_status_label?: string; dispatch_status?: string | null; status?: string }): string {
  if (job.status === 'Completed') return 'Dispatched';
  return job.dispatch_status_label || job.dispatch_status || job.status || 'N/A';
}

export function dispatchedDate(job: { dispatched_at?: string | null; date_of_dispatch?: string | null }): string {
  const raw = job.dispatched_at || job.date_of_dispatch;
  if (!raw) return 'N/A';
  return new Date(raw).toLocaleDateString('en-IN');
}
