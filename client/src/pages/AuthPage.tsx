import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Button } from '../components/ui/Button';
import { isDemoModeEnabled } from '../config/env';
import { DEMO_ADMIN_CREDENTIALS, DEMO_USER_CREDENTIALS } from '../demo/demoSeedData';
import { AuthPasswordField, AuthTextField } from '../features/auth/AuthFormFields';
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

export function AuthPage({ initialMode = 'login' }: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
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
    loginMutation.reset();
    registerMutation.reset();
  };

  const handleLoginSubmit = loginForm.handleSubmit(async (values) => {
    try {
      const session = await loginMutation.mutateAsync(values);
      const nextRoute = getSafeRedirectPath(searchParams.get('redirect'), session.user.role);
      void navigate(nextRoute, { replace: true });
    } catch {
      // Displayed via loginMutation.error alert banner
    }
  });

  const handleRegisterSubmit = registerForm.handleSubmit(async (values) => {
    try {
      const session = await registerMutation.mutateAsync(values);
      const nextRoute = getSafeRedirectPath(searchParams.get('redirect'), session.user.role);
      void navigate(nextRoute, { replace: true });
    } catch {
      // Displayed via registerMutation.error alert banner
    }
  });

  const isLogin = mode === 'login';
  const activeError = isLogin ? loginMutation.error : registerMutation.error;
  const isSubmitting = isLogin ? loginMutation.isPending : registerMutation.isPending;

  useEffect(() => {
    document.title = isLogin ? 'Sign In | Tixora' : 'Create Account | Tixora';
  }, [isLogin]);

  return (
    <main className="min-h-screen py-gutter-xl md:py-16 bg-light-surface flex flex-col justify-center">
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
              <AuthTextField
                id="login-email"
                type="email"
                autoComplete="email"
                label="Email address"
                placeholder="you@example.com"
                errorMessage={loginForm.formState.errors.email?.message}
                {...loginForm.register('email')}
              />

              <AuthPasswordField
                id="login-password"
                autoComplete="current-password"
                label="Password"
                placeholder="••••••••"
                errorMessage={loginForm.formState.errors.password?.message}
                {...loginForm.register('password')}
              />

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
              <AuthTextField
                id="register-name"
                type="text"
                autoComplete="name"
                label="Full name"
                placeholder="Ananya Sharma"
                errorMessage={registerForm.formState.errors.name?.message}
                {...registerForm.register('name')}
              />

              <AuthTextField
                id="register-email"
                type="email"
                autoComplete="email"
                label="Email address"
                placeholder="you@example.com"
                errorMessage={registerForm.formState.errors.email?.message}
                {...registerForm.register('email')}
              />

              <AuthPasswordField
                id="register-password"
                autoComplete="new-password"
                label="Password"
                placeholder="At least 8 characters with A-z, 0-9 & symbol"
                errorMessage={registerForm.formState.errors.password?.message}
                {...registerForm.register('password')}
              />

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
            <details className="rounded-lg bg-light-secondary-container/40 border border-light-outline-variant/50 px-gutter-md py-2.5">
              <summary className="font-label text-label-md text-light-on-secondary-container cursor-pointer select-none">
                Demo Mode quick sign-in
              </summary>
              <div className="mt-gutter-sm flex flex-col gap-gutter-xs">
                <div className="flex flex-col gap-1 font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  <p>
                    Customer: <span className="font-mono">{DEMO_USER_CREDENTIALS.email}</span> /{' '}
                    <span className="font-mono">{DEMO_USER_CREDENTIALS.password}</span>
                  </p>
                  <p>
                    Admin: <span className="font-mono">{DEMO_ADMIN_CREDENTIALS.email}</span> /{' '}
                    <span className="font-mono">{DEMO_ADMIN_CREDENTIALS.password}</span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-gutter-xs pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      loginForm.setValue('email', DEMO_USER_CREDENTIALS.email, {
                        shouldValidate: true,
                      });
                      loginForm.setValue('password', DEMO_USER_CREDENTIALS.password, {
                        shouldValidate: true,
                      });
                    }}
                  >
                    Use Demo Customer
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      loginForm.setValue('email', DEMO_ADMIN_CREDENTIALS.email, {
                        shouldValidate: true,
                      });
                      loginForm.setValue('password', DEMO_ADMIN_CREDENTIALS.password, {
                        shouldValidate: true,
                      });
                    }}
                  >
                    Use Demo Admin
                  </Button>
                </div>
              </div>
            </details>
          )}
        </div>
      </div>
    </main>
  );
}
