import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Button } from '../components/ui/Button';
import { isDemoModeEnabled } from '../config/env';
import {
  loginFormSchema,
  registerFormSchema,
  type LoginFormValues,
  type RegisterFormValues,
} from '../features/auth/authValidation';
import { useAuthActions } from '../hooks/useAuthSession';
import { getApiErrorMessage } from '../utils/apiError';

export type AuthMode = 'login' | 'register';

export interface AuthPageProps {
  initialMode?: AuthMode;
}

function getSafeRedirectPath(rawRedirect: string | null, role: 'USER' | 'ADMIN'): string {
  if (rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')) {
    return rawRedirect;
  }

  return role === 'ADMIN' ? '/admin' : '/';
}

const INPUT_CLASS =
  'w-full rounded-md border border-light-outline-variant bg-light-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/30 font-body text-body-md text-light-on-surface px-3.5 py-2.5';

export function AuthPage({ initialMode = 'login' }: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const { loginMutation, registerMutation } = useAuthActions();

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setShowPassword(false);
    loginMutation.reset();
    registerMutation.reset();
  };

  const handleLoginSubmit = loginForm.handleSubmit(async (values) => {
    try {
      const session = await loginMutation.mutateAsync(values);
      const nextRoute = getSafeRedirectPath(searchParams.get('redirect'), session.user.role);
      void navigate(nextRoute, { replace: true });
    } catch {
      // Handled visually via loginMutation.error
    }
  });

  const handleRegisterSubmit = registerForm.handleSubmit(async (values) => {
    try {
      const session = await registerMutation.mutateAsync(values);
      const nextRoute = getSafeRedirectPath(searchParams.get('redirect'), session.user.role);
      void navigate(nextRoute, { replace: true });
    } catch {
      // Handled visually via registerMutation.error
    }
  });

  const isLogin = mode === 'login';
  const activeError = isLogin ? loginMutation.error : registerMutation.error;
  const isSubmitting = isLogin ? loginMutation.isPending : registerMutation.isPending;

  return (
    <section className="py-gutter-xl md:py-16 bg-light-surface flex flex-col justify-center">
      <div className="max-w-md w-full mx-auto px-gutter-md flex flex-col gap-gutter-lg">
        <div className="flex justify-center">
          <BrandLogo />
        </div>

        <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-lg p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
          {/* Mode Switcher */}
          <div
            className="grid grid-cols-2 p-1 rounded-full bg-light-surface-container-low border border-light-outline-variant/40"
            role="tablist"
            aria-label="Authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isLogin}
              onClick={() => switchMode('login')}
              className={
                isLogin
                  ? 'py-2 rounded-full bg-light-surface-container-lowest text-light-primary shadow-sm font-label text-label-md transition-all cursor-pointer'
                  : 'py-2 rounded-full text-light-on-surface-variant font-label text-label-md transition-all cursor-pointer'
              }
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isLogin}
              onClick={() => switchMode('register')}
              className={
                !isLogin
                  ? 'py-2 rounded-full bg-light-surface-container-lowest text-light-primary shadow-sm font-label text-label-md transition-all cursor-pointer'
                  : 'py-2 rounded-full text-light-on-surface-variant font-label text-label-md transition-all cursor-pointer'
              }
            >
              Create Account
            </button>
          </div>

          <div className="text-center">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              {isLogin ? 'Welcome back' : 'Create your Tixora account'}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              {isLogin
                ? 'Sign in to manage your bookings and explore live events across India.'
                : 'Book live concerts, summits, theatre, and festivals with transparent INR pricing.'}
            </p>
          </div>

          {activeError && (
            <div
              role="alert"
              className="px-gutter-md py-3 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md"
            >
              {getApiErrorMessage(
                activeError,
                'Authentication failed. Please verify your details.',
              )}
            </div>
          )}

          {isLogin ? (
            <form onSubmit={handleLoginSubmit} noValidate className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="login-email"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  {...loginForm.register('email')}
                  className={INPUT_CLASS}
                />
                {loginForm.formState.errors.email && (
                  <p className="font-body text-body-sm text-light-error">
                    {loginForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="login-password"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    {...loginForm.register('password')}
                    className={`${INPUT_CLASS} pr-11`}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
                {loginForm.formState.errors.password && (
                  <p className="font-body text-body-sm text-light-error">
                    {loginForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={isSubmitting}
                className="mt-gutter-xs w-full py-3"
              >
                {isSubmitting ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>
          ) : (
            <form
              onSubmit={handleRegisterSubmit}
              noValidate
              className="flex flex-col gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="register-name"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Full name
                </label>
                <input
                  id="register-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Ananya Sharma"
                  {...registerForm.register('name')}
                  className={INPUT_CLASS}
                />
                {registerForm.formState.errors.name && (
                  <p className="font-body text-body-sm text-light-error">
                    {registerForm.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="register-email"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Email address
                </label>
                <input
                  id="register-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  {...registerForm.register('email')}
                  className={INPUT_CLASS}
                />
                {registerForm.formState.errors.email && (
                  <p className="font-body text-body-sm text-light-error">
                    {registerForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="register-password"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="register-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="At least 8 characters with A-z, 0-9 & symbol"
                    {...registerForm.register('password')}
                    className={`${INPUT_CLASS} pr-11`}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
                {registerForm.formState.errors.password && (
                  <p className="font-body text-body-sm text-light-error">
                    {registerForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={isSubmitting}
                className="mt-gutter-xs w-full py-3"
              >
                {isSubmitting ? 'Creating account...' : 'Create Account'}
              </Button>
            </form>
          )}

          {isDemoModeEnabled() && isLogin && (
            <div className="rounded-lg bg-light-secondary-container/60 border border-light-outline-variant/60 p-gutter-md flex flex-col gap-gutter-xs">
              <p className="font-label text-label-md text-light-on-secondary-container">
                Demo Mode Accounts (Local Storage)
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Customer: <span className="font-mono">ananya.sharma@tixora.demo</span> /{' '}
                <span className="font-mono">Customer@123</span>
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Admin: <span className="font-mono">admin@tixora.demo</span> /{' '}
                <span className="font-mono">Admin@123</span>
              </p>
            </div>
          )}
        </div>

        <p className="font-body text-body-sm text-light-on-surface-variant text-center">
          Returning to events?{' '}
          <Link to="/events" className="text-light-primary hover:underline">
            Explore live events
          </Link>
        </p>
      </div>
    </section>
  );
}
