import { Injectable, inject, signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { isPlatformSupervisor } from '../constants/role.constants';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';

export interface FeatureFlagRecord {
  id: number;
  key: string;
  name: string;
  category: string;
  description: string | null;
  is_enabled: boolean;
  updated_by: number | null;
  updated_at?: string;
}

export interface OrganizationSummary {
  id: number;
  name: string;
  code: string;
  status: 'ACTIVE' | 'SUSPENDED';
  contact_email: string | null;
  contact_phone: string | null;
  admin_id: number | null;
  admin_name: string | null;
  admin_email: string | null;
  enabled_feature_count: number;
  feature_count: number;
}

export interface OrganizationPayload {
  name: string;
  code?: string;
  contact_email?: string;
  contact_phone?: string;
  status?: 'ACTIVE' | 'SUSPENDED';
  admin?: {
    full_name: string;
    email: string;
    mobile?: string;
    password: string;
    username?: string;
  };
}

export interface FeatureFlagUpdateResponse {
  updated: FeatureFlagRecord[];
  features: FeatureFlagRecord[];
}

@Injectable({
  providedIn: 'root',
})
export class FeatureService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  readonly flags = signal<Record<string, boolean>>({});
  readonly ready = signal(false);

  refresh(): Observable<Record<string, boolean>> {
    return this.api.get<Record<string, boolean>>('features/enabled').pipe(
      tap((flags) => this.applyEnabledMap(flags)),
      catchError(() => of(this.flags()))
    );
  }

  isEnabled(featureKey: string): boolean {
    if (!this.ready()) {
      return true;
    }
    return this.flags()[featureKey] === true;
  }

  isSupervisor(): boolean {
    return isPlatformSupervisor(this.auth.currentUser());
  }

  applyEnabledMap(flags: Record<string, boolean> | null | undefined): void {
    this.flags.set(flags ?? {});
    this.ready.set(true);
  }

  listOrganizations(): Observable<OrganizationSummary[]> {
    return this.api.get<{ organizations: OrganizationSummary[] }>('supervisor/organizations').pipe(
      map((response) => response.organizations ?? [])
    );
  }

  createOrganization(payload: OrganizationPayload): Observable<OrganizationSummary> {
    return this.api.post<OrganizationSummary>('supervisor/organizations', payload);
  }

  updateOrganization(id: number, payload: Partial<OrganizationPayload>): Observable<OrganizationSummary> {
    return this.api.put<OrganizationSummary>(`supervisor/organizations/${id}`, payload);
  }

  updateOrganizationAdmin(id: number, payload: {
    full_name?: string;
    email?: string;
    mobile?: string;
    password?: string;
  }): Observable<unknown> {
    return this.api.put(`supervisor/organizations/${id}/admin`, payload);
  }

  listOrganizationFeatures(organizationId: number): Observable<FeatureFlagRecord[]> {
    return this.api.get<{ features: FeatureFlagRecord[] }>(`supervisor/organizations/${organizationId}/features`).pipe(
      map((response) => response.features ?? [])
    );
  }

  updateOrganizationFeature(organizationId: number, key: string, isEnabled: boolean): Observable<FeatureFlagUpdateResponse> {
    return this.api.put<FeatureFlagUpdateResponse>(`supervisor/organizations/${organizationId}/features`, {
      key,
      is_enabled: isEnabled,
    });
  }

  listSupervisorFeatures(): Observable<FeatureFlagRecord[]> {
    return this.api.get<{ features: FeatureFlagRecord[] }>('supervisor/features').pipe(
      map((response) => response.features ?? [])
    );
  }

  updateFeature(key: string, isEnabled: boolean): Observable<FeatureFlagUpdateResponse> {
    return this.api.put<FeatureFlagUpdateResponse>('supervisor/features', {
      key,
      is_enabled: isEnabled,
    });
  }
}
