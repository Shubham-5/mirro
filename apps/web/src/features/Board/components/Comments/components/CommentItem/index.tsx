import { Trash2 } from 'lucide-react';
import type { CommentItemProps } from '../../types';
import { splitMentions } from './utils';

export function CommentItem({ comment, people, onDelete }: CommentItemProps) {
  const parts = splitMentions(
    comment.text,
    people.map((person) => person.name),
  );
  return (
    <li className="text-sm">
      <div className="flex items-baseline gap-2">
        <span
          className="truncate font-semibold"
          title={comment.fromAi ? `Asked for by ${comment.author.name}` : undefined}
        >
          {comment.fromAi ? 'AI critique' : comment.author.name}
        </span>
        <time dateTime={comment.createdAt} className="flex-1 text-xs whitespace-nowrap text-muted">
          {new Date(comment.createdAt).toLocaleString([], {
            dateStyle: 'medium',
            timeStyle: 'short',
          })}
        </time>
        {onDelete && (
          <button
            type="button"
            aria-label="Delete comment"
            onClick={onDelete}
            className="self-center text-muted hover:text-red-700"
          >
            <Trash2 size={14} aria-hidden />
          </button>
        )}
      </div>
      <p className="break-words whitespace-pre-wrap">
        {parts.map((part, index) =>
          part.isMention ? (
            <strong key={index} className="text-accent">
              {part.text}
            </strong>
          ) : (
            part.text
          ),
        )}
      </p>
    </li>
  );
}
