import type { VersionListProps } from '../../types';

export function VersionList({ versions, selectedId, onSelect }: VersionListProps) {
  return (
    <ul aria-label="Versions" className="max-h-80 space-y-1 overflow-y-auto pr-1">
      {versions.map((version) => (
        <li key={version.id}>
          <button
            type="button"
            aria-pressed={version.id === selectedId}
            onClick={() => onSelect(version.id)}
            className="w-full rounded-md border border-transparent px-3 py-2 text-left hover:bg-paper aria-pressed:border-line aria-pressed:bg-paper"
          >
            <span className="block truncate text-sm font-medium">
              {version.name ?? 'Saved automatically'}
            </span>
            <span className="block text-xs text-muted">
              {new Date(version.createdAt).toLocaleString()} · {version.objectCount} objects
              {version.createdBy && ` · ${version.createdBy}`}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
