import * as React from 'react';
import { Outlet } from 'react-router-dom';
import { AppShell } from './AppShell';

export function AdminLayout({ children }: { children?: React.ReactNode }) {
  return <AppShell>{children ?? <Outlet />}</AppShell>;
}
