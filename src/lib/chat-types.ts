import type { UIMessage } from 'ai';

export interface ChatMetadata {
  /** Every chunk retrieved for this answer, numbered as the model saw them. */
  candidates: { id: number; section: string; source: string }[];
  /** Server's signature of the finished answer; sent back with the history to prove it's genuine. */
  sig?: string;
}

export type ChatMessage = UIMessage<ChatMetadata>;
