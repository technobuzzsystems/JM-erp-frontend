import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';
import { resolveLandingRoute } from '../../core/utils/navigation.helper';
import { FeatureService } from '../../core/services/feature.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="min-h-screen w-full flex items-center justify-center bg-[#FAFAFA] font-sans text-gray-500 relative overflow-hidden font-[Inter]">
      <!-- Animated Background Elements -->
      <div class="absolute inset-0 bg-[#FAFAFA]"></div>
      <div class="absolute top-[-10%] right-[-10%] w-[60%] h-[60%] rounded-full bg-gradient-to-br from-[#10B981]/10 via-[#34D399]/5 to-transparent blur-[100px] pointer-events-none animate-blob"></div>
      <div class="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-gradient-to-tr from-[#059669]/10 via-[#10B981]/5 to-transparent blur-[100px] pointer-events-none animate-blob animation-delay-2000"></div>
      <div class="absolute top-[20%] left-[20%] w-[40%] h-[40%] rounded-full bg-gradient-to-r from-emerald-200/10 to-teal-200/10 blur-[100px] pointer-events-none animate-blob animation-delay-4000"></div>
      
      <!-- Subtle manufacturing background pattern (grid) -->
      <div class="absolute inset-0 opacity-[0.03] pointer-events-none" style="background-image: linear-gradient(#10B981 1px, transparent 1px), linear-gradient(90deg, #10B981 1px, transparent 1px); background-size: 40px 40px;"></div>

      <!-- Main Login Container -->
      <div class="w-full max-w-[460px] mx-4 relative z-20">
        
        <!-- Login Card -->
        <div class="bg-white/95 backdrop-blur-2xl rounded-[24px] shadow-[0_20px_60px_-15px_rgba(16,185,129,0.15)] border border-white/60 p-8 sm:p-12 animate-fade-in-up">
          
          <!-- Top Branding -->
          <div class="flex flex-col items-center mb-10">
            <div class="relative mb-6 z-10 flex items-center justify-center">
              <div class="absolute -inset-4 rounded-full bg-emerald-500/15 blur-2xl"></div>
              <img src="/assets/images/laser-erp-logo.png" alt="LaserERP" class="relative w-28 h-28 object-contain drop-shadow-[0_10px_22px_rgba(16,185,129,0.22)]">
            </div>
            
            <h1 class="text-3xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent tracking-tight text-center">LaserERP</h1>
            <p class="text-[11px] font-bold text-[#10B981] uppercase tracking-[0.25em] mt-2 text-center">Enterprise Manufacturing</p>
            <p class="text-sm text-gray-500 mt-4 text-center font-medium">Secure access to your manufacturing workspace</p>
          </div>

          @if (loginMode() === 'password') {
          <!-- Form -->
          <form (ngSubmit)="onSubmit()" class="space-y-6">
            
            <!-- Username Field -->
            <div class="relative group">
              <div class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#10B981] transition-colors z-10">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>
              </div>
              <input type="text"
                     [(ngModel)]="username"
                     name="username"
                     required
                     placeholder=" "
                     autocomplete="off"
                     class="block w-full h-[56px] pl-12 pr-4 rounded-[12px] border border-gray-200 bg-white text-gray-900 focus:outline-none focus:border-[#10B981] focus:ring-4 focus:ring-[#10B981]/15 hover:border-gray-300 hover:bg-gray-50/50 transition-all peer relative z-0 text-base shadow-sm">
              <label class="absolute left-11 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-all peer-focus:-translate-y-[38px] peer-focus:text-xs peer-focus:text-[#10B981] peer-focus:font-semibold peer-[:not(:placeholder-shown)]:-translate-y-[38px] peer-[:not(:placeholder-shown)]:text-xs peer-[:not(:placeholder-shown)]:font-semibold px-1.5 bg-white z-10 rounded-sm">
                Username
              </label>
            </div>

            <!-- Password Field -->
            <div class="relative group">
              <div class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#10B981] transition-colors z-10">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
              </div>
              <input [type]="showPassword() ? 'text' : 'password'"
                     [(ngModel)]="password"
                     name="password"
                     required
                     placeholder=" "
                     class="block w-full h-[56px] pl-12 pr-12 rounded-[12px] border border-gray-200 bg-white text-gray-900 focus:outline-none focus:border-[#10B981] focus:ring-4 focus:ring-[#10B981]/15 hover:border-gray-300 hover:bg-gray-50/50 transition-all peer relative z-0 text-base shadow-sm">
              <label class="absolute left-11 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-all peer-focus:-translate-y-[38px] peer-focus:text-xs peer-focus:text-[#10B981] peer-focus:font-semibold peer-[:not(:placeholder-shown)]:-translate-y-[38px] peer-[:not(:placeholder-shown)]:text-xs peer-[:not(:placeholder-shown)]:font-semibold px-1.5 bg-white z-10 rounded-sm">
                Password
              </label>
              <button type="button"
                      class="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-[#10B981] transition-colors z-10"
                      (click)="togglePasswordVisibility()"
                      tabindex="-1">
                 @if (showPassword()) {
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
                 } @else {
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"></path></svg>
                 }
              </button>
            </div>

            <!-- Options -->
            <div class="flex items-center justify-between text-sm py-2">
              <label class="flex items-center cursor-pointer group">
                <div class="relative flex items-center justify-center w-5 h-5 border border-gray-300 rounded-[6px] bg-white group-hover:border-[#10B981] transition-colors shadow-sm">
                  <input type="checkbox" [(ngModel)]="rememberMe" name="rememberMe" class="peer sr-only">
                  <svg class="w-3.5 h-3.5 text-white peer-checked:text-[#10B981] opacity-0 peer-checked:opacity-100 transition-opacity" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"></path></svg>
                </div>
                <span class="ml-3 text-gray-500 group-hover:text-gray-900 transition-colors font-medium">Remember me</span>
              </label>
              <button type="button" (click)="forgotPassword()" class="text-[#10B981] hover:text-[#059669] font-semibold transition-colors">Forgot password?</button>
            </div>

            <!-- Login Button -->
            <button type="submit"
                    [disabled]="loading()"
                    class="w-full h-[56px] rounded-[12px] bg-gradient-to-r from-[#10B981] to-[#059669] text-white font-semibold text-lg flex items-center justify-center gap-2 hover:shadow-[0_8px_24px_rgba(16,185,129,0.3)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed mt-2 group relative overflow-hidden">
              <div class="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out"></div>
              <span *ngIf="loading()" class="w-5 h-5 rounded-full border-2 border-white/30 border-t-white animate-spin relative z-10"></span>
              <span *ngIf="!loading()" class="relative z-10">Sign In</span>
              <svg *ngIf="!loading()" class="w-5 h-5 group-hover:translate-x-1 transition-transform relative z-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
            </button>
          </form>
          <button *ngIf="otpLoginEnabled()" type="button" (click)="showOtpLogin()" class="mt-5 w-full text-sm font-semibold text-[#10B981] hover:text-[#059669] transition-colors">
            Login with OTP
          </button>
          } @else {
          <form (ngSubmit)="otpStep() === 'mobile' ? sendOtp() : verifyOtp()" class="space-y-6">
            @if (otpStep() === 'mobile') {
              <div class="relative group">
                <input type="tel"
                       [(ngModel)]="mobile"
                       name="mobile"
                       required
                       maxlength="16"
                       placeholder=" "
                       autocomplete="tel"
                       class="block w-full h-[56px] px-4 rounded-[12px] border border-gray-200 bg-white text-gray-900 focus:outline-none focus:border-[#10B981] focus:ring-4 focus:ring-[#10B981]/15 transition-all peer text-base shadow-sm">
                <label class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-all peer-focus:-translate-y-[38px] peer-focus:text-xs peer-focus:text-[#10B981] peer-focus:font-semibold peer-[:not(:placeholder-shown)]:-translate-y-[38px] peer-[:not(:placeholder-shown)]:text-xs peer-[:not(:placeholder-shown)]:font-semibold px-1.5 bg-white z-10 rounded-sm">
                  Registered mobile number
                </label>
              </div>
              <button type="submit"
                      [disabled]="loading()"
                      class="w-full h-[56px] rounded-[12px] bg-gradient-to-r from-[#10B981] to-[#059669] text-white font-semibold text-lg flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed">
                <span *ngIf="loading()" class="w-5 h-5 rounded-full border-2 border-white/30 border-t-white animate-spin"></span>
                <span *ngIf="!loading()">Send OTP</span>
              </button>
            } @else {
              <p class="text-sm text-gray-500 text-center">Enter the 6-digit code sent to {{ mobile }}</p>
              <div class="relative group">
                <input type="text"
                       [(ngModel)]="otpCode"
                       name="otpCode"
                       required
                       maxlength="6"
                       inputmode="numeric"
                       placeholder=" "
                       autocomplete="one-time-code"
                       class="block w-full h-[56px] px-4 tracking-[0.4em] text-center rounded-[12px] border border-gray-200 bg-white text-gray-900 focus:outline-none focus:border-[#10B981] focus:ring-4 focus:ring-[#10B981]/15 transition-all peer text-base shadow-sm">
                <label class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-all peer-focus:-translate-y-[38px] peer-focus:text-xs peer-focus:text-[#10B981] peer-focus:font-semibold peer-[:not(:placeholder-shown)]:-translate-y-[38px] peer-[:not(:placeholder-shown)]:text-xs peer-[:not(:placeholder-shown)]:font-semibold px-1.5 bg-white z-10 rounded-sm">
                  OTP
                </label>
              </div>
              <button type="submit"
                      [disabled]="loading()"
                      class="w-full h-[56px] rounded-[12px] bg-gradient-to-r from-[#10B981] to-[#059669] text-white font-semibold text-lg flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed">
                <span *ngIf="loading()" class="w-5 h-5 rounded-full border-2 border-white/30 border-t-white animate-spin"></span>
                <span *ngIf="!loading()">Verify OTP &amp; Login</span>
              </button>
              <button type="button"
                      (click)="sendOtp()"
                      [disabled]="loading() || resendIn() > 0"
                      class="w-full text-sm font-semibold text-[#10B981] disabled:text-gray-400 disabled:cursor-not-allowed">
                {{ resendIn() > 0 ? 'Resend OTP in ' + resendIn() + 's' : 'Resend OTP' }}
              </button>
            }
          </form>
          <button type="button" (click)="showPasswordLogin()" class="mt-5 w-full text-sm font-semibold text-gray-500 hover:text-gray-900 transition-colors">
            Back to password login
          </button>
          }
        </div>

        <!-- Footer Information -->
        <div class="mt-8 flex flex-col items-center justify-center gap-2.5 text-xs text-gray-400 animate-fade-in font-medium">
          <div class="flex items-center gap-1.5">
            <svg class="w-4 h-4 text-[#10B981]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path></svg>
            Powered by Technobuzz Systems
          </div>
          <div>&copy; 2026 Technobuzz Systems. All rights reserved.</div>
          <div>Version 1.0.0</div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    /* Fix for browser autofill grey background */
    input:-webkit-autofill,
    input:-webkit-autofill:hover, 
    input:-webkit-autofill:focus, 
    input:-webkit-autofill:active {
        -webkit-box-shadow: 0 0 0 50px white inset !important;
        -webkit-text-fill-color: #111827 !important;
        transition: background-color 5000s ease-in-out 0s;
    }

    @keyframes fade-in {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .animate-fade-in {
      animation: fade-in 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    
    @keyframes fade-in-up {
      from { opacity: 0; transform: translateY(30px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .animate-fade-in-up {
      opacity: 0;
      animation: fade-in-up 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes float {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-10px); }
    }
    .animate-float {
      animation: float 6s ease-in-out infinite;
    }

    @keyframes blob {
      0% { transform: translate(0px, 0px) scale(1); }
      33% { transform: translate(30px, -50px) scale(1.1); }
      66% { transform: translate(-20px, 20px) scale(0.9); }
      100% { transform: translate(0px, 0px) scale(1); }
    }
    .animate-blob {
      animation: blob 15s infinite alternate ease-in-out;
    }
    .animation-delay-2000 {
      animation-delay: 2s;
    }
    .animation-delay-4000 {
      animation-delay: 4s;
    }
  `]
})
export class LoginComponent implements OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly notification = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly features = inject(FeatureService);
  readonly otpLoginEnabled = computed(() => {
    this.features.flags();
    this.features.ready();
    return this.features.isEnabled('OTP_LOGIN');
  });

  username = '';
  password = '';
  rememberMe = false;
  mobile = '';
  otpCode = '';
  loading = signal<boolean>(false);
  showPassword = signal(false);
  loginMode = signal<'password' | 'otp'>('password');
  otpStep = signal<'mobile' | 'code'>('mobile');
  resendIn = signal(0);
  private resendTimer: ReturnType<typeof setInterval> | null = null;

  ngOnDestroy(): void {
    this.clearResendTimer();
  }

  showOtpLogin(): void {
    this.loginMode.set('otp');
    this.otpStep.set('mobile');
    this.otpCode = '';
    this.clearResendTimer();
  }

  showPasswordLogin(): void {
    this.loginMode.set('password');
    this.clearResendTimer();
  }

  togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  onSubmit() {
    if (!this.username || !this.password) {
      this.notification.error('Please enter both username and password');
      return;
    }

    this.loading.set(true);
    this.auth.login({ username: this.username, password: this.password }).subscribe({
      next: () => {
        this.loading.set(false);
        this.notification.success('Logged in successfully!');
        const destination = resolveLandingRoute(this.auth) ?? '/dashboard';
        this.router.navigate([destination]);
      },
      error: err => {
        this.loading.set(false);
        this.notification.error(err.error?.error || 'Invalid credentials');
      }
    });
  }

  sendOtp() {
    const digits = this.mobile.replace(/\D/g, '');
    const normalized = digits.length === 12 && digits.startsWith('91')
      ? digits.slice(2)
      : digits.length === 11 && digits.startsWith('0')
        ? digits.slice(1)
        : digits;
    if (!/^\d{10}$/.test(normalized)) {
      this.notification.error('Enter a valid 10-digit mobile number');
      return;
    }

    this.loading.set(true);
    this.auth.requestLoginOtp(normalized).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.mobile = normalized;
        this.otpStep.set('code');
        this.notification.success(res?.message || 'If this number is registered, an OTP has been sent.');
        this.startResendCountdown(res?.retry_after_seconds || 60);
      },
      error: (err) => {
        this.loading.set(false);
        this.notification.error(err.error?.error || 'Unable to send OTP. Try again later.');
      }
    });
  }

  verifyOtp() {
    if (!/^\d{6}$/.test(this.otpCode.trim())) {
      this.notification.error('Enter the 6-digit OTP');
      return;
    }

    this.loading.set(true);
    this.auth.verifyLoginOtp(this.mobile, this.otpCode.trim()).subscribe({
      next: () => {
        this.loading.set(false);
        this.notification.success('Logged in successfully!');
        const destination = resolveLandingRoute(this.auth) ?? '/dashboard';
        this.router.navigate([destination]);
      },
      error: (err) => {
        this.loading.set(false);
        this.notification.error(err.error?.error || 'Invalid or expired OTP');
      }
    });
  }

  private startResendCountdown(seconds: number): void {
    this.clearResendTimer();
    this.resendIn.set(Math.max(0, seconds));
    this.resendTimer = setInterval(() => {
      const next = this.resendIn() - 1;
      if (next <= 0) {
        this.resendIn.set(0);
        this.clearResendTimer();
        return;
      }
      this.resendIn.set(next);
    }, 1000);
  }

  private clearResendTimer(): void {
    if (this.resendTimer) {
      clearInterval(this.resendTimer);
      this.resendTimer = null;
    }
    this.resendIn.set(0);
  }

  forgotPassword() {
    if (!this.username) {
      this.notification.error('Please enter your username or registered email first.');
      return;
    }
    this.api.post<any>('auth/forgot-password', { email: this.username }).subscribe({
      next: (res: any) => {
        this.notification.success(res?.message || 'If an account exists with this email/username, a password reset link has been sent.');
      },
      error: () => {
        this.notification.success('If an account exists with this email/username, a password reset link has been sent.');
      }
    });
  }
}
