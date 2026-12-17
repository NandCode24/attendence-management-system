export function CreativeLoader({
  label = 'Loading...',
  fullScreen = false,
}: {
  label?: string;
  fullScreen?: boolean;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-4 px-4 ${
        fullScreen ? 'min-h-[70vh]' : 'py-16'
      }`}
    >
      <div className="relative flex h-14 w-14 items-center justify-center">
        <span className="absolute inset-0 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600 dark:border-zinc-800 dark:border-t-indigo-400" />
        <span
          className="absolute inset-2 animate-spin rounded-full border-2 border-purple-200 border-b-purple-500 dark:border-zinc-800 dark:border-b-purple-400"
          style={{ animationDirection: 'reverse', animationDuration: '1.2s' }}
        />
        <span className="h-3 w-3 animate-pulse rounded-full bg-indigo-600 dark:bg-indigo-400" />
      </div>
      <p className="animate-pulse text-sm font-medium text-slate-600 dark:text-zinc-400">
        {label}
      </p>
    </div>
  );
}

export function ButtonSpinner() {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
    />
  );
}
