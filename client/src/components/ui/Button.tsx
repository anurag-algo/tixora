import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'outline';
export type ButtonSize = 'sm' | 'md' | 'lg';

const BASE_BUTTON_CLASSES =
  'inline-flex items-center justify-center gap-gutter-sm rounded-full font-label transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 active:scale-[0.98] disabled:opacity-55 disabled:pointer-events-none cursor-pointer';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container',
  secondary:
    'bg-light-primary-container text-light-on-primary-container border border-light-on-primary/25 hover:bg-light-on-primary/10',
  tertiary: 'text-light-on-surface hover:bg-light-surface-container',
  accent: 'bg-accent text-on-accent shadow-sm hover:opacity-95 focus-visible:ring-light-on-primary',
  outline:
    'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-4 py-2 text-label-md',
  md: 'px-gutter-md py-2.5 text-label-lg',
  lg: 'px-gutter-lg py-3 text-label-lg',
};

function composeButtonClasses(
  variant: ButtonVariant,
  size: ButtonSize,
  className?: string,
): string {
  return [BASE_BUTTON_CLASSES, VARIANT_CLASSES[variant], SIZE_CLASSES[size], className]
    .filter(Boolean)
    .join(' ');
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button type={type} className={composeButtonClasses(variant, size, className)} {...rest}>
      {children}
    </button>
  );
}

export interface ButtonLinkProps extends LinkProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

export function ButtonLink({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link className={composeButtonClasses(variant, size, className)} {...rest}>
      {children}
    </Link>
  );
}
