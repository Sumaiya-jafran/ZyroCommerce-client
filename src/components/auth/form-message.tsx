import { cn } from '@/lib/utils';

/** Error or success line for forms. role="alert" so screen readers announce it. */
export function FormMessage({
  tone,
  children,
}: {
  tone: 'error' | 'success';
  children: React.ReactNode;
}) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'rounded-md border px-3 py-2 text-sm',
        tone === 'error'
          ? 'border-red-700/30 bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200'
          : 'border-emerald-600/30 bg-emerald-600/5 text-emerald-800 dark:text-emerald-300',
      )}
    >
      {children}
    </p>
  );
}
