import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { CryptidCipherLoader } from './opensourceui';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] w-full flex-col items-center justify-center bg-background px-6 py-16 text-foreground">
        <CryptidCipherLoader
          size="md"
          label="Verifying Session"
          phrases={[
            'Authenticating campus credentials…',
            'Checking house permissions…',
          ]}
        />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}
