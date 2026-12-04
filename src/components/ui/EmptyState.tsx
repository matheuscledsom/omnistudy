interface EmptyStateProps {
  heading?: string;
  description: string;
}

export function EmptyState({
  heading = 'Ainda sem dados',
  description,
}: EmptyStateProps) {
  return (
    <div className="rounded-group bg-surface px-6 py-12 text-center">
      <p className="text-[17px] font-medium text-ink">{heading}</p>
      <p className="mx-auto mt-2 max-w-sm text-[15px] font-normal leading-relaxed text-secondary">
        {description}
      </p>
    </div>
  );
}
