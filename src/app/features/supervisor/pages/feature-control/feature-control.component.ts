import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { FeatureFlagRecord, FeatureService, OrganizationSummary } from '../../../../core/services/feature.service';
import { NotificationService } from '../../../../core/services/notification.service';

const CATEGORY_ORDER = [
  'Core Workflow',
  'Inventory & Purchase',
  'Client-Specific Features',
  'Optional Integrations',
];

@Component({
  selector: 'app-feature-control',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6">
      <div class="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 class="text-xl font-bold text-gray-900">Feature Control</h2>
          <p class="mt-1 text-sm text-gray-500">Turn modules on or off for the selected business. Changes apply only to that business.</p>
        </div>
        <div class="flex w-full flex-col gap-3 sm:flex-row lg:max-w-xl">
          <select
            class="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none focus:border-emerald-500"
            [ngModel]="selectedId()"
            (ngModelChange)="selectBusiness($event)">
            <option [ngValue]="null" disabled>Select a business</option>
            <option *ngFor="let business of businesses()" [ngValue]="business.id">
              {{ business.name }} ({{ business.code }})
            </option>
          </select>
          <input
            type="search"
            [ngModel]="search()"
            (ngModelChange)="search.set($event)"
            placeholder="Search features"
            class="h-11 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm text-gray-900 outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      <div *ngIf="loading()" class="rounded-2xl border border-gray-200 bg-white p-8 text-sm text-gray-500">
        Loading features...
      </div>

      <div *ngIf="!loading() && !selectedId()" class="rounded-2xl border border-gray-200 bg-white p-8 text-sm text-gray-500">
        Select a business to manage its features.
      </div>

      <div *ngIf="!loading() && selectedId() && grouped().length === 0" class="rounded-2xl border border-gray-200 bg-white p-8 text-sm text-gray-500">
        No features match that search.
      </div>

      <section *ngFor="let group of grouped()" class="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div class="border-b border-gray-100 px-5 py-4">
          <h3 class="text-sm font-bold uppercase tracking-wide text-gray-500">{{ group.category }}</h3>
        </div>
        <div class="divide-y divide-gray-100">
          <div *ngFor="let feature of group.features" class="flex items-center justify-between gap-4 px-5 py-4">
            <div class="min-w-0">
              <p class="text-sm font-semibold text-gray-900">{{ feature.name }}</p>
              <p class="mt-1 text-xs text-gray-500">{{ feature.description || feature.key }}</p>
            </div>
            <button
              type="button"
              role="switch"
              [attr.aria-checked]="feature.is_enabled"
              [attr.aria-label]="'Toggle ' + feature.name"
              [disabled]="savingKey() === feature.key"
              (click)="toggle(feature)"
              class="relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60"
              [class.bg-emerald-600]="feature.is_enabled"
              [class.bg-gray-300]="!feature.is_enabled">
              <span
                class="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform"
                [class.translate-x-5]="feature.is_enabled"></span>
            </button>
          </div>
        </div>
      </section>
    </div>
  `,
})
export class FeatureControlComponent implements OnInit {
  private readonly featuresApi = inject(FeatureService);
  private readonly notification = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly loading = signal(true);
  readonly savingKey = signal<string | null>(null);
  readonly features = signal<FeatureFlagRecord[]>([]);
  readonly businesses = signal<OrganizationSummary[]>([]);
  readonly selectedId = signal<number | null>(null);
  readonly search = signal('');

  readonly grouped = computed(() => {
    const query = this.search().trim().toLowerCase();
    const matched = this.features().filter((feature) => {
      if (!query) return true;
      return [feature.name, feature.key, feature.description, feature.category]
        .join(' ')
        .toLowerCase()
        .includes(query);
    });

    const byCategory = new Map<string, FeatureFlagRecord[]>();
    for (const feature of matched) {
      const list = byCategory.get(feature.category) ?? [];
      list.push(feature);
      byCategory.set(feature.category, list);
    }

    const ordered = CATEGORY_ORDER
      .filter((category) => byCategory.has(category))
      .map((category) => ({ category, features: byCategory.get(category)! }));

    for (const [category, features] of byCategory) {
      if (!CATEGORY_ORDER.includes(category)) {
        ordered.push({ category, features });
      }
    }

    return ordered;
  });

  ngOnInit(): void {
    const requested = Number(this.route.snapshot.queryParamMap.get('organizationId'));
    this.featuresApi.listOrganizations().subscribe({
      next: (businesses) => {
        this.businesses.set(businesses);
        const match = businesses.find((business) => business.id === requested);
        const initial = match?.id ?? businesses[0]?.id ?? null;
        if (initial) {
          this.selectBusiness(initial, false);
        } else {
          this.loading.set(false);
        }
      },
      error: (error) => {
        this.loading.set(false);
        this.notification.error(error?.error?.error || 'Unable to load businesses');
      },
    });
  }

  selectBusiness(organizationId: number | string | null, updateUrl = true): void {
    const id = Number(organizationId);
    if (!id) return;
    this.selectedId.set(id);
    this.loading.set(true);
    if (updateUrl) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { organizationId: id },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }
    this.featuresApi.listOrganizationFeatures(id).subscribe({
      next: (features) => {
        this.features.set(features);
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.notification.error(error?.error?.error || 'Unable to load feature flags');
      },
    });
  }

  toggle(feature: FeatureFlagRecord): void {
    const organizationId = this.selectedId();
    if (!organizationId || this.savingKey()) return;
    const nextEnabled = !feature.is_enabled;
    this.savingKey.set(feature.key);
    this.featuresApi.updateOrganizationFeature(organizationId, feature.key, nextEnabled).subscribe({
      next: (response) => {
        this.features.set(response.features ?? []);
        this.savingKey.set(null);
        this.notification.success(`${feature.name} ${nextEnabled ? 'enabled' : 'disabled'}`);
      },
      error: (error) => {
        this.savingKey.set(null);
        this.notification.error(error?.error?.error || 'Unable to update this feature');
      },
    });
  }
}
