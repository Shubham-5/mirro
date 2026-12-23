import type { BoardPerson } from '@mirro/contracts';
import { useRef, useState, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { Button } from '@/components/Button';
import type { CommentFormProps } from '../../types';
import { MAX_COMMENT_LENGTH } from './constants';
import { completeMention, stillMentioned, suggestPeople } from './utils';

export function CommentForm({ people, onSend }: CommentFormProps) {
  const input = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<BoardPerson[]>([]);
  const [suggestions, setSuggestions] = useState<BoardPerson[]>([]);
  const [highlighted, setHighlighted] = useState(0);
  const [sending, setSending] = useState(false);

  function updateSuggestions(value: string, cursor: number) {
    setSuggestions(suggestPeople(value, cursor, people));
    setHighlighted(0);
  }

  function pick(person: BoardPerson) {
    const { current: element } = input;
    if (!element) return;
    const completed = completeMention(text, element.selectionStart, person.name);
    // The new text must be in the box before the cursor can be placed in it.
    flushSync(() => {
      setText(completed.text);
      setPicked([...picked, person]);
      setSuggestions([]);
    });
    element.focus();
    element.setSelectionRange(completed.cursor, completed.cursor);
  }

  async function send() {
    if (sending || !text.trim()) return;
    setSending(true);
    const sent = await onSend(text, stillMentioned(text, picked));
    setSending(false);
    if (!sent) return;
    setText('');
    setPicked([]);
    setSuggestions([]);
  }

  function handleKey(event: KeyboardEvent) {
    // Enter also confirms a word in Japanese and Chinese keyboards; leave that alone.
    if (event.nativeEvent.isComposing) return;
    const person = suggestions[highlighted];
    if (person) {
      const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (step) setHighlighted((highlighted + step + suggestions.length) % suggestions.length);
      else if (event.key === 'Enter' || event.key === 'Tab') pick(person);
      else if (event.key === 'Escape') setSuggestions([]);
      else return;
      event.preventDefault();
    } else if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  }

  return (
    <div className="space-y-2">
      <textarea
        ref={input}
        autoFocus
        rows={3}
        value={text}
        maxLength={MAX_COMMENT_LENGTH}
        aria-label="Write a comment"
        placeholder="Write a comment, @ to mention"
        onChange={(event) => {
          setText(event.target.value);
          updateSuggestions(event.target.value, event.target.selectionStart);
        }}
        onKeyDown={handleKey}
        className="w-full resize-none rounded-md border border-line px-3 py-2 text-sm"
      />
      {suggestions.length > 0 && (
        <ul aria-label="People to mention" className="rounded-md border border-line p-1">
          {suggestions.map((person, index) => (
            <li key={person.id}>
              <button
                type="button"
                aria-current={index === highlighted}
                onClick={() => pick(person)}
                className="w-full truncate rounded px-2 py-1 text-left text-sm hover:bg-paper aria-[current=true]:bg-paper"
              >
                {person.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-end">
        <Button onClick={send} disabled={sending || !text.trim()}>
          Comment
        </Button>
      </div>
    </div>
  );
}
