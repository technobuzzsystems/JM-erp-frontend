import {
  Component,
  OnInit,
  inject,
  signal,
  computed,
  ChangeDetectionStrategy,
  HostListener,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatInputModule } from '@angular/material/input';
import { takeUntil, Subject, forkJoin, Observable } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { DialogService } from '../../../../core/services/dialog.service';
import { CustomerNamePipe } from '../../../../core/pipes/customer-name.pipe';
import { CustomerPrivacyService } from '../../../../core/services/customer-privacy.service';
import { extractListItems } from '../../../../core/utils/api-response.helper';
import { JobCardService } from '../../services/job-card.service';
import {
  ATTACHMENT_TYPE_OPTIONS,
  GAS_TYPES,
  JobCardAttachment,
  JobCardAttachmentType,
  JobCardDetail,
  JobCardFormPayload,
  createEmptyJobCardPayload,
  formPayloadToApi,
  formatAllowedExtensions,
  getAttachmentTypeLabel,
  isFileAllowedForAttachmentType,
  isFileAllowedForExtensions,
  jobCardToFormPayload,
  AUTOCAD_DRAWING_EXTENSIONS,
} from '../../models/job-card.model';
import { JobCardPrintComponent } from '../../components/job-card-print/job-card-print.component';
import { PageBackNavComponent } from '../../../../shared/components/page-back-nav/page-back-nav.component';
import { resolveFileUrl } from '../../../../core/utils/file-url.util';

type FormControlName =
  | 'customer_id'
  | 'customer_email'
  | 'customer_mobile'
  | 'customer_address'
  | 'job_date'
  | 'programmer_name'
  | 'programmer_user_id'
  | 'auto_card_drawing'
  | 'with_material'
  | 'material_name'
  | 'thickness_mm'
  | 'gas_type'
  | 'machine_type'
  | 'bending_required'
  | 'bending_drawing_attached'
  | 'job_qty_req'
  | 'cutting_repetition_cycles'
  | 'bending_stroke_req'
  | 'fabrication_required'
  | 'fabrication_qty'
  | 'powder_coating_required'
  | 'powder_coating_qty'
  | 'machine_no'
  | 'machine_operator_id'
  | 'bending_operator_id'
  | 'customer_challan_no'
  | 'with_po'
  | 'customer_po_no'
  | 'billing_date'
  | 'po_job_card_count'
  | 'po_total_qty'
  | 'po_total_amount'
  | 'charge_qty'
  | 'charges_amount';

const REQUIRED_FIELD_LABELS: Record<FormControlName, string> = {
  customer_id: 'Customer',
  job_date: 'Job Date',
  material_name: 'Material',
  thickness_mm: 'Thickness (mm)',
  job_qty_req: 'Required Job Quantity',
  cutting_repetition_cycles: 'Cutting Repetitions',
  customer_email: 'Customer Email',
  customer_mobile: 'Customer Mobile',
  customer_address: 'Customer Address',
  programmer_name: 'Programmer Name',
  programmer_user_id: 'Designer',
  auto_card_drawing: 'AutoCAD Drawing',
  with_material: 'Material Provided',
  gas_type: 'Gas Type',
  machine_type: 'Machine Type',
  bending_required: 'Bending Required',
  bending_drawing_attached: 'Bending Drawing',
  bending_stroke_req: 'Bending Strokes',
  fabrication_required: 'Fabrication',
  fabrication_qty: 'Fabrication Quantity',
  powder_coating_required: 'Powder Coating',
  powder_coating_qty: 'Powder Coating Quantity',
  machine_no: 'Machine',
  machine_operator_id: 'Cutting Operator',
  bending_operator_id: 'Bending Operator',
  customer_challan_no: 'Customer Challan',
  with_po: 'PO Type',
  customer_po_no: 'Customer PO',
  billing_date: 'PO Date',
  po_job_card_count: 'Number of Job Cards',
  po_total_qty: 'Total Quantity',
  po_total_amount: 'Total Amount (without GST)',
  charge_qty: 'Job Card Quantity',
  charges_amount: 'JC Amount (without GST)',
};

const FIELD_STEP_INDEX: Partial<Record<FormControlName, number>> = {
  customer_id: 0,
  job_date: 0,
  customer_email: 0,
  customer_mobile: 0,
  customer_address: 0,
  programmer_name: 1,
  programmer_user_id: 1,
  auto_card_drawing: 1,
  with_material: 1,
  material_name: 1,
  thickness_mm: 1,
  gas_type: 1,
  machine_type: 1,
  bending_required: 2,
  bending_drawing_attached: 2,
  job_qty_req: 3,
  cutting_repetition_cycles: 3,
  bending_stroke_req: 3,
  fabrication_required: 3,
  fabrication_qty: 3,
  powder_coating_required: 3,
  powder_coating_qty: 3,
  machine_no: 4,
  machine_operator_id: 4,
  bending_operator_id: 4,
  customer_challan_no: 5,
  with_po: 5,
  customer_po_no: 5,
  billing_date: 5,
  po_job_card_count: 5,
  po_total_qty: 5,
  po_total_amount: 5,
  charge_qty: 5,
  charges_amount: 5,
};

interface FormTab {
  id: number;
  label: string;
  hint: string;
  createOnly?: boolean;
}

@Component({
  selector: 'app-job-card-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    MatProgressSpinnerModule,
    MatAutocompleteModule,
    MatInputModule,
    JobCardPrintComponent,
    PageBackNavComponent,
    CustomerNamePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './job-card-form.component.html',
  styleUrl: './job-card-form.component.scss',
})
export class JobCardFormComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly privacy = inject(CustomerPrivacyService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly jobCardService = inject(JobCardService);
  private readonly dialogs = inject(DialogService);
  private readonly destroy$ = new Subject<void>();

  readonly gasTypes = GAS_TYPES;
  readonly attachmentOptions = ATTACHMENT_TYPE_OPTIONS;
  readonly formTabs: FormTab[] = [
    { id: 0, label: 'Basic Info', hint: 'Customer & date' },
    { id: 1, label: 'Job Specs', hint: 'Material & drawing' },
    { id: 2, label: 'Bending', hint: 'Bend requirements' },
    { id: 3, label: 'Production', hint: 'Quantities' },
    { id: 4, label: 'Machine', hint: 'Assignment' },
    { id: 5, label: 'References', hint: 'PO & challan' },
    { id: 6, label: 'Files', hint: 'Attachments', createOnly: true },
  ];
  readonly activeTab = signal(0);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly showPrintPreview = signal(false);
  readonly jobCardId = signal<number | null>(null);
  readonly jobCard = signal<JobCardDetail | null>(null);
  readonly isLocked = signal(false);
  readonly isEditMode = signal(false);
  readonly customers = signal<any[]>([]);
  readonly drawings = signal<any[]>([]);
  readonly machineOperators = signal<any[]>([]);
  readonly bendingOperators = signal<any[]>([]);
  readonly designers = signal<any[]>([]);
  readonly machines = signal<any[]>([]);
  readonly laserMachines = computed(() => {
    const list = this.machines();
    const selectedType = this.form?.controls?.machine_type?.value || 'Laser';
    const matching = list.filter((m: any) => (m.type || 'Laser') === selectedType);
    if (matching.length) return matching;
    const cutting = list.filter((m: any) => !m.type || m.type === 'Laser' || m.type === 'Waterjet');
    return cutting.length ? cutting : list;
  });
  readonly materials = signal<{
    id: number;
    material_name: string;
    material_rate?: number;
    density?: number;
    sub_categories?: { id: number; name: string; is_active?: boolean }[];
  }[]>([]);
  readonly selectedMaterialName = signal('');
  /** Mirror of the sub_category_ids form control so the OnPush template re-renders. */
  readonly subCategoryIds = signal<number[]>([]);
  readonly subDropdownOpen = signal(false);
  /** Sub-categories configured in the database for the selected material only. */
  readonly selectedSubCategories = computed(() => {
    const matName = this.selectedMaterialName() || this.form.controls.material_name.value;
    return this.subCategoriesFor(matName, this.subCategoryIds());
  });
  readonly selectedSubCategoryNames = computed(() => {
    const ids = this.subCategoryIds();
    return this.selectedSubCategories()
      .filter((sub) => ids.includes(Number(sub.id)))
      .map((sub) => sub.name);
  });
  readonly attachments = signal<JobCardAttachment[]>([]);
  readonly pendingUploadType = signal<JobCardAttachmentType>('DXF');
  readonly fileInputKey = signal(0);
  readonly pendingAttachments = signal<{ type: JobCardAttachmentType; file: File }[]>([]);
  readonly pendingAutoCADFile = signal<File | null>(null);
  readonly pendingBendingFiles = signal<File[]>([]);
  readonly pendingPoFile = signal<File | null>(null);
  readonly showUploadRequiredPopup = signal<{ type: 'autocad' | 'bending' } | null>(null);

  readonly customerSearchCtrl = new FormControl<string | any>('');
  readonly filteredCustomers = signal<any[]>([]);
  readonly showCreateCustomerModal = signal(false);
  readonly creatingCustomer = signal(false);
  newCustomer = {
    company_name: '',
    name: '',
    mobile: '',
    email: '',
    gst_number: '',
    address: ''
  };

  readonly form = new FormGroup({
    customer_id: new FormControl<number | ''>('', { validators: [Validators.required] }),
    customer_email: new FormControl('', { nonNullable: true }),
    customer_mobile: new FormControl('', { nonNullable: true }),
    customer_address: new FormControl('', { nonNullable: true }),
    job_date: new FormControl(new Date().toISOString().slice(0, 10), {
      nonNullable: true,
      validators: [Validators.required],
    }),
    programmer_name: new FormControl('', { nonNullable: true }),
    programmer_user_id: new FormControl<number | ''>('', { validators: [Validators.required] }),
    auto_card_drawing: new FormControl(false, { nonNullable: true }),
    with_material: new FormControl(false, { nonNullable: true }),
    material_name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    sub_category_ids: new FormControl<number[]>([], { nonNullable: true }),
    thickness_mm: new FormControl<number | null>(1.5, { validators: [Validators.required, Validators.min(0.01)] }),
    gas_type: new FormControl<'Oxygen' | 'Nitrogen' | 'Air'>('Nitrogen', { nonNullable: true }),
    machine_type: new FormControl<'Laser' | 'Waterjet'>('Laser', { nonNullable: true }),
    bending_required: new FormControl(false, { nonNullable: true }),
    bending_drawing_attached: new FormControl(false, { nonNullable: true }),
    job_qty_req: new FormControl<number | null>(null),
    cutting_repetition_cycles: new FormControl<number | null>(1, { validators: [Validators.min(1)] }),
    bending_stroke_req: new FormControl<number | null>(0),
    fabrication_required: new FormControl(false, { nonNullable: true }),
    fabrication_qty: new FormControl<number | null>(null),
    powder_coating_required: new FormControl(false, { nonNullable: true }),
    powder_coating_qty: new FormControl<number | null>(null),
    machine_no: new FormControl<number | null>(null),
    machine_operator_id: new FormControl<number | null>(null),
    bending_operator_id: new FormControl<number | null>(null),
    customer_challan_no: new FormControl('', { nonNullable: true }),
    with_po: new FormControl(false, { nonNullable: true }),
    customer_po_no: new FormControl('', { nonNullable: true }),
    billing_date: new FormControl('', { nonNullable: true }),
    po_job_card_count: new FormControl<number | null>(null),
    po_total_qty: new FormControl<number | null>(null),
    po_total_amount: new FormControl<number | null>(null),
    charge_qty: new FormControl<number | null>(null),
    charges_amount: new FormControl<number | null>(null),
  });

  /**
   * Sub-categories for a material, straight from the Material Master (database).
   * Inactive ones stay visible only while they are already selected on this job card.
   */
  subCategoriesFor(
    materialName?: string | null,
    selectedIds: number[] = this.subCategoryIds(),
  ): { id: number; name: string }[] {
    const rawTarget = (materialName || this.form.controls.material_name.value || '').trim();
    if (!rawTarget) return [];
    const targetLower = rawTarget.toLowerCase();
    const targetNormalized = targetLower.replace(/[\s\-_]+/g, '');
    const material = this.materials().find((m) => {
      const name = (m.material_name || '').trim().toLowerCase();
      return name === targetLower || name.replace(/[\s\-_]+/g, '') === targetNormalized;
    });
    return (material?.sub_categories || [])
      .filter((sub) => sub.is_active !== false || selectedIds.includes(Number(sub.id)))
      .map((sub) => ({ id: Number(sub.id), name: sub.name }));
  }

  isSubCategorySelected(id: number): boolean {
    return this.subCategoryIds().includes(Number(id));
  }

  private canEditSubCategories(): boolean {
    return !this.isLocked() && this.form.controls.sub_category_ids.enabled;
  }

  private setSubCategoryIds(ids: number[]): void {
    this.form.controls.sub_category_ids.setValue(ids);
    this.form.controls.sub_category_ids.markAsDirty();
    this.subCategoryIds.set(ids);
  }

  toggleSubCategoryDropdown(): void {
    if (!this.canEditSubCategories()) return;
    this.subDropdownOpen.update((open) => !open);
  }

  toggleSubCategory(id: number): void {
    if (!this.canEditSubCategories()) return;
    const current = this.subCategoryIds();
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    this.setSubCategoryIds(next);
  }

  removeSubCategory(id: number): void {
    if (!this.canEditSubCategories()) return;
    this.setSubCategoryIds(this.subCategoryIds().filter((x) => x !== id));
  }

  clearSubCategories(): void {
    if (!this.canEditSubCategories()) return;
    this.setSubCategoryIds([]);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (!this.subDropdownOpen()) return;
    const target = event.target as HTMLElement | null;
    if (!target?.closest('[data-subcat-root]')) {
      this.subDropdownOpen.set(false);
    }
  }

  getAttachmentLabel(type: string): string {
    return getAttachmentTypeLabel(type);
  }

  ngOnInit(): void {
    this.loadCustomers();
    this.loadMaterials();
    this.loadOperators();
    this.loadMachines();

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam && idParam !== 'new') {
      this.isEditMode.set(true);
      this.loadJobCard(Number(idParam));
    } else {
      this.loading.set(false);
      const currentUser = this.auth.currentUser();
      if (!this.isAdminCreator() && currentUser?.id) {
        this.form.patchValue({
          programmer_user_id: currentUser.id,
          programmer_name: currentUser.full_name || currentUser.username || '',
        });
      }
    }

    this.form.controls.material_name.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((mat) => {
        this.selectedMaterialName.set(String(mat || ''));
        // Sub-categories belong to one material: a material change invalidates the selection.
        this.form.controls.sub_category_ids.setValue([]);
        this.subCategoryIds.set([]);
        this.subDropdownOpen.set(false);
      });

    this.form.controls.bending_required.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((required) => {
        if (!required) {
          this.form.controls.bending_drawing_attached.setValue(false);
          this.form.controls.bending_operator_id.setValue(null);
          this.form.controls.bending_stroke_req.setValue(0);
        }
      });

    this.form.controls.fabrication_required.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((required) => {
        if (!required) {
          this.form.controls.fabrication_qty.setValue(null);
        }
      });

    this.form.controls.powder_coating_required.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((required) => {
        if (!required) {
          this.form.controls.powder_coating_qty.setValue(null);
        }
      });

    this.form.controls.with_po.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((withPo) => {
        if (!withPo) {
          this.form.controls.customer_po_no.setValue('');
          this.form.controls.billing_date.setValue('');
          this.form.controls.po_job_card_count.setValue(null);
          this.form.controls.po_total_qty.setValue(null);
          this.form.controls.po_total_amount.setValue(null);
          this.form.controls.charge_qty.setValue(null);
          this.form.controls.charges_amount.setValue(null);
          this.pendingPoFile.set(null);
          this.revokePendingPoPreviewUrl();
        }
        this.updatePoValidators(withPo);
      });

    this.form.controls.po_job_card_count.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.suggestPerJobCardCommercials());
    this.form.controls.po_total_qty.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.suggestPerJobCardCommercials());
    this.form.controls.po_total_amount.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.suggestPerJobCardCommercials());

    this.form.controls.charge_qty.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((qty) => {
        if (!this.form.controls.with_po.value) return;
        const n = qty == null || qty === ('' as any) ? NaN : Number(qty);
        if (Number.isFinite(n) && n > 0) {
          const currentJobQty = this.form.controls.job_qty_req.value;
          if (currentJobQty == null || Number(currentJobQty) <= 0) {
            this.form.controls.job_qty_req.setValue(n, { emitEvent: false });
          }
        }
      });

    this.form.controls.customer_id.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((customerId) => {
        if (customerId) {
          this.onCustomerSelected(Number(customerId));
          
          // Sync search control if not already matched
          const currentSearchVal = this.customerSearchCtrl.value;
          if (!currentSearchVal || (typeof currentSearchVal === 'object' && currentSearchVal.id !== Number(customerId))) {
            const c = this.customers().find(x => x.id === Number(customerId));
            if (c) {
               this.customerSearchCtrl.setValue(c, { emitEvent: false });
            }
          }
        } else {
          this.onCustomerCleared();
        }
      });

    this.customerSearchCtrl.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((val) => {
        if (!val) {
          this.filteredCustomers.set(this.customers());
          if (this.form.controls.customer_id.value) {
            this.form.controls.customer_id.setValue('');
          } else {
            this.onCustomerCleared();
          }
          return;
        }

        if (typeof val === 'string') {
          const search = val.trim().toLowerCase();
          if (!search) {
            this.filteredCustomers.set(this.customers());
            if (this.form.controls.customer_id.value) {
              this.form.controls.customer_id.setValue('');
            } else {
              this.onCustomerCleared();
            }
          } else {
            const currentCust = this.selectedCustomer();
            if (currentCust) {
              const displayName = this.displayCustomerFn(currentCust).toLowerCase();
              const companyName = (currentCust.company_name || '').toLowerCase();
              const custName = (currentCust.name || '').toLowerCase();
              if (search !== displayName && search !== companyName && search !== custName) {
                this.form.controls.customer_id.setValue('');
              }
            }
            this.filteredCustomers.set(
              this.customers().filter(c =>
                c.company_name?.toLowerCase().includes(search) ||
                c.name?.toLowerCase().includes(search) ||
                c.customer_code?.toLowerCase().includes(search) ||
                c.mobile?.includes(search)
              )
            );
          }
        } else {
          this.filteredCustomers.set(this.customers());
        }
      });
  }

  canCreateOrEdit(): boolean {
    return this.auth.hasPermission('jobcards.create') || this.auth.hasPermission('jobcards.edit');
  }

  isAdminCreator(): boolean {
    const user = this.auth.currentUser();
    return user?.role?.toLowerCase() === 'admin' || user?.role_code?.toLowerCase() === 'admin';
  }

  designerAssignmentLocked(): boolean {
    const job = this.jobCard();
    if (!job?.id) return false;
    return Boolean(job.ready_for_cutting) || Boolean(job.designer_released_at) || (Boolean(job.status) && job.status !== 'Pending');
  }

  canPrint(): boolean {
    return this.auth.hasPermission('jobcards.print');
  }

  visibleTabs(): FormTab[] {
    return this.formTabs.filter((tab) => !tab.createOnly || this.canCreateOrEdit());
  }

  isFirstTab(): boolean {
    return this.activeTab() === this.visibleTabs()[0]?.id;
  }

  isLastTab(): boolean {
    const tabs = this.visibleTabs();
    return this.activeTab() === tabs[tabs.length - 1]?.id;
  }

  selectTab(id: number): void {
    if (id === this.activeTab()) return;
    if (!this.canLeaveCurrentTab()) return;
    this.activeTab.set(id);
  }

  nextTab(): void {
    if (!this.canLeaveCurrentTab()) return;
    const tabs = this.visibleTabs();
    const index = tabs.findIndex((tab) => tab.id === this.activeTab());
    if (index >= 0 && index < tabs.length - 1) {
      this.activeTab.set(tabs[index + 1].id);
    }
  }

  prevTab(): void {
    const tabs = this.visibleTabs();
    const index = tabs.findIndex((tab) => tab.id === this.activeTab());
    if (index > 0) {
      this.activeTab.set(tabs[index - 1].id);
    }
  }

  private canLeaveCurrentTab(): boolean {
    if (this.activeTab() === 1 && this.form.controls.auto_card_drawing.value) {
      const hasUploaded = this.attachments().some((a) => a.attachment_type === 'DXF');
      if (!hasUploaded && !this.pendingAutoCADFile()) {
        this.showUploadRequiredPopup.set({ type: 'autocad' });
        return false;
      }
    }
    if (this.activeTab() === 2 && this.form.controls.bending_required.value && this.form.controls.bending_drawing_attached.value) {
      const hasUploaded = this.attachments().some((a) => a.attachment_type === 'CUSTOMER_DRAWING');
      if (!hasUploaded && this.pendingBendingFiles().length === 0) {
        this.showUploadRequiredPopup.set({ type: 'bending' });
        return false;
      }
    }
    return true;
  }

  isInvalid(controlName: FormControlName): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.dirty || control.touched);
  }

  private updatePoValidators(withPo: boolean): void {
    const poControl = this.form.controls.customer_po_no;
    if (withPo) {
      poControl.setValidators([Validators.required]);
    } else {
      poControl.clearValidators();
    }
    poControl.updateValueAndValidity({ emitEvent: false });
  }

  loadMaterials(): void {
    this.api.get<{ materials: {
      id: number;
      material_name: string;
      material_rate?: number;
      density?: number;
      sub_categories?: { id: number; name: string; is_active?: boolean }[];
    }[] }>(
      'materials',
      { page: 1, limit: 500 },
    ).subscribe({
      next: (res) => {
        this.materials.set(res.materials ?? []);
        this.applyDefaultMaterial();
        const current = this.form.controls.material_name.value;
        if (current) {
          this.selectedMaterialName.set(current);
        }
      },
      error: () => this.notification.error('Failed to load materials.'),
    });
  }

  materialOptionExists(name: string): boolean {
    return this.materials().some((m) => m.material_name === name);
  }

  private applyDefaultMaterial(): void {
    if (this.isEditMode()) return;

    const list = this.materials();
    if (!list.length) return;

    const current = this.form.controls.material_name.value?.trim();
    if (current && this.materialOptionExists(current)) return;

    const ms = list.find((m) => m.material_name.toUpperCase() === 'MS');
    this.form.controls.material_name.setValue(ms?.material_name ?? list[0].material_name);
  }

  loadCustomers(): void {
    this.api.get<any>('customers', { page: 1, limit: 50000 }).subscribe({
      next: (res) => {
        const list = res.customers || [];
        this.customers.set(list);
        this.filteredCustomers.set(list);
        
        const currentId = this.form.value.customer_id;
        if (currentId) {
          const c = list.find((x: any) => x.id === Number(currentId));
          if (c) this.customerSearchCtrl.setValue(c, { emitEvent: false });
        }
      },
      error: () => this.notification.error('Failed to load customers.'),
    });
  }

  loadOperators(): void {
    const isOperator = (o: any) => {
      const roleCode = o.roleRecord?.role_code || '';
      return !['ADMIN', 'DESIGNER', 'SUPERVISOR', 'PO_MANAGER', 'ACCOUNTANT'].includes(roleCode);
    };

    this.jobCardService.getAssignableOperators('machine').subscribe({
      next: (res) => this.machineOperators.set((res.operators || []).filter(isOperator)),
    });
    this.jobCardService.getAssignableOperators('bending').subscribe({
      next: (res) => this.bendingOperators.set((res.operators || []).filter(isOperator)),
    });
    this.jobCardService.getAssignableOperators('designer').subscribe({
      next: (res) => {
        const designers = (res.operators || []).filter(
          (d: any) => d.username?.toLowerCase() !== 'admin' && d.roleRecord?.role_code !== 'ADMIN'
        );
        this.designers.set(designers);
      },
    });
  }

  loadMachines(): void {
    this.api.get<any>('machines', { limit: 100 }).subscribe({
      next: (res) => this.machines.set(extractListItems(res)),
      error: () => this.notification.error('Failed to load registered machines.'),
    });
  }

  loadJobCard(id: number): void {
    this.jobCardService.getById(id).subscribe({
      next: (job) => {
        this.jobCard.set(job);
        this.jobCardId.set(job.id);
        this.isLocked.set(Boolean(job.is_locked));
        this.attachments.set(job.attachments || []);
        const formPayload = jobCardToFormPayload(job);
        this.form.patchValue(formPayload, { emitEvent: false });
        this.subCategoryIds.set([...(formPayload.sub_category_ids || [])]);
        this.selectedMaterialName.set(job.material_name || '');
        if (job.material_name && !this.materialOptionExists(job.material_name)) {
          this.materials.update((list) => [
            ...list,
            { id: 0, material_name: job.material_name },
          ]);
        }

        const customer = this.customers().find((c: any) => c.id === job.customer_id);
        if (customer) {
           this.customerSearchCtrl.setValue(customer, { emitEvent: false });
        }
        
        if (job.is_locked) {
          this.form.disable();
        } else if (job.ready_for_cutting || job.designer_released_at || (job.status && job.status !== 'Pending')) {
          this.form.controls.programmer_user_id.disable({ emitEvent: false });
        }
        this.updatePoValidators(this.form.controls.with_po.value);
        this.loading.set(false);
      },
      error: () => {
        this.notification.error('Failed to load job card.');
        this.router.navigate(['/job-cards']);
      },
    });
  }

  onCustomerSelected(customerId: number): void {
    const customer = this.customers().find((c) => c.id === customerId);
    if (customer) {
      this.form.controls.customer_email.setValue(customer.email || '');
      this.form.controls.customer_mobile.setValue(customer.mobile || '');
      this.form.controls.customer_address.setValue(customer.address || '');
    }

    this.api.get<any>('inquiries', { customer_id: customerId, limit: 100 }).subscribe({
      next: (res) => {
        const inquiries = Array.isArray(res) ? res : (res?.inquiries ?? []);
        const list: any[] = [];
        inquiries.forEach((inq: any) => {
          (inq.drawings || []).forEach((d: any) => list.push(d));
        });
        this.drawings.set(list);
      },
    });
  }

  onCustomerCleared(): void {
    this.form.controls.customer_email.setValue('');
    this.form.controls.customer_mobile.setValue('');
    this.form.controls.customer_address.setValue('');
    this.drawings.set([]);
  }

  clearCustomerSelection(): void {
    this.customerSearchCtrl.setValue('');
    this.form.controls.customer_id.setValue('');
    this.onCustomerCleared();
    this.filteredCustomers.set(this.customers());
  }

  buildPayload() {
    const customerId = this.form.controls.customer_id.value;
    const values = this.form.getRawValue();
    const raw: JobCardFormPayload = {
      ...createEmptyJobCardPayload(),
      ...values,
      customer_id: customerId === null ? '' : customerId,
      programmer_user_id: values.programmer_user_id ?? '',
    };

    const selectedDesigner = this.designers().find(
      (d) => d.id === Number(this.form.controls.programmer_user_id.value),
    );
    if (selectedDesigner) {
      raw.programmer_name = selectedDesigner.full_name || selectedDesigner.username || raw.programmer_name;
    }

    // Only ids that belong to the selected material are sent (backend validates again).
    const chosenIds = (values.sub_category_ids || []).map((id) => Number(id));
    const validSubs = this.subCategoriesFor(values.material_name, chosenIds).filter((sub) =>
      chosenIds.includes(sub.id),
    );
    raw.sub_category_ids = validSubs.map((sub) => sub.id);
    raw.sub_material_id = validSubs[0]?.id ?? null;
    raw.sub_material_name = validSubs[0]?.name ?? null;

    return formPayloadToApi(raw);
  }

  submitJobCard(): void {
    if (!this.canCreateOrEdit() || this.isLocked()) return;

    this.form.markAllAsTouched();
    if (this.form.invalid) {
      const missing = this.getMissingRequiredFields();
      this.focusFirstInvalidStep();
      this.notification.error(
        missing.length
          ? `Required: ${missing.join(', ')}`
          : 'Please complete all required fields.'
      );
      return;
    }

    const selected = this.selectedCustomer();
    if (selected?.is_blocked) {
      this.notification.error('This customer is blocked due to overdue payment. Only Admin can unblock.');
      return;
    }

    const isUpdate = Boolean(this.jobCardId());
    if (this.form.controls.auto_card_drawing.value) {
      const hasUploaded = this.attachments().length > 0;
      if (!hasUploaded && !this.pendingAutoCADFile()) {
        this.notification.error('AutoCAD Drawing is marked as attached. Please select a file to upload.');
        return;
      }
    }

    if (this.form.controls.with_po.value && !this.hasPoAttachment()) {
      this.notification.error('Please attach the customer PO PDF.');
      return;
    }

    this.saving.set(true);
    const payload = this.buildPayload();
    const request = isUpdate
      ? this.jobCardService.update(this.jobCardId()!, payload)
      : this.jobCardService.create(payload);

    request.subscribe({
      next: (job) => {
        this.jobCard.set(job);
        this.jobCardId.set(job.id);
        this.attachments.set(job.attachments || []);
        this.isEditMode.set(true);
        this.isLocked.set(Boolean(job.is_locked));
        
        const fileToUpload = this.pendingAutoCADFile();
        const bendingFilesToUpload = this.pendingBendingFiles();
        const poFileToUpload = this.pendingPoFile();
        const poAttachmentToRemove = !this.form.controls.with_po.value
          ? this.attachments().find((a) => a.attachment_type === 'CUSTOMER_PO')
          : undefined;
        
        const uploads: Observable<any>[] = [];
        if (this.form.controls.auto_card_drawing.value && fileToUpload) {
          uploads.push(this.jobCardService.uploadAttachment(job.id, 'DXF', fileToUpload));
        }
        if (this.form.controls.bending_required.value && this.form.controls.bending_drawing_attached.value && bendingFilesToUpload.length > 0) {
          for (const bFile of bendingFilesToUpload) {
            uploads.push(this.jobCardService.uploadAttachment(job.id, 'CUSTOMER_DRAWING', bFile));
          }
        }
        if (this.form.controls.with_po.value && poFileToUpload) {
          uploads.push(this.jobCardService.uploadAttachment(job.id, 'CUSTOMER_PO', poFileToUpload));
        }
        for (const pending of this.pendingAttachments()) {
          uploads.push(this.jobCardService.uploadAttachment(job.id, pending.type, pending.file));
        }

        const finalizeUploads = () => {
          if (uploads.length > 0) {
            forkJoin(uploads).subscribe({
              next: (results) => {
                const newAttachments = results.map((res) => res.attachment);
                this.attachments.update((items) => [...items, ...newAttachments]);
                this.pendingAttachments.set([]);
                this.pendingAutoCADFile.set(null);
                this.pendingBendingFiles.set([]);
                this.pendingPoFile.set(null);
                this.saving.set(false);
                this.notification.success(isUpdate ? `Job Card ${job.job_number} updated with files.` : `Job Card ${job.job_number} created with files.`);
                this.router.navigate(['/job-cards']);
              },
              error: (err) => {
                this.saving.set(false);
                this.notification.error(err?.error?.error || 'Job card saved, but failed to upload some files.');
                this.router.navigate(['/job-cards']);
              },
            });
            return;
          }

          this.saving.set(false);
          this.notification.success(
            isUpdate ? `Job Card ${job.job_number} updated.` : `Job Card ${job.job_number} created.`
          );
          this.router.navigate(['/job-cards']);
        };

        if (poAttachmentToRemove) {
          this.jobCardService.deleteAttachment(job.id, poAttachmentToRemove.id).subscribe({
            next: () => {
              this.attachments.update((items) => items.filter((a) => a.id !== poAttachmentToRemove.id));
              finalizeUploads();
            },
            error: () => {
              this.saving.set(false);
              this.notification.error('Job card saved, but failed to remove PO attachment.');
              this.router.navigate(['/job-cards']);
            },
          });
          return;
        }

        finalizeUploads();
        return;
      },
      error: (err) => {
        this.saving.set(false);
        this.notification.error(err?.error?.error || 'Failed to save job card.');
      },
    });
  }

  onAutoCADFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      this.pendingAutoCADFile.set(null);
      return;
    }
    if (!isFileAllowedForExtensions(file.name, AUTOCAD_DRAWING_EXTENSIONS)) {
      this.notification.error(`AutoCAD drawing must be one of: ${AUTOCAD_DRAWING_EXTENSIONS.join(', ')}`);
      input.value = '';
      this.pendingAutoCADFile.set(null);
      return;
    }
    this.pendingAutoCADFile.set(file);
  }

  onBendingFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const filesArray = Array.from(input.files);
    const valid = filesArray.filter((file) => isFileAllowedForAttachmentType('BENDING_DRAWING', file.name));
    const rejected = filesArray.filter((file) => !isFileAllowedForAttachmentType('BENDING_DRAWING', file.name));
    if (rejected.length) {
      this.notification.error(
        `Bending drawing only accepts ${formatAllowedExtensions('BENDING_DRAWING')}. Skipped: ${rejected.map((f) => f.name).join(', ')}`
      );
    }
    if (valid.length) {
      this.pendingBendingFiles.update((current) => [...current, ...valid]);
    }
    input.value = '';
  }

  removePendingBendingFile(index: number): void {
    this.pendingBendingFiles.update(current => current.filter((_, i) => i !== index));
  }

  private pendingPoPreviewUrl: string | null = null;

  private revokePendingPoPreviewUrl(): void {
    if (this.pendingPoPreviewUrl) {
      URL.revokeObjectURL(this.pendingPoPreviewUrl);
      this.pendingPoPreviewUrl = null;
    }
  }

  openPoPdf(): void {
    const pending = this.pendingPoFile();
    if (pending) {
      this.revokePendingPoPreviewUrl();
      this.pendingPoPreviewUrl = URL.createObjectURL(pending);
      window.open(this.pendingPoPreviewUrl, '_blank');
      return;
    }
    const uploaded = this.attachments().find((a) => a.attachment_type === 'CUSTOMER_PO');
    if (uploaded?.file_path) {
      window.open(resolveFileUrl(uploaded.file_path), '_blank');
      return;
    }
    this.notification.error('No PO PDF available to show.');
  }

  onPoFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      this.notification.error('PO attachment must be a PDF file.');
      input.value = '';
      return;
    }

    const jobId = this.jobCardId();
    if (!jobId) {
      this.revokePendingPoPreviewUrl();
      this.pendingPoFile.set(file);
      input.value = '';
      return;
    }

    const existing = this.attachments().find((a) => a.attachment_type === 'CUSTOMER_PO');
    const upload = () => {
      this.jobCardService.uploadAttachment(jobId, 'CUSTOMER_PO', file).subscribe({
        next: (res) => {
          this.attachments.update((items) => [
            ...items.filter((a) => a.attachment_type !== 'CUSTOMER_PO'),
            res.attachment,
          ]);
          this.pendingPoFile.set(null);
          const suggestion = res.po_unit_price_suggestion;
          if (suggestion?.applied && suggestion.poLineTotal != null) {
            if (
              this.form.controls.po_total_amount.value == null
              || Number(this.form.controls.po_total_amount.value) <= 0
            ) {
              this.form.controls.po_total_amount.setValue(Number(suggestion.poLineTotal));
            }
            this.suggestPerJobCardCommercials();
            this.notification.success(
              `PO PDF uploaded. Suggested PO total ₹${Number(suggestion.poLineTotal).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (editable).`,
            );
          } else {
            this.notification.success('PO PDF uploaded. Enter PO and JC commercial details below.');
          }
          input.value = '';
        },
        error: (err) => this.notification.error(err?.error?.error || 'Failed to upload PO PDF.'),
      });
    };

    if (existing) {
      this.jobCardService.deleteAttachment(jobId, existing.id).subscribe({
        next: () => upload(),
        error: () => this.notification.error('Failed to replace PO attachment.'),
      });
      return;
    }

    upload();
  }

  hasPoAttachment(): boolean {
    return this.attachments().some((a) => a.attachment_type === 'CUSTOMER_PO') || !!this.pendingPoFile();
  }

  poAttachmentName(): string {
    const uploaded = this.attachments().find((a) => a.attachment_type === 'CUSTOMER_PO');
    if (uploaded) return uploaded.filename;
    return this.pendingPoFile()?.name || '';
  }

  clearPendingPoFile(): void {
    this.revokePendingPoPreviewUrl();
    this.pendingPoFile.set(null);
    this.form.controls.po_job_card_count.setValue(null);
    this.form.controls.po_total_qty.setValue(null);
    this.form.controls.po_total_amount.setValue(null);
    this.form.controls.charge_qty.setValue(null);
    this.form.controls.charges_amount.setValue(null);
  }

  /** Suggest this JC qty/amount from PO totals ÷ number of job cards (only when JC fields empty). */
  private suggestPerJobCardCommercials(): void {
    if (!this.form.controls.with_po.value) return;
    const cards = Number(this.form.controls.po_job_card_count.value);
    const totalQty = Number(this.form.controls.po_total_qty.value);
    const totalAmount = Number(this.form.controls.po_total_amount.value);
    if (!Number.isFinite(cards) || cards <= 0) return;

    const currentJcQty = this.form.controls.charge_qty.value;
    if ((currentJcQty == null || Number(currentJcQty) <= 0) && Number.isFinite(totalQty) && totalQty > 0) {
      const perQty = Math.max(1, Math.round(totalQty / cards));
      this.form.controls.charge_qty.setValue(perQty, { emitEvent: true });
    }

    const currentJcAmount = this.form.controls.charges_amount.value;
    if ((currentJcAmount == null || Number(currentJcAmount) <= 0) && Number.isFinite(totalAmount) && totalAmount > 0) {
      const perAmount = Math.round((totalAmount / cards) * 100) / 100;
      this.form.controls.charges_amount.setValue(perAmount, { emitEvent: false });
    }
  }

  openPrintPreview(): void {
    if (!this.jobCard()) {
      this.notification.error('Create the job card before printing.');
      return;
    }
    this.showPrintPreview.set(true);
  }

  printJobCard(): void {
    if (!this.canPrint()) {
      this.notification.error('You do not have permission to print job cards.');
      return;
    }
    if (!this.jobCard()) {
      this.notification.error('Create the job card before printing.');
      return;
    }
    this.showPrintPreview.set(true);
    setTimeout(() => window.print(), 150);
  }

  onAttachmentSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const type = this.pendingUploadType();
    const files = Array.from(input.files);
    const valid = files.filter((file) => isFileAllowedForAttachmentType(type, file.name));
    const rejected = files.filter((file) => !isFileAllowedForAttachmentType(type, file.name));

    if (rejected.length) {
      this.notification.error(
        `${getAttachmentTypeLabel(type)} only accepts ${formatAllowedExtensions(type)}. Skipped: ${rejected.map((f) => f.name).join(', ')}`
      );
    }

    if (!valid.length) {
      input.value = '';
      return;
    }

    const jobId = this.jobCardId();

    if (!jobId) {
      this.pendingAttachments.update((items) => [
        ...items,
        ...valid.map((file) => ({ type, file })),
      ]);
      this.notification.success(`${valid.length} file(s) queued for upload.`);
      input.value = '';
      return;
    }

    const uploads = valid.map((file) => this.jobCardService.uploadAttachment(jobId, type, file));
    forkJoin(uploads).subscribe({
      next: (results) => {
        const newAttachments = results.map((res) => res.attachment);
        this.attachments.update((items) => [...items, ...newAttachments]);
        this.notification.success(`${valid.length} file(s) uploaded.`);
        input.value = '';
      },
      error: () => {
        this.notification.error('Upload failed for some files.');
        input.value = '';
      },
    });
  }

  removePendingAttachment(index: number): void {
    this.pendingAttachments.update((items) => items.filter((_, i) => i !== index));
  }

  confirmRemoveAttachment(attachment: JobCardAttachment): void {
    const label = getAttachmentTypeLabel(attachment.attachment_type);
    const fileName = attachment.filename || 'this file';

    this.dialogs.confirm({
      title: 'Remove file?',
      message: `Are you sure you want to delete ${label} "${fileName}"? This action cannot be undone.`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      tone: 'danger',
      icon: 'delete',
    }).subscribe((confirmed) => {
      if (confirmed) {
        this.removeAttachment(attachment);
      }
    });
  }

  removeAttachment(attachment: JobCardAttachment): void {
    const jobId = this.jobCardId();
    if (!jobId) return;

    this.jobCardService.deleteAttachment(jobId, attachment.id).subscribe({
      next: () => {
        this.attachments.update((items) => items.filter((a) => a.id !== attachment.id));
        this.notification.success('Attachment removed.');
      },
      error: () => this.notification.error('Failed to remove attachment.'),
    });
  }

  getAcceptForType(type: JobCardAttachmentType): string {
    return this.attachmentOptions.find((o) => o.value === type)?.accept || '';
  }

  allowedExtensionsHint(): string {
    return formatAllowedExtensions(this.pendingUploadType());
  }

  onAttachmentTypeChange(type: JobCardAttachmentType): void {
    this.pendingUploadType.set(type);
    this.fileInputKey.update((key) => key + 1);
  }

  filePickerAccept(): string {
    return formatAllowedExtensions(this.pendingUploadType());
  }

  fileExt(filename: string): string {
    const ext = String(filename || '').split('.').pop() || 'FILE';
    return ext.slice(0, 4).toUpperCase();
  }

  formatFileSize(bytes: number): string {
    if (!bytes && bytes !== 0) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  openAttachmentPicker(input?: HTMLInputElement | null): void {
    input?.click();
  }

  previewJobCard(): JobCardDetail | null {
    const current = this.jobCard();
    const customer = this.customers().find((c) => c.id === Number(this.form.controls.customer_id.value));
    const values = this.form.getRawValue();

    const baseQty = Number(values.job_qty_req) || 0;
    const cycles = Math.max(1, Number(values.cutting_repetition_cycles) || 1);
    const processes = [
      { particular: 'Job Qty', required_qty: baseQty, actual_qty: 0, remark: '' },
      { particular: 'Bending Stroke', required_qty: values.bending_stroke_req ?? 0, actual_qty: 0, remark: '' },
    ];

    return {
      ...(current || {}),
      id: current?.id || 0,
      cutting_repetition_cycles: cycles,
      base_job_qty: baseQty,
      expected_total_qty: baseQty * cycles,
      job_qty: baseQty * cycles,
      job_number: current?.job_number || '—',
      job_date: values.job_date,
      customer_id: Number(values.customer_id),
      customer: customer
        ? {
            id: customer.id,
            name: customer.name,
            company_name: customer.company_name,
            mobile: customer.mobile,
            email: customer.email,
            address: customer.address,
          }
        : current?.customer,
      customer_email: values.customer_email,
      customer_mobile: values.customer_mobile,
      customer_address: values.customer_address,
      programmer_name: values.programmer_name,
      auto_card_drawing: values.auto_card_drawing,
      with_material: values.with_material,
      material_name: values.material_name,
      sub_material_name: this.selectedSubCategoryNames().join(', ') || null,
      sub_material_id: this.subCategoryIds()[0] ?? null,
      thickness_mm: Number(values.thickness_mm),
      gas_type: values.gas_type,
      machine_type: values.machine_type || 'Laser',
      machine_no: values.machine_no,
      machine_operator:
        this.machineOperators().find((o) => o.id === values.machine_operator_id)?.full_name ||
        current?.machine_operator,
      bending_required: values.bending_required,
      bending_drawing_attached: values.bending_drawing_attached,
      bending_operator:
        this.bendingOperators().find((o) => o.id === values.bending_operator_id)?.full_name ||
        current?.bending_operator,
      fabrication_required: values.fabrication_required ?? false,
      fabrication_qty: values.fabrication_qty ?? null,
      powder_coating_required: values.powder_coating_required ?? false,
      powder_coating_qty: values.powder_coating_qty ?? null,
      customer_challan_no: values.customer_challan_no,
      with_po: values.with_po ?? false,
      customer_po_no: values.customer_po_no,
      billing_date: values.billing_date,
      status: current?.status || 'Pending',
      processes,
      attachments: this.attachments(),
    } as JobCardDetail;
  }

  selectedCustomer(): any | null {
    const customerId = this.form.controls.customer_id.value;
    if (!customerId) return null;
    return this.customers().find((c) => c.id === Number(customerId)) || null;
  }

  displayCustomerFn = (c: any): string => {
    if (!c) return '';
    const company = this.privacy.hideCustomerNames() ? this.privacy.label(c.company_name) : c.company_name;
    const contact = this.privacy.hideCustomerNames() ? this.privacy.label(c.name) : c.name;
    const label = `${company} (${contact})`;
    return c.is_blocked ? `${label} [Blocked]` : label;
  };

  customerInitial(c: any): string {
    const source = (c?.company_name || c?.name || '?').trim();
    return source.charAt(0).toUpperCase();
  }

  customerAvatarTone(c: any): string {
    const tones = ['emerald', 'teal', 'sky', 'violet', 'rose', 'amber'];
    return tones[(Number(c?.id) || 0) % tones.length];
  }

  onCustomerAutoSelected(event: any): void {
    const c = event.option.value;
    if (!c) return;

    if (c.is_blocked) {
      this.notification.error('This customer is blocked due to overdue payment. Only Admin can unblock.');
      this.customerSearchCtrl.setValue('');
      this.form.controls.customer_id.setValue('');
      this.filteredCustomers.set(this.customers());
      return;
    }

    this.form.controls.customer_id.setValue(c.id);
  }

  onCreateCustomer(): void {
    if (!this.newCustomer.company_name || !this.newCustomer.name || !this.newCustomer.mobile) {
      this.notification.error('Company Name, Contact Person, and Mobile are required.');
      return;
    }

    if (!/^[6-9]\d{9}$/.test(this.newCustomer.mobile.trim())) {
      this.notification.error('Please enter a valid 10-digit mobile number starting with 6, 7, 8, or 9.');
      return;
    }
    
    this.creatingCustomer.set(true);
    this.api.post<any>('customers', this.newCustomer).subscribe({
      next: (res) => {
        this.creatingCustomer.set(false);
        this.showCreateCustomerModal.set(false);
        this.notification.success('Customer created successfully');
        
        const created = res;
        this.customers.update(curr => [created, ...curr]);
        this.filteredCustomers.set(this.customers());
        
        this.customerSearchCtrl.setValue(created);
        this.form.controls.customer_id.setValue(created.id);
        
        this.newCustomer = { company_name: '', name: '', mobile: '', email: '', gst_number: '', address: '' };
      },
      error: (err) => {
        this.creatingCustomer.set(false);
        this.notification.error(err.error?.error || 'Failed to create customer');
      }
    });
  }

  getMissingRequiredFields(): string[] {
    const requiredControls: FormControlName[] = [
      'customer_id',
      'job_date',
      'material_name',
      'thickness_mm',
    ];

    return requiredControls
      .filter((name) => this.form.controls[name].invalid)
      .map((name) => REQUIRED_FIELD_LABELS[name]);
  }

  focusFirstInvalidStep(): void {
    const order: FormControlName[] = [
      'customer_id',
      'job_date',
      'material_name',
      'thickness_mm',
    ];

    const firstInvalid = order.find((name) => this.form.controls[name].invalid);
    if (!firstInvalid) return;

    const tabIndex = FIELD_STEP_INDEX[firstInvalid];
    if (tabIndex !== undefined) {
      this.activeTab.set(tabIndex);
    }
  }
}
