'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';

export default function HomePage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (isLoading) return;
    router.replace(user ? '/dashboard' : '/login');
  }, [user, isLoading, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-brand-primary border-t-transparent" />
    </div>
  );
}
