import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { DialogService } from '../../core/services/dialog.service';

interface MaterialSubCategory {
  id?: number | null;
  name: string;
  is_active?: boolean;
}

interface MaterialItem {
  id: number;
  material_code: string;
  material_name: string;
  material_rate: number;
  density: number;
  sub_categories?: MaterialSubCategory[];
}

@Component({
  selector: 'app-materials',
  standalone: true,
  imports: [CommonModule, FormsModule, MatPaginatorModule],
  template: `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Material Master</h2>
          <p class="text-xs text-gray-500">Manage laser cutting materials (e.g. MS, SS) with rate and density.</p>
        </div>
        <button *ngIf="canCreate()" (click)="openCreateModal()"
                class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg shadow-emerald-950/20 flex items-center gap-2 self-start sm:self-auto transition-all">
          <span>➕</span> Add Material
        </button>
      </div>

      <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
        <div class="max-w-md">
          <input type="text"
                 [(ngModel)]="searchQuery"
                 (ngModelChange)="onSearchChange()"
                 class="w-full px-4 py-3 rounded-xl bg-white/80 border border-gray-200 text-sm outline-none focus:border-emerald-500 transition-colors"
                 placeholder="Search by material name or code..." />
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="text-gray-500 border-b border-gray-200">
                <th class="py-3 px-3">Code</th>
                <th class="py-3 px-3">Material Name</th>
                <th class="py-3 px-3">Material Rate (₹)</th>
                <th class="py-3 px-3">Density (g/cm³)</th>
                <th class="py-3 px-3 text-right" *ngIf="canManage()">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let m of materials()" class="border-b border-gray-200 hover:bg-gray-50/50 transition-all">
                <td class="py-4 px-3 font-mono text-emerald-600">{{ m.material_code }}</td>
                <td class="py-4 px-3 font-semibold text-gray-900">
                  <div>{{ m.material_name }}</div>
                  <div *ngIf="activeSubCategories(m).length" class="flex flex-wrap gap-1 mt-1">
                    <span *ngFor="let sub of activeSubCategories(m)"
                          class="inline-block px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-100">
                      {{ sub.name }}
                    </span>
                  </div>
                </td>
                <td class="py-4 px-3 text-gray-700">
                  <ng-container *ngIf="m.material_rate != null">₹{{ m.material_rate | number:'1.2-2' }}</ng-container>
                </td>
                <td class="py-4 px-3 text-gray-700">{{ m.density | number:'1.4-4' }}</td>
                <td class="py-4 px-3 text-right space-x-2" *ngIf="canManage()">
                  <button *ngIf="canEdit()" (click)="openEditModal(m)"
                          class="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500 text-amber-500 hover:text-white rounded-lg font-semibold transition-all">
                    Edit
                  </button>
                  <button *ngIf="canDelete()" (click)="onDeleteMaterial(m.id)"
                          class="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white rounded-lg font-semibold transition-all">
                    Delete
                  </button>
                </td>
              </tr>
              <tr *ngIf="!loading() && !materials().length">
                <td [attr.colspan]="canManage() ? 5 : 4" class="text-center py-6 text-gray-500">No materials found.</td>
              </tr>
              <tr *ngIf="loading()">
                <td [attr.colspan]="canManage() ? 5 : 4" class="text-center py-6 text-gray-500">Loading materials...</td>
              </tr>
            </tbody>
          </table>
        </div>

        <mat-paginator
          *ngIf="total() > 0"
          class="bg-gray-50/50 border-t border-gray-200 -mx-6 -mb-6 mt-2"
          [length]="total()"
          [pageIndex]="pageIndex()"
          [pageSize]="pageSize()"
          [pageSizeOptions]="pageSizeOptions"
          (page)="onPageChange($event)"
          showFirstLastButtons
        />
      </div>

      <div *ngIf="showModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
          <h3 class="font-bold text-lg border-b border-gray-200 pb-3">
            {{ isEditMode() ? 'Edit Material' : 'Add Material' }}
          </h3>

          <form (ngSubmit)="onSubmit()" class="space-y-4 text-xs">
            <div>
              <label class="block text-gray-500 mb-1">Material Name <span class="text-rose-500">*</span></label>
              <input type="text"
                     [(ngModel)]="materialName"
                     name="materialName"
                     required
                     placeholder="e.g. MS, SS, AL"
                     class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500 text-gray-900" />
            </div>

            <div>
              <label class="block text-gray-500 mb-1">Material Rate (₹)</label>
              <input type="number"
                     [(ngModel)]="materialRate"
                     name="materialRate"
                     min="0"
                     step="0.01"
                     placeholder="e.g. 180"
                     class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500 text-gray-900" />
            </div>

            <div>
              <label class="block text-gray-500 mb-1">Density (g/cm³) <span class="text-rose-500">*</span></label>
              <input type="number"
                     [(ngModel)]="density"
                     name="density"
                     required
                     min="0"
                     step="0.0001"
                     placeholder="e.g. 7.85 for MS"
                     class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500 text-gray-900" />
            </div>

            <div class="space-y-2 pt-1">
              <div class="flex items-center justify-between">
                <label class="block text-gray-500">Sub-Categories</label>
                <span class="text-[10px] text-gray-400">Optional finishes for this material only</span>
              </div>
              <div *ngFor="let sub of subCategories; let i = index; trackBy: trackSubCategory" class="flex items-center gap-2">
                <input type="text"
                       [(ngModel)]="sub.name"
                       [name]="'subCategory' + i"
                       placeholder="e.g. Mirror"
                       class="flex-1 p-2.5 rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500 text-gray-900" />
                <button type="button"
                        (click)="removeSubCategory(i)"
                        class="px-3 py-2 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white rounded-lg font-semibold transition-all">
                  Remove
                </button>
              </div>
              <button type="button"
                      (click)="addSubCategory()"
                      class="px-3 py-2 border border-dashed border-gray-300 hover:border-emerald-500 hover:text-emerald-600 rounded-lg font-semibold transition-colors">
                + Add Sub-Category
              </button>
            </div>

            <div class="flex justify-end gap-3 pt-3 border-t border-gray-200">
              <button type="button" (click)="closeModal()" class="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold transition-colors">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold text-white transition-colors">Save</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `,
})
export class MaterialsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly dialogs = inject(DialogService);

  readonly pageSizeOptions = [10, 25, 50];

  materials = signal<MaterialItem[]>([]);
  loading = signal(false);
  total = signal(0);
  pageIndex = signal(0);
  pageSize = signal(25);
  searchQuery = '';

  showModal = signal(false);
  isEditMode = signal(false);
  selectedMaterialId: number | null = null;

  materialName = '';
  materialRate: number | null = null;
  density: number | null = null;
  subCategories: MaterialSubCategory[] = [];

  canCreate(): boolean {
    return this.auth.hasPermission('materials.create');
  }

  canEdit(): boolean {
    return this.auth.hasPermission('materials.edit');
  }

  canDelete(): boolean {
    return this.auth.hasPermission('materials.delete');
  }

  canManage(): boolean {
    return this.canEdit() || this.canDelete();
  }

  activeSubCategories(material: MaterialItem): MaterialSubCategory[] {
    return (material.sub_categories || []).filter((sub) => sub.is_active !== false);
  }

  ngOnInit(): void {
    this.loadMaterials();
  }

  onSearchChange(): void {
    this.pageIndex.set(0);
    this.loadMaterials();
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.loadMaterials();
  }

  loadMaterials(): void {
    this.loading.set(true);
    const params: Record<string, string | number> = {
      page: this.pageIndex() + 1,
      limit: this.pageSize(),
    };
    if (this.searchQuery.trim()) {
      params['search'] = this.searchQuery.trim();
    }

    this.api.get<{ materials: MaterialItem[]; total: number; page: number; limit: number }>('materials', params).subscribe({
      next: (res) => {
        this.materials.set(res.materials ?? []);
        this.total.set(res.total ?? 0);
        this.pageIndex.set(Math.max(0, (res.page ?? 1) - 1));
        this.pageSize.set(res.limit ?? 25);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notification.error('Failed to load materials.');
      },
    });
  }

  openCreateModal(): void {
    this.isEditMode.set(false);
    this.selectedMaterialId = null;
    this.materialName = '';
    this.materialRate = null;
    this.density = null;
    this.subCategories = [];
    this.showModal.set(true);
  }

  openEditModal(material: MaterialItem): void {
    this.isEditMode.set(true);
    this.selectedMaterialId = material.id;
    this.materialName = material.material_name;
    this.materialRate = material.material_rate != null ? Number(material.material_rate) : null;
    this.density = Number(material.density);
    this.subCategories = (material.sub_categories || [])
      .filter((sub) => sub.is_active !== false)
      .map((sub) => ({ id: sub.id, name: sub.name }));
    this.showModal.set(true);
  }

  addSubCategory(): void {
    this.subCategories = [...this.subCategories, { id: null, name: '' }];
  }

  removeSubCategory(index: number): void {
    this.subCategories = this.subCategories.filter((_, i) => i !== index);
  }

  trackSubCategory(index: number, item: MaterialSubCategory): string {
    return String(item.id ?? `new-${index}`);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  onSubmit(): void {
    if (!this.materialName?.trim() || this.density == null) {
      this.notification.error('Material name and density are required.');
      return;
    }

    const payload = {
      material_name: this.materialName.trim(),
      material_rate: this.materialRate != null && this.materialRate !== '' as any ? Number(this.materialRate) : null,
      density: Number(this.density),
      sub_categories: this.subCategories
        .map((sub) => ({ id: sub.id || undefined, name: String(sub.name || '').trim() }))
        .filter((sub) => sub.name),
    };

    if (this.isEditMode() && this.selectedMaterialId) {
      this.api.put<MaterialItem>(`materials/${this.selectedMaterialId}`, payload).subscribe({
        next: () => {
          this.notification.success('Material updated successfully.');
          this.closeModal();
          this.loadMaterials();
        },
        error: (err) => this.notification.error(err.error?.error || 'Failed to update material.'),
      });
      return;
    }

    this.api.post<MaterialItem>('materials', payload).subscribe({
      next: () => {
        this.notification.success('Material added successfully.');
        this.closeModal();
        this.loadMaterials();
      },
      error: (err) => this.notification.error(err.error?.error || 'Failed to add material.'),
    });
  }

  onDeleteMaterial(id: number): void {
    this.dialogs.confirm({
      title: 'Delete material?',
      message: 'Are you sure you want to delete this material?',
      confirmText: 'Delete',
      tone: 'danger',
      icon: 'delete',
    }).subscribe((ok) => {
      if (!ok) return;
      this.api.delete(`materials/${id}`).subscribe({
        next: () => {
          this.notification.success('Material deleted successfully.');
          this.loadMaterials();
        },
        error: (err) => this.notification.error(err.error?.error || 'Failed to delete material.'),
      });
    });
  }
}
