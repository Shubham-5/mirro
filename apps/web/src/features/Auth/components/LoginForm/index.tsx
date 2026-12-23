import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Button } from '@/components/Button';
import { ErrorText } from '@/components/ErrorText';
import { TextField } from '@/components/TextField';
import { login, register } from '@/endpoints/auth';
import { useAuth } from '../../store';
import { safePath } from './utils';

export function LoginForm() {
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const signIn = useAuth((state) => state.signIn);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const field = (name: string) => String(form.get(name) ?? '');
    const credentials = { email: field('email'), password: field('password') };
    setBusy(true);
    setError(null);
    try {
      signIn(
        isNew ? await register({ ...credentials, name: field('name') }) : await login(credentials),
      );
      navigate(safePath(params.get('next')), { replace: true });
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">{isNew ? 'Create your account' : 'Log in'}</h1>
        <p className="mt-1 text-muted">A whiteboard your whole team can edit at once.</p>
      </div>
      <form onSubmit={submit} className="space-y-4">
        {isNew && (
          <TextField label="Name" name="name" autoComplete="name" required maxLength={80} />
        )}
        <TextField label="Email" name="email" type="email" autoComplete="email" required />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete={isNew ? 'new-password' : 'current-password'}
          minLength={isNew ? 8 : undefined}
          required
        />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={busy} className="w-full">
          {isNew ? 'Create account' : 'Log in'}
        </Button>
      </form>
      <button
        type="button"
        onClick={() => {
          setIsNew(!isNew);
          setError(null);
        }}
        className="self-start text-sm font-medium text-accent hover:underline"
      >
        {isNew ? 'I already have an account' : 'Create an account'}
      </button>
    </>
  );
}
