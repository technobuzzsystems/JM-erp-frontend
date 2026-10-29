export type CuttingQcTab = 'pending' | 'passed' | 'rejected';

export interface CuttingQcTabConfig {
  key: CuttingQcTab;
  label: string;
  badgeClass: string;
  emptyMessage: string;
}

export const CUTTING_QC_REJECT_REASONS = [
  'Dimension Mismatch',
  'Burr Found',
  'Wrong Material',
  'Incorrect Quantity',
  'Surface Damage',
  'Poor Cutting Quality',
  'Drawing Mismatch',
  'Other',
] as const;

export const CUTTING_QC_TAB_ROUTES: Record<CuttingQcTab, string> = {
  pending: '/production/cutting-qc/pending',
  passed: '/production/cutting-qc/passed',
  rejected: '/production/cutting-qc/rejected',
};

export const CUTTING_QC_TABS: CuttingQcTabConfig[] = [
  {
    key: 'pending',
    label: 'Pending Inspection',
    badgeClass: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
    emptyMessage: 'No jobs waiting for cutting QC inspection.',
  },
  {
    key: 'passed',
    label: 'Passed QC',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    emptyMessage: 'No approved cutting QC jobs yet.',
  },
  {
    key: 'rejected',
    label: 'Rejected QC',
    badgeClass: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    emptyMessage: 'No rejected cutting QC jobs.',
  },
];

export const CUTTING_QC_PRODUCTION_MENU = [
  {
    label: 'Pending Inspection',
    path: '/production/cutting-qc/pending',
    icon: '🔍',
    qcTab: 'pending' as CuttingQcTab,
    permission: 'production.cutting_qc.view',
  },
  {
    label: 'Passed QC',
    path: '/production/cutting-qc/passed',
    icon: '✅',
    qcTab: 'passed' as CuttingQcTab,
    permission: 'production.cutting_qc.view',
  },
  {
    label: 'Rejected QC',
    path: '/production/cutting-qc/rejected',
    icon: '❌',
    qcTab: 'rejected' as CuttingQcTab,
    permission: 'production.cutting_qc.view',
  },
];

export function customerLabel(job: { customer?: { company_name?: string; name?: string } | null }): string {
  return job.customer?.company_name || job.customer?.name || 'N/A';
}

export function operatorLabel(job: { machineOperatorUser?: { full_name?: string; username?: string } | null; machine_operator?: string | null }): string {
  return job.machineOperatorUser?.full_name || job.machineOperatorUser?.username || job.machine_operator || 'Unassigned';
}

export function rejectReasonLabel(job: any): string {
  if (job.is_qc_blocked) {
    return job.qc_block_reason || job.cutting_qc_qty_deviation_reason || 'N/A';
  }
  if (!job.cutting_qc_reject_reason) return 'N/A';
  if (job.cutting_qc_reject_reason === 'Other' && job.cutting_qc_reject_note) {
    return job.cutting_qc_reject_note;
  }
  return job.cutting_qc_reject_reason;
}

export function passedStatusLabel(job: { status?: string; bending_required?: boolean }): string {
  if (job.status === 'Bending') return 'Passed → Bending';
  if (job.status === 'Charges') return 'Passed → Charges';
  if (job.status === 'Invoicing') return 'Passed → Invoicing';
  return 'Passed';
}
