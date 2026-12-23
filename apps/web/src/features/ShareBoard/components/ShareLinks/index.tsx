import type { ShareLink } from '@mirro/contracts';
import { Copy } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/Button';
import { createShareLink, deleteShareLink } from '@/endpoints/sharing';
import { LINK_ROLES } from '../../constants';
import type { ShareLinksProps } from '../../types';

export function ShareLinks({ boardId, links, attempt }: ShareLinksProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function copy(link: ShareLink) {
    await navigator.clipboard.writeText(`${window.location.origin}/share/${link.token}`);
    setCopiedId(link.id);
  }

  return (
    <section>
      <h3 className="mt-6 font-semibold">Links</h3>
      <p className="text-sm text-muted">Anyone logged in who opens a link gets its role.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {LINK_ROLES.map((role) => (
          <Button
            key={role}
            variant="plain"
            onClick={() => attempt(() => createShareLink(boardId, role))}
          >
            New {role} link
          </Button>
        ))}
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {links.map((link) => (
          <li key={link.id} className="flex items-center justify-between">
            <span>
              {link.role} <span className="text-muted">…{link.token.slice(-6)}</span>
            </span>
            <span className="flex gap-3 text-muted">
              <button
                type="button"
                onClick={() => copy(link)}
                className="flex items-center gap-1 hover:text-ink"
              >
                <Copy size={14} aria-hidden /> {copiedId === link.id ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                className="hover:text-red-700"
                onClick={() => attempt(() => deleteShareLink(boardId, link.id))}
              >
                Delete
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
