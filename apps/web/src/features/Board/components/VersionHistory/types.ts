import type { BoardObject, VersionSummary } from '@mirro/contracts';

export type VersionHistoryProps = { boardId: string; editable: boolean; onClose: () => void };

export type SaveVersionFormProps = {
  /** Resolves to false when saving failed. */
  onSave: (name: string) => Promise<boolean>;
};

export type VersionListProps = {
  versions: VersionSummary[];
  selectedId: string | null;
  onSelect: (versionId: string) => void;
};

export type VersionPreviewProps = { objects: BoardObject[] };
