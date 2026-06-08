import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Cat, Music, Trophy, RefreshCw, Check, X, ChevronRight, ChevronLeft, Home, Info, Volume2, Eye, EyeOff, Heart, Sparkles, Star, BookOpen, Brain } from 'lucide-react';
import { Jukugo, SRSItem, GameState, Enemy, ReadingMaterial } from './types';
import { JUKUGO_DATA } from './data/jukugo';
import { READING_MATERIALS } from './data/reading';
import { getSRSDeck, addJukugoToSRS, updateSRSItem, calculateNextInterval } from './services/srsService';
import { ReadingView } from './components/ReadingView';
import { KoumoriInvaders } from './components/KoumoriInvaders/KoumoriInvaders';
import { GoogleGenAI, Modality, ThinkingLevel } from "@google/genai";
import ReactMarkdown from 'react-markdown';
import * as wanakana from 'wanakana';

// --- Sound Effects Utility ---
export const playSound = (type: 'plop' | 'correct' | 'wrong' | 'woosh' | 'shoot' | 'explosion') => {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    
    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    
    const now = ctx.currentTime;
    
    if (type === 'plop') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.exponentialRampToValueAtTime(600, now + 0.1);
      gainNode.gain.setValueAtTime(0.3, now);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (type === 'correct') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.setValueAtTime(800, now + 0.05);
      osc.frequency.setValueAtTime(1000, now + 0.1);
      gainNode.gain.setValueAtTime(0.2, now);
      gainNode.gain.linearRampToValueAtTime(0, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (type === 'wrong') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(100, now + 0.3);
      gainNode.gain.setValueAtTime(0.2, now);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (type === 'woosh') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(200, now);
      osc.frequency.exponentialRampToValueAtTime(50, now + 0.2);
      gainNode.gain.setValueAtTime(0.1, now);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === 'shoot') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.exponentialRampToValueAtTime(200, now + 0.1);
      gainNode.gain.setValueAtTime(0.1, now);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (type === 'explosion') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(100, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.3);
      gainNode.gain.setValueAtTime(0.2, now);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  } catch (err) {
    // ignore
  }
};

const Background = () => (
  <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
    <div className="absolute inset-0 bg-gradient-to-b from-nyan-bg1 via-nyan-bg2 to-nyan-bg3" />
    {/* sparkle layer */}
    <div className="absolute inset-0 opacity-40 bg-[radial-gradient(circle,_rgba(255,255,255,0.7)_1px,_transparent_1px)] bg-[size:120px_120px]" />
    {/* glow blobs */}
    <div className="absolute top-0 left-0 w-[600px] h-[600px] bg-purple-400/20 blur-[140px]" />
    <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-cyan-400/20 blur-[140px]" />
  </div>
);

const HeroTitle = () => (
  <h1 className="text-center font-display text-[clamp(3rem,8vw,6rem)] font-extrabold leading-none">
    <span className="bg-gradient-to-b from-slate-200 to-slate-400 bg-clip-text text-transparent drop-shadow-[0_0_15px_rgba(148,163,184,0.4)]">
      蝙蝠
    </span>
    <span className="bg-gradient-to-b from-purple-200 to-purple-500 bg-clip-text text-transparent drop-shadow-[0_0_20px_rgba(168,85,247,0.4)]">
      先生
    </span>
  </h1>
);

const MenuCard = ({
  icon,
  title,
  subtitle,
  onClick,
  onInfo,
  variant = "purple",
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
  onInfo?: () => void;
  variant?: "purple" | "cyan" | "yellow";
}) => {
  return (
    <div className="flex gap-2 w-full max-w-sm items-stretch group">
      <button
        onClick={() => { playSound('plop'); onClick(); }}
        className={`rich-btn btn-${variant} flex-1 text-left !py-4 !px-6 flex items-center gap-4`}
      >
        <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center text-3xl shadow-inner border border-white/30 shrink-0">
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-display text-2xl font-bold text-white drop-shadow-md truncate">{title}</h3>
          <p className="text-white/90 text-sm font-medium drop-shadow-sm truncate">{subtitle}</p>
        </div>
        {!onInfo && <div className="text-white/80 text-3xl group-hover:translate-x-2 transition-transform drop-shadow-md">›</div>}
      </button>
      
      {onInfo && (
        <button
          onClick={() => { playSound('plop'); onInfo(); }}
          className={`rich-btn btn-${variant} !p-0 w-16 flex items-center justify-center shrink-0 hover:brightness-110 transition-all`}
          title="How to Play"
        >
          <Info className="w-7 h-7" />
        </button>
      )}
    </div>
  );
};

const StatsRow = ({ learned, mastery, language = 'en' }: { learned: number; mastery: number; language?: Language }) => {
  const t = TRANSLATIONS[language];
  return (
    <div className="flex justify-center gap-6 mt-10 text-center">
      <div className="rich-panel px-6 py-4">
        <div className="text-purple-300 text-xl drop-shadow-md">♡</div>
        <div className="text-[10px] tracking-widest text-white/80 uppercase font-bold mt-1">{t.learned}</div>
        <div className="text-2xl font-bold drop-shadow-md">{learned}</div>
      </div>
      <div className="rich-panel px-6 py-4">
        <div className="text-yellow-300 text-xl drop-shadow-md">☆</div>
        <div className="text-[10px] tracking-widest text-white/80 uppercase font-bold mt-1">{t.mastery}</div>
        <div className="text-2xl font-bold drop-shadow-md">{mastery}%</div>
      </div>
    </div>
  );
};

const ReviewCard = ({ 
  srsItem,
  jukugo, 
  showMeaning, 
  onReveal, 
  onResponse, 
  showExampleMeaning, 
  onToggleExampleMeaning, 
  onAskSensei, 
  isAiLoading, 
  aiResponse,
  onPlayTTS,
  language = 'en'
}: {
  srsItem: SRSItem;
  jukugo: Jukugo;
  showMeaning: boolean;
  onReveal: () => void;
  onResponse: (quality: number) => void;
  showExampleMeaning: boolean;
  onToggleExampleMeaning: () => void;
  onAskSensei: (word: string) => void;
  isAiLoading: boolean;
  aiResponse: string | null;
  onPlayTTS: (text: string) => void;
  language?: Language;
}) => {
  const t = TRANSLATIONS[language];
  return (
    <motion.div 
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className="max-w-xl w-full mx-auto mt-4 p-5 md:p-6 rich-panel flex flex-col h-auto max-h-[75vh]"
    >
      <div className="text-center text-4xl md:text-5xl font-bold mb-2 drop-shadow-md shrink-0">{jukugo.kanji}</div>
      
      <div className="h-[2px] my-4 bg-gradient-to-r from-transparent via-white/30 to-transparent opacity-50 shrink-0" />

      <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 flex flex-col">
        <AnimatePresence mode="wait">
          {showMeaning ? (
            <motion.div
              key="meaning"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center flex flex-col flex-1"
            >
              <div className="text-purple-300 text-2xl font-display mb-1 shrink-0">{jukugo.reading}</div>
              <div className="text-white/80 text-xl mb-6 shrink-0">{jukugo.meaning}</div>

              {jukugo.exampleSentence && (
                <div className="rich-panel p-5 text-left mb-6 shrink-0">
                  <div className="text-cyan-300 text-[10px] uppercase tracking-widest mb-2 font-bold drop-shadow-md">{t.example}</div>
                  <div className="text-lg font-medium mb-4">{jukugo.exampleSentence}</div>
                  
                  <div className="flex gap-4 flex-wrap">
                    <button onClick={onToggleExampleMeaning} className="rich-btn btn-cyan !px-3 !py-1.5 !rounded-lg !text-[10px] uppercase tracking-widest font-bold">
                      {showExampleMeaning ? t.hideMeaning : t.showMeaning}
                    </button>
                    <button onClick={() => onAskSensei(jukugo.kanji)} className="rich-btn btn-purple !px-3 !py-1.5 !rounded-lg !text-[10px] uppercase tracking-widest font-bold">
                      {t.askSensei}
                    </button>
                    <button onClick={() => onPlayTTS(jukugo.kanji)} className="rich-btn btn-yellow !px-3 !py-1.5 !rounded-lg !text-[10px] uppercase tracking-widest font-bold">
                      {t.listen}
                    </button>
                  </div>

                  {showExampleMeaning && (
                    <div className="mt-4 pt-4 border-t border-white/5 text-white/60 italic">
                      {jukugo.exampleMeaning}
                    </div>
                  )}
                </div>
              )}

              {aiResponse && (
                <div className="mb-6 p-6 rich-panel text-sm leading-relaxed text-left shrink-0">
                  <ReactMarkdown 
                    components={{
                      p: ({node, ...props}) => <p className="mb-4 last:mb-0" {...props} />,
                      strong: ({node, ...props}) => <strong className="text-purple-300 font-black drop-shadow-sm" {...props} />,
                      ul: ({node, ...props}) => <ul className="list-disc list-inside mb-4 space-y-2" {...props} />,
                      li: ({node, ...props}) => <li className="text-white/80" {...props} />,
                    }}
                  >
                    {aiResponse}
                  </ReactMarkdown>
                </div>
              )}
            </motion.div>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <motion.button
                key="reveal"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                onClick={onReveal}
                className="rich-btn btn-purple w-full justify-center text-2xl uppercase tracking-widest"
              >
                {t.showMeaning}
              </motion.button>
            </div>
          )}
        </AnimatePresence>
      </div>

      {showMeaning && (
        <div className="flex flex-row gap-2 shrink-0 mt-4 pt-4 border-t border-white/10 justify-center">
          <button onClick={() => onResponse(1)} className="choice-btn btn-again flex-1 flex flex-col items-center">
            <span>{t.again}</span>
            <span className="text-[10px] opacity-70">0d</span>
          </button>
          <button onClick={() => onResponse(3)} className="choice-btn btn-hard flex-1 flex flex-col items-center">
            <span>{t.hard}</span>
            <span className="text-[10px] opacity-70">{calculateNextInterval(srsItem, 3)}d</span>
          </button>
          <button onClick={() => onResponse(4)} className="choice-btn btn-good flex-1 flex flex-col items-center">
            <span>{t.good}</span>
            <span className="text-[10px] opacity-70">{calculateNextInterval(srsItem, 4)}d</span>
          </button>
          <button onClick={() => onResponse(5)} className="choice-btn btn-easy flex-1 flex flex-col items-center">
            <span>{t.easy}</span>
            <span className="text-[10px] opacity-70">{calculateNextInterval(srsItem, 5)}d</span>
          </button>
        </div>
      )}
    </motion.div>
  );
};

const InputBar = ({ value, onChange, onMatch, inputRef, onClear, language = 'en' }: { value: string; onChange: (e: any) => void; onMatch: (val: string) => void; inputRef: any; onClear?: () => void; language?: Language }) => {
  const t = TRANSLATIONS[language];
  return (
    <div className="max-w-xl mx-auto mt-12 px-4">
      <div className="rich-panel p-4">
        <input
          ref={inputRef}
          autoFocus
          className="w-full bg-transparent text-center text-3xl font-bold outline-none placeholder:text-white/30 text-white drop-shadow-md"
          placeholder={t.typeHere}
          value={value}
          onChange={onChange}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'Backspace') {
              onClear?.();
            }
          }}
          onCompositionEnd={(e: any) => onMatch(e.currentTarget.value)}
        />
      </div>
      <div className="text-center text-[10px] uppercase tracking-widest text-cyan-300 mt-4 font-bold drop-shadow-sm">
        {t.typeInstruction}
      </div>
    </div>
  );
};

export type KoumoriMood =
  | 'neutral'
  | 'happy'
  | 'sad'
  | 'thinking'
  | 'excited'
  | 'angry'
  | 'rawr'
  | 'scream'
  | 'tired';

export type Language = 'en' | 'ja';

export const TRANSLATIONS = {
  en: {
    learned: "Learned",
    mastery: "Mastery",
    howToPlay: "How to Play",
    typeHere: "type here...",
    typeInstruction: "Type in hiragana or romaji",
    again: "Again",
    hard: "Hard",
    good: "Good",
    easy: "Easy",

    wordCatch: "Word Catch",
    wordCatchSub: "Catch falling words!",

    mojiMochi: "MojiMochi",
    mojiMochiSub: "Match the reading!",

    nyanInvaders: "Koumori Invaders",
    nyanInvadersSub: "Defend the bat cave!",
    nyanInvadersDesc:
      "A fast-paced Kanji shooter! Defend the bat cave from Kanji invaders and learn their readings.",

    reading: "Reading",
    readingSub: "Read and learn!",

    srsReview: "SRS Review",
    srsReviewSub: "Review your vocabulary!",

    gameOver: "Game Over",
    finalScore: "Final Score",
    playAgain: "Play Again",
    backToMenu: "Back to Menu",

    tutorial: "Tutorial",
    close: "Close",

    score: "Score",
    streak: "Streak",
    time: "Time",
    level: "Level",

    next: "Next",
    back: "Back",

    showMeaning: "Show Meaning",
    hideMeaning: "Hide Meaning",

    example: "Example",

    mascotHappy: "OwO!",
    mascotSad: "Oh no...",
    mascotExcited: "Wow! So fast!",
    mascotThinking: "Hmm... let me think...",
    mascotAngry: "Grrr! Try again!",
    mascotNeutral: "Let's study!",

    noDueItems: "No items due for review! Check back later.",
    wellDone: "Well done!",
    allCaughtUp: "You're all caught up for now.",

    startReview: "Start Review",

    chatWithKoumori: "Chat with 蝙蝠 Sensei",
    askAnything: "Ask anything about Japanese...",

    send: "Send",
    thinking: "Thinking...",

    languageToggle: "日本語",

    mochiLevel: "Mochi Level",
    timeLeft: "Time Left",

    identifyKanji: "Identify the Kanji for:",

    classDismissed: "CLASS DISMISSED",

    koumoriWaiting: "蝙蝠 Sensei is waiting for you...",

    tryAgain: "Try Again",
    reviewing: "Reviewing",

    askSensei: "Ask Sensei",

    exampleSentence: "Example Sentence",
    exampleMeaning: "Example Meaning",

    inputPlaceholder: "Type reading in romaji...",
    inputInstruction: "Press Enter or Backspace to clear instantly!",

    readingExercises: "READING EXERCISES",
    backToList: "Back to List",

    explainStory: "Explain Story",
    keyVocabulary: "Key Vocabulary",
    senseiExplanation: "Sensei's Explanation",

    listen: "Listen",

    addToSRS: "Add to SRS",
    addedToSRS: "Added!",

    dictionary: "Dictionary",

    play: "PLAY",
    study: "STUDY",
    game: "GAME",
    list: "LIST",
    resources: "RESOURCES",

    itemsDue: "items due",

    senseiClassroom: "蝙蝠 Sensei's Classroom",

    startMission: "Start Mission",

    paused: "PAUSED",
    resume: "Resume",

    gotIt: "Got it!",

    move: "MOVE",
    shoot: "SHOOT",
    lives: "Lives",

    nyanInvadersHowToPlay: "KANJI INVADERS : HOW TO PLAY",
    nyanInvadersInstruction1:
      "Move your bat ship with ARROW KEYS or WASD.",
    nyanInvadersInstruction2:
      "Shoot bullets with SPACE to destroy Kanji invaders.",
    nyanInvadersInstruction3:
      "Watch out for READING BULLETS fired by enemies!",
    nyanInvadersInstruction4:
      "Destroying an enemy reveals its FULL READING and adds it to your SRS deck.",

    wordCatchTutorial1:
      "Type the reading (hiragana or romaji) of falling words to catch them!",
    wordCatchTutorial2:
      "Don't let the words reach the bottom of the screen!",
    wordCatchTutorial3:
      "Each caught word is added to your SRS Deck for daily mastery.",

    mojiMochiTutorial1:
      "Look at the meaning and reading displayed in the center.",
    mojiMochiTutorial2:
      "Quickly pick the correct Kanji from the four options!",
    mojiMochiTutorial3:
      "Answer fast to keep your streak alive and earn bonus points!",

    nyanInvadersTutorial1:
      "Move with ARROWS and shoot with SPACE.",
    nyanInvadersTutorial2:
      "Destroy Kanji invaders to see their readings and add them to SRS.",
    nyanInvadersTutorial3:
      "Dodge incoming attacks from enemies!",
  },

  ja: {
    learned: "学習済み",
    mastery: "習得率",
    howToPlay: "遊び方",
    typeHere: "ここに入力...",
    typeInstruction: "ひらがな または ローマ字で入力",

    again: "もう一度",
    hard: "難しい",
    good: "普通",
    easy: "簡単",

    wordCatch: "ワードキャッチ",
    wordCatchSub: "落ちてくる単語を捕まえよう！",

    mojiMochi: "もじもち",
    mojiMochiSub: "正しい読み方を選ぼう！",

    nyanInvaders: "漢字・インベーダー",
    nyanInvadersSub: "洞窟を守れ！",
    nyanInvadersDesc:
      "スピーディーな漢字シューティング！漢字の侵略者から洞窟を守り、読み方を学びましょう。",

    reading: "読解",
    readingSub: "読んで学ぼう！",

    srsReview: "復習",
    srsReviewSub: "語彙を復習しよう！",

    gameOver: "ゲームオーバー",
    finalScore: "最終スコア",

    playAgain: "もう一度遊ぶ",
    backToMenu: "メニューに戻る",

    tutorial: "チュートリアル",
    close: "閉じる",

    score: "スコア",
    streak: "コンボ",
    time: "残り時間",
    level: "レベル",

    next: "次へ",
    back: "戻る",

    showMeaning: "意味を表示",
    hideMeaning: "意味を隠す",

    example: "例文",

    mascotHappy: "すごい！よくできました！",
    mascotSad: "あぁ…残念…",
    mascotExcited: "すごい！はやい！",
    mascotThinking: "うーん…考え中…",
    mascotAngry: "うおー！もう一回！",
    mascotNeutral: "勉強しよう！",

    noDueItems: "復習する単語はありません！また後でね。",
    wellDone: "お疲れ様！",
    allCaughtUp: "今のところ全部終わったよ。",

    startReview: "復習を始める",

    chatWithKoumori: "蝙蝠先生とチャット",
    askAnything: "日本語について何でも聞いてね...",

    send: "送信",
    thinking: "考え中...",

    languageToggle: "English",

    mochiLevel: "モチレベル",
    timeLeft: "残り時間",

    identifyKanji: "次の漢字を選んで:",

    classDismissed: "授業終了",

    koumoriWaiting: "蝙蝠先生が待ってるよ...",

    tryAgain: "もう一度挑戦",
    reviewing: "復習中",

    askSensei: "先生に聞く",

    exampleSentence: "例文",
    exampleMeaning: "例文の意味",

    inputPlaceholder: "読みをローマ字で入力して...",
    inputInstruction: "EnterかBackspaceで入力をクリアできるよ！",

    readingExercises: "読解練習",
    backToList: "一覧に戻る",

    explainStory: "ストーリーを解説",
    keyVocabulary: "重要語彙",
    senseiExplanation: "先生の解説",

    listen: "聞く",

    addToSRS: "復習に追加",
    addedToSRS: "追加しました！",

    dictionary: "辞書",

    play: "遊ぶ",
    study: "学ぶ",
    game: "ゲーム",
    list: "リスト",
    resources: "リソース",

    itemsDue: "個の復習",

    senseiClassroom: "蝙蝠先生の教室",

    startMission: "ミッション開始",

    paused: "一時停止",
    resume: "再開",

    gotIt: "わかった！",

    move: "移動",
    shoot: "攻撃",
    lives: "ライフ",

    nyanInvadersHowToPlay: "漢字・インベーダー：遊び方",
    nyanInvadersInstruction1:
      "矢印キー または WASD でコウモリ機を移動させて。",
    nyanInvadersInstruction2:
      "スペースキーで弾を撃って漢字エイリアンを倒して。",
    nyanInvadersInstruction3:
      "敵の攻撃に注意！",
    nyanInvadersInstruction4:
      "敵を倒すと読みが表示され、復習デッキに追加されるよ。",

    wordCatchTutorial1:
      "落ちてくる単語の読み（ひらがな または ローマ字）を入力して捕まえよう！",
    wordCatchTutorial2:
      "単語が画面の下に到達しないように気をつけて！",
    wordCatchTutorial3:
      "捕まえられた単語は復習デッキに追加され、毎日練習できます。",

    mojiMochiTutorial1:
      "中央に表示される意味と読みを確認しましょう。",
    mojiMochiTutorial2:
      "4つの選択肢から正しい漢字を素早く選びましょう！",
    mojiMochiTutorial3:
      "素早く答えてコンボを繋げ、ボーナスポイントを獲得しましょう！",

    nyanInvadersTutorial1:
      "矢印キーで移動し、スペースキーで攻撃します。",
    nyanInvadersTutorial2:
      "漢字のエイリアンを倒して読みを確認し、復習デッキに追加しましょう。",
    nyanInvadersTutorial3:
      "インベーダーが放つ弾を避けましょう！",
  }
};

export const KOUMORI_STATE: Record<string, KoumoriMood> = {
  idle: "neutral",
  correct: "happy",
  wrong: "sad",
  loading: "thinking",
  streak: "excited",
  error: "angry",
};

const KoumoriMascot = ({ 
  mood = 'neutral', 
  size = 'medium',
  position = 'center',
  language = 'en'
}: { 
  mood?: KoumoriMood, 
  size?: 'small' | 'medium' | 'large',
  position?: 'center' | 'bottom-right',
  language?: Language
}) => {
  const t = TRANSLATIONS[language];
  const sizeClasses = {
    small: 'w-20 h-20 md:w-24 md:h-24',
    medium: 'w-24 h-24 md:w-32 md:h-32',
    large: 'w-32 h-32 md:w-48 md:h-48'
  };

  const faceMap: Record<KoumoriMood, string> = {
    neutral: 'https://i.ibb.co/HZS3t37/Bored-or-Whatever-1350997209507958906.png',
    happy: 'https://i.ibb.co/0RmmN4X3/Happy-Bat-1350996276220661830.png',
    sad: 'https://i.ibb.co/NdfPWH8d/Sad-1351002650090672139.png',
    thinking: 'https://i.ibb.co/kVWN2v9Y/Thinking-Bat-1382913599999316111.png',
    excited: 'https://i.ibb.co/p9whp0r/Excited-Bat-1350996208621191369.png',
    angry: 'https://i.ibb.co/n8wPkPmf/Angry-Bat-1351002192454221896.png',
    rawr: 'https://i.ibb.co/v4WHBGY3/Evil-Bat-1347721745028616193.png',
    scream: 'https://i.ibb.co/xKJ6NqdH/Shocking-Bat-1350996613769859153.png',
    tired: 'https://i.ibb.co/qFxyz4d3/Sleeping-Bat-1350996997930225737.png',
  };

  const bubblePosition = "absolute -top-12 right-0 md:-top-16 md:right-0 bg-violet-800 px-4 py-2 rounded-2xl border-2 border-violet-700 shadow-lg text-xs md:text-sm font-black text-indigo-50 whitespace-nowrap z-50";

  const bubbleTailPosition = "absolute -bottom-2 right-4 w-4 h-4 bg-violet-800 border-b-2 border-l-2 border-violet-700 rotate-[-45deg]";

  // Get animation based on mood
  const getAnimation = () => {
    switch (mood) {
      case 'happy':
      case 'excited':
      case 'rawr':
      case 'scream':
        return { scale: [1, 1.1, 1], y: [0, -10, 0] };
      case 'sad':
      case 'angry':
      case 'tired':
        return { x: [-2, 2, -2, 2, 0], y: [0, -5, 0] };
      case 'thinking':
        return { y: [0, -5, 0], rotate: [-2, 2, -2] };
      case 'neutral':
      default:
        return { y: [0, -5, 0], scale: [1, 1.02, 1] }; // idle breathing
    }
  };

  const getTransition = (): any => {
    switch (mood) {
      case 'happy':
      case 'excited':
      case 'rawr':
      case 'scream':
        return { duration: 0.5, repeat: Infinity, repeatType: "reverse" };
      case 'sad':
      case 'angry':
      case 'tired':
        return { duration: 0.4, repeat: Infinity };
      case 'thinking':
        return { duration: 2, repeat: Infinity, ease: "easeInOut" };
      case 'neutral':
      default:
        return { duration: 3, repeat: Infinity, ease: "easeInOut" };
    }
  };

  const getMessage = () => {
    switch (mood) {
      case 'happy': return t.mascotHappy;
      case 'sad': return t.mascotSad;
      case 'excited': return t.mascotExcited;
      case 'thinking': return t.mascotThinking;
      case 'angry': return t.mascotAngry;
      case 'neutral': return t.mascotNeutral;
    }
  };

  return (
    <div className={`relative ${sizeClasses[size]}`}>
      <motion.div 
        animate={getAnimation()}
        transition={getTransition()}
        className="relative flex items-center justify-center h-full w-full"
      >
        <motion.img
          src={faceMap[mood]}
          alt={`Koumori Sensei ${mood}`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain drop-shadow-2xl"
          animate={{ scaleY: [1, 1, 0.1, 1, 1] }}
          transition={{ duration: 4, repeat: Infinity, times: [0, 0.95, 0.97, 0.99, 1] }}
          style={{ originY: 0.5 }}
        />
      </motion.div>

      {/* Speech Bubble */}
      <AnimatePresence mode="wait">
        <motion.div 
          key={mood}
          initial={{ opacity: 0, scale: 0.8, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: 10 }}
          className={bubblePosition}
        >
          {getMessage()}
          <div className={bubbleTailPosition} />
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

export default function App() {
  const [language, setLanguage] = useState<Language>('en');
  const [highThinking, setHighThinking] = useState(false);
  const t = TRANSLATIONS[language];
  const [gameState, setGameState] = useState<GameState>('menu');
  const [score, setScore] = useState(0);
  const [enemies, setEnemies] = useState<Enemy[]>([]);
  const [userInput, setUserInput] = useState('');
  const [srsDeck, setSrsDeck] = useState<SRSItem[]>([]);
  const [currentReviewIndex, setCurrentReviewIndex] = useState(0);
  const [showMeaning, setShowMeaning] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [tutorialGame, setTutorialGame] = useState<'wordCatch' | 'mojiMochi' | 'nyanInvaders' | null>(null);
  const [showExampleMeaning, setShowExampleMeaning] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [mascotMood, setMascotMood] = useState<KoumoriMood>('neutral');
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  
  // MojiMochi State
  const [mochiWord, setMochiWord] = useState<Jukugo | null>(null);
  const [mochiOptions, setMochiOptions] = useState<Jukugo[]>([]);
  const [mochiLevel, setMochiLevel] = useState(1);
  const [mochiTimeLeft, setMochiTimeLeft] = useState(10);
  const [mochiStreak, setMochiStreak] = useState(0);

  const gameLoopRef = useRef<number | null>(null);
  const lastSpawnRef = useRef<number>(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load SRS deck on mount and when returning to menu
  useEffect(() => {
    if (gameState === 'menu') {
      setSrsDeck(getSRSDeck());
    }
  }, [gameState]);

  const spawnEnemy = useCallback(() => {
    const randomJukugo = JUKUGO_DATA[Math.floor(Math.random() * JUKUGO_DATA.length)];
    const newEnemy: Enemy = {
      id: Math.random().toString(36).substr(2, 9),
      jukugo: randomJukugo,
      health: 1,
      maxHealth: 1,
      position: { x: Math.random() * 80 + 10, y: -10 },
      speed: 0.15 + Math.random() * 0.2,
    };
    setEnemies(prev => [...prev, newEnemy]);
  }, []);

  const updateGame = useCallback(() => {
    setEnemies(prev => {
      const updated = prev.map(e => ({
        ...e,
        position: { ...e.position, y: e.position.y + e.speed }
      }));
      
      // Check if any enemy reached the bottom
      if (updated.some(e => e.position.y > 85)) {
        setGameState('gameOver');
        return [];
      }
      return updated;
    });

    if (Date.now() - lastSpawnRef.current > 4000) {
      spawnEnemy();
      lastSpawnRef.current = Date.now();
    }

    gameLoopRef.current = requestAnimationFrame(updateGame);
  }, [spawnEnemy]);

  useEffect(() => {
    if (gameState === 'playing') {
      lastSpawnRef.current = Date.now();
      gameLoopRef.current = requestAnimationFrame(updateGame);
    } else {
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    }
    return () => {
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    };
  }, [gameState, updateGame]);

  const checkMatch = useCallback((value: string) => {
    if (gameState !== 'playing' || !value) return false;

    const trimmedInput = value.trim();
    const targetEnemy = enemies.find(enemy => 
      enemy.jukugo.reading === trimmedInput || 
      enemy.jukugo.kanji === trimmedInput ||
      enemy.jukugo.romaji.some(r => wanakana.toKana(r) === wanakana.toKana(trimmedInput))
    );

    if (targetEnemy) {
      playSound('correct');
      setEnemies(prev => prev.filter(e => e.id !== targetEnemy.id));
      setScore(s => s + 100);
      setMascotMood('excited');
      setTimeout(() => setMascotMood('neutral'), 2000);
      setUserInput('');
      if (inputRef.current) {
        inputRef.current.value = '';
        // Force clear after a tick to handle IME settling
        setTimeout(() => {
          if (inputRef.current) inputRef.current.value = '';
          setUserInput('');
        }, 0);
      }
      addJukugoToSRS(targetEnemy.jukugo.id);
      return true;
    }
    return false;
  }, [gameState, enemies]);

  // Match detection logic moved to handleInput for better IME support
  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (!checkMatch(value)) {
      setUserInput(value);
    }
  };

  // Sync userInput state with input element value to handle IME clearing issues
  useEffect(() => {
    if (userInput === '' && inputRef.current) {
      inputRef.current.value = '';
    }
  }, [userInput]);

  const startReview = () => {
    const dueItems = srsDeck.filter(item => item.nextReview <= Date.now());
    if (dueItems.length > 0) {
      setGameState('srs');
      setCurrentReviewIndex(0);
      setShowMeaning(false);
      setShowExampleMeaning(false);
    } else {
      alert("No items due for review! 蝙蝠 Sensei is proud of you.");
    }
  };

  const playTTS = async (text: string) => {
    try {
      if ('speechSynthesis' in window) {
        // Cancel any ongoing speech
        window.speechSynthesis.cancel();
        
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'ja-JP';
        utterance.rate = 0.9; // Slightly slower for language learning
        
        // Wait a small bit in case the voices are loading
        const voices = window.speechSynthesis.getVoices();
        const jaVoice = voices.find(v => v.lang.includes('ja') || v.lang.includes('JP'));
        if (jaVoice) {
          utterance.voice = jaVoice;
        }
        
        window.speechSynthesis.speak(utterance);
      } else {
        console.warn("Speech Synthesis NOT supported in this browser.");
      }
    } catch (error) {
      console.error("TTS Error:", error);
    }
  };

  const handleReveal = () => {
    setShowMeaning(true);
    setAiResponse(null);
    const dueItems = srsDeck.filter(item => item.nextReview <= Date.now());
    const currentItem = dueItems[currentReviewIndex];
    const jukugo = JUKUGO_DATA.find(j => j.id === currentItem?.jukugoId);
    if (jukugo) {
      playTTS(jukugo.kanji);
    }
  };

  const handleSRSResponse = (quality: number) => {
    playSound(quality >= 4 ? 'correct' : 'wrong');
    const dueItems = srsDeck.filter(item => item.nextReview <= Date.now());
    const currentItem = dueItems[currentReviewIndex];
    
    updateSRSItem(currentItem.jukugoId, quality);
    setAiResponse(null);
    
    // Mascot and visual feedback
    setMascotMood(quality >= 4 ? 'happy' : quality === 3 ? 'thinking' : 'sad');
    setTimeout(() => setMascotMood('neutral'), 2000);

    const messages = { 
      1: language === 'en' ? 'Again!' : 'もう一度！', 
      3: language === 'en' ? 'Hard' : '難しい', 
      4: language === 'en' ? 'Good!' : 'いい感じ！', 
      5: language === 'en' ? 'Easy!' : '簡単！' 
    };
    setFeedbackMessage(messages[quality as keyof typeof messages]);
    setTimeout(() => setFeedbackMessage(null), 800);

    if (currentReviewIndex < dueItems.length - 1) {
      setTimeout(() => {
        setCurrentReviewIndex(prev => prev + 1);
        setShowMeaning(false);
        setShowExampleMeaning(false);
      }, 400);
    } else {
      setTimeout(() => setGameState('menu'), 800);
    }
  };

  // Keyboard shortcuts for SRS
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'srs') return;

      if (!showMeaning) {
        if (e.key === 'Enter' || e.key === ' ') {
          handleReveal();
        }
        return;
      }

      if (['1', '2', '3', '4'].includes(e.key)) {
        const qualityMap: { [key: string]: number } = { '1': 1, '2': 3, '3': 4, '4': 5 };
        handleSRSResponse(qualityMap[e.key]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, showMeaning, currentReviewIndex, srsDeck]);

  const renderMenu = () => (
    <div className="flex flex-col items-center justify-start min-h-screen text-white p-8 pt-16 relative overflow-hidden">
      <motion.div 
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="relative z-10 flex flex-col items-center w-full max-w-4xl"
      >
        <div className="text-[10px] uppercase tracking-[0.5em] text-koumori-purple mb-4 font-bold">{t.senseiClassroom}</div>
        
        <HeroTitle />

        <div className="mt-12 mb-16">
          <KoumoriMascot mood="happy" size="large" language={language} />
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-2xl">
          <MenuCard 
            icon="🎮" 
            title={t.play} 
            subtitle={t.wordCatchSub} 
            onClick={() => setGameState('playMenu')}
            variant="purple"
          />

          <MenuCard 
            icon="📚" 
            title={t.study} 
            subtitle={t.srsReviewSub} 
            onClick={() => setGameState('studyMenu')}
            variant="cyan"
          />
        </div>

        <StatsRow 
          learned={srsDeck.length} 
          mastery={Math.round((srsDeck.filter(i => i.interval > 30).length / (srsDeck.length || 1)) * 100)}
          language={language}
        />
      </motion.div>
    </div>
  );

  const renderPlayMenu = () => (
    <div className="flex flex-col items-center justify-start min-h-screen text-white p-8 pt-16 relative overflow-hidden">
      <motion.div 
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="relative z-10 flex flex-col items-center w-full max-w-4xl"
      >
        <button 
          onClick={() => setGameState('menu')}
          className="rich-btn btn-cyan self-start mb-8 !px-4 !py-2 !rounded-xl !text-xs uppercase tracking-widest"
        >
          <ChevronLeft className="w-4 h-4" /> {t.backToMenu}
        </button>

        <h1 className="text-4xl md:text-6xl font-display font-black mb-12 text-white tracking-tighter italic drop-shadow-glowPurple">
          {t.game} <span className="text-koumori-purple">{t.list}</span>
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-3xl">
          <div className="flex flex-col gap-4">
            <MenuCard 
              icon="🐱" 
              title={t.wordCatch} 
              subtitle={t.wordCatchSub} 
              onClick={() => { setGameState('playing'); setScore(0); setEnemies([]); setUserInput(''); }}
              onInfo={() => { setTutorialGame('wordCatch'); setShowTutorial(true); }}
              variant="purple"
            />

            <MenuCard 
              icon="🕳️" 
              title={t.mojiMochi} 
              subtitle={t.mojiMochiSub} 
              onClick={() => { setGameState('mojiMochi'); setScore(0); setUserInput(''); }}
              onInfo={() => { setTutorialGame('mojiMochi'); setShowTutorial(true); }}
              variant="cyan"
            />

            <MenuCard 
              icon="👾" 
              title={t.nyanInvaders} 
              subtitle={t.nyanInvadersSub} 
              onClick={() => { setGameState('nyanInvaders'); setScore(0); setUserInput(''); }}
              onInfo={() => { setTutorialGame('nyanInvaders'); setShowTutorial(true); }}
              variant="yellow"
            />
          </div>
        </div>
      </motion.div>

      {showTutorial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-nyan-bg1/80 backdrop-blur-md">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="rich-panel p-10 max-w-md w-full relative"
          >
            <button onClick={() => setShowTutorial(false)} className="absolute top-6 right-6 text-white/60 hover:text-white transition-colors bg-white/10 p-2 rounded-full hover:bg-white/20">
              <X className="w-6 h-6" />
            </button>
            <h2 className="text-3xl font-display font-black mb-8 flex items-center gap-3 text-white drop-shadow-md">
              <Sparkles className="text-purple-400 w-8 h-8" /> 
              {t.tutorial} : {tutorialGame === 'wordCatch' ? t.wordCatch : tutorialGame === 'mojiMochi' ? t.mojiMochi : t.nyanInvaders}
            </h2>
            
            <div className="text-white/80 leading-relaxed space-y-4">
              {tutorialGame === 'wordCatch' ? (
                <ul className="space-y-6 text-white/90">
                  <li className="flex gap-4 items-center">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-400 to-indigo-500 flex items-center justify-center text-white font-black shrink-0 shadow-lg border-t border-white/30">1</div>
                    <span className="text-lg">{t.wordCatchTutorial1}</span>
                  </li>
                  <li className="flex gap-4 items-center">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-white font-black shrink-0 shadow-lg border-t border-white/30">2</div>
                    <span className="text-lg">{t.wordCatchTutorial2}</span>
                  </li>
                  <li className="flex gap-4 items-center">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center text-white font-black shrink-0 shadow-lg border-t border-white/30">3</div>
                    <span className="text-lg">{t.wordCatchTutorial3}</span>
                  </li>
                </ul>
              ) : tutorialGame === 'mojiMochi' ? (
                <ul className="space-y-6 text-white/90">
                  <li className="flex gap-4 items-center">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-white font-black shrink-0 shadow-lg border-t border-white/30">1</div>
                    <span className="text-lg">{t.mojiMochiTutorial1}</span>
                  </li>
                  <li className="flex gap-4 items-center">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-400 to-indigo-500 flex items-center justify-center text-white font-black shrink-0 shadow-lg border-t border-white/30">2</div>
                    <span className="text-lg">{t.mojiMochiTutorial2}</span>
                  </li>
                  <li className="flex gap-4 items-center">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center text-white font-black shrink-0 shadow-lg border-t border-white/30">3</div>
                    <span className="text-lg">{t.mojiMochiTutorial3}</span>
                  </li>
                </ul>
              ) : (
                <ul className="space-y-6 text-white/90">
                  <li className="flex gap-4 items-center">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center text-white font-black shrink-0 shadow-lg border-t border-white/30">1</div>
                    <span className="text-lg">{t.nyanInvadersTutorial1}</span>
                  </li>
                  <li className="flex gap-4 items-center">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-400 to-indigo-500 flex items-center justify-center text-white font-black shrink-0 shadow-lg border-t border-white/30">2</div>
                    <span className="text-lg">{t.nyanInvadersTutorial2}</span>
                  </li>
                  <li className="flex gap-4 items-center">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-white font-black shrink-0 shadow-lg border-t border-white/30">3</div>
                    <span className="text-lg">{t.nyanInvadersTutorial3}</span>
                  </li>
                </ul>
              )}
            </div>

            <button 
              onClick={() => setShowTutorial(false)}
              className="rich-btn btn-purple w-full justify-center mt-10 text-xl"
            >
              {language === 'en' ? "Let's Go!" : 'スタート！'}
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );

  const renderStudyMenu = () => (
    <div className="flex flex-col items-center justify-start min-h-screen text-white p-8 pt-16 relative overflow-hidden">
      <motion.div 
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="relative z-10 flex flex-col items-center w-full max-w-4xl"
      >
        <button 
          onClick={() => setGameState('menu')}
          className="rich-btn btn-cyan self-start mb-8 !px-4 !py-2 !rounded-xl !text-xs uppercase tracking-widest"
        >
          <ChevronLeft className="w-4 h-4" /> {t.backToMenu}
        </button>

        <h1 className="text-4xl md:text-6xl font-display font-black mb-12 text-white tracking-tighter italic drop-shadow-glowCyan">
          {t.study} <span className="text-nyan-cyan">{t.resources}</span>
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-3xl">
          <MenuCard 
            icon="📖" 
            title={t.reading} 
            subtitle={t.readingSub} 
            onClick={() => setGameState('reading')}
            variant="yellow"
          />

          <MenuCard 
            icon="🎵" 
            title={t.srsReview} 
            subtitle={`${srsDeck.filter(i => i.nextReview <= Date.now()).length} ${t.itemsDue}`}
            onClick={startReview}
            variant="cyan"
          />
        </div>
      </motion.div>
    </div>
  );

  const renderGame = () => (
    <div className="relative h-screen overflow-hidden text-white font-body">
      {/* Score Header */}
      <div className="absolute top-0 left-0 w-full p-4 md:p-8 flex justify-between items-start z-20 pointer-events-none">
        <div className="flex flex-col">
          <div className="text-[10px] uppercase tracking-[0.3em] text-nyan-cyan mb-1 font-black">{t.score}</div>
          <div className="text-4xl md:text-6xl font-display font-black text-koumori-purple drop-shadow-glowPurple">{score.toString().padStart(6, '0')}</div>
        </div>
        <div className="flex items-center gap-4 md:gap-6 pointer-events-auto">
          <button 
            onClick={() => setGameState('playMenu')}
            className="rich-btn btn-cyan !p-3 !rounded-2xl"
          >
            <Home className="w-6 h-6 md:w-8 md:h-8 text-white drop-shadow-md" />
          </button>
        </div>
      </div>

      {/* Mascot */}
      <div className="fixed bottom-8 right-8 z-50">
        <KoumoriMascot mood={mascotMood} size="medium" language={language} />
      </div>

      {/* Game Area */}
      <div className="absolute inset-0">
        <AnimatePresence>
          {enemies.map(enemy => (
            <motion.div
              key={enemy.id}
              initial={{ opacity: 0, scale: 0.8, y: -20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 1.5, rotate: 10 }}
              className="absolute flex flex-col items-center"
              style={{ left: `${enemy.position.x}%`, top: `${enemy.position.y}%` }}
            >
              <div className="relative group">
                <div className="absolute -inset-2 bg-koumori-purple/20 blur-lg opacity-0 group-hover:opacity-100 transition duration-500 rounded-full"></div>
                <div className={`relative font-display font-black p-6 md:p-10 rich-panel text-white ${
                  enemy.jukugo.kanji.length > 4 ? 'text-2xl md:text-4xl' :
                  enemy.jukugo.kanji.length === 4 ? 'text-3xl md:text-5xl' :
                  enemy.jukugo.kanji.length === 3 ? 'text-4xl md:text-6xl' : 'text-5xl md:text-7xl'
                }`}>
                  {enemy.jukugo.kanji}
                  {/* Small cat ears on the cloud */}
                  <div className="absolute -top-6 -left-2 w-10 h-10 rich-panel !rounded-tl-full rotate-[-15deg] !z-[-1]" />
                  <div className="absolute -top-6 -right-2 w-10 h-10 rich-panel !rounded-tr-full rotate-[15deg] !z-[-1]" />
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Input Area */}
      <div className="absolute bottom-0 left-0 w-full p-6 md:p-12 bg-gradient-to-t from-nyan-bg1 via-nyan-bg1/80 to-transparent">
        <InputBar 
          value={userInput} 
          onChange={handleInput} 
          onMatch={checkMatch} 
          inputRef={inputRef} 
          language={language}
          onClear={() => setUserInput('')}
        />
      </div>
    </div>
  );

  const startMojiMochi = useCallback(() => {
    const correct = JUKUGO_DATA[Math.floor(Math.random() * JUKUGO_DATA.length)];
    const others = JUKUGO_DATA.filter(j => j.id !== correct.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    const options = [correct, ...others].sort(() => Math.random() - 0.5);
    
    setMochiWord(correct);
    setMochiOptions(options);
    setMochiTimeLeft(10);
    setGameState('mojiMochi');
  }, []);

  const handleMochiAnswer = (answer: Jukugo) => {
    if (answer.id === mochiWord?.id) {
      playSound('correct');
      setScore(s => s + 150 + (mochiStreak * 10));
      setMochiStreak(s => s + 1);
      setMochiLevel(l => l + 1);
      setMascotMood('excited');
      setTimeout(() => setMascotMood('neutral'), 1000);
      startMojiMochi();
      addJukugoToSRS(answer.id);
    } else {
      playSound('wrong');
      setGameState('gameOver');
    }
  };

  useEffect(() => {
    let timer: number;
    if (gameState === 'mojiMochi' && mochiTimeLeft > 0) {
      timer = window.setInterval(() => {
        setMochiTimeLeft(t => {
          if (t <= 1) {
            setGameState('gameOver');
            return 0;
          }
          return t - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [gameState, mochiTimeLeft]);

  useEffect(() => {
    if (gameState === 'mojiMochi' && !mochiWord) {
      startMojiMochi();
    }
  }, [gameState, mochiWord, startMojiMochi]);

  const renderMojiMochi = () => (
    <div className="relative h-screen overflow-hidden text-white font-body bg-slate-900">
      {/* Cave Background Elements */}
      <div className="absolute inset-0 opacity-20">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_50%,_#1e293b_0%,_transparent_70%)]" />
        <div className="absolute top-10 left-10 w-20 h-20 bg-slate-700 rounded-full blur-xl" />
        <div className="absolute bottom-20 right-10 w-32 h-32 bg-slate-800 rounded-full blur-2xl" />
      </div>

      {/* Header */}
      <div className="absolute top-0 left-0 w-full p-4 md:p-8 flex justify-between items-start z-20">
        <div className="flex flex-col">
          <div className="text-[10px] uppercase tracking-[0.3em] text-cyan-300 mb-1 font-black">{t.mochiLevel} {mochiLevel}</div>
          <div className="text-4xl md:text-6xl font-display font-black text-white drop-shadow-glowCyan">{score.toString().padStart(6, '0')}</div>
        </div>
        
        <div className="flex flex-col items-center gap-2">
          <div className="text-[10px] uppercase tracking-[0.3em] text-purple-400 font-black">{t.timeLeft}</div>
          <div className={`text-3xl font-display font-black ${mochiTimeLeft < 4 ? 'text-red-500 animate-pulse' : 'text-white'}`}>
            {mochiTimeLeft}s
          </div>
        </div>

        <div className="flex items-center gap-4 md:gap-6">
          <button 
            onClick={() => { setGameState('playMenu'); setMochiWord(null); }}
            className="rich-btn btn-cyan !p-3 !rounded-2xl"
          >
            <Home className="w-6 h-6 md:w-8 md:h-8 text-white drop-shadow-md" />
          </button>
        </div>
      </div>

      {/* Mascot */}
      <div className="fixed bottom-8 right-8 z-50">
        <KoumoriMascot mood={mascotMood} size="medium" language={language} />
      </div>

      {/* Cave Content */}
      <div className="absolute inset-0 flex flex-col items-center justify-center p-6">
        <motion.div 
          key={mochiWord?.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <div className="text-white/60 text-sm uppercase tracking-[0.4em] mb-4 font-bold">{t.identifyKanji}</div>
          <div className="text-5xl md:text-7xl font-display font-black text-cyan-300 drop-shadow-glowCyan mb-2">
            {mochiWord?.meaning}
          </div>
          <div className="text-xl text-white/40 italic">"{mochiWord?.reading}"</div>
        </motion.div>

        <div className="grid grid-cols-2 gap-4 md:gap-8 w-full max-w-2xl">
          {mochiOptions.map((option, idx) => (
            <motion.button
              key={`${option.id}-${idx}`}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => handleMochiAnswer(option)}
              className="rich-panel p-8 md:p-12 text-4xl md:text-6xl font-display font-black hover:bg-white/10 transition-colors border-2 border-white/5 hover:border-cyan-400/50 group"
            >
              <span className="group-hover:text-cyan-300 transition-colors">{option.kanji}</span>
            </motion.button>
          ))}
        </div>
      </div>

      {/* Streak Indicator */}
      {mochiStreak > 0 && (
        <motion.div 
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="absolute bottom-10 left-1/2 -translate-x-1/2 bg-purple-500 px-6 py-2 rounded-full font-black text-sm uppercase tracking-widest shadow-lg"
        >
          {t.streak}: {mochiStreak} 🔥
        </motion.div>
      )}
    </div>
  );

  const askSensei = async (word: string) => {
    if (!process.env.GEMINI_API_KEY) {
      setAiResponse(language === 'en' ? "I need a Gemini API key to think! Please set it in the settings. Meow..." : "考えるにはGemini APIキーが必要だにゃ！設定でセットしてにゃ。");
      setMascotMood('sad');
      return;
    }
    setIsAiLoading(true);
    setAiResponse(null);
    setMascotMood('excited');
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = language === 'en' 
        ? `Explain the Japanese word "${word}" in detail, including its nuances, common usage, and cultural context. Keep it friendly and encouraging, like a teacher named 蝙蝠 Sensei. Use markdown for formatting.`
        : `日本語の単語「${word}」について、ニュアンス、一般的な使い方、文化的背景を含めて詳しく説明して。蝙蝠先生という名前の先生のように、フレンドリーで励ますような口調でお願い。フォーマットにはMarkdownを使って。`;
      
      const response = await ai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: [{ parts: [{ text: prompt }] }],
        config: highThinking ? {
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH }
        } : undefined
      });
      setAiResponse(response.text || (language === 'en' ? "I'm sorry, I couldn't think of anything right now. Meow..." : "ごめんにゃ、今は何も思いつかないにゃ..."));
      setMascotMood('happy');
    } catch (error) {
      console.error("AI Error:", error);
      setAiResponse(language === 'en' ? "Something went wrong with my brain... meow..." : "頭がこんがらがっちゃったにゃ... うう...");
      setMascotMood('sad');
    } finally {
      setIsAiLoading(false);
    }
  };

  const renderSRS = () => {
    const dueItems = srsDeck.filter(item => item.nextReview <= Date.now());
    const currentItem = dueItems[currentReviewIndex];
    const jukugo = JUKUGO_DATA.find(j => j.id === currentItem?.jukugoId);

    if (!jukugo) return null;

    return (
      <div className="flex flex-col items-center min-h-screen text-white p-4 md:p-8 relative overflow-x-hidden">
        <div className="fixed bottom-8 right-8 z-50 flex flex-col items-end gap-4">
          <KoumoriMascot mood={mascotMood} size="medium" language={language} />
          <div className="text-[10px] uppercase tracking-[0.3em] text-cyan-300 font-black rich-panel !px-4 !py-2 !rounded-full drop-shadow-md">
            {t.reviewing} {currentReviewIndex + 1} / {dueItems.length}
          </div>
        </div>

        <AnimatePresence>
          {feedbackMessage && (
            <motion.div
              initial={{ opacity: 0, scale: 0.5, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 1.2 }}
              className="absolute top-20 z-50 text-5xl font-display font-black text-koumori-purple italic uppercase tracking-widest drop-shadow-glowPurple"
            >
              {feedbackMessage}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="relative z-10 w-full max-w-4xl flex flex-col items-center py-6">
          <ReviewCard 
            srsItem={currentItem}
            jukugo={jukugo}
            showMeaning={showMeaning}
            onReveal={handleReveal}
            onResponse={handleSRSResponse}
            showExampleMeaning={showExampleMeaning}
            onToggleExampleMeaning={() => setShowExampleMeaning(!showExampleMeaning)}
            onAskSensei={askSensei}
            isAiLoading={isAiLoading}
            aiResponse={aiResponse}
            onPlayTTS={playTTS}
            language={language}
          />


        </div>
      </div>
    );
  };

  const renderGameOver = () => (
    <div className="flex flex-col items-center justify-center h-screen text-white p-8 text-center relative overflow-hidden">
      <div className="absolute inset-0 bg-red-500/10 animate-pulse" />
      
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="relative z-10"
      >
        <div className="relative mb-12 mx-auto w-64 h-64">
          <KoumoriMascot mood="sad" language={language} />
        </div>
        
        <h2 className="text-5xl md:text-8xl font-display font-black mb-6 tracking-tighter italic text-white drop-shadow-glowPink">
          {t.classDismissed}
        </h2>
        <p className="text-lg md:text-2xl text-white/60 mb-10 md:mb-16 uppercase tracking-[0.2em] font-black">{t.koumoriWaiting}</p>
        
        <div className="mb-12 md:mb-20">
          <div className="text-[10px] uppercase tracking-[0.5em] text-nyan-cyan mb-3 font-black">{t.score}</div>
          <div className="text-7xl md:text-9xl font-display font-black text-white drop-shadow-panel">{score}</div>
        </div>

        <button 
          onClick={() => setGameState('playMenu')}
          className="rich-btn btn-purple !px-12 !py-6 !text-2xl uppercase tracking-widest mt-12"
        >
          {t.tryAgain}
        </button>
      </motion.div>
    </div>
  );

  return (
    <div className="min-h-screen font-body selection:bg-koumori-purple selection:text-white text-white">
      <Background />
      
      {/* Bottom Controls */}
      <div className="fixed bottom-6 left-6 z-[100] flex items-center gap-3">
        <button 
          onClick={() => setHighThinking(prev => !prev)}
          className={`rich-btn !px-4 !py-2 !rounded-xl !text-xs font-black uppercase tracking-widest flex items-center gap-2 shadow-lg hover:scale-105 transition-transform ${highThinking ? 'btn-purple' : 'bg-white/10 text-white/50 border-white/20 hover:bg-white/20'}`}
          title={language === 'en' ? "Enable high thinking" : "高度な思考を有効にする"}
        >
          <Brain className="w-4 h-4" />
          {language === 'en' ? "Deep Think" : "深く考える"}
        </button>
        <button 
          onClick={() => setLanguage(prev => prev === 'en' ? 'ja' : 'en')}
          className="rich-btn btn-cyan !px-4 !py-2 !rounded-xl !text-xs font-black uppercase tracking-widest flex items-center gap-2 shadow-lg hover:scale-105 transition-transform"
        >
          <Volume2 className="w-4 h-4" />
          {t.languageToggle}
        </button>
      </div>

      {gameState === 'menu' && renderMenu()}
      {gameState === 'playMenu' && renderPlayMenu()}
      {gameState === 'studyMenu' && renderStudyMenu()}
      {gameState === 'playing' && renderGame()}
      {gameState === 'mojiMochi' && renderMojiMochi()}
      {gameState === 'nyanInvaders' && (
        <KoumoriInvaders 
          onBack={() => setGameState('playMenu')} 
          onGameOver={(s) => { setScore(s); setGameState('gameOver'); }} 
          language={language}
        />
      )}
      {gameState === 'srs' && renderSRS()}
      {gameState === 'reading' && (
        <ReadingView 
          materials={READING_MATERIALS}
          onBack={() => { setGameState('studyMenu'); setAiResponse(null); }}
          onAskSensei={askSensei}
          onPlayTTS={playTTS}
          isAiLoading={isAiLoading}
          aiResponse={aiResponse}
          language={language}
        />
      )}
      {gameState === 'gameOver' && renderGameOver()}
    </div>
  );
}
