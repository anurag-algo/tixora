import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { Button } from '../../components/ui/Button';
import { DEMO_USER_CREDENTIALS } from '../../demo/demoSeedData';

const googleAccountSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name (at least 2 characters)'),
  email: z.string().trim().email('Enter a valid Google email address'),
});

const DEMO_GOOGLE_ACCOUNTS = [
  {
    name: 'Ananya Sharma',
    email: DEMO_USER_CREDENTIALS.email,
    subtitle: 'Existing Tixora customer account',
  },
  {
    name: 'Meera Nair',
    email: 'meera.nair@gmail.com',
    subtitle: 'Create or sign in with Google',
  },
] as const;

export interface GoogleAuthModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSelectAccount: (payload: { name: string; email: string }) => Promise<void>;
}

export function GoogleAuthModal({
  isOpen,
  isSubmitting,
  onClose,
  onSelectAccount,
}: GoogleAuthModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  if (!isOpen) {
    return null;
  }

  const handleCustomSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);

    const parsed = googleAccountSchema.safeParse({ name, email });
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Invalid Google account details');
      return;
    }

    await onSelectAccount({ name: parsed.data.name, email: parsed.data.email });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/50 px-gutter-md"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="google-auth-modal-title"
        className="max-w-md w-full rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-xl p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-md"
      >
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <p className="font-label text-label-sm text-light-primary uppercase tracking-wider">
              Google Sign-In (Demo Mode)
            </p>
            <h2
              id="google-auth-modal-title"
              className="font-headline text-headline-sm text-light-on-surface mt-0.5"
            >
              Continue with Google
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close Google sign-in modal"
            onClick={onClose}
            className="text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          {DEMO_GOOGLE_ACCOUNTS.map((account) => (
            <button
              key={account.email}
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                void onSelectAccount({ name: account.name, email: account.email });
              }}
              className="w-full text-left p-3 rounded-lg border border-light-outline-variant/60 bg-light-surface-container-low hover:bg-light-secondary-container/50 transition-colors cursor-pointer disabled:opacity-55 flex items-center justify-between gap-gutter-sm"
            >
              <div>
                <p className="font-title text-title-md text-light-on-surface">{account.name}</p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {account.email} · {account.subtitle}
                </p>
              </div>
              <span className="material-symbols-outlined text-light-primary text-[18px]">
                arrow_forward
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-gutter-md">
          <div className="flex-1 h-px bg-light-outline-variant/50" />
          <span className="font-body text-body-sm text-light-on-surface-variant">
            or use another Google email
          </span>
          <div className="flex-1 h-px bg-light-outline-variant/50" />
        </div>

        <form onSubmit={handleCustomSubmit} noValidate className="flex flex-col gap-gutter-sm">
          {validationError && (
            <div
              role="alert"
              className="px-3 py-2 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md"
            >
              {validationError}
            </div>
          )}

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="google-custom-name"
              className="font-label text-label-md text-light-on-surface"
            >
              Google full name
            </label>
            <input
              id="google-custom-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Meera Nair"
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="google-custom-email"
              className="font-label text-label-md text-light-on-surface"
            >
              Google email
            </label>
            <input
              id="google-custom-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@gmail.com"
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary"
            />
          </div>

          <div className="flex justify-end gap-gutter-sm pt-gutter-xs">
            <Button type="button" variant="outline" size="md" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in...' : 'Continue with this Google account'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
