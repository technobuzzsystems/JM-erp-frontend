import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  ApiErrorResponse,
  PermissionsGroupedResponse,
  RolePermissionResponse,
  RolePermissionUpdateRequest,
} from '../models/role-permission.interface';

@Injectable({ providedIn: 'root' })
export class RolePermissionService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = environment.apiBaseUrl;

  getAllPermissionsGrouped(status: 'Active' | 'Inactive' | '' = 'Active'): Observable<PermissionsGroupedResponse> {
    let params = new HttpParams();
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<PermissionsGroupedResponse>(`${this.apiBaseUrl}/permissions/by-module`, { params });
  }

  getRolePermissions(roleId: number): Observable<RolePermissionResponse> {
    return this.http.get<RolePermissionResponse>(`${this.apiBaseUrl}/roles/${roleId}/permissions`);
  }

  replaceRolePermissions(roleId: number, payload: RolePermissionUpdateRequest): Observable<RolePermissionResponse> {
    return this.http.put<RolePermissionResponse>(`${this.apiBaseUrl}/roles/${roleId}/permissions`, payload);
  }

  extractErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
    const err = error as { error?: ApiErrorResponse; message?: string };
    return err?.error?.error || err?.message || fallback;
  }
}
