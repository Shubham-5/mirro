import { Button } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/features/Auth/store';
import { Dashboard } from '@/features/Dashboard';
import { Notifications } from '@/features/Notifications';

export function DashboardPage() {
  const { user, signOut } = useAuth();
  return (
    <div className="mx-auto max-w-5xl px-5 py-6">
      <header className="flex items-center justify-between">
        <Logo />
        <div className="flex items-center gap-3 text-sm">
          <Notifications />
          <span className="text-muted">{user?.name}</span>
          <Button variant="plain" onClick={signOut}>
            Log out
          </Button>
        </div>
      </header>
      <main className="mt-10">
        <Dashboard />
      </main>
    </div>
  );
}
