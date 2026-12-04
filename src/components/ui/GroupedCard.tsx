import type { ReactNode } from 'react';

interface GroupedCardProps {
  title?: string;
  footer?: string;
  children: ReactNode;
}

export function GroupedCard({ title, footer, children }: GroupedCardProps) {
  return (
    <section className="mb-6">
      {title ? (
        <h2 className="mb-2 px-4 text-[13px] font-normal uppercase tracking-wide text-secondary">
          {title}
        </h2>
      ) : null}
      <div className="overflow-hidden rounded-group bg-surface">{children}</div>
      {footer ? (
        <p className="mt-2 px-4 text-[13px] font-normal leading-relaxed text-secondary">
          {footer}
        </p>
      ) : null}
    </section>
  );
}

interface GroupedRowProps {
  children: ReactNode;
  showDivider?: boolean;
  className?: string;
}

export function GroupedRow({
  children,
  showDivider = false,
  className = '',
}: GroupedRowProps) {
  return (
    <div className="relative">
      <div
        className={`flex min-h-[48px] items-center justify-between px-4 py-2.5 ${className}`}
      >
        {children}
      </div>
      {showDivider ? (
        <div
          aria-hidden="true"
          className="ml-4 h-[0.5px] bg-hairline"
        />
      ) : null}
    </div>
  );
}
