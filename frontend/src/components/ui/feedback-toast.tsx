import React from 'react';
import { Alert, AlertDescription, type AlertProps } from './alert';
import { cn } from '../../lib/utils';

interface FeedbackToastProps {
  message: string | null | undefined;
  variant?: AlertProps['variant'];
  className?: string;
}

export const FeedbackToast: React.FC<FeedbackToastProps> = ({
  message,
  variant = 'default',
  className,
}) => {
  if (!message) return null;

  return (
    <div
      className={cn(
        'pointer-events-none fixed bottom-6 right-4 z-[70] w-[calc(100%-2rem)] max-w-sm animate-in sm:right-6',
        className
      )}
      aria-live={variant === 'destructive' ? 'assertive' : 'polite'}
    >
      <Alert variant={variant} className="pointer-events-auto shadow-soft-lg">
        <AlertDescription>{message}</AlertDescription>
      </Alert>
    </div>
  );
};
