export type Language = 'en' | 'ja';

export interface Jukugo {
  id: string;
  kanji: string;
  reading: string;
  romaji: string[];
  meaning: string;
  level: number;
  exampleSentence?: string;
  exampleMeaning?: string;
}

export interface SRSItem {
  jukugoId: string;
  nextReview: number; // timestamp
  interval: number; // in days
  easeFactor: number;
  step: number; // current SRS step
  timesReviewed: number;
  lastReviewed?: number;
}

export interface ReadingMaterial {
  id: string;
  title: string;
  content: string; // The full text
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  vocabulary: string[]; // List of jukugo IDs used in this text
}

export type GameState = 'menu' | 'playMenu' | 'studyMenu' | 'playing' | 'mojiMochi' | 'nyanInvaders' | 'srs' | 'reading' | 'gameOver';

export interface Enemy {
  id: string;
  jukugo: Jukugo;
  health: number;
  maxHealth: number;
  position: { x: number; y: number };
  speed: number;
}
