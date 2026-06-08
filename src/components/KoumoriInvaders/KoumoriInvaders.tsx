import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Home, Play, Heart, Cat, X } from 'lucide-react';
import { JUKUGO_DATA } from '../../data/jukugo';
import { addJukugoToSRS } from '../../services/srsService';
import { Jukugo, Language } from '../../types';
import { TRANSLATIONS } from '../../App';
import { playSound } from '../../utils/audio';

interface Entity {
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
}

interface Bullet extends Entity {
  vy: number;
  isPlayer: boolean;
  active: boolean;
  text?: string;
}

interface Alien extends Entity {
  jukugo: Jukugo;
  hp: number;
  maxHp: number;
  active: boolean;
  vx: number;
  vy: number;
  shootFlash?: number; // Timer for flashing reading when shooting
  flashText?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  text?: string;
  type: 'spark' | 'popup' | 'bg';
  scale?: number;
}

interface KoumoriInvadersProps {
  onBack: () => void;
  onGameOver: (score: number) => void;
  language: Language;
}

export const KoumoriInvaders: React.FC<KoumoriInvadersProps> = ({ onBack, onGameOver, language }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [isPaused, setIsPaused] = useState(false);
  const [gameState, setGameState] = useState<'START' | 'PLAYING'>('START');
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const t = TRANSLATIONS[language];

  const stateRef = useRef({
    player: { x: 700, y: 540, width: 60, height: 40, color: '#ff6fcf' },
    aliens: [] as Alien[],
    bullets: [] as Bullet[],
    particles: [] as Particle[],
    keys: {} as Record<string, boolean>,
    alienDirection: 1,
    alienMoveTimer: 0,
    alienMoveInterval: 800,
    shootCooldown: 0,
    lastTime: 0,
    width: 800,
    height: 600,
    screenShake: 0,
  });

  const spawnWave = useCallback(() => {
    const s = stateRef.current;
    s.aliens = [];
    s.bullets = [];
    s.particles = [];
    s.alienDirection = 1;
    s.alienMoveTimer = 0;
    s.alienMoveInterval = Math.max(200, 1000 - (level * 100));

    const cols = 8;
    const rows = 3 + Math.min(3, Math.floor(level / 2));
    const startX = (s.width - (cols * 70)) / 2;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const jukugo = JUKUGO_DATA[Math.floor(Math.random() * JUKUGO_DATA.length)];
        s.aliens.push({
          x: startX + col * 70,
          y: 60 + row * 60,
          width: 50,
          height: 50,
          color: row % 2 === 0 ? '#ff6fcf' : '#53e8ff',
          jukugo,
          hp: 1,
          maxHp: 1,
          active: true,
          vx: 0,
          vy: 0,
        });
      }
    }
  }, [level]);

  const startGame = () => {
    setGameState('PLAYING');
    setScore(0);
    setLives(3);
    setLevel(1);
    stateRef.current.player.x = 400 - 30;
    spawnWave();
  };

  const update = (dt: number) => {
    const s = stateRef.current;
    if (gameState !== 'PLAYING' || isPaused) return;

    // Shake decay
    if (s.screenShake > 0) {
      s.screenShake *= 0.9;
      if (s.screenShake < 0.1) s.screenShake = 0;
    }

    // Player movement
    const speed = 400 * (dt / 1000);
    if ((s.keys['ArrowLeft'] || s.keys['KeyA']) && s.player.x > 0) {
      s.player.x -= speed;
    }
    if ((s.keys['ArrowRight'] || s.keys['KeyD']) && s.player.x < s.width - s.player.width) {
      s.player.x += speed;
    }

    // Player shooting
    if (s.shootCooldown > 0) s.shootCooldown -= dt;
    if ((s.keys['Space'] || s.keys['ArrowUp'] || s.keys['KeyW']) && s.shootCooldown <= 0) {
      playSound('shoot');
      s.bullets.push({
        x: s.player.x + s.player.width / 2 - 4,
        y: s.player.y - 10,
        width: 8,
        height: 20,
        color: '#ff6fcf',
        vy: -600,
        isPlayer: true,
        active: true,
      });
      s.shootCooldown = 300;
    }

    // Bullets update
    for (let i = s.bullets.length - 1; i >= 0; i--) {
      const b = s.bullets[i];
      if (!b.active) continue;
      b.y += b.vy * (dt / 1000);

      if (b.y < -50 || b.y > s.height + 50) {
        b.active = false;
        continue;
      }

      if (b.isPlayer) {
        for (const a of s.aliens) {
          if (a.active && b.x < a.x + a.width && b.x + b.width > a.x && b.y < a.y + a.height && b.y + b.height > a.y) {
            playSound('explosion');
            a.active = false;
            b.active = false;
            setScore(prev => prev + 100);
            s.screenShake = 5;
            addJukugoToSRS(a.jukugo.id);
            
            // Spawn popup text for reading
            s.particles.push({
              x: a.x + a.width / 2,
              y: a.y,
              vx: 0,
              vy: -1,
              life: 0,
              maxLife: 1500,
              color: '#ffffff',
              size: 20,
              text: a.jukugo.reading,
              type: 'popup'
            });

            // Spawn particles
            for (let j = 0; j < 10; j++) {
              const angle = Math.random() * Math.PI * 2;
              const speed = Math.random() * 5 + 2;
              s.particles.push({
                x: a.x + a.width / 2,
                y: a.y + a.height / 2,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 0,
                maxLife: 500,
                color: a.color,
                size: Math.random() * 4 + 2,
                type: 'spark'
              });
            }
            break;
          }
        }
      } else {
        // Collision check for alien bullets (text-based)
        const hitWidth = b.text ? b.text.length * 15 : 10;
        const hitHeight = 20;
        if (b.x - hitWidth/2 < s.player.x + s.player.width && b.x + hitWidth/2 > s.player.x && b.y < s.player.y + s.player.height && b.y + hitHeight > s.player.y) {
          b.active = false;
          setLives(prev => {
            if (prev <= 1) {
              onGameOver(score);
              return 0;
            }
            return prev - 1;
          });
          s.screenShake = 15;
        }
      }
    }

    // Alien movement
    s.alienMoveTimer += dt;
    const remainingAliens = s.aliens.filter(a => a.active);
    
    // Update alien flash timers
    for (const a of s.aliens) {
      if (a.shootFlash && a.shootFlash > 0) {
        a.shootFlash -= dt;
      }
    }

    if (remainingAliens.length === 0) {
      setLevel(prev => prev + 1);
      spawnWave();
      return;
    }

    const interval = Math.max(100, s.alienMoveInterval * (remainingAliens.length / (s.aliens.length || 1)));
    if (s.alienMoveTimer > interval) {
      s.alienMoveTimer = 0;
      let hitEdge = false;
      for (const a of remainingAliens) {
        if ((s.alienDirection === 1 && a.x + a.width > s.width - 20) || (s.alienDirection === -1 && a.x < 20)) {
          hitEdge = true;
          break;
        }
      }

      if (hitEdge) {
        s.alienDirection *= -1;
        for (const a of remainingAliens) {
          a.y += 30;
          if (a.y + a.height > s.player.y) {
            onGameOver(score);
          }
        }
      } else {
        for (const a of remainingAliens) {
          a.x += 15 * s.alienDirection;
        }
      }

      // Alien shooting
      if (Math.random() < 0.1 + (level * 0.02)) {
        const shooter = remainingAliens[Math.floor(Math.random() * remainingAliens.length)];
        const yomikata = shooter.jukugo.reading;
        const mid = Math.ceil(yomikata.length / 2);
        const isFirstPart = Math.random() > 0.5;
        const bulletText = isFirstPart ? yomikata.slice(0, mid) : yomikata.slice(mid);
        const bulletColor = isFirstPart ? '#ff6fcf' : '#53e8ff';

        shooter.shootFlash = 500;
        shooter.flashText = bulletText;

        s.bullets.push({
          x: shooter.x + shooter.width / 2,
          y: shooter.y + shooter.height,
          width: 0,
          height: 0,
          color: bulletColor,
          vy: 180 + (level * 15),
          isPlayer: false,
          active: true,
          text: bulletText
        });
      }
    }

    // Particles update
    for (let i = s.particles.length - 1; i >= 0; i--) {
      const p = s.particles[i];
      p.life += dt;
      p.x += p.vx;
      p.y += p.vy;
      if (p.life >= p.maxLife) {
        s.particles.splice(i, 1);
      }
    }

    // Cleanup
    s.bullets = s.bullets.filter(b => b.active);
  };

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;

    ctx.clearRect(0, 0, s.width, s.height);

    ctx.save();
    if (s.screenShake > 0) {
      ctx.translate((Math.random() - 0.5) * s.screenShake, (Math.random() - 0.5) * s.screenShake);
    }

    // Draw Background Stars & Classroom Elements
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    for (let i = 0; i < 40; i++) {
      const x = (Math.sin(i * 123.45) * 0.5 + 0.5) * s.width;
      const y = ((Math.cos(i * 543.21) * 0.5 + 0.5) * s.height + Date.now() * 0.03) % s.height;
      ctx.beginPath();
      ctx.arc(x, y, 1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating "Classroom" particles (pencils, notes)
    ctx.font = '12px serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    const classroomIcons = ['✎', '📓', '⭐', '✨', '🐾'];
    for (let i = 0; i < 15; i++) {
      const icon = classroomIcons[i % classroomIcons.length];
      const x = (Math.cos(i * 987.65) * 0.5 + 0.5) * s.width;
      const y = ((Math.sin(i * 654.32) * 0.5 + 0.5) * s.height + Date.now() * 0.02) % s.height;
      ctx.fillText(icon, x, y);
    }

    // Draw Player (Cat Ship)
    ctx.fillStyle = s.player.color;
    ctx.shadowBlur = 15;
    ctx.shadowColor = s.player.color;
    
    // Simple Cat Ship
    const px = s.player.x;
    const py = s.player.y;
    const pw = s.player.width;
    const ph = s.player.height;
    
    ctx.beginPath();
    ctx.moveTo(px, py + ph);
    ctx.lineTo(px + pw / 2, py);
    ctx.lineTo(px + pw, py + ph);
    ctx.closePath();
    ctx.fill();
    
    // Ears
    ctx.beginPath();
    ctx.moveTo(px + pw * 0.2, py + ph * 0.4);
    ctx.lineTo(px + pw * 0.1, py + ph * 0.1);
    ctx.lineTo(px + pw * 0.4, py + ph * 0.4);
    ctx.fill();
    
    ctx.beginPath();
    ctx.moveTo(px + pw * 0.6, py + ph * 0.4);
    ctx.lineTo(px + pw * 0.9, py + ph * 0.1);
    ctx.lineTo(px + pw * 0.8, py + ph * 0.4);
    ctx.fill();

    // Draw Aliens (Kanji)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const a of s.aliens) {
      if (!a.active) continue;
      ctx.save();
      ctx.translate(a.x + a.width / 2, a.y + a.height / 2);
      
      const bounce = Math.sin(Date.now() * 0.005 + a.x) * 5;
      ctx.translate(0, bounce);

      ctx.font = 'bold 32px "Baloo 2", cursive';
      ctx.strokeStyle = a.color;
      ctx.lineWidth = 2;
      ctx.shadowBlur = 10;
      ctx.shadowColor = a.color;
      ctx.strokeText(a.jukugo.kanji, 0, 0);
      ctx.fillStyle = 'white';
      ctx.fillText(a.jukugo.kanji, 0, 0);

      // Flash reading when shooting
      if (a.shootFlash && a.shootFlash > 0 && a.flashText) {
        ctx.font = 'bold 14px "Baloo 2", cursive';
        ctx.fillStyle = a.color;
        ctx.shadowBlur = 15;
        ctx.fillText(a.flashText, 0, 25);
      }
      
      ctx.restore();
    }

    // Draw Bullets
    for (const b of s.bullets) {
      if (b.text) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 20px "Baloo 2", cursive';
        ctx.fillStyle = b.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = b.color;
        ctx.fillText(b.text, b.x, b.y);
        ctx.restore();
      } else {
        ctx.fillStyle = b.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = b.color;
        ctx.fillRect(b.x, b.y, b.width, b.height);
      }
    }

    // Draw Particles
    for (const p of s.particles) {
      const progress = p.life / p.maxLife;
      const alpha = 1 - progress;
      ctx.globalAlpha = alpha;
      
      if (p.type === 'popup' && p.text) {
        ctx.save();
        ctx.textAlign = 'center';
        const scale = 1 + Math.sin(progress * Math.PI) * 0.5;
        ctx.font = `bold ${p.size * scale}px "Baloo 2", cursive`;
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 20;
        ctx.shadowColor = p.color;
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  };

  useEffect(() => {
    let frameId: number;
    const loop = (time: number) => {
      if (!stateRef.current.lastTime) stateRef.current.lastTime = time;
      const dt = time - stateRef.current.lastTime;
      stateRef.current.lastTime = time;

      update(dt);
      draw();
      frameId = requestAnimationFrame(loop);
    };

    frameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameId);
  }, [gameState, isPaused, level]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      stateRef.current.keys[e.code] = true;
      if (e.code === 'Escape') setIsPaused(p => !p);
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      stateRef.current.keys[e.code] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return (
    <div className="relative w-full h-screen bg-[#1a1025] flex flex-col items-center justify-center overflow-hidden">
      {/* HUD */}
      <div className="absolute top-0 left-0 w-full p-4 md:p-8 flex justify-between items-start z-20 pointer-events-none">
        <div className="flex flex-col">
          <div className="text-[10px] uppercase tracking-[0.3em] text-koumori-silver mb-1 font-black">{t.score}</div>
          <div className="text-4xl md:text-6xl font-display font-black text-koumori-purple drop-shadow-glowPurple">{score.toString().padStart(6, '0')}</div>
        </div>
        
        <div className="flex flex-col items-center gap-2">
          <div className="text-[10px] uppercase tracking-[0.3em] text-koumori-lavender font-black">{t.level}</div>
          <div className="text-3xl font-display font-black text-white">{level}</div>
        </div>

        <div className="flex items-center gap-4 md:gap-6 pointer-events-auto">
          <div className="flex flex-col items-end">
            <div className="text-[10px] uppercase tracking-[0.3em] text-koumori-purple mb-1 font-black">{t.lives}</div>
            <div className="flex gap-1">
              {Array.from({ length: lives }).map((_, i) => (
                <Heart key={i} className="w-6 h-6 text-koumori-purple fill-koumori-purple" />
              ))}
            </div>
          </div>
          <button 
            onClick={onBack}
            className="rich-btn btn-cyan !p-3 !rounded-2xl"
          >
            <Home className="w-6 h-6 md:w-8 md:h-8 text-white drop-shadow-md" />
          </button>
        </div>
      </div>

      <canvas 
        ref={canvasRef} 
        width={800} 
        height={600} 
        className="max-w-full max-h-[80vh] border-4 border-koumori-panel rounded-3xl bg-black/40 backdrop-blur-sm shadow-2xl"
      />

      {/* Overlays */}
      <AnimatePresence>
        {gameState === 'START' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-koumori-bg1/90 backdrop-blur-md"
          >
            <div className="w-32 h-32 text-koumori-purple mb-8 animate-bounce" />
            <h1 className="text-6xl md:text-8xl font-display font-black italic text-white drop-shadow-glowPurple mb-4">
              KOUMORI <span className="text-koumori-silver">INVADERS</span>
            </h1>
            <p className="text-koumori-lavender text-xl mb-12 tracking-widest uppercase font-bold">{t.nyanInvadersDesc}</p>
            <button 
              onClick={startGame}
              className="rich-btn btn-purple !px-12 !py-6 !text-3xl uppercase tracking-widest"
            >
              <Play className="w-8 h-8 fill-current" /> {t.startMission}
            </button>
            <div className="mt-12 text-white/40 text-sm uppercase tracking-widest flex gap-8">
              <span>{t.move} : ARROWS</span>
              <span>{t.shoot} : SPACE</span>
            </div>
          </motion.div>
        )}

        {isPaused && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm"
          >
            <h1 className="text-6xl font-display font-black text-white mb-12 tracking-widest">{t.paused}</h1>
            <button 
              onClick={() => setIsPaused(false)}
              className="rich-btn btn-purple !px-12 !py-6 !text-2xl uppercase tracking-widest"
            >
              <Play className="w-6 h-6 fill-current" /> {t.resume}
            </button>
          </motion.div>
        )}

        {showHowToPlay && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-koumori-bg1/95 backdrop-blur-md p-8"
          >
            <div className="rich-panel p-8 max-w-2xl w-full relative">
              <button onClick={() => setShowHowToPlay(false)} className="absolute top-4 right-4 text-white/60 hover:text-white">
                <X className="w-8 h-8" />
              </button>
              <h2 className="text-4xl font-display font-black mb-8 text-koumori-silver italic drop-shadow-glowSilver">{t.nyanInvadersHowToPlay}</h2>
              <div className="space-y-6 text-lg">
                <div className="flex gap-4 items-start">
                  <div className="w-10 h-10 rounded-xl bg-koumori-purple flex items-center justify-center font-black shrink-0">1</div>
                  <p>{t.nyanInvadersInstruction1}</p>
                </div>
                <div className="flex gap-4 items-start">
                  <div className="w-10 h-10 rounded-xl bg-koumori-silver flex items-center justify-center font-black shrink-0">2</div>
                  <p>{t.nyanInvadersInstruction2}</p>
                </div>
                <div className="flex gap-4 items-start">
                  <div className="w-10 h-10 rounded-xl bg-koumori-lavender flex items-center justify-center font-black shrink-0">3</div>
                  <p>{t.nyanInvadersInstruction3}</p>
                </div>
                <div className="flex gap-4 items-start">
                  <div className="w-10 h-10 rounded-xl bg-koumori-purple flex items-center justify-center font-black shrink-0">4</div>
                  <p>{t.nyanInvadersInstruction4}</p>
                </div>
              </div>
              <button 
                onClick={() => setShowHowToPlay(false)}
                className="rich-btn btn-purple w-full justify-center mt-10 text-xl"
              >
                {t.gotIt}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
