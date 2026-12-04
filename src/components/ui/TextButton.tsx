import type { ButtonHTMLAttributes } from 'react';

interface TextButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'accent' | 'destructive' | 'secondary';
}

const variantClasses: Record<NonNullable<TextButtonProps['variant']>, string> = {
  accent: 'text-accent',
  destructive: 'text-signal-red',
  secondary: 'text-secondary',
};

export function TextButton({
  variant = 'accent',
  className = '',
  type = 'button',
  ...props
}: TextButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center text-[16px] font-normal transition-opacity hover:opacity-75 active:opacity-50 disabled:cursor-not-allowed disabled:opacity-40 ${variantClasses[variant]} ${className}`}
      {...props}
    />
  );
}
