import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  ApiErrorResponse,
  Role,
  RoleListQuery,
  RoleListResponse,
  RolePayload,
} from '../models/role.interface';

@Injectable({ providedIn: 'root' })
export class RoleService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/roles`;

  getRoles(query: RoleListQuery = {}): Observable<RoleListResponse> {
    let params = new HttpParams();

    if (query.search?.trim()) {
      params = params.set('search', query.search.trim());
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

    return this.http.get<RoleListResponse>(this.baseUrl, { params });
  }

  getRoleById(id: number): Observable<Role> {
    return this.http.get<Role>(`${this.baseUrl}/${id}`);
  }

  createRole(payload: RolePayload): Observable<Role> {
    return this.http.post<Role>(this.baseUrl, payload);
  }

  updateRole(id: number, payload: Partial<RolePayload>): Observable<Role> {
    return this.http.put<Role>(`${this.baseUrl}/${id}`, payload);
  }

  deleteRole(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/${id}`);
  }

  activateRole(id: number): Observable<Role> {
    return this.http.patch<Role>(`${this.baseUrl}/${id}/activate`, {});
  }

  deactivateRole(id: number): Observable<Role> {
    return this.http.patch<Role>(`${this.baseUrl}/${id}/deactivate`, {});
  }

  extractErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
    const err = error as { error?: ApiErrorResponse; message?: string };
    return err?.error?.error || err?.message || fallback;
  }
}
