import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import type { UserRole } from '../../types/auth';
import { PageContainer } from '../layout/PageContainer';
import { ButtonLink } from '../ui/Button';

export interface RequireAuthProps {
  children: ReactNode;
}

export function RequireAuth({ children }: RequireAuthProps) {
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);
  const location = useLocation();

  if (status === 'idle' || status === 'bootstrapping') {
    return (
      <section className="py-section bg-light-surface">
        <PageContainer>
          <div
            role="status"
            aria-busy="true"
            aria-label="Verifying session"
            className="max-w-md mx-auto rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 p-gutter-xl text-center shadow-sm flex flex-col items-center gap-gutter-md"
          >
            <div className="w-10 h-10 rounded-full border-4 border-light-secondary-container border-t-light-primary animate-spin" />
            <p className="font-label text-label-lg text-light-on-surface-variant">
              Verifying your session...
            </p>
          </div>
        </PageContainer>
      </section>
    );
  }

  if (status !== 'authenticated' || !user) {
    const redirectTarget = `${location.pathname}${location.search}${location.hash}`;
    const loginPath = `/login?redirect=${encodeURIComponent(redirectTarget)}`;
    return <Navigate to={loginPath} replace />;
  }

  return <>{children}</>;
}

export interface RequireRoleProps {
  allowedRoles: readonly UserRole[];
  children: ReactNode;
}

export function RequireRole({ allowedRoles, children }: RequireRoleProps) {
  const user = useAuthStore((state) => state.user);

  if (!user || !allowedRoles.includes(user.role)) {
    return (
      <section className="py-section bg-light-surface">
        <PageContainer>
          <div className="max-w-xl mx-auto rounded-xl bg-light-surface-container-lowest border border-light-error/30 p-gutter-xl text-center shadow-sm flex flex-col items-center gap-gutter-md">
            <div className="w-14 h-14 rounded-full bg-light-error-container text-light-on-error-container flex items-center justify-center">
              <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
                gpp_bad
              </span>
            </div>
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface text-balance">
              Access denied
            </h1>
            <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
              Your account role ({user?.role ?? 'Guest'}) does not have permission to view this
              page.
            </p>
            <ButtonLink to="/" variant="primary" size="lg">
              Return to Home
            </ButtonLink>
          </div>
        </PageContainer>
      </section>
    );
  }

  return <>{children}</>;
}
