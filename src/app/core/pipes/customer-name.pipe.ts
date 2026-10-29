import { Pipe, PipeTransform, inject } from '@angular/core';
import { CustomerPrivacyService } from '../services/customer-privacy.service';

@Pipe({
  name: 'customerName',
  standalone: true,
  pure: false,
})
export class CustomerNamePipe implements PipeTransform {
  private readonly privacy = inject(CustomerPrivacyService);

  transform(value: string | null | undefined): string {
    return this.privacy.label(value);
  }
}
