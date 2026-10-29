import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface BreadcrumbItem {
  label: string;
  link?: string;
}

@Component({
  selector: 'app-breadcrumb',
  standalone: true,
  imports: [RouterLink],
  template: `
    <nav class="text-xs text-gray-500 flex items-center gap-2 flex-wrap" aria-label="Breadcrumb">
      @for (item of items(); track item.label; let last = $last) {
        @if (!last && item.link) {
          <a [routerLink]="item.link" class="hover:text-emerald-400 transition-colors">{{ item.label }}</a>
          <span>/</span>
        } @else {
          <span class="text-gray-900 font-semibold">{{ item.label }}</span>
        }
      }
    </nav>
  `,
})
export class BreadcrumbComponent {
  readonly items = input.required<BreadcrumbItem[]>();
}
