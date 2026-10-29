import { Injectable, inject } from '@angular/core';
import { ApiService } from './api.service';
import { Observable } from 'rxjs';

export interface GlobalSearchResult {
  id: number;
  type: 'JobCard' | 'Customer' | 'Inquiry';
  title: string;
  subtitle: string;
  status: string | null;
  route: string;
}

export interface GlobalSearchResponse {
  results: GlobalSearchResult[];
}

@Injectable({
  providedIn: 'root'
})
export class GlobalSearchService {
  private readonly api = inject(ApiService);

  search(query: string): Observable<GlobalSearchResponse> {
    return this.api.get<GlobalSearchResponse>('search', { q: query });
  }
}
