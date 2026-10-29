import { Injectable, signal, effect } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  darkMode = signal<boolean>(false);

  constructor() {
    // Force Light Mode for the Enterprise Theme
    this.darkMode.set(false);

    // Effect to apply theme class
    effect(() => {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('dark-mode', 'false');
    });
  }

  toggleTheme() {
    this.darkMode.update(val => !val);
  }
}
