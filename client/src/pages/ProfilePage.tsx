import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '../components/layout/PageContainer';
import { Button, ButtonLink } from '../components/ui/Button';
import { isDemoModeEnabled } from '../config/env';
import { resetDemoState } from '../demo/demoStorage';
import { useAuthActions } from '../hooks/useAuthSession';
import { useAuthStore } from '../store/authStore';
import { getApiErrorMessage } from '../utils/apiError';
import { formatEventSpotlightDate } from '../utils/date';

export function ProfilePage() {
  const user = useAuthStore((state) => state.user);
  const { logoutMutation, logoutAllMutation } = useAuthActions();
  const queryClient = useQueryClient();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const navigate = useNavigate();

  if (!user) {
    return null;
  }

  const handleLogoutCurrent = async () => {
    await logoutMutation.mutateAsync();
    void navigate('/login', { replace: true });
  };

  const handleLogoutAll = async () => {
    try {
      const result = await logoutAllMutation.mutateAsync();
      setStatusMessage(`Signed out across ${result.revokedCount} active session(s).`);
      void navigate('/login', { replace: true });
    } catch {
      // Displayed via logoutAllMutation.error
    }
  };

  return (
    <section className="py-gutter-xl md:py-12 bg-light-surface">
      <PageContainer className="max-w-3xl flex flex-col gap-gutter-xl">
        <div className="flex flex-wrap items-end justify-between gap-gutter-md">
          <div>
            <span className="font-label text-label-md text-light-primary uppercase tracking-wider">
              Account &amp; Sessions
            </span>
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface">
              Profile
            </h1>
          </div>

          <span className="px-3.5 py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-md">
            {isDemoModeEnabled() ? 'Demo Mode (Local Storage)' : 'Live Backend Session'}
          </span>
        </div>

        {statusMessage && (
          <div
            role="status"
            className="px-gutter-md py-3 rounded-md bg-light-secondary-container text-light-on-secondary-container font-label text-label-md"
          >
            {statusMessage}
          </div>
        )}

        {Boolean(logoutAllMutation.error) && (
          <div
            role="alert"
            className="px-gutter-md py-3 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md"
          >
            {getApiErrorMessage(logoutAllMutation.error, 'Unable to revoke all sessions.')}
          </div>
        )}

        <article className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-lg pb-gutter-lg border-b border-light-outline-variant/40">
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant">Full Name</p>
              <p className="font-title text-title-lg text-light-on-surface">{user.name}</p>
            </div>
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant">Email</p>
              <p className="font-body text-body-lg text-light-on-surface">{user.email}</p>
            </div>
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant">Account Role</p>
              <p className="inline-flex px-3 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-md">
                {user.role}
              </p>
            </div>
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant">Member Since</p>
              <p className="font-body text-body-md text-light-on-surface tabular-nums">
                {formatEventSpotlightDate(user.createdAt)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-wrap gap-gutter-sm">
              {user.role === 'ADMIN' ? (
                <ButtonLink to="/admin" variant="secondary" size="md">
                  Open Admin Console
                </ButtonLink>
              ) : (
                <ButtonLink to="/my-bookings" variant="secondary" size="md">
                  View My Bookings
                </ButtonLink>
              )}
            </div>

            <div className="flex flex-wrap gap-gutter-sm">
              {isDemoModeEnabled() && (
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => {
                    resetDemoState();
                    useAuthStore.getState().clearSession();
                    queryClient.clear();
                    void navigate('/login', { replace: true });
                  }}
                >
                  Reset Demo Data
                </Button>
              )}
              <Button
                variant="outline"
                size="md"
                disabled={logoutMutation.isPending || logoutAllMutation.isPending}
                onClick={() => {
                  void handleLogoutCurrent();
                }}
              >
                Sign Out
              </Button>
              <Button
                variant="accent"
                size="md"
                disabled={logoutMutation.isPending || logoutAllMutation.isPending}
                onClick={() => {
                  void handleLogoutAll();
                }}
              >
                {logoutAllMutation.isPending ? 'Revoking sessions...' : 'Sign Out All Devices'}
              </Button>
            </div>
          </div>
        </article>
      </PageContainer>
    </section>
  );
}
