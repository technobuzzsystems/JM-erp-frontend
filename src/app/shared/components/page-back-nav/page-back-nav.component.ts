import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-page-back-nav',
  standalone: true,
  imports: [RouterLink],
  template: `
    <a [routerLink]="route()" class="erp-back-link">
      <span aria-hidden="true">←</span>
      <span>{{ label() }}</span>
    </a>
  `,
})
export class PageBackNavComponent {
  readonly label = input.required<string>();
  readonly route = input.required<string>();
}
