import { useState, type InputHTMLAttributes } from 'react';

const INPUT_CLASS =
  'w-full rounded-md border border-light-outline-variant bg-light-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/30 font-body text-body-md text-light-on-surface px-3.5 py-2.5';

export interface AuthTextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  errorMessage?: string;
}

export function AuthTextField({
  id,
  label,
  errorMessage,
  className,
  ...inputProps
}: AuthTextFieldProps) {
  return (
    <div className="flex flex-col gap-gutter-xs">
      <label htmlFor={id} className="font-label text-label-md text-light-on-surface">
        {label}
      </label>
      <input
        id={id}
        className={className ? `${INPUT_CLASS} ${className}` : INPUT_CLASS}
        {...inputProps}
      />
      {errorMessage && <p className="font-body text-body-sm text-light-error">{errorMessage}</p>}
    </div>
  );
}

export interface AuthPasswordFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type'
> {
  id: string;
  label: string;
  errorMessage?: string;
}

export function AuthPasswordField({
  id,
  label,
  errorMessage,
  ...inputProps
}: AuthPasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="flex flex-col gap-gutter-xs">
      <label htmlFor={id} className="font-label text-label-md text-light-on-surface">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          className={`${INPUT_CLASS} pr-11`}
          {...inputProps}
        />
        <button
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          onClick={() => setVisible((prev) => !prev)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            {visible ? 'visibility_off' : 'visibility'}
          </span>
        </button>
      </div>
      {errorMessage && <p className="font-body text-body-sm text-light-error">{errorMessage}</p>}
    </div>
  );
}
