import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { acceptShareLink } from '@/endpoints/sharing';

export function SharedLinkPage() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    acceptShareLink(token).then(
      ({ boardId }) => navigate(`/board/${boardId}`, { replace: true }),
      (problem: Error) => setError(problem.message),
    );
  }, [token, navigate]);

  return (
    <main className="grid min-h-dvh place-content-center gap-3 text-center">
      <p>{error ? `This link does not work: ${error}` : 'Opening the board…'}</p>
      {error && (
        <Link to="/" className="font-medium text-accent hover:underline">
          Go to your boards
        </Link>
      )}
    </main>
  );
}
