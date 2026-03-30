import { SRSItem } from '../types';

const STORAGE_KEY = 'koumori_srs_deck';

export const getSRSDeck = (): SRSItem[] => {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return [];
  try {
    return JSON.parse(stored);
  } catch (e) {
    console.error('Failed to parse SRS deck', e);
    return [];
  }
};

export const saveSRSDeck = (deck: SRSItem[]) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(deck));
};

export const addJukugoToSRS = (jukugoId: string) => {
  const deck = getSRSDeck();
  if (deck.some(item => item.jukugoId === jukugoId)) return;

  const newItem: SRSItem = {
    jukugoId,
    nextReview: Date.now(),
    interval: 0,
    easeFactor: 2.5,
    step: 0,
    timesReviewed: 0,
  };

  saveSRSDeck([...deck, newItem]);
};

export const calculateNextInterval = (item: SRSItem, quality: number): number => {
  if (quality < 3) {
    return 0;
  }
  
  if (item.step === 0) {
    return 1;
  } else if (item.step === 1) {
    return 6;
  } else {
    return Math.round(item.interval * item.easeFactor);
  }
};

export const updateSRSItem = (jukugoId: string, quality: number) => {
  const deck = getSRSDeck();
  const itemIndex = deck.findIndex(item => item.jukugoId === jukugoId);
  if (itemIndex === -1) return;

  const item = { ...deck[itemIndex] };
  
  item.interval = calculateNextInterval(item, quality);

  if (quality < 3) {
    item.step = 0;
  } else {
    item.step += 1;
  }

  item.easeFactor = Math.max(1.3, item.easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
  item.nextReview = Date.now() + item.interval * 24 * 60 * 60 * 1000;
  item.timesReviewed += 1;
  item.lastReviewed = Date.now();

  deck[itemIndex] = item;
  saveSRSDeck(deck);
};
