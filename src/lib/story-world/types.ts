import type { PageLightLanguageCode } from "@/lib/i18n/types";

export interface StoryWorldCharacter {
  id: string;
  name: string;
  description: string;
  role: string;
  traits: string[];
  actions: string[];
  firstAppearancePage: number;
  sourcePages: number[];
}

export type RelationshipKind =
  | "friend"
  | "family"
  | "rival"
  | "enemy"
  | "ally"
  | "mentor"
  | "other";

export interface StoryWorldRelationship {
  id: string;
  from: string;
  to: string;
  type: RelationshipKind;
  description: string;
  sourcePages: number[];
}

export interface StoryWorldEvent {
  id: string;
  title: string;
  explanation: string;
  characters: string[];
  sectionTitle: string;
  sourcePage: number;
}

export interface StoryWorldPlace {
  id: string;
  name: string;
  description: string;
  associatedCharacters: string[];
  sourcePages: number[];
}

export interface StoryWorldRecord {
  bookId: string;
  languageCode: PageLightLanguageCode;
  characters: StoryWorldCharacter[];
  relationships: StoryWorldRelationship[];
  events: StoryWorldEvent[];
  places: StoryWorldPlace[];
  extractedPages: number[];
  updatedAt: string;
}
