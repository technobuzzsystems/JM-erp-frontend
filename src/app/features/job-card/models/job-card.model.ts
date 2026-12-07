export type GasType = 'Oxygen' | 'Nitrogen' | 'Air';

export type JobCardAttachmentType =
  | 'DXF'
  | 'DWG'
  | 'NCE'
  | 'NCEX'
  | 'PRODUCTION_REPORT'
  | 'CUSTOMER_DRAWING'
  | 'CUSTOMER_PO'
  | 'PART_QUANTITY_PDF'
  | 'BENDING_DRAWING';

export interface JobCardProcess {
  id?: number;
  particular: string;
  required_qty: number;
  actual_qty?: number;
  remark?: string;
}

export interface JobCardAttachment {
  id: number;
  attachment_type: JobCardAttachmentType;
  filename: string;
  file_path: string;
  file_size?: number;
  created_at?: string;
}

export interface JobCardDetail {
  id: number;
  job_number: string;
  job_date?: string;
  is_locked?: boolean;
  customer_id: number;
  customer?: {
    id: number;
    name: string;
    company_name: string;
    mobile: string;
    email?: string;
    address?: string;
  };
  customer_email?: string;
  customer_mobile?: string;
  customer_address?: string;
  drawing_id?: number | null;
  drawing?: { id: number; filename: string; drawing_code?: string; file_path?: string; file_type?: string } | null;
  programmer_name?: string;
  programmerUser?: { id: number; full_name?: string; username?: string } | null;
  assigned_by?: number | null;
  assignedByUser?: { id: number; full_name?: string; username?: string } | null;
  auto_card_drawing: boolean;
  with_material: boolean;
  with_po: boolean;
  material_name: string;
  sub_material_name?: string | null;
  sub_material_id?: number | null;
  sub_categories?: { id: number; name: string }[];
  sub_category_ids?: number[];
  thickness_mm: number;
  gas_type: GasType;
  machine_type?: 'Laser' | 'Waterjet';
  machine_no?: number | null;
  machine?: { id: number; name: string; capacity?: string } | null;
  machine_label?: string | null;
  machine_operator?: string;
  machine_operator_id?: number | null;
  machineOperatorUser?: { id: number; full_name?: string; username?: string } | null;
  dispatch_user_id?: number | null;
  dispatch_user?: string | null;
  dispatchUser?: { id: number; full_name?: string; username?: string } | null;
  dispatchAssignedByUser?: { id: number; full_name?: string; username?: string } | null;
  bending_required: boolean;
  bending_drawing_attached: boolean;
  bending_operator?: string;
  bending_operator_id?: number | null;
  bendingOperatorUser?: { id: number; full_name?: string; username?: string } | null;
  bending_machine_no?: number | null;
  bendingMachine?: { id: number; name: string; capacity?: string } | null;
  bending_machine_label?: string | null;
  cutting_repetition_cycles?: number | null;
  cutting_completed_cycles?: number | null;
  base_job_qty?: number | null;
  expected_total_qty?: number | null;
  job_qty?: number | null;
  bending_strokes?: number | null;
  actual_parts_bent?: number | null;
  actual_bends_per_part?: number | null;
  bending_qc_deviation_reason?: string | null;
  bending_qc_actual_strokes?: number | null;
  bending_qc_stroke_deviation_reason?: string | null;
  bending_qc_quality_check_at?: string | null;
  bending_qc_quality_check_by?: number | null;
  bendingQualityCheckInspector?: { id: number; full_name?: string; username?: string } | null;
  charge_qty?: number | null;
  unit_price?: number | null;
  charges_amount?: number | null;
  po_job_card_count?: number | null;
  po_total_qty?: number | null;
  po_total_amount?: number | null;
  charges_marked_at?: string | null;
  charges_marked_by?: number | null;
  chargesMarkedByUser?: { id: number; full_name?: string; username?: string } | null;
  part_length_mm?: number | null;
  part_width_mm?: number | null;
  material_weight_kg?: number | null;
  material_cost?: number | null;
  cutting_cost?: number | null;
  punch_cost?: number | null;
  bending_cost?: number | null;
  total_job_cost?: number | null;
  cost_calculated_at?: string | null;
  productionReport?: {
    cut_length_m?: number | null;
    punch_num?: number | null;
    sheet_size?: string | null;
    cutting_size?: string | null;
    thickness?: string | number | null;
    num_of_sheets?: number | null;
  } | null;
  cutting_qc_actual_qty?: number | null;
  cutting_qc_qty_deviation_reason?: string | null;
  cutting_qc_quality_check_at?: string | null;
  cutting_qc_quality_check_by?: number | null;
  cutting_qc_material_name?: string | null;
  cutting_qc_thickness_mm?: number | null;
  is_qc_blocked?: boolean;
  qc_block_reason?: string | null;
  qc_block_stage?: string | null;
  qc_blocked_at?: string | null;
  qc_blocked_by?: number | null;
  qc_unblocked_at?: string | null;
  qc_unblocked_by?: number | null;
  qc_rework?: {
    id: number;
    stage: string;
    material_source: 'Scrap' | 'Fresh Sheet';
    rework_qty: number;
    reason?: string | null;
    status: string;
    requires_fresh_sheet?: boolean;
    requires_scrap?: boolean;
  } | null;
  qualityCheckInspector?: { id: number; full_name?: string; username?: string } | null;
  fabrication_required: boolean;
  fabrication_qty?: number | null;
  powder_coating_required: boolean;
  powder_coating_qty?: number | null;
  customer_challan_no?: string;
  customer_po_no?: string;
  our_bill_challan?: string;
  challan_number?: string | null;
  billing_date?: string;
  billing_status?: string;
  tax_invoice_id?: number | null;
  taxInvoice?: { id: number; invoice_number: string; invoice_type?: string; total_amount?: number; status?: string } | null;
  invoice_number?: string;
  invoice_date?: string;
  bill_number?: string;
  bill_date?: string;
  date_of_dispatch?: string;
  status: string;
  programmer_user_id?: number | null;
  ready_for_cutting?: boolean;
  designer_released_at?: string | null;
  processes?: JobCardProcess[];
  attachments?: JobCardAttachment[];
}

export interface JobCardFormPayload {
  customer_id: number | '';
  customer_email?: string;
  customer_mobile?: string;
  customer_address?: string;
  drawing_id?: number | null;
  job_date: string;
  programmer_name: string;
  programmer_user_id: number | '';
  auto_card_drawing: boolean;
  with_material: boolean;
  with_po: boolean;
  material_name: string;
  sub_material_name?: string | null;
  sub_material_id?: number | null;
  sub_category_ids: number[];
  thickness_mm: number | null;
  gas_type: GasType;
  bending_required: boolean;
  bending_drawing_attached: boolean;
  job_qty_req: number | null;
  cutting_repetition_cycles: number | null;
  bending_stroke_req: number | null;
  fabrication_required: boolean;
  fabrication_qty: number | null;
  powder_coating_required: boolean;
  powder_coating_qty: number | null;
  machine_type?: 'Laser' | 'Waterjet';
  machine_no: number | null;
  machine_operator_id: number | null;
  bending_operator_id: number | null;
  customer_challan_no: string;
  customer_po_no: string;
  billing_date: string;
  po_job_card_count?: number | null;
  po_total_qty?: number | null;
  po_total_amount?: number | null;
  charge_qty?: number | null;
  charges_amount?: number | null;
  unit_price?: number | null;
}

export const GAS_TYPES: GasType[] = ['Oxygen', 'Nitrogen', 'Air'];

export const CUTTING_RELEASE_ATTACHMENT_TYPES: JobCardAttachmentType[] = ['NCE', 'NCEX'];

export const PRODUCTION_REPORT_ATTACHMENT_TYPES: JobCardAttachmentType[] = ['PRODUCTION_REPORT'];

export function hasCuttingProgramFiles(
  attachments: Array<{ attachment_type?: string }> = [],
): boolean {
  return attachments.some((attachment) =>
    CUTTING_RELEASE_ATTACHMENT_TYPES.includes(attachment.attachment_type as JobCardAttachmentType),
  );
}

export function hasProductionReport(
  attachments: Array<{ attachment_type?: string }> = [],
): boolean {
  return attachments.some((attachment) => {
    const type = String(attachment.attachment_type || '').toUpperCase();
    return type === 'PRODUCTION_REPORT' || type === 'NESTING_REPORT';
  });
}

export function meetsCuttingReleaseRequirements(
  attachments: Array<{ attachment_type?: string }> = [],
): boolean {
  return hasCuttingProgramFiles(attachments);
}

export const ATTACHMENT_TYPE_EXTENSIONS: Record<JobCardAttachmentType, string[]> = {
  DXF: ['.dxf'],
  DWG: ['.dwg'],
  NCE: ['.nce'],
  NCEX: ['.ncex'],
  PRODUCTION_REPORT: ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif'],
  CUSTOMER_DRAWING: ['.pdf', '.dxf', '.dwg', '.png', '.jpg', '.jpeg'],
  CUSTOMER_PO: ['.pdf'],
  PART_QUANTITY_PDF: ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif'],
  BENDING_DRAWING: ['.pdf', '.dxf', '.dwg', '.png', '.jpg', '.jpeg'],
};

export const AUTOCAD_DRAWING_EXTENSIONS = ['.dxf', '.dwg', '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.nce', '.ncex'];

export function getFileExtension(filename: string): string {
  if (!filename) return '';
  const lastDot = filename.lastIndexOf('.');
  return lastDot === -1 ? '' : filename.substring(lastDot).toLowerCase();
}

export function getAllowedExtensions(type: JobCardAttachmentType): string[] {
  return ATTACHMENT_TYPE_EXTENSIONS[type] || [];
}

export function formatAllowedExtensions(type: JobCardAttachmentType): string {
  return getAllowedExtensions(type).join(', ');
}

export function isFileAllowedForAttachmentType(type: JobCardAttachmentType, filename: string): boolean {
  return getAllowedExtensions(type).includes(getFileExtension(filename));
}

export function isFileAllowedForExtensions(filename: string, extensions: string[]): boolean {
  return extensions.includes(getFileExtension(filename));
}

export const ATTACHMENT_TYPE_OPTIONS: { value: JobCardAttachmentType; label: string; accept: string }[] = [
  { value: 'DXF', label: 'DXF File', accept: '' },
  { value: 'DWG', label: 'DWG File', accept: '' },
  { value: 'NCE', label: 'NCE File', accept: '' },
  { value: 'NCEX', label: 'NCEX File', accept: '' },
  { value: 'PRODUCTION_REPORT', label: 'Production Report', accept: '.pdf,.png,.jpg,.jpeg,.webp,.gif,application/pdf,image/*' },
  { value: 'CUSTOMER_DRAWING', label: 'Customer Drawing', accept: '.pdf,.png,.jpg,.jpeg,application/pdf,image/*' },
  { value: 'CUSTOMER_PO', label: 'Customer PO (PDF)', accept: '.pdf,application/pdf' },
  { value: 'PART_QUANTITY_PDF', label: 'Attach Part Quantity PDF', accept: '.pdf,.png,.jpg,.jpeg,.webp,.gif,application/pdf,image/*' },
  { value: 'BENDING_DRAWING', label: 'Bending (Drawing)', accept: '.pdf,.png,.jpg,.jpeg,application/pdf,image/*' },
];

export function getAttachmentTypeLabel(type: string): string {
  const normalized = type === 'NESTING_REPORT' ? 'PRODUCTION_REPORT' : type;
  return ATTACHMENT_TYPE_OPTIONS.find((opt) => opt.value === normalized)?.label || type;
}

export function createEmptyJobCardPayload(): JobCardFormPayload {
  return {
    customer_id: '',
    customer_email: '',
    customer_mobile: '',
    customer_address: '',
    drawing_id: null,
    job_date: new Date().toISOString().slice(0, 10),
    programmer_name: '',
    programmer_user_id: '',
    auto_card_drawing: false,
    with_material: false,
    with_po: false,
    material_name: '',
    sub_material_name: null,
    sub_material_id: null,
    sub_category_ids: [],
    thickness_mm: 1.5,
    gas_type: 'Nitrogen',
    bending_required: false,
    bending_drawing_attached: false,
    job_qty_req: null,
    cutting_repetition_cycles: 1,
    bending_stroke_req: 0,
    fabrication_required: false,
    fabrication_qty: null,
    powder_coating_required: false,
    powder_coating_qty: null,
    machine_no: null,
    machine_operator_id: null,
    bending_operator_id: null,
    customer_challan_no: '',
    customer_po_no: '',
    billing_date: '',
    po_job_card_count: null,
    po_total_qty: null,
    po_total_amount: null,
    charge_qty: null,
    charges_amount: null,
    unit_price: null,
  };
}

export function jobCardToFormPayload(job: JobCardDetail): JobCardFormPayload {
  const processes = job.processes || [];
  const getQty = (particular: string) =>
    processes.find((p) => p.particular === particular)?.required_qty ?? 0;

  return {
    customer_id: job.customer_id,
    customer_email: job.customer_email || job.customer?.email || '',
    customer_mobile: job.customer_mobile || job.customer?.mobile || '',
    customer_address: job.customer_address || job.customer?.address || '',
    drawing_id: job.drawing_id ?? null,
    job_date: job.job_date || new Date().toISOString().slice(0, 10),
    programmer_name: job.programmer_name || '',
    programmer_user_id: job.programmer_user_id ?? '',
    auto_card_drawing: job.auto_card_drawing,
    with_material: job.with_material,
    with_po: job.with_po ?? Boolean(job.customer_po_no || job.billing_date),
    material_name: job.material_name,
    sub_material_name: job.sub_material_name ?? null,
    sub_material_id: job.sub_material_id ?? null,
    sub_category_ids: Array.isArray(job.sub_category_ids) && job.sub_category_ids.length
      ? [...job.sub_category_ids]
      : Array.isArray(job.sub_categories) && job.sub_categories.length
        ? job.sub_categories.map((sub) => Number(sub.id)).filter((id) => Number.isFinite(id) && id > 0)
        : (job.sub_material_id ? [job.sub_material_id] : []),
    thickness_mm: Number(job.thickness_mm),
    gas_type: job.gas_type,
    bending_required: job.bending_required,
    bending_drawing_attached: job.bending_drawing_attached,
    job_qty_req: (() => {
      const qty = getQty('Job Qty');
      return qty > 0 ? qty : null;
    })(),
    cutting_repetition_cycles: Math.max(1, Number(job.cutting_repetition_cycles) || 1),
    bending_stroke_req: getQty('Bending Stroke'),
    fabrication_required: job.fabrication_required ?? false,
    fabrication_qty: job.fabrication_qty ?? null,
    powder_coating_required: job.powder_coating_required ?? false,
    powder_coating_qty: job.powder_coating_qty ?? null,
    machine_type: job.machine_type === 'Waterjet' ? 'Waterjet' : 'Laser',
    machine_no: job.machine_no ?? null,
    machine_operator_id: job.machine_operator_id ?? null,
    bending_operator_id: job.bending_operator_id ?? null,
    customer_challan_no: job.customer_challan_no || '',
    customer_po_no: job.customer_po_no || '',
    billing_date: job.billing_date || '',
    po_job_card_count: job.po_job_card_count != null ? Number(job.po_job_card_count) : null,
    po_total_qty: job.po_total_qty != null ? Number(job.po_total_qty) : null,
    po_total_amount: job.po_total_amount != null ? Number(job.po_total_amount) : null,
    charge_qty: job.charge_qty != null ? Number(job.charge_qty) : null,
    charges_amount: job.charges_amount != null ? Number(job.charges_amount) : null,
    unit_price: job.unit_price != null ? Number(job.unit_price) : null,
  };
}

export function formPayloadToApi(payload: JobCardFormPayload) {
  const customerId = payload.customer_id === '' ? null : Number(payload.customer_id);
  return {
    customer_id: customerId,
    customer_email: payload.customer_email || null,
    customer_mobile: toApiMobile(payload.customer_mobile),
    customer_address: payload.customer_address || null,
    drawing_id: payload.drawing_id,
    job_date: payload.job_date,
    programmer_name: payload.programmer_name,
    programmer_user_id: payload.programmer_user_id === '' ? null : Number(payload.programmer_user_id),
    auto_card_drawing: payload.auto_card_drawing,
    with_material: payload.with_material,
    material_name: payload.material_name,
    sub_category_ids: payload.sub_category_ids ?? [],
    thickness_mm: payload.thickness_mm,
    gas_type: payload.gas_type,
    bending_required: payload.bending_required,
    bending_drawing_attached: payload.bending_required ? payload.bending_drawing_attached : false,
    job_qty_req: payload.job_qty_req ?? 0,
    cutting_repetition_cycles: Math.max(1, Number(payload.cutting_repetition_cycles) || 1),
    bending_stroke_req: payload.bending_required ? (payload.bending_stroke_req ?? 0) : 0,
    fabrication_required: payload.fabrication_required,
    fabrication_qty: payload.fabrication_required ? (payload.fabrication_qty ?? null) : null,
    powder_coating_required: payload.powder_coating_required,
    powder_coating_qty: payload.powder_coating_required ? (payload.powder_coating_qty ?? null) : null,
    machine_no: payload.machine_no,
    machine_operator_id: payload.machine_operator_id,
    bending_operator_id: payload.bending_required ? payload.bending_operator_id : null,
    customer_challan_no: payload.customer_challan_no,
    with_po: payload.with_po,
    customer_po_no: payload.with_po ? payload.customer_po_no : null,
    billing_date: payload.with_po ? (payload.billing_date || null) : null,
    po_job_card_count: payload.with_po ? (payload.po_job_card_count ?? null) : null,
    po_total_qty: payload.with_po ? (payload.po_total_qty ?? null) : null,
    po_total_amount: payload.with_po ? (payload.po_total_amount ?? null) : null,
    charge_qty: payload.with_po ? (payload.charge_qty ?? null) : null,
    charges_amount: payload.with_po ? (payload.charges_amount ?? null) : null,
    unit_price: payload.with_po
      ? (
        payload.unit_price
        ?? (
          payload.charges_amount != null
          && payload.charge_qty != null
          && Number(payload.charge_qty) > 0
            ? Math.round((Number(payload.charges_amount) / Number(payload.charge_qty)) * 100) / 100
            : null
        )
      )
      : null,
  };
}

function toApiMobile(value?: string | null): string | null {
  if (value == null || !String(value).trim()) return null;
  let digits = String(value).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits || null;
}

export function jobHasPurchaseOrder(job: {
  with_po?: boolean | null;
  customer_po_no?: string | null;
} | null | undefined): boolean {
  if (!job) return false;
  return Boolean(job.with_po) || Boolean(String(job.customer_po_no || '').trim());
}

export function jobCardDisplayStatus(job?: {
  status?: string | null;
  is_qc_blocked?: boolean;
  is_paused?: boolean;
  qc_rework?: unknown;
} | null): string {
  if (!job) return '';
  if (job.is_qc_blocked) return 'QC Blocked';
  if (job.qc_rework) return 'QC Rework';
  if (job.is_paused) return 'Paused';
  return job.status || '';
}

/** Timestamp when the job entered its current displayed status. */
export function jobCardStatusAt(job?: {
  status?: string | null;
  is_qc_blocked?: boolean;
  is_paused?: boolean;
  qc_rework?: unknown;
  created_at?: string | null;
  updated_at?: string | null;
  job_date?: string | null;
  designer_released_at?: string | null;
  cutting_started_at?: string | null;
  cutting_completed_at?: string | null;
  cutting_qc_quality_check_at?: string | null;
  cutting_qc_passed_at?: string | null;
  cutting_qc_rejected_at?: string | null;
  bending_started_at?: string | null;
  bending_completed_at?: string | null;
  bending_qc_quality_check_at?: string | null;
  bending_qc_passed_at?: string | null;
  bending_qc_rejected_at?: string | null;
  charges_marked_at?: string | null;
  cost_calculated_at?: string | null;
  dispatch_assigned_at?: string | null;
  dispatched_at?: string | null;
  qc_blocked_at?: string | null;
} | null): string | null {
  if (!job) return null;
  if (job.is_qc_blocked) return job.qc_blocked_at || job.updated_at || null;
  if (job.qc_rework) {
    return job.cutting_qc_rejected_at || job.bending_qc_rejected_at || job.updated_at || null;
  }
  if (job.is_paused) return job.updated_at || null;

  switch (job.status) {
    case 'Pending':
      return job.created_at || job.job_date || null;
    case 'Cutting':
      return job.cutting_started_at || job.designer_released_at || job.updated_at || null;
    case 'Cutting QC':
      return job.cutting_completed_at || job.cutting_qc_quality_check_at || job.updated_at || null;
    case 'Bending':
      return job.bending_started_at || job.updated_at || null;
    case 'Bending QC':
      return job.bending_completed_at || job.bending_qc_quality_check_at || job.updated_at || null;
    case 'Charges':
      return job.charges_marked_at
        || job.bending_qc_passed_at
        || job.cutting_qc_passed_at
        || job.cost_calculated_at
        || job.updated_at
        || null;
    case 'Invoicing':
      return job.charges_marked_at || job.updated_at || null;
    case 'Dispatch':
      return job.dispatch_assigned_at || job.dispatched_at || job.updated_at || null;
    case 'Completed':
      return job.dispatched_at || job.updated_at || null;
    case 'Cancelled':
      return job.updated_at || null;
    default:
      return job.updated_at || job.created_at || null;
  }
}

export type QcStepState = 'pending' | 'done' | 'rejected';

function jobQtyProcess(job: any): { required_qty?: number | null; actual_qty?: number | null } | undefined {
  return (job?.processes || []).find((item: { particular?: string }) => item.particular === 'Job Qty');
}

export function jobExpectedTotalQty(job: any): number {
  const cycles = Math.max(1, Number(job?.cutting_repetition_cycles) || 1);
  const fromProcess = (Number(jobQtyProcess(job)?.required_qty) || 0) * cycles;
  const expected = job?.expected_total_qty != null ? Number(job.expected_total_qty) || 0 : 0;
  const listed = job?.job_qty != null ? Number(job.job_qty) || 0 : 0;
  return Math.max(fromProcess, expected, listed);
}

function jobRequiredQty(job: any): number {
  return jobExpectedTotalQty(job);
}

function cuttingQcInspectedQty(job: any): number | null {
  if (job?.cutting_qc_actual_qty != null && job.cutting_qc_actual_qty !== '') {
    return Number(job.cutting_qc_actual_qty);
  }
  const processActual = jobQtyProcess(job)?.actual_qty;
  if (processActual == null) return null;
  return Number(processActual);
}

export function cuttingQcRemainingQty(job: any): number {
  if (!job) return 0;
  const reworkQty = Number(job?.qc_rework?.rework_qty) || 0;
  if (reworkQty > 0) return reworkQty;
  const qty = jobRequiredQty(job);
  const actual = cuttingQcInspectedQty(job);
  if (actual == null || qty <= 0) return 0;
  return Math.max(qty - actual, 0);
}

export function hasOpenRemainingCuttingQc(job: any): boolean {
  if (!job) return false;
  const blocked = Boolean(job.is_qc_blocked) && (!job.qc_block_stage || job.qc_block_stage === 'Cutting QC');
  if (blocked) return false;
  if (job.qc_rework) return true;
  if (job.cutting_qc_status === 'rejected') return true;
  return cuttingQcRemainingQty(job) > 0;
}

function jobStrokesRequired(job: any): number {
  if (!job) return 0;
  if (job.bending_strokes != null) return Number(job.bending_strokes) || 0;
  const process = (job.processes || []).find((item: { particular?: string }) => item.particular === 'Bending Stroke');
  return Number(process?.required_qty) || 0;
}

export function bendingQcRemainingStrokes(job: any): number {
  if (!job) return 0;
  const reworkQty = Number(job?.qc_rework?.rework_qty) || 0;
  if (job?.qc_rework?.stage === 'Bending' && reworkQty > 0) return reworkQty;
  const required = jobStrokesRequired(job);
  const actual = job.bending_qc_actual_strokes == null ? null : Number(job.bending_qc_actual_strokes);
  if (actual == null || required <= 0) return 0;
  return Math.max(required - actual, 0);
}

export function hasOpenRemainingBendingQc(job: any): boolean {
  if (!job) return false;
  const blocked = Boolean(job.is_qc_blocked) && (!job.qc_block_stage || job.qc_block_stage === 'Bending QC');
  if (blocked) return false;
  if (job.qc_rework?.stage === 'Bending') return true;
  return Boolean(job.bending_qc_quality_check_at) && bendingQcRemainingStrokes(job) > 0;
}

export function needsNewCuttingQualityReport(job: any): boolean {
  if (!job?.cutting_qc_quality_check_at) return false;
  if (hasOpenRemainingCuttingQc(job) || job.qc_rework) return true;
  const qty = jobRequiredQty(job);
  const actual = cuttingQcInspectedQty(job);
  if (actual != null && qty > 0 && actual < qty) return true;
  if (actual != null && qty > 0 && actual >= qty) return false;
  return true;
}

export function isCuttingQcReportPending(job: any): boolean {
  return hasOpenRemainingCuttingQc(job) || needsNewCuttingQualityReport(job);
}

export function qcReportState(job: any, kind: 'cutting' | 'bending' = 'cutting'): QcStepState {
  if (!job) return 'pending';
  const stage = kind === 'cutting' ? 'Cutting QC' : 'Bending QC';
  const status = kind === 'cutting' ? job.cutting_qc_status : job.bending_qc_status;
  const checkedAt = kind === 'cutting' ? job.cutting_qc_quality_check_at : job.bending_qc_quality_check_at;
  const blocked = Boolean(job.is_qc_blocked) && (!job.qc_block_stage || job.qc_block_stage === stage);

  if (blocked || status === 'rejected') return 'rejected';

  if (kind === 'cutting') {
    if (needsNewCuttingQualityReport(job) || hasOpenRemainingCuttingQc(job)) return 'pending';
    if (status === 'passed') return 'done';
    const qty = jobRequiredQty(job);
    const actual = cuttingQcInspectedQty(job);
    if (checkedAt && actual != null && qty > 0 && actual >= qty) return 'done';
    return 'pending';
  }

  if (job.qc_rework?.stage === 'Bending' || hasOpenRemainingBendingQc(job)) return 'pending';
  if (status === 'passed') return 'done';
  if (checkedAt && status !== 'rejected' && bendingQcRemainingStrokes(job) <= 0) return 'done';
  return 'pending';
}

export function qcInspectionState(
  job: any,
  kind: 'cutting' | 'bending' = 'cutting',
  inspection?: { status?: string } | null,
): QcStepState {
  if (!job) return 'pending';
  const stage = kind === 'cutting' ? 'Cutting QC' : 'Bending QC';
  const status = kind === 'cutting' ? job.cutting_qc_status : job.bending_qc_status;
  const blocked = Boolean(job.is_qc_blocked) && (!job.qc_block_stage || job.qc_block_stage === stage);

  if (blocked || status === 'rejected') return 'rejected';
  if (job.qc_rework) return 'pending';
  if (inspection?.status === 'Passed') return 'done';
  if (inspection?.status === 'Rejected') return 'rejected';
  return 'pending';
}

export function resolveInvoiceQuantity(job: {
  charge_qty?: number | null;
  job_qty?: number | null;
  processes?: JobCardProcess[] | null;
} | null | undefined): number | null {
  if (!job) return null;
  const processQty = (job.processes || []).find((process) => process.particular === 'Job Qty')?.required_qty;
  for (const value of [job.charge_qty, job.job_qty, processQty]) {
    const qty = value == null ? NaN : Number(value);
    if (Number.isFinite(qty) && qty > 0) return qty;
  }
  return null;
}

/** Invoice subtotal. PO jobs use qty × unit price only — manufacturing cost is not billed. */
export function resolveInvoiceSubtotal(job: {
  total_job_cost?: number | null;
  charges_amount?: number | null;
  thickness_mm?: number | null;
  with_po?: boolean | null;
  customer_po_no?: string | null;
  charge_qty?: number | null;
  unit_price?: number | null;
}): number {
  if (jobHasPurchaseOrder(job)) {
    const chargesAmount = job.charges_amount != null ? Number(job.charges_amount) : NaN;
    if (Number.isFinite(chargesAmount) && chargesAmount > 0) {
      return Math.round(chargesAmount * 100) / 100;
    }
    const qty = job.charge_qty != null ? Number(job.charge_qty) : NaN;
    const unitPrice = job.unit_price != null ? Number(job.unit_price) : NaN;
    if (Number.isFinite(qty) && qty > 0 && Number.isFinite(unitPrice) && unitPrice > 0) {
      return Math.round(qty * unitPrice * 100) / 100;
    }
    return 0;
  }

  const totalJobCost = job.total_job_cost != null ? Number(job.total_job_cost) : NaN;
  if (Number.isFinite(totalJobCost) && totalJobCost > 0) {
    return Math.round(totalJobCost * 100) / 100;
  }

  const chargesAmount = job.charges_amount != null ? Number(job.charges_amount) : NaN;
  if (Number.isFinite(chargesAmount) && chargesAmount > 0) {
    return Math.round(chargesAmount * 100) / 100;
  }

  return Math.round(Number(job.thickness_mm || 0) * 1200);
}

function padDatePart(value: number): string {
  return String(value).padStart(2, '0');
}

export function currentMonthDateRange(): { from: string; to: string } {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return {
    from: `${from.getFullYear()}-${padDatePart(from.getMonth() + 1)}-${padDatePart(from.getDate())}`,
    to: `${to.getFullYear()}-${padDatePart(to.getMonth() + 1)}-${padDatePart(to.getDate())}`,
  };
}

export function isCurrentMonthDateRange(from?: string | null, to?: string | null): boolean {
  const current = currentMonthDateRange();
  return from === current.from && to === current.to;
}

export type MachineLabelJob = {
  machine_label?: string | null;
  machine?: { name?: string; capacity?: string | null } | null;
  machine_no?: number | null;
};

export type OperatorLabelJob = {
  machineOperatorUser?: { full_name?: string; username?: string } | null;
  machine_operator?: string | null;
};

export type BendingMachineLabelJob = {
  bending_machine_label?: string | null;
  bendingMachine?: { name?: string; capacity?: string | null } | null;
  bending_machine_no?: number | null;
};

export type BendingOperatorLabelJob = {
  bendingOperatorUser?: { full_name?: string; username?: string } | null;
  bending_operator?: string | null;
};

function namedMachineLabel(
  label?: string | null,
  machine?: { name?: string; capacity?: string | null } | null,
): string | null {
  if (label && !/^M\/C No\.?\s/i.test(label) && !/^Bending M\/C\s/i.test(label)) {
    return label;
  }
  if (machine?.name) {
    return machine.capacity ? `${machine.name} (${machine.capacity})` : machine.name;
  }
  return label || null;
}

export function machineDisplayName(job: MachineLabelJob | null | undefined): string {
  if (!job) return 'Unassigned';
  const named = namedMachineLabel(job.machine_label, job.machine);
  if (named) return named;
  return job.machine_no ? `M/C No. ${job.machine_no}` : 'Unassigned';
}

export function cuttingOperatorName(job: OperatorLabelJob | null | undefined): string {
  if (!job) return 'Unassigned';
  return job.machineOperatorUser?.full_name
    || job.machineOperatorUser?.username
    || job.machine_operator
    || 'Unassigned';
}

export function bendingMachineDisplayName(job: BendingMachineLabelJob | null | undefined): string {
  if (!job) return 'Unassigned';
  const named = namedMachineLabel(job.bending_machine_label, job.bendingMachine);
  if (named) return named;
  return job.bending_machine_no ? `Bending M/C ${job.bending_machine_no}` : 'Unassigned';
}

export function bendingOperatorName(job: BendingOperatorLabelJob | null | undefined): string {
  if (!job) return 'Unassigned';
  return job.bendingOperatorUser?.full_name
    || job.bendingOperatorUser?.username
    || job.bending_operator
    || 'Unassigned';
}
