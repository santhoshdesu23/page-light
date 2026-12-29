import type { PageLightLanguageCode } from "@/lib/i18n/types";

export type DiscussionRole =
  | "facilitator"
  | "character_advocate"
  | "critical_thinker"
  | "alternate_perspective";

export interface DiscussionMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  sourcePages?: number[];
  createdAt: string;
}

export interface DiscussionSession {
  id: string;
  bookId: string;
  sectionId: string;
  sectionTitle: string;
  role: DiscussionRole;
  languageCode: PageLightLanguageCode;
  starterQuestions: string[];
  messages: DiscussionMessage[];
  updatedAt: string;
}
