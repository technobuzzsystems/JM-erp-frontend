import {
  Directive,
  TemplateRef,
  ViewContainerRef,
  inject,
  input,
  effect,
} from '@angular/core';
import { AuthService } from '../services/auth.service';

@Directive({
  selector: '[hasPermission]',
  standalone: true,
})
export class HasPermissionDirective {
  readonly hasPermission = input.required<string | string[]>();
  readonly hasPermissionMode = input<'any' | 'all'>('any');

  private readonly auth = inject(AuthService);
  private readonly templateRef = inject(TemplateRef<unknown>);
  private readonly viewContainer = inject(ViewContainerRef);

  constructor() {
    effect(() => {
      this.auth.permissions();
      this.render(this.hasPermission(), this.hasPermissionMode());
    });
  }

  private render(required: string | string[], mode: 'any' | 'all'): void {
    const codes = (Array.isArray(required) ? required : [required]).map(code => code.trim().toLowerCase());
    const allowed =
      mode === 'all'
        ? codes.every(code => this.auth.hasPermission(code))
        : codes.some(code => this.auth.hasPermission(code));

    this.viewContainer.clear();
    if (allowed) {
      this.viewContainer.createEmbeddedView(this.templateRef);
    }
  }
}
