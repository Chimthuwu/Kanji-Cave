import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, BookOpen, Sparkles, Volume2, Plus, X } from 'lucide-react';
import { ReadingMaterial, Language, Jukugo } from '../types';
import { JUKUGO_DATA } from '../data/jukugo';
import ReactMarkdown from 'react-markdown';
import { TRANSLATIONS } from '../App';
import { addJukugoToSRS, getSRSDeck } from '../services/srsService';

interface ReadingViewProps {
  materials: ReadingMaterial[];
  onBack: () => void;
  onAskSensei: (text: string) => void;
  onPlayTTS: (text: string) => void;
  isAiLoading: boolean;
  aiResponse: string | null;
  language: Language;
}

export const ReadingView: React.FC<ReadingViewProps> = ({
  materials,
  onBack,
  onAskSensei,
  onPlayTTS,
  isAiLoading,
  aiResponse,
  language
}) => {
  const [selectedMaterial, setSelectedMaterial] = useState<ReadingMaterial | null>(null);
  const [selectedWord, setSelectedWord] = useState<Jukugo | null>(null);
  const [addedWords, setAddedWords] = useState<Set<string>>(new Set());
  const t = TRANSLATIONS[language];

  useEffect(() => {
    const deck = getSRSDeck();
    setAddedWords(new Set(deck.map(item => item.jukugoId)));
  }, []);

  const handleAddToSRS = (id: string) => {
    addJukugoToSRS(id);
    setAddedWords(new Set(addedWords).add(id));
  };

  const renderContent = (content: string, vocabularyIds: string[]) => {
    const vocabWords = vocabularyIds
      .map(id => JUKUGO_DATA.find(j => j.id === id))
      .filter((j): j is Jukugo => j !== undefined)
      .sort((a, b) => b.kanji.length - a.kanji.length);

    if (vocabWords.length === 0) return content;

    const regex = new RegExp(`(${vocabWords.map(w => w.kanji).join('|')})`, 'g');
    const parts = content.split(regex);

    return parts.map((part, i) => {
      const word = vocabWords.find(w => w.kanji === part);
      if (word) {
        return (
          <button
            key={i}
            onClick={() => setSelectedWord(word)}
            className="text-koumori-silver hover:text-white transition-colors underline decoration-koumori-silver/50 decoration-2 underline-offset-4 cursor-pointer"
          >
            {part}
          </button>
        );
      }
      return <span key={i}>{part}</span>;
    });
  };

  if (!selectedMaterial) {
    return (
      <div className="flex flex-col items-center min-h-screen text-white p-4 md:p-8 relative overflow-x-hidden">
        <div className="relative z-10 w-full max-w-4xl">
          <button 
            onClick={onBack}
            className="rich-btn btn-silver mb-8 !px-4 !py-2 !rounded-xl !text-xs uppercase tracking-widest"
          >
            <ChevronLeft className="w-4 h-4" /> {t.backToMenu}
          </button>

          <h1 className="text-4xl md:text-6xl font-display font-black mb-12 text-white tracking-tighter italic drop-shadow-glowPurple">
            {t.readingExercises.split(' ')[0]} <span className="text-koumori-purple">{t.readingExercises.split(' ').slice(1).join(' ')}</span>
          </h1>

          <div className="grid grid-cols-1 gap-6">
            {materials.map((material) => (
              <motion.button
                key={material.id}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setSelectedMaterial(material)}
                className="rich-btn btn-purple w-full text-left group"
              >
                <div className="flex items-center gap-6 w-full">
                  <div className="w-16 h-16 rounded-3xl bg-white/20 backdrop-blur-sm flex items-center justify-center text-white shadow-inner border border-white/30 shrink-0">
                    <BookOpen className="w-8 h-8" />
                  </div>
                  <div className="flex-1">
                    <div className="text-2xl font-display font-black text-white mb-1 drop-shadow-md">{material.title}</div>
                    <div className="flex items-center gap-3">
                      <span className={`text-[10px] px-2 py-1 rounded-full font-black uppercase tracking-widest ${
                        material.difficulty === 'Beginner' ? 'bg-green-500/80 text-white' :
                        material.difficulty === 'Intermediate' ? 'bg-yellow-500/80 text-white' :
                        'bg-red-500/80 text-white'
                      }`}>
                        {material.difficulty}
                      </span>
                      <span className="text-xs text-white/90 font-bold drop-shadow-sm">{material.vocabulary.length} {t.learned}</span>
                    </div>
                  </div>
                  <ChevronLeft className="rotate-180 text-white/80 group-hover:translate-x-2 transition-transform drop-shadow-md" />
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center min-h-screen text-white p-4 md:p-8 relative overflow-x-hidden">
      <div className="relative z-10 w-full max-w-4xl">
        <div className="flex justify-between items-center mb-8">
          <button 
            onClick={() => setSelectedMaterial(null)}
            className="rich-btn btn-silver !px-4 !py-2 !rounded-xl !text-xs uppercase tracking-widest"
          >
            <ChevronLeft className="w-4 h-4" /> {t.backToList}
          </button>
          
          <div className="flex items-center gap-4">
            <button 
              onClick={() => onAskSensei(selectedMaterial.content)}
              disabled={isAiLoading}
              className="rich-btn btn-purple !px-4 !py-2 !rounded-xl !text-xs uppercase tracking-widest disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" /> {isAiLoading ? t.thinking : t.explainStory}
            </button>
          </div>
        </div>

        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="rich-panel p-8 md:p-12 relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 w-full h-2 bg-koumori-purple/20" />
          
          <h2 className="text-3xl md:text-5xl font-display font-black mb-8 text-white tracking-tighter italic drop-shadow-glowPurple">
            {selectedMaterial.title}
          </h2>

          <div className="text-2xl md:text-4xl leading-[1.8] md:leading-[2] text-white/90 font-medium mb-12 whitespace-pre-wrap">
            {renderContent(selectedMaterial.content, selectedMaterial.vocabulary)}
          </div>

          <div className="h-[2px] w-full bg-white/5 rounded-full mb-8" />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="text-[10px] uppercase tracking-widest text-koumori-silver font-black">{t.keyVocabulary}</div>
              <div className="flex flex-wrap gap-3">
                {selectedMaterial.vocabulary.map(id => {
                  const word = JUKUGO_DATA.find(j => j.id === id);
                  if (!word) return null;
                  return (
                    <button
                      key={id}
                      onClick={() => onPlayTTS(word.kanji)}
                      className="rich-btn btn-silver !px-4 !py-2 !rounded-2xl !text-sm flex items-center gap-2 group"
                    >
                      <span className="font-black">{word.kanji}</span>
                      <span className="text-xs text-white/80 font-bold">({word.reading})</span>
                      <Volume2 className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-md" />
                    </button>
                  );
                })}
              </div>
            </div>

            <AnimatePresence>
              {aiResponse && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="p-6 rich-panel"
                >
                  <div className="text-[10px] uppercase tracking-widest text-purple-300 mb-4 font-black drop-shadow-md">{t.senseiExplanation}</div>
                  <div className="text-sm text-white/90 leading-relaxed max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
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
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>

      {/* Dictionary Modal */}
      <AnimatePresence>
        {selectedWord && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setSelectedWord(null)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="rich-panel p-8 max-w-md w-full relative"
              onClick={e => e.stopPropagation()}
            >
              <button
                onClick={() => setSelectedWord(null)}
                className="absolute top-4 right-4 text-white/50 hover:text-white transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
              
              <div className="text-[10px] uppercase tracking-widest text-koumori-silver font-black mb-2">{t.dictionary}</div>
              <div className="text-5xl font-display font-black text-white mb-2 drop-shadow-glowPurple">
                {selectedWord.kanji}
              </div>
              <div className="text-xl text-koumori-purple font-bold mb-6">
                {selectedWord.reading}
              </div>
              
              <div className="space-y-4 mb-8">
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-white/50 font-black mb-1">{t.showMeaning}</div>
                  <div className="text-lg text-white/90">{selectedWord.meaning}</div>
                </div>
                {selectedWord.exampleSentence && (
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-white/50 font-black mb-1">{t.exampleSentence}</div>
                    <div className="text-md text-white/80">{selectedWord.exampleSentence}</div>
                    <div className="text-sm text-white/60 mt-1">{selectedWord.exampleMeaning}</div>
                  </div>
                )}
              </div>

              <div className="flex gap-4">
                <button
                  onClick={() => onPlayTTS(selectedWord.kanji)}
                  className="rich-btn btn-silver flex-1 !py-3 flex items-center justify-center gap-2"
                >
                  <Volume2 className="w-5 h-5" />
                  <span className="font-black uppercase tracking-wider">{t.listen}</span>
                </button>
                <button
                  onClick={() => handleAddToSRS(selectedWord.id)}
                  disabled={addedWords.has(selectedWord.id)}
                  className={`rich-btn flex-1 !py-3 flex items-center justify-center gap-2 ${
                    addedWords.has(selectedWord.id) ? 'btn-silver opacity-50 cursor-not-allowed' : 'btn-purple'
                  }`}
                >
                  <Plus className="w-5 h-5" />
                  <span className="font-black uppercase tracking-wider">
                    {addedWords.has(selectedWord.id) ? t.addedToSRS : t.addToSRS}
                  </span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
