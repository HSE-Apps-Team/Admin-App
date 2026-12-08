import React from "react";

// Loading, empty and error states shared by every list.

export function Spinner({ className = "" }) {
  return (
    <span
      className={`inline-block h-5 w-5 animate-spin rounded-full border-2 border-royal/25 border-t-royal ${className}`}
      aria-hidden="true"
    />
  );
}

export function LoadingState({ label = "Loading…", className = "" }) {
  return (
    <div className={`flex items-center justify-center gap-3 py-8 text-[.88rem] text-muted ${className}`} role="status">
      <Spinner />
      {label}
    </div>
  );
}

export function EmptyState({ icon = "bi-inbox", title, message, className = "" }) {
  return (
    <div className={`flex flex-col items-center gap-1 py-8 text-center ${className}`}>
      <i className={`bi ${icon} text-2xl text-faint`} aria-hidden="true" />
      {title && <span className="text-[.92rem] font-semibold text-ink">{title}</span>}
      {message && <span className="text-[.84rem] text-muted">{message}</span>}
    </div>
  );
}

export function ErrorState({ message = "Something went wrong.", onRetry, className = "" }) {
  return (
    <div
      className={`flex flex-wrap items-center gap-3 rounded-xl border border-red-line bg-red-wash px-4 py-3 text-[.88rem] text-red-dark ${className}`}
      role="alert"
    >
      <i className="bi bi-exclamation-octagon-fill" aria-hidden="true" />
      <span className="flex-1">{message}</span>
      {onRetry && (
        <button type="button" className="font-semibold underline" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

// Renders loading / error / empty / children in that order.
export function ListState({ loading, error, onRetry, empty, emptyIcon, emptyTitle, emptyMessage, loadingLabel, children }) {
  if (loading) return <LoadingState label={loadingLabel} />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (empty) return <EmptyState icon={emptyIcon} title={emptyTitle} message={emptyMessage} />;
  return children;
}
