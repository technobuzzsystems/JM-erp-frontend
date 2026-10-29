import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

export type DialogTone = 'primary' | 'danger' | 'warning' | 'success';
export type DialogKind = 'confirm' | 'alert' | 'prompt' | 'confirm-checkbox';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  tone?: DialogTone;
  kind?: DialogKind;
  icon?: string;
  promptLabel?: string;
  promptPlaceholder?: string;
  promptValue?: string;
  promptRequired?: boolean;
  checkboxLabel?: string;
  checkboxDefault?: boolean;
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [MatDialogModule, FormsModule],
  template: `
    <div class="app-dialog" [attr.data-tone]="tone">
      <div class="app-dialog__icon" aria-hidden="true">
        <span class="material-symbols-outlined">{{ icon }}</span>
      </div>

      <h2 class="app-dialog__title">{{ data.title }}</h2>
      <p class="app-dialog__message">{{ data.message }}</p>

      @if (kind === 'confirm-checkbox') {
        <label class="app-dialog__field" style="display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 1.25rem; font-size: 14px; cursor: pointer;">
          <input type="checkbox" [ngModel]="checkboxValue()" (ngModelChange)="checkboxValue.set($event)" style="width: 16px; height: 16px; accent-color: #059669;">
          <span style="margin:0; font-weight: 600;">{{ data.checkboxLabel }}</span>
        </label>
      }

      @if (kind === 'prompt') {
        <label class="app-dialog__field">
          @if (data.promptLabel) {
            <span>{{ data.promptLabel }}</span>
          }
          <textarea
            class="app-dialog__input"
            rows="3"
            [placeholder]="data.promptPlaceholder || 'Type here...'"
            [ngModel]="promptValue()"
            (ngModelChange)="promptValue.set($event)"
            autofocus
          ></textarea>
        </label>
      }

      <div class="app-dialog__actions">
        @if (kind !== 'alert') {
          <button type="button" class="app-dialog__btn app-dialog__btn--ghost" (click)="cancel()">
            {{ data.cancelText || 'Cancel' }}
          </button>
        }
        <button
          type="button"
          class="app-dialog__btn app-dialog__btn--solid"
          [disabled]="kind === 'prompt' && data.promptRequired !== false && !promptValue().trim()"
          (click)="confirm()"
        >
          {{ data.confirmText || (kind === 'alert' ? 'OK' : 'Confirm') }}
        </button>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .app-dialog {
      padding: 1.75rem 1.5rem 1.35rem;
      text-align: center;
      animation: appDialogIn 0.22s ease-out;
    }
    @keyframes appDialogIn {
      from { opacity: 0; transform: translateY(10px) scale(0.96); }
      to { opacity: 1; transform: none; }
    }
    .app-dialog__icon {
      width: 3.5rem;
      height: 3.5rem;
      margin: 0 auto 1rem;
      border-radius: 999px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #ecfdf5;
      color: #059669;
    }
    .app-dialog[data-tone='danger'] .app-dialog__icon {
      background: #fff1f2;
      color: #e11d48;
    }
    .app-dialog[data-tone='warning'] .app-dialog__icon {
      background: #fffbeb;
      color: #d97706;
    }
    .app-dialog[data-tone='success'] .app-dialog__icon {
      background: #ecfdf5;
      color: #059669;
    }
    .app-dialog[data-tone='primary'] .app-dialog__icon {
      background: #eff6ff;
      color: #2563eb;
    }
    .app-dialog__icon .material-symbols-outlined {
      font-size: 28px;
      font-variation-settings: 'FILL' 1, 'wght' 500, 'GRAD' 0, 'opsz' 24;
    }
    .app-dialog__title {
      margin: 0;
      font-size: 1.125rem;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.02em;
    }
    .app-dialog__message {
      margin: 0.5rem 0 0;
      font-size: 0.875rem;
      line-height: 1.5;
      color: #64748b;
      white-space: pre-line;
    }
    .app-dialog__field {
      display: block;
      text-align: left;
      margin-top: 1rem;
      font-size: 0.75rem;
      font-weight: 700;
      color: #475569;
    }
    .app-dialog__input {
      margin-top: 0.4rem;
      width: 100%;
      border: 1px solid #e2e8f0;
      border-radius: 0.85rem;
      padding: 0.7rem 0.85rem;
      font-size: 0.875rem;
      color: #0f172a;
      resize: vertical;
      min-height: 5rem;
      outline: none;
      transition: border-color 0.15s, box-shadow 0.15s;
    }
    .app-dialog__input:focus {
      border-color: #10b981;
      box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.18);
    }
    .app-dialog__actions {
      display: flex;
      gap: 0.65rem;
      margin-top: 1.35rem;
    }
    .app-dialog__btn {
      flex: 1;
      border: 0;
      border-radius: 0.9rem;
      padding: 0.7rem 1rem;
      font-size: 0.875rem;
      font-weight: 700;
      cursor: pointer;
      transition: transform 0.12s, filter 0.12s, background 0.12s;
    }
    .app-dialog__btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .app-dialog__btn:not(:disabled):hover { filter: brightness(0.97); }
    .app-dialog__btn:not(:disabled):active { transform: scale(0.98); }
    .app-dialog__btn--ghost {
      background: #f8fafc;
      color: #334155;
      border: 1px solid #e2e8f0;
    }
    .app-dialog__btn--solid {
      background: #059669;
      color: #fff;
      box-shadow: 0 8px 16px -8px rgba(5, 150, 105, 0.7);
    }
    .app-dialog[data-tone='danger'] .app-dialog__btn--solid {
      background: #e11d48;
      box-shadow: 0 8px 16px -8px rgba(225, 29, 72, 0.7);
    }
    .app-dialog[data-tone='warning'] .app-dialog__btn--solid {
      background: #d97706;
      box-shadow: 0 8px 16px -8px rgba(217, 119, 6, 0.7);
    }
    .app-dialog[data-tone='primary'] .app-dialog__btn--solid {
      background: #2563eb;
      box-shadow: 0 8px 16px -8px rgba(37, 99, 235, 0.7);
    }
  `],
})
export class ConfirmDialogComponent {
  readonly data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<ConfirmDialogComponent, any>);

  readonly kind: DialogKind = this.data.kind || 'confirm';
  readonly tone: DialogTone = this.data.tone || (this.kind === 'alert' ? 'primary' : 'success');
  readonly icon = this.data.icon || this.defaultIcon();
  readonly promptValue = signal(this.data.promptValue || '');
  readonly checkboxValue = signal(this.data.checkboxDefault !== false);

  private defaultIcon(): string {
    if (this.kind === 'prompt') return 'edit_note';
    if (this.kind === 'alert') return 'info';
    if (this.tone === 'danger') return 'error';
    if (this.tone === 'warning') return 'warning';
    if (this.tone === 'primary') return 'help';
    return 'play_circle';
  }

  cancel(): void {
    if (this.kind === 'prompt') this.dialogRef.close(null);
    else if (this.kind === 'confirm-checkbox') this.dialogRef.close({ confirmed: false });
    else this.dialogRef.close(false);
  }

  confirm(): void {
    if (this.kind === 'prompt') {
      const value = this.promptValue().trim();
      if (this.data.promptRequired !== false && !value) return;
      this.dialogRef.close(value);
      return;
    }
    if (this.kind === 'confirm-checkbox') {
      this.dialogRef.close({ confirmed: true, checked: this.checkboxValue() });
      return;
    }
    this.dialogRef.close(true);
  }
}
