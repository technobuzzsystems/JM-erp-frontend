import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { switchMap } from 'rxjs/operators';
import { FeatureService, OrganizationSummary } from '../../../../core/services/feature.service';
import { NotificationService } from '../../../../core/services/notification.service';

interface BusinessForm {
  name: string;
  code: string;
  status: 'ACTIVE' | 'SUSPENDED';
  admin_name: string;
  admin_email: string;
  admin_mobile: string;
  admin_password: string;
}

@Component({
  selector: 'app-supervisor-businesses',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="space-y-6">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 class="text-xl font-bold text-gray-900">Businesses</h2>
          <p class="mt-1 text-sm text-gray-500">Each business has one Admin. That Admin manages their own staff.</p>
        </div>
        <button type="button" (click)="startCreate()"
          class="h-11 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700">
          Create Business
        </button>
      </div>

      <form *ngIf="editorOpen()" (ngSubmit)="save()" class="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-bold text-gray-900">{{ editingId() ? 'Edit business' : 'New business and its Admin' }}</h3>
          <button type="button" (click)="closeEditor()" class="text-sm font-semibold text-gray-500">Cancel</button>
        </div>
        <div class="grid gap-4 md:grid-cols-2">
          <label class="block text-sm">
            <span class="mb-1 block font-medium text-gray-700">Business name</span>
            <input [(ngModel)]="form.name" name="name" required class="h-11 w-full rounded-xl border border-gray-200 px-3 outline-none focus:border-emerald-500" />
          </label>
          <label class="block text-sm">
            <span class="mb-1 block font-medium text-gray-700">Code</span>
            <input [(ngModel)]="form.code" name="code" [placeholder]="editingId() ? '' : 'Optional'" class="h-11 w-full rounded-xl border border-gray-200 px-3 outline-none focus:border-emerald-500" />
          </label>
          <label *ngIf="editingId()" class="block text-sm">
            <span class="mb-1 block font-medium text-gray-700">Status</span>
            <select [(ngModel)]="form.status" name="status" class="h-11 w-full rounded-xl border border-gray-200 px-3 outline-none focus:border-emerald-500">
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
          </label>
          <label class="block text-sm">
            <span class="mb-1 block font-medium text-gray-700">Admin name</span>
            <input [(ngModel)]="form.admin_name" name="admin_name" required class="h-11 w-full rounded-xl border border-gray-200 px-3 outline-none focus:border-emerald-500" />
          </label>
          <label class="block text-sm">
            <span class="mb-1 block font-medium text-gray-700">Admin email</span>
            <input type="email" [(ngModel)]="form.admin_email" name="admin_email" required class="h-11 w-full rounded-xl border border-gray-200 px-3 outline-none focus:border-emerald-500" />
          </label>
          <label class="block text-sm">
            <span class="mb-1 block font-medium text-gray-700">Admin mobile</span>
            <input [(ngModel)]="form.admin_mobile" name="admin_mobile" maxlength="10" class="h-11 w-full rounded-xl border border-gray-200 px-3 outline-none focus:border-emerald-500" />
          </label>
          <label class="block text-sm">
            <span class="mb-1 block font-medium text-gray-700">{{ editingId() ? 'Reset Admin password' : 'Admin password' }}</span>
            <input type="password" [(ngModel)]="form.admin_password" name="admin_password" [required]="!editingId()" autocomplete="new-password" class="h-11 w-full rounded-xl border border-gray-200 px-3 outline-none focus:border-emerald-500" />
            <span class="mt-1 block text-xs text-gray-500">{{ editingId() ? 'Leave blank to keep the current password.' : 'At least 8 characters, with upper, lower, number, and a symbol.' }}</span>
          </label>
        </div>
        <button type="submit" [disabled]="saving()" class="h-11 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white disabled:opacity-60">
          {{ saving() ? 'Saving...' : (editingId() ? 'Save business' : 'Create business') }}
        </button>
      </form>

      <div *ngIf="loading()" class="rounded-2xl border border-gray-200 bg-white p-8 text-sm text-gray-500">Loading businesses...</div>

      <div *ngIf="!loading()" class="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div class="overflow-x-auto">
          <table class="min-w-full text-left text-sm">
            <thead class="border-b border-gray-100 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th class="px-4 py-3 font-semibold">Business</th>
                <th class="px-4 py-3 font-semibold">Admin</th>
                <th class="px-4 py-3 font-semibold">Status</th>
                <th class="px-4 py-3 font-semibold">Features</th>
                <th class="px-4 py-3 font-semibold"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100">
              <tr *ngFor="let business of businesses()">
                <td class="px-4 py-4">
                  <p class="font-semibold text-gray-900">{{ business.name }}</p>
                  <p class="text-xs text-gray-500">{{ business.code }}</p>
                </td>
                <td class="px-4 py-4">
                  <p class="font-medium text-gray-900">{{ business.admin_name || 'No Admin' }}</p>
                  <p class="text-xs text-gray-500">{{ business.admin_email || '—' }}</p>
                </td>
                <td class="px-4 py-4">
                  <span class="rounded-full px-2.5 py-1 text-xs font-semibold"
                    [class.bg-emerald-50]="business.status === 'ACTIVE'"
                    [class.text-emerald-700]="business.status === 'ACTIVE'"
                    [class.bg-amber-50]="business.status !== 'ACTIVE'"
                    [class.text-amber-700]="business.status !== 'ACTIVE'">
                    {{ business.status === 'ACTIVE' ? 'Active' : 'Suspended' }}
                  </span>
                </td>
                <td class="px-4 py-4 text-gray-700">{{ business.enabled_feature_count }} / {{ business.feature_count }}</td>
                <td class="px-4 py-4">
                  <div class="flex flex-wrap justify-end gap-2">
                    <button type="button" (click)="toggleStatus(business)" class="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700">
                      {{ business.status === 'ACTIVE' ? 'Suspend' : 'Activate' }}
                    </button>
                    <button type="button" (click)="startEdit(business)" class="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700">Edit</button>
                    <a [routerLink]="['/supervisor/features']" [queryParams]="{ organizationId: business.id }" class="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">Manage Features</a>
                  </div>
                </td>
              </tr>
              <tr *ngIf="businesses().length === 0">
                <td colspan="5" class="px-4 py-8 text-center text-gray-500">No businesses yet.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class BusinessesComponent implements OnInit {
  private readonly featuresApi = inject(FeatureService);
  private readonly notification = inject(NotificationService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly editorOpen = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly businesses = signal<OrganizationSummary[]>([]);
  form: BusinessForm = this.emptyForm();

  ngOnInit(): void {
    this.reload();
  }

  startCreate(): void {
    this.editingId.set(null);
    this.form = this.emptyForm();
    this.editorOpen.set(true);
  }

  startEdit(business: OrganizationSummary): void {
    this.editingId.set(business.id);
    this.form = {
      name: business.name,
      code: business.code,
      status: business.status,
      admin_name: business.admin_name || '',
      admin_email: business.admin_email || '',
      admin_mobile: '',
      admin_password: '',
    };
    this.editorOpen.set(true);
  }

  closeEditor(): void {
    this.editorOpen.set(false);
    this.editingId.set(null);
  }

  save(): void {
    if (this.saving()) return;
    this.saving.set(true);
    const id = this.editingId();
    const request = id ? this.saveExisting(id) : this.createNew();
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.notification.success(id ? 'Business updated' : 'Business created');
        this.closeEditor();
        this.reload();
      },
      error: (error) => {
        this.saving.set(false);
        this.notification.error(error?.error?.error || 'Unable to save this business');
      },
    });
  }

  toggleStatus(business: OrganizationSummary): void {
    const status = business.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    this.featuresApi.updateOrganization(business.id, { status }).subscribe({
      next: () => {
        this.notification.success(status === 'ACTIVE' ? 'Business activated' : 'Business suspended');
        this.reload();
      },
      error: (error) => this.notification.error(error?.error?.error || 'Unable to update status'),
    });
  }

  private reload(): void {
    this.loading.set(true);
    this.featuresApi.listOrganizations().subscribe({
      next: (businesses) => {
        this.businesses.set(businesses);
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.notification.error(error?.error?.error || 'Unable to load businesses');
      },
    });
  }

  private createNew() {
    return this.featuresApi.createOrganization({
      name: this.form.name.trim(),
      code: this.form.code.trim() || undefined,
      admin: {
        full_name: this.form.admin_name.trim(),
        email: this.form.admin_email.trim(),
        mobile: this.form.admin_mobile.trim() || undefined,
        password: this.form.admin_password,
      },
    });
  }

  private saveExisting(id: number) {
    const admin: { full_name: string; email: string; mobile?: string; password?: string } = {
      full_name: this.form.admin_name.trim(),
      email: this.form.admin_email.trim(),
    };
    if (this.form.admin_mobile.trim()) {
      admin.mobile = this.form.admin_mobile.trim();
    }
    if (this.form.admin_password) {
      admin.password = this.form.admin_password;
    }
    return this.featuresApi.updateOrganization(id, {
      name: this.form.name.trim(),
      code: this.form.code.trim(),
      status: this.form.status,
    }).pipe(
      switchMap(() => this.featuresApi.updateOrganizationAdmin(id, admin))
    );
  }

  private emptyForm(): BusinessForm {
    return {
      name: '',
      code: '',
      status: 'ACTIVE',
      admin_name: '',
      admin_email: '',
      admin_mobile: '',
      admin_password: '',
    };
  }
}
