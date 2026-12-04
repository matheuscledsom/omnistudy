interface LoadingStateProps {
  message?: string;
}

export function LoadingState({
  message = 'Carregando...',
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-group bg-surface px-6 py-12 text-center"
    >
      <p className="text-[15px] font-normal text-secondary">{message}</p>
    </div>
  );
}
