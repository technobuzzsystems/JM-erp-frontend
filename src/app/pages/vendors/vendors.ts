import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { DialogService } from '../../core/services/dialog.service';

@Component({
  selector: 'app-vendors',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6">
      
      <!-- Top Title and Create Trigger -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Vendor Master</h2>
          <p class="text-xs text-gray-500">Manage supplier accounts, contact information, tax codes, and addresses.</p>
        </div>
        <button *ngIf="canCreate()" (click)="openCreateModal()" 
                class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg shadow-emerald-950/20 flex items-center gap-2 self-start sm:self-auto transition-all">
          <span>➕</span> Register Vendor
        </button>
      </div>

      <!-- Search & Filters -->
      <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm space-y-4">
        <div class="max-w-md">
          <input type="text" 
                 [(ngModel)]="searchQuery" 
                 (ngModelChange)="loadVendors()"
                 class="w-full px-4 py-3 rounded-xl bg-white/80 border border-gray-200 text-sm outline-none focus:border-emerald-500 transition-colors"
                 placeholder="🔍 Search vendors by name, code, contact or mobile...">
        </div>

        <!-- Table View -->
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="text-gray-500 border-b border-gray-200 dark:border-gray-200 ">
                <th class="py-3 px-3">Vendor Code</th>
                <th class="py-3 px-3">Vendor Name</th>
                <th class="py-3 px-3">Contact Person</th>
                <th class="py-3 px-3">Mobile & Email</th>
                <th class="py-3 px-3">GST Number</th>
                <th class="py-3 px-3">Location (City/State)</th>
                <th class="py-3 px-3">Status</th>
                <th class="py-3 px-3 text-right" *ngIf="canManage()">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let v of vendors()" class="border-b border-gray-200 dark:border-gray-200 hover:bg-gray-50/50 dark:hover:bg-gray-100/50 transition-all">
                <td class="py-4 px-3 font-mono font-semibold text-emerald-400">{{ v.vendor_code }}</td>
                <td class="py-4 px-3">
                  <div class="font-semibold text-gray-900">{{ v.vendor_name }}</div>
                  <div class="text-[10px] text-gray-500 truncate max-w-[150px]">{{ v.address }}</div>
                </td>
                <td class="py-4 px-3 text-gray-900">{{ v.contact_person || 'N/A' }}</td>
                <td class="py-4 px-3">
                  <div class="text-gray-900 font-semibold">{{ v.mobile || 'N/A' }}</div>
                  <div class="text-[10px] text-gray-500">{{ v.email || 'N/A' }}</div>
                </td>
                <td class="py-4 px-3 font-mono">{{ v.gst_number || 'N/A' }}</td>
                <td class="py-4 px-3">
                  <div class="text-gray-900">{{ v.city }}</div>
                  <div class="text-[10px] text-gray-500">{{ v.state }}</div>
                </td>
                <td class="py-4 px-3">
                  <span class="px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-wider"
                        [ngClass]="v.status === 'Active' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'">
                    {{ v.status }}
                  </span>
                </td>
                <td class="py-4 px-3 text-right space-x-2 whitespace-nowrap" *ngIf="canManage()">
                  <button *ngIf="canEdit()" (click)="openEditModal(v)" class="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500 text-amber-500 hover:text-white rounded-lg font-semibold transition-all">
                    Edit
                  </button>
                  <button *ngIf="canDelete()" (click)="onDeleteVendor(v.id)" class="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white rounded-lg font-semibold transition-all">
                    Delete
                  </button>
                </td>
              </tr>
              <tr *ngIf="!vendors().length">
                <td colspan="8" class="text-center py-6 text-gray-500">No vendors found.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Add/Edit Vendor Modal -->
      <div *ngIf="showModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-lg p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl border border-gray-200 bg-white space-y-4 max-h-[90vh] overflow-y-auto">
          <h3 class="font-bold text-lg border-b border-gray-200 pb-3">
            {{ isEditMode() ? 'Modify Vendor details' : 'Register New Vendor' }}
          </h3>
          
          <form (ngSubmit)="onSubmit()" class="space-y-4 text-xs">
            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-gray-500 mb-1">Vendor Name</label>
                <input type="text" [(ngModel)]="vendorName" name="vendorName" required class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500">
              </div>
              <div>
                <label class="block text-gray-500 mb-1">Contact Person</label>
                <input type="text" [(ngModel)]="contactPerson" name="contactPerson" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500">
              </div>
            </div>

            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-gray-500 mb-1">Mobile</label>
                <input type="text" [(ngModel)]="mobile" name="mobile" pattern="^[0-9]{10}$" maxlength="10" #vendorMobileCtrl="ngModel"
                       (input)="mobile = mobile.replace(/[^0-9]/g, '').slice(0, 10)"
                       placeholder="10-digit mobile number"
                       class="w-full p-2.5 rounded-lg bg-white border outline-none text-gray-900 transition-colors"
                       [ngClass]="vendorMobileCtrl.invalid && vendorMobileCtrl.touched ? 'border-rose-500 focus:border-rose-500 ring-1 ring-rose-500/20' : 'border-gray-200 focus:border-emerald-500'">
                <div *ngIf="vendorMobileCtrl.invalid && vendorMobileCtrl.touched" class="text-rose-500 mt-1 text-[10px] font-medium">
                  Please enter a valid 10-digit mobile number
                </div>
              </div>
              <div>
                <label class="block text-gray-500 mb-1">Email</label>
                <input type="email" [(ngModel)]="email" name="email" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500">
              </div>
            </div>

            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-gray-500 mb-1">GST Number</label>
                <input type="text" [(ngModel)]="gstNumber" name="gstNumber" placeholder="e.g. 27AAAAA1111A1Z1" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500">
              </div>
              <div>
                <label class="block text-gray-500 mb-1">Status</label>
                <select [(ngModel)]="status" name="status" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500">
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-gray-500 mb-1">Street Address</label>
              <textarea [(ngModel)]="address" name="address" rows="2" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500"></textarea>
            </div>

            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-gray-500 mb-1">City</label>
                <input type="text" [(ngModel)]="city" name="city" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500">
              </div>
              <div>
                <label class="block text-gray-500 mb-1">State</label>
                <input type="text" [(ngModel)]="state" name="state" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500">
              </div>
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
export class VendorsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly dialogs = inject(DialogService);

  canCreate(): boolean {
    return this.auth.hasPermission('vendors.create');
  }

  canEdit(): boolean {
    return this.auth.hasPermission('vendors.edit');
  }

  canDelete(): boolean {
    return this.auth.hasPermission('vendors.delete');
  }

  canManage(): boolean {
    return this.canEdit() || this.canDelete();
  }

  vendors = signal<any[]>([]);
  searchQuery = '';

  // Modal State
  showModal = signal<boolean>(false);
  isEditMode = signal<boolean>(false);
  selectedVendorId: number | null = null;

  // Form Properties
  vendorName = '';
  contactPerson = '';
  mobile = '';
  email = '';
  gstNumber = '';
  address = '';
  city = '';
  state = '';
  status = 'Active';

  ngOnInit() {
    this.loadVendors();
  }

  loadVendors() {
    const params: any = {};
    if (this.searchQuery) {
      params.search = this.searchQuery;
    }
    this.api.get<any>('vendors', params).subscribe({
      next: (res) => {
        this.vendors.set(res.vendors || []);
      },
      error: (err) => {
        console.error(err);
        this.notification.error('Failed to load vendors.');
      }
    });
  }

  openCreateModal() {
    this.isEditMode.set(false);
    this.selectedVendorId = null;
    this.vendorName = '';
    this.contactPerson = '';
    this.mobile = '';
    this.email = '';
    this.gstNumber = '';
    this.address = '';
    this.city = '';
    this.state = '';
    this.status = 'Active';
    this.showModal.set(true);
  }

  openEditModal(vendor: any) {
    this.isEditMode.set(true);
    this.selectedVendorId = vendor.id;
    this.vendorName = vendor.vendor_name;
    this.contactPerson = vendor.contact_person || '';
    this.mobile = vendor.mobile || '';
    this.email = vendor.email || '';
    this.gstNumber = vendor.gst_number || '';
    this.address = vendor.address || '';
    this.city = vendor.city || '';
    this.state = vendor.state || '';
    this.status = vendor.status || 'Active';
    this.showModal.set(true);
  }

  closeModal() {
    this.showModal.set(false);
  }

  onSubmit() {
    if (!this.vendorName) {
      this.notification.error('Vendor Name is required.');
      return;
    }

    if (this.mobile && !/^\d{10}$/.test(this.mobile.trim())) {
      this.notification.error('Please enter a valid 10-digit mobile number.');
      return;
    }

    const payload = {
      vendor_name: this.vendorName,
      contact_person: this.contactPerson || null,
      mobile: this.mobile || null,
      email: this.email || null,
      gst_number: this.gstNumber || null,
      address: this.address || null,
      city: this.city || null,
      state: this.state || null,
      status: this.status
    };

    if (this.isEditMode() && this.selectedVendorId) {
      this.api.put<any>(`vendors/${this.selectedVendorId}`, payload).subscribe({
        next: () => {
          this.notification.success('Vendor details updated successfully.');
          this.closeModal();
          this.loadVendors();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to update vendor.');
        }
      });
    } else {
      this.api.post<any>('vendors', payload).subscribe({
        next: () => {
          this.notification.success('Vendor registered successfully.');
          this.closeModal();
          this.loadVendors();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to register vendor.');
        }
      });
    }
  }

  onDeleteVendor(id: number) {
    this.dialogs.confirm({
      title: 'Delete vendor?',
      message: 'Are you sure you want to delete this vendor? This action cannot be undone.',
      confirmText: 'Delete',
      tone: 'danger',
      icon: 'delete',
    }).subscribe((ok) => {
      if (!ok) return;
      this.api.delete<any>(`vendors/${id}`).subscribe({
        next: () => {
          this.notification.success('Vendor deleted successfully.');
          this.loadVendors();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to delete vendor.');
        }
      });
    });
  }
}
