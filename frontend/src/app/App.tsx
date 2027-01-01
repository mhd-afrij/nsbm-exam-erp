import { RouterProvider } from 'react-router-dom';
import { AuthProvider } from '@/lib/auth-context';
import { FacultyThemeProvider } from '@/lib/faculty-theme-context';
import { ToastProvider } from '@/components/ui/Toast';
import { router } from './router';

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <FacultyThemeProvider>
          <RouterProvider router={router} />
        </FacultyThemeProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
