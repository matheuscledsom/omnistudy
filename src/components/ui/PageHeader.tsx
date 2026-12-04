interface PageHeaderProps {
  title: string;
  subtitle?: string;
}

export function PageHeader({ title, subtitle }: PageHeaderProps) {
  return (
    <header className="mb-6">
      <h1 className="text-[32px] font-light leading-tight tracking-tight text-ink sm:text-[34px]">
        {title}
      </h1>
      {subtitle ? (
        <p className="mt-1 text-[15px] font-normal text-secondary">{subtitle}</p>
      ) : null}
    </header>
  );
}
