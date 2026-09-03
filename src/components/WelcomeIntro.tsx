import React, { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, FastForward, Check, Play, Sparkles } from "lucide-react";
import { AppState, Session } from "../types";

interface WelcomeIntroProps {
  session?: Session | null;
  state: AppState;
  onComplete: () => void;
}

export function WelcomeIntro({ session, state, onComplete }: WelcomeIntroProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<number>(0); // 0: vortex, 1: G-form, 2: pen & sheet, 3: logo reveal, 4: final glow
  const [muted, setMuted] = useState<boolean>(true);
  const [progress, setProgress] = useState<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const userName = session
    ? session.role === "owner"
      ? state.settings?.shopName || "Shop Owner"
      : state.employees.find((e) => e.id === session.employeeId)?.name || "Staff Member"
    : null;

  // Play subtle synthesized sound effects if unmuted
  const playSfx = (type: "swirl" | "chime" | "impact") => {
    if (muted) return;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        ctx.resume();
      }
      const now = ctx.currentTime;

      if (type === "swirl") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 1.2);
        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(0.12, now + 0.6);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.2);
      } else if (type === "impact") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.exponentialRampToValueAtTime(45, now + 0.8);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.8);
      } else if (type === "chime") {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + idx * 0.12);
          gain.gain.setValueAtTime(0.1, now + idx * 0.12);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 1.5);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.12);
          osc.stop(now + idx * 0.12 + 1.5);
        });
      }
    } catch {
      /* ignore audio context restrictions */
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let startTime = performance.now();
    const duration = 7500; // 7.5 seconds total cinematic experience

    // Resize canvas
    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    handleResize();
    window.addEventListener("resize", handleResize);

    // Particle System
    const particleCount = 180;
    const particles: Array<{
      x: number;
      y: number;
      z: number;
      radius: number;
      color: string;
      speed: number;
      angle: number;
      orbitRadius: number;
      trail: Array<{ x: number; y: number }>;
    }> = [];

    const colors = ["#00E5C9", "#00C4FE", "#1E50FF", "#0080FF", "#FFFFFF", "#38BDF8"];

    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: 0,
        y: 0,
        z: Math.random() * 800 - 400,
        radius: Math.random() * 2.8 + 1,
        color: colors[Math.floor(Math.random() * colors.length)],
        speed: (Math.random() * 0.02 + 0.01) * (Math.random() > 0.5 ? 1 : -1),
        angle: Math.random() * Math.PI * 2,
        orbitRadius: Math.random() * 260 + 40,
        trail: [],
      });
    }

    let playedStage1 = false;
    let playedStage2 = false;
    let playedStage3 = false;

    // Render loop
    const render = (time: number) => {
      const elapsed = time - startTime;
      const progressFraction = Math.min(elapsed / duration, 1);
      setProgress(progressFraction);

      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2 - 25;

      // Phase transitions
      if (elapsed < 1800) {
        setPhase(0);
        if (!playedStage1) {
          playedStage1 = true;
          playSfx("swirl");
        }
      } else if (elapsed < 3600) {
        setPhase(1);
        if (!playedStage2) {
          playedStage2 = true;
          playSfx("swirl");
        }
      } else if (elapsed < 5200) {
        setPhase(2);
      } else if (elapsed < 6800) {
        setPhase(3);
        if (!playedStage3) {
          playedStage3 = true;
          playSfx("chime");
        }
      } else {
        setPhase(4);
      }

      // Background: Deep dark gradient space
      const safeMaxDim = Math.max(100, Math.max(w, h));
      const bgGrad = ctx.createRadialGradient(cx, cy, Math.min(50, safeMaxDim * 0.1), cx, cy, safeMaxDim);
      bgGrad.addColorStop(0, "#080F1E");
      bgGrad.addColorStop(0.5, "#040711");
      bgGrad.addColorStop(1, "#020307");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Draw 3D Floor Perspective Grid (like in the video)
      ctx.save();
      const gridY = cy + 130;
      const gridHeight = Math.max(10, h - gridY);
      ctx.strokeStyle = "rgba(0, 196, 254, 0.12)";
      ctx.lineWidth = 1;

      // Perspective horizon line
      ctx.beginPath();
      ctx.moveTo(0, gridY);
      ctx.lineTo(w, gridY);
      ctx.stroke();

      // Horizontal lines receding into distance
      for (let i = 1; i <= 14; i++) {
        const yFrac = Math.pow(i / 14, 2.2);
        const y = gridY + yFrac * gridHeight;
        ctx.strokeStyle = `rgba(0, 196, 254, ${0.04 + yFrac * 0.18})`;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Converging perspective lines to horizon center
      const lineCount = 28;
      for (let i = -lineCount; i <= lineCount; i++) {
        const startX = cx + (i * w) / (lineCount * 0.8);
        ctx.strokeStyle = "rgba(0, 196, 254, 0.08)";
        ctx.beginPath();
        ctx.moveTo(cx + i * 8, gridY);
        ctx.lineTo(startX, h);
        ctx.stroke();
      }
      ctx.restore();

      // Stage 0 & 1: Particle Swirl & Energy Vortex
      const swirlFactor = Math.max(0.01, elapsed < 3500 ? Math.min(elapsed / 1800, 1) : 1);
      const collapseFactor = Math.max(0, Math.min(1, elapsed >= 1800 && elapsed < 3600 ? (elapsed - 1800) / 1800 : 0));

      particles.forEach((p, idx) => {
        p.angle += p.speed * (1 + collapseFactor * 4);
        let currentRadius = p.orbitRadius;

        if (elapsed < 1800) {
          // Spherical pulsating cloud
          currentRadius = p.orbitRadius * (0.8 + 0.2 * Math.sin(elapsed * 0.003 + idx));
        } else if (elapsed < 3600) {
          // Vortex spiral collapse into center
          currentRadius = p.orbitRadius * (1 - collapseFactor * 0.7);
        } else {
          // Ambient floating sparks around logo
          currentRadius = p.orbitRadius * 1.3 + Math.sin(elapsed * 0.002 + idx) * 20;
        }

        const px = cx + Math.cos(p.angle) * currentRadius;
        const py = cy + Math.sin(p.angle) * (currentRadius * 0.55);

        // Draw particle trail
        if (elapsed < 3600) {
          p.trail.push({ x: px, y: py });
          if (p.trail.length > 6) p.trail.shift();

          if (p.trail.length > 1) {
            ctx.beginPath();
            ctx.moveTo(p.trail[0].x, p.trail[0].y);
            for (let j = 1; j < p.trail.length; j++) {
              ctx.lineTo(p.trail[j].x, p.trail[j].y);
            }
            ctx.strokeStyle = p.color;
            ctx.globalAlpha = 0.25;
            ctx.lineWidth = p.radius * 0.8;
            ctx.stroke();
            ctx.globalAlpha = 1.0;
          }
        }

        // Draw glowing particle
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.5, p.radius * (1 + (elapsed > 3500 ? 0.3 : 0))), 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = p.radius * 6;
        ctx.fill();
        ctx.restore();
      });

      // Central Energy Core Glow (0.0s - 3.5s)
      if (elapsed < 3600) {
        const coreRadius = Math.max(1, 140 * swirlFactor);
        const coreGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreRadius);
        coreGlow.addColorStop(0, "rgba(0, 229, 201, 0.45)");
        coreGlow.addColorStop(0.3, "rgba(0, 196, 254, 0.25)");
        coreGlow.addColorStop(0.7, "rgba(30, 80, 255, 0.12)");
        coreGlow.addColorStop(1, "transparent");
        ctx.fillStyle = coreGlow;
        ctx.beginPath();
        ctx.arc(cx, cy, coreRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Stage 2, 3, 4: Lens Flare & Light Burst at logo reveal (elapsed >= 3200)
      if (elapsed >= 3200 && elapsed < 4200) {
        const burstFrac = Math.max(0, Math.min(1, (elapsed - 3200) / 1000));
        const burstRadius = Math.max(1, Math.sin(burstFrac * Math.PI) * (w * 0.6));

        const flareGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, burstRadius);
        flareGrad.addColorStop(0, "rgba(255, 255, 255, 0.8)");
        flareGrad.addColorStop(0.2, "rgba(0, 229, 201, 0.5)");
        flareGrad.addColorStop(0.6, "rgba(0, 128, 255, 0.2)");
        flareGrad.addColorStop(1, "transparent");

        ctx.fillStyle = flareGrad;
        ctx.fillRect(0, 0, w, h);
      }

      // Floor Reflection Glow of Logo
      if (elapsed >= 3600) {
        const reflOpacity = Math.max(0, Math.min(0.35, (elapsed - 3600) / 1000 * 0.35));
        const reflGrad = ctx.createRadialGradient(cx, gridY + 30, 5, cx, gridY + 40, 160);
        reflGrad.addColorStop(0, `rgba(0, 196, 254, ${reflOpacity})`);
        reflGrad.addColorStop(0.6, `rgba(30, 80, 255, ${reflOpacity * 0.4})`);
        reflGrad.addColorStop(1, "transparent");
        ctx.fillStyle = reflGrad;
        ctx.beginPath();
        ctx.ellipse(cx, gridY + 30, 160, 45, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Check auto-completion at duration end
      if (elapsed >= duration) {
        onComplete();
        return;
      }

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, [muted, onComplete]);

  const toggleSound = () => {
    setMuted((m) => {
      const next = !m;
      if (!next) {
        playSfx("chime");
      }
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black select-none overflow-hidden font-sans">
      {/* Background Canvas for 3D grid, particle vortex, nebula and optical flares */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {/* Foreground 3D Logo Reveal Layer */}
      <div className="relative z-10 flex flex-col items-center justify-center pointer-events-none px-4 max-w-lg">
        {/* Animated Central Emblem */}
        <div
          className={`relative transition-all duration-1000 ease-out transform ${
            phase === 0
              ? "opacity-0 scale-50"
              : phase === 1
              ? "opacity-90 scale-95"
              : "opacity-100 scale-100"
          }`}
        >
          {/* Logo SVG with layered animations */}
          <div className="relative w-48 h-48 sm:w-60 sm:h-60 flex items-center justify-center">
            <svg
              viewBox="0 0 320 320"
              className="w-full h-full filter drop-shadow-[0_10px_35px_rgba(0,196,254,0.45)]"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <linearGradient id="introGArc" x1="40" y1="240" x2="240" y2="60" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#1E50FF" />
                  <stop offset="35%" stopColor="#0080FF" />
                  <stop offset="70%" stopColor="#00C4FE" />
                  <stop offset="100%" stopColor="#00E5C9" />
                </linearGradient>

                <linearGradient id="introPen" x1="190" y1="90" x2="230" y2="50" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#00B4DB" />
                  <stop offset="100%" stopColor="#00E5C9" />
                </linearGradient>

                <linearGradient id="introFold" x1="120" y1="210" x2="160" y2="230" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#00B8D4" />
                  <stop offset="100%" stopColor="#00838F" />
                </linearGradient>
              </defs>

              {/* Stylized "G" Outer Arc */}
              <path
                d="M 170 42 
                   C 105 42 52 95 52 160 
                   C 52 225 105 278 170 278 
                   C 215 278 248 255 260 220 
                   L 205 220 
                   C 196 235 184 242 170 242 
                   C 125 242 88 205 88 160 
                   C 88 115 125 78 170 78 
                   C 192 78 212 87 225 102 
                   L 248 75 
                   C 228 55 200 42 170 42 Z"
                fill="url(#introGArc)"
                className="transition-all duration-700"
              />

              {/* Navy Base Pod */}
              <path
                d="M 132 172 
                   C 132 158 144 146 158 146 
                   L 242 146 
                   C 256 146 268 158 268 172 
                   L 268 204 
                   C 268 238 238 265 204 265 
                   L 158 265 
                   C 132 265 118 245 122 220 
                   Z"
                fill="#0F172A"
                className={`transition-opacity duration-700 ${phase >= 1 ? "opacity-100" : "opacity-0"}`}
              />

              {/* Underfold shadow of curled paper */}
              <path
                d="M 122 220 
                   C 126 235 140 248 165 248 
                   L 205 248 
                   C 175 248 148 238 122 220 Z"
                fill="url(#introFold)"
                className={`transition-opacity duration-700 ${phase >= 2 ? "opacity-100" : "opacity-0"}`}
              />

              {/* Curled White Document Paper */}
              <g
                className={`transition-all duration-700 transform ${
                  phase >= 2 ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
                }`}
              >
                <path
                  d="M 152 170 
                     L 234 170 
                     C 240 170 244 174 243 180 
                     L 236 216 
                     C 234 224 226 230 218 230 
                     L 136 230 
                     C 126 230 130 215 138 202 
                     C 145 190 148 178 152 170 Z"
                  fill="#FFFFFF"
                />

                {/* 3 Dark Horizontal Task/Ledger Lines */}
                <line x1="165" y1="184" x2="218" y2="184" stroke="#0F172A" strokeWidth="5.5" strokeLinecap="round" />
                <line x1="160" y1="198" x2="212" y2="198" stroke="#0F172A" strokeWidth="5.5" strokeLinecap="round" />
                <line x1="155" y1="212" x2="200" y2="212" stroke="#0F172A" strokeWidth="5.5" strokeLinecap="round" />
              </g>

              {/* Fountain Pen Stylus (Animates into position) */}
              <g
                transform="translate(230, 84) rotate(-35)"
                className={`transition-all duration-700 transform ${
                  phase >= 2 ? "opacity-100 translate-x-0 translate-y-0" : "opacity-0 -translate-x-6 -translate-y-6"
                }`}
              >
                <rect x="-11" y="-30" width="22" height="24" rx="4" fill="url(#introPen)" />
                <path d="M -11 -6 L -9 8 L 0 24 L 9 8 L 11 -6 Z" fill="#0F172A" />
                <circle cx="0" cy="8" r="2.2" fill="#FFFFFF" />
                <line x1="0" y1="8" x2="0" y2="24" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
              </g>
            </svg>
          </div>
        </div>

        {/* Brand Name Typography & Tagline Reveal */}
        <div
          className={`text-center mt-4 transition-all duration-1000 transform ${
            phase >= 3 ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          <div className="flex items-center justify-center font-black tracking-tight text-4xl sm:text-5xl leading-none font-sans drop-shadow-[0_4px_16px_rgba(0,196,254,0.6)]">
            <span
              style={{
                background: "linear-gradient(90deg, #1E50FF 0%, #0099FF 45%, #00E5C9 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              GOGO
            </span>
            <span className="ml-3 text-white">LOG</span>
          </div>

          <div className="flex items-center justify-center gap-3 text-xs sm:text-sm font-bold tracking-[0.25em] uppercase mt-3 text-slate-300 drop-shadow">
            <span className="w-5 h-[2px] bg-blue-500 rounded-full inline-block"></span>
            <span>
              TRACK <span className="text-cyan-400">•</span> RECORD <span className="text-cyan-400">•</span> GROW
            </span>
            <span className="w-5 h-[2px] bg-cyan-400 rounded-full inline-block"></span>
          </div>
        </div>

        {/* Welcome greeting info */}
        <div
          className={`mt-6 text-center transition-all duration-700 ${
            phase >= 3 ? "opacity-100" : "opacity-0"
          }`}
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-900/80 border border-cyan-500/30 text-cyan-200 text-xs sm:text-sm font-medium backdrop-blur-md shadow-lg">
            <Sparkles size={14} className="text-cyan-400 animate-spin" />
            {userName ? (
              <span>Welcome back, <strong className="text-white">{userName}</strong></span>
            ) : (
              <span>Shop Attendance, Leave & Payroll Ledger</span>
            )}
          </div>
        </div>
      </div>

      {/* Top Floating Action Controls (Sound & Skip) */}
      <div className="absolute top-5 right-5 z-20 flex items-center gap-2.5">
        <button
          type="button"
          onClick={toggleSound}
          className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors backdrop-blur-md flex items-center gap-1.5 text-xs font-semibold"
          title={muted ? "Unmute sound effects" : "Mute sound"}
        >
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} className="text-cyan-400" />}
          <span className="hidden sm:inline">{muted ? "Muted" : "Sound On"}</span>
        </button>

        <button
          type="button"
          onClick={onComplete}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-bold text-xs sm:text-sm shadow-lg shadow-cyan-500/20 transition-all flex items-center gap-1.5"
        >
          <span>Skip Intro</span>
          <FastForward size={14} />
        </button>
      </div>

      {/* Bottom Progress Bar */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 w-64 max-w-[85vw] flex flex-col items-center gap-1.5">
        <div className="w-full h-1.5 rounded-full bg-slate-800/80 overflow-hidden border border-slate-700/50">
          <div
            className="h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-emerald-400 transition-all duration-75"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
        <span className="text-[11px] text-slate-400 font-mono">
          Loading Shop Ledger...
        </span>
      </div>
    </div>
  );
}
