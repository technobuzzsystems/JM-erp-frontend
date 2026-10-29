import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  ApiErrorResponse,
  Permission,
  PermissionListQuery,
  PermissionListResponse,
  PermissionPayload,
} from '../models/permission.interface';

@Injectable({ providedIn: 'root' })
export class PermissionService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/permissions`;

  getPermissions(query: PermissionListQuery = {}): Observable<PermissionListResponse> {
    let params = new HttpParams();

    if (query.search?.trim()) {
      params = params.set('search', query.search.trim());
    }
    if (query.module?.trim()) {
      params = params.set('module', query.module.trim());
    }
    if (query.status) {
      params = params.set('status', query.status);
    }
    if (query.page) {
      params = params.set('page', String(query.page));
    }
    if (query.limit) {
      params = params.set('limit', String(query.limit));
    }
    if (query.sortBy) {
      params = params.set('sortBy', query.sortBy);
    }
    if (query.sortOrder) {
      params = params.set('sortOrder', query.sortOrder);
    }

    return this.http.get<PermissionListResponse>(this.baseUrl, { params });
  }

  getPermissionById(id: number): Observable<Permission> {
    return this.http.get<Permission>(`${this.baseUrl}/${id}`);
  }

  createPermission(payload: PermissionPayload): Observable<Permission> {
    return this.http.post<Permission>(this.baseUrl, payload);
  }

  updatePermission(id: number, payload: Partial<PermissionPayload>): Observable<Permission> {
    return this.http.put<Permission>(`${this.baseUrl}/${id}`, payload);
  }

  deletePermission(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/${id}`);
  }

  extractErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
    const err = error as { error?: ApiErrorResponse; message?: string };
    return err?.error?.error || err?.message || fallback;
  }
}
