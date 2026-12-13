import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Button } from '../components/ui/Button';
import { getGoogleClientId, isDemoModeEnabled } from '../config/env';
import { DEMO_ADMIN_CREDENTIALS, DEMO_USER_CREDENTIALS } from '../demo/demoSeedData';
import { AuthPasswordField, AuthTextField } from '../features/auth/AuthFormFields';
import { GoogleAuthModal } from '../features/auth/GoogleAuthModal';
import {
  loginFormSchema,
  registerFormSchema,
  type LoginFormValues,
  type RegisterFormValues,
} from '../features/auth/authValidation';
import { requestGoogleIdToken } from '../features/auth/googleIdentity';
import { useAuthActions } from '../hooks/useAuthSession';
import { useAuthStore } from '../store/authStore';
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

function GoogleMark() {
  return (
    <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function AuthPage({ initialMode = 'login' }: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [isGoogleModalOpen, setIsGoogleModalOpen] = useState(false);
  const [googleNotice, setGoogleNotice] = useState<string | null>(null);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const authStatus = useAuthStore((state) => state.status);
  const authUser = useAuthStore((state) => state.user);
  const { loginMutation, registerMutation, googleAuthMutation } = useAuthActions();

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  const isLogin = mode === 'login';
  const activeError =
    (isLogin ? loginMutation.error : registerMutation.error) ?? googleAuthMutation.error;
  const isSubmitting =
    loginMutation.isPending || registerMutation.isPending || googleAuthMutation.isPending;

  useEffect(() => {
    document.title = isLogin ? 'Sign In | Tixora' : 'Create Account | Tixora';
  }, [isLogin]);

  if (authStatus === 'authenticated' && authUser) {
    return (
      <Navigate to={getSafeRedirectPath(searchParams.get('redirect'), authUser.role)} replace />
    );
  }

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setGoogleNotice(null);
    loginMutation.reset();
    registerMutation.reset();
    googleAuthMutation.reset();
  };

  const handleLoginSubmit = loginForm.handleSubmit(async (values) => {
    try {
      setGoogleNotice(null);
      const session = await loginMutation.mutateAsync(values);
      const nextRoute = getSafeRedirectPath(searchParams.get('redirect'), session.user.role);
      void navigate(nextRoute, { replace: true });
    } catch {
      // Displayed via loginMutation.error alert banner
    }
  });

  const handleRegisterSubmit = registerForm.handleSubmit(async (values) => {
    try {
      setGoogleNotice(null);
      const session = await registerMutation.mutateAsync(values);
      const nextRoute = getSafeRedirectPath(searchParams.get('redirect'), session.user.role);
      void navigate(nextRoute, { replace: true });
    } catch {
      // Displayed via registerMutation.error alert banner
    }
  });

  const handleGoogleButtonClick = async () => {
    setGoogleNotice(null);
    googleAuthMutation.reset();

    if (isDemoModeEnabled()) {
      setIsGoogleModalOpen(true);
      return;
    }

    const googleClientId = getGoogleClientId();
    if (!googleClientId) {
      setGoogleNotice(
        'Google Sign-In is not configured for live API mode. Configure VITE_GOOGLE_CLIENT_ID or continue with email and password.',
      );
      return;
    }

    try {
      const idToken = await requestGoogleIdToken(googleClientId);
      const session = await googleAuthMutation.mutateAsync({ idToken });
      const nextRoute = getSafeRedirectPath(searchParams.get('redirect'), session.user.role);
      void navigate(nextRoute, { replace: true });
    } catch (err) {
      setGoogleNotice(
        getApiErrorMessage(err, 'Google Sign-In could not be completed. Please try again.'),
      );
    }
  };

  const handleDemoGoogleSelect = async (payload: { name: string; email: string }) => {
    try {
      const session = await googleAuthMutation.mutateAsync(payload);
      setIsGoogleModalOpen(false);
      const nextRoute = getSafeRedirectPath(searchParams.get('redirect'), session.user.role);
      void navigate(nextRoute, { replace: true });
    } catch {
      // Displayed via activeError alert banner
    }
  };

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

          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={isSubmitting}
            onClick={() => {
              void handleGoogleButtonClick();
            }}
            className="w-full py-2.5"
          >
            <GoogleMark />
            <span>Continue with Google</span>
          </Button>

          <div className="flex items-center gap-gutter-md">
            <div className="flex-1 h-px bg-light-outline-variant/50" />
            <span className="font-body text-body-sm text-light-on-surface-variant">
              or continue with email
            </span>
            <div className="flex-1 h-px bg-light-outline-variant/50" />
          </div>

          {(activeError || googleNotice) && (
            <div
              role="alert"
              className="px-gutter-md py-3 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md"
            >
              {googleNotice ??
                getApiErrorMessage(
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

      <GoogleAuthModal
        isOpen={isGoogleModalOpen}
        isSubmitting={googleAuthMutation.isPending}
        onClose={() => setIsGoogleModalOpen(false)}
        onSelectAccount={handleDemoGoogleSelect}
      />
    </main>
  );
}
