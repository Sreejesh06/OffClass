import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-[60vh] w-full flex-col items-center justify-center gap-3 bg-background px-6 py-16 text-foreground"
      >
        <div className="flex items-center gap-2.5 rounded-full border border-border bg-card px-4 py-2 shadow-2xs">
          <span className="size-2 rounded-full bg-primary animate-pulse" aria-hidden="true" />
          <span className="font-mono text-xs font-medium tracking-wider uppercase text-muted-foreground">
            Verifying session
          </span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}
