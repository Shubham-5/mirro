import type { AiJobSummary, CreateAiJobInput } from '@mirro/contracts';

export type AiAssistantProps = { boardId: string; userId: string };

export type AiPanelProps = { boardId: string; jobs: AiJobSummary[] };

/** Resolves to false when it could not be started. */
export type StartJob = (input: CreateAiJobInput) => Promise<boolean>;

export type DiagramFormProps = { onStart: (prompt: string) => Promise<boolean> };

export type JobItemProps = { job: AiJobSummary; onShow: () => void; onUndo: (() => void) | null };
