import { Logo } from '@/components/Logo';
import { LoginForm } from '@/features/Auth/components/LoginForm';

export function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-5">
      <Logo />
      <LoginForm />
    </main>
  );
}
