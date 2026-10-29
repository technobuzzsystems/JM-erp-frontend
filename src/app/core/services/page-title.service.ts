import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class PageTitleService {
  readonly title = signal<string | null>(null);

  setTitle(newTitle: string | null) {
    this.title.set(newTitle);
  }
}
