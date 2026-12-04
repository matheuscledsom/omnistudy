import { TextButton } from './TextButton';

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export function ErrorState({
  message,
  onRetry,
  retryLabel = 'Tentar de novo',
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-group bg-surface px-6 py-10 text-center"
    >
      <p className="text-[16px] font-medium text-ink">Algo deu errado</p>
      <p className="mx-auto mt-2 max-w-sm text-[15px] font-normal leading-relaxed text-secondary">
        {message}
      </p>
      {onRetry ? (
        <div className="mt-5">
          <TextButton onClick={onRetry} className="font-medium">
            {retryLabel}
          </TextButton>
        </div>
      ) : null}
    </div>
  );
}
