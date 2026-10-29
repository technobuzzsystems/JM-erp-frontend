import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { DialogService } from '../../core/services/dialog.service';

@Component({
  selector: 'app-units',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <!-- Main Unit Master Page -->
    <div class="space-y-6">
      
      <!-- Top Title and Create Trigger -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Unit Master</h2>
          <p class="text-xs text-gray-500">Manage stock and measurement units (e.g. PCS, KG, BOX, SHEET).</p>
        </div>
        <button *ngIf="canCreate()" (click)="openCreateModal()" 
                class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg shadow-emerald-950/20 flex items-center gap-2 self-start sm:self-auto transition-all">
          <span>➕</span> Register Unit
        </button>
      </div>

      <!-- Search & Filters -->
      <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm space-y-4">
        <div class="max-w-md">
          <input type="text" 
                 [(ngModel)]="searchQuery" 
                 (ngModelChange)="loadUnits()"
                 class="w-full px-4 py-3 rounded-xl bg-white/80 border border-gray-200 text-sm outline-none focus:border-emerald-500 transition-colors"
                 placeholder="🔍 Search units by name or short code...">
        </div>

        <!-- Table View -->
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="text-gray-500 border-b border-gray-200 dark:border-gray-200 ">
                <th class="py-3 px-3">Unit Name</th>
                <th class="py-3 px-3">Short Code / Symbol</th>
                <th class="py-3 px-3 text-right" *ngIf="canManage()">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let u of units()" class="border-b border-gray-200 dark:border-gray-200 hover:bg-gray-50/50 dark:hover:bg-gray-100/50 transition-all">
                <td class="py-4 px-3">
                  <div class="font-semibold text-gray-900">{{ u.unit_name }}</div>
                </td>
                <td class="py-4 px-3">
                  <span class="px-2.5 py-1 text-[10px] font-mono font-bold tracking-wider rounded-lg bg-teal-500/10 text-teal-400 border border-teal-500/20 uppercase">
                    {{ u.short_name }}
                  </span>
                </td>
                <td class="py-4 px-3 text-right space-x-2" *ngIf="canManage()">
                  <button *ngIf="canEdit()" (click)="openEditModal(u)" class="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500 text-amber-500 hover:text-white rounded-lg font-semibold transition-all font-sans">
                    Edit
                  </button>
                  <button *ngIf="canDelete()" (click)="onDeleteUnit(u.id)" class="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white rounded-lg font-semibold transition-all font-sans">
                    Delete
                  </button>
                </td>
              </tr>
              <tr *ngIf="!units().length">
                <td colspan="3" class="text-center py-6 text-gray-500">No measurement units found.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Add/Edit Unit Modal -->
      <div *ngIf="showModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-md p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl border border-gray-200 bg-white space-y-4">
          <h3 class="font-bold text-lg border-b border-gray-200 pb-3">
            {{ isEditMode() ? 'Modify Unit Details' : 'Register New Unit' }}
          </h3>
          
          <form (ngSubmit)="onSubmit()" class="space-y-4 text-xs">
            <div>
              <label class="block text-gray-500 mb-1">Unit Name</label>
              <input type="text" 
                     [(ngModel)]="unitName" 
                     name="unitName" 
                     required 
                     placeholder="e.g. Pieces, Kilograms"
                     class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500 text-gray-900">
            </div>

            <div>
              <label class="block text-gray-500 mb-1">Short Code / Symbol</label>
              <input type="text" 
                     [(ngModel)]="shortName" 
                     name="shortName" 
                     required 
                     placeholder="e.g. PCS, KG"
                     class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500 text-gray-900">
            </div>

            <div class="flex justify-end gap-3 pt-3 border-t border-slate-850">
              <button type="button" (click)="closeModal()" class="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold transition-colors">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold text-white transition-colors">Save</button>
            </div>
          </form>
        </div>
      </div>

    </div>
  `
})
export class UnitsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly dialogs = inject(DialogService);

  canCreate(): boolean {
    return this.auth.hasPermission('units.create');
  }

  canEdit(): boolean {
    return this.auth.hasPermission('units.edit');
  }

  canDelete(): boolean {
    return this.auth.hasPermission('units.delete');
  }

  canManage(): boolean {
    return this.canEdit() || this.canDelete();
  }

  units = signal<any[]>([]);
  searchQuery = '';

  // Modal State
  showModal = signal<boolean>(false);
  isEditMode = signal<boolean>(false);
  selectedUnitId: number | null = null;

  // Form Properties
  unitName = '';
  shortName = '';

  ngOnInit() {
    this.loadUnits();
  }

  loadUnits() {
    const params: any = {};
    if (this.searchQuery) {
      params.search = this.searchQuery;
    }
    this.api.get<any>('units', params).subscribe({
      next: (res) => {
        this.units.set(res.units || []);
      },
      error: (err) => {
        console.error(err);
        this.notification.error('Failed to load measurement units.');
      }
    });
  }

  openCreateModal() {
    this.isEditMode.set(false);
    this.selectedUnitId = null;
    this.unitName = '';
    this.shortName = '';
    this.showModal.set(true);
  }

  openEditModal(unit: any) {
    this.isEditMode.set(true);
    this.selectedUnitId = unit.id;
    this.unitName = unit.unit_name;
    this.shortName = unit.short_name;
    this.showModal.set(true);
  }

  closeModal() {
    this.showModal.set(false);
  }

  onSubmit() {
    if (!this.unitName || !this.shortName) {
      this.notification.error('Both Unit Name and Short Code are required.');
      return;
    }

    const payload = {
      unit_name: this.unitName,
      short_name: this.shortName
    };

    if (this.isEditMode() && this.selectedUnitId) {
      this.api.put<any>(`units/${this.selectedUnitId}`, payload).subscribe({
        next: () => {
          this.notification.success('Unit updated successfully.');
          this.closeModal();
          this.loadUnits();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to update unit.');
        }
      });
    } else {
      this.api.post<any>('units', payload).subscribe({
        next: () => {
          this.notification.success('Unit registered successfully.');
          this.closeModal();
          this.loadUnits();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to register unit.');
        }
      });
    }
  }

  onDeleteUnit(id: number) {
    this.dialogs.confirm({
      title: 'Delete unit?',
      message: 'Are you sure you want to delete this measurement unit?',
      confirmText: 'Delete',
      tone: 'danger',
      icon: 'delete',
    }).subscribe((ok) => {
      if (!ok) return;
      this.api.delete<any>(`units/${id}`).subscribe({
        next: () => {
          this.notification.success('Unit deleted successfully.');
          this.loadUnits();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to delete unit.');
        }
      });
    });
  }
}
