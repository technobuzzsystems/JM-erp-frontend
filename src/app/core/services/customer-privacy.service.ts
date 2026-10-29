import { Injectable, inject, signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, finalize, map, tap } from 'rxjs/operators';
import { ApiService } from './api.service';
import { toCustomerInitials } from '../utils/customer-initials';

const STORAGE_KEY = 'hide_customer_names';

interface CustomerNameVisibilityResponse {
  hide_customer_names: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class CustomerPrivacyService {
  private readonly api = inject(ApiService);
  readonly hideCustomerNames = signal(this.readStored());
  readonly saving = signal(false);

  load(): Observable<boolean> {
    return this.api.get<CustomerNameVisibilityResponse>('settings/customer-names').pipe(
      tap((response) => this.apply(Boolean(response?.hide_customer_names))),
      map((response) => Boolean(response?.hide_customer_names)),
      catchError(() => of(this.hideCustomerNames()))
    );
  }

  setHidden(hide: boolean): Observable<boolean> {
    this.saving.set(true);
    return this.api
      .put<CustomerNameVisibilityResponse>('settings/customer-names', { hide_customer_names: hide })
      .pipe(
        tap((response) => this.apply(Boolean(response?.hide_customer_names))),
        map((response) => Boolean(response?.hide_customer_names)),
        finalize(() => this.saving.set(false))
      );
  }

  label(value: string | null | undefined): string {
    const text = value ?? '';
    if (!this.hideCustomerNames()) {
      return text;
    }
    return toCustomerInitials(text);
  }

  private apply(hide: boolean): void {
    this.hideCustomerNames.set(hide);
    try {
      sessionStorage.setItem(STORAGE_KEY, hide ? 'true' : 'false');
    } catch {
      // Display still follows the in-memory flag when storage is blocked.
    }
  }

  private readStored(): boolean {
    try {
      return sessionStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }
}
