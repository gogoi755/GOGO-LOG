import React from "react";

interface LogoProps {
  size?: number | string;
  className?: string;
  variant?: "full" | "icon" | "horizontal";
  showTagline?: boolean;
  lightText?: boolean;
}

export function LogoIcon({
  size = 48,
  className = "",
}: {
  size?: number | string;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 320 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block shrink-0 ${className}`}
    >
      <defs>
        {/* Main G arc gradient: Royal Blue to Bright Cyan */}
        <linearGradient id="gArcGrad" x1="40" y1="240" x2="240" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E50FF" />
          <stop offset="35%" stopColor="#0080FF" />
          <stop offset="70%" stopColor="#00C4FE" />
          <stop offset="100%" stopColor="#00E5C9" />
        </linearGradient>

        {/* Pen cylinder gradient */}
        <linearGradient id="penBodyGrad" x1="190" y1="90" x2="230" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00B4DB" />
          <stop offset="100%" stopColor="#00E5C9" />
        </linearGradient>

        {/* Paper fold underside shadow */}
        <linearGradient id="paperFoldShadow" x1="120" y1="210" x2="160" y2="230" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00B8D4" />
          <stop offset="100%" stopColor="#00838F" />
        </linearGradient>

        {/* Text GOGO gradient */}
        <linearGradient id="textGogoGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1E50FF" />
          <stop offset="50%" stopColor="#0099FF" />
          <stop offset="100%" stopColor="#00D2B4" />
        </linearGradient>

        {/* Drop shadow for paper */}
        <filter id="paperShadow" x="-10%" y="-10%" width="130%" height="130%" filterUnits="userSpaceOnUse">
          <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#000000" floodOpacity="0.18" />
        </filter>
      </defs>

      {/* Main Stylized "G" Outer Arc */}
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
        fill="url(#gArcGrad)"
      />

      {/* Modern Navy Base / Lower Pod inside G */}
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
      />

      {/* Underfold shadow of curled paper */}
      <path
        d="M 122 220 
           C 126 235 140 248 165 248 
           L 205 248 
           C 175 248 148 238 122 220 Z"
        fill="url(#paperFoldShadow)"
      />

      {/* White Document / Page with 3 Lines */}
      <g filter="url(#paperShadow)">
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

      {/* Top-Right Pen Nib & Stylus Body */}
      <g transform="translate(230, 84) rotate(-35)">
        {/* Pen upper cylinder */}
        <rect x="-11" y="-30" width="22" height="24" rx="4" fill="url(#penBodyGrad)" />
        {/* Pen Nib Body */}
        <path
          d="M -11 -6 
             L -9 8 
             L 0 24 
             L 9 8 
             L 11 -6 
             Z"
          fill="#0F172A"
        />
        {/* Nib slit and breather hole */}
        <circle cx="0" cy="8" r="2.2" fill="#FFFFFF" />
        <line x1="0" y1="8" x2="0" y2="24" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function Logo({
  size = 180,
  variant = "full",
  showTagline = true,
  lightText = false,
  className = "",
}: LogoProps) {
  if (variant === "icon") {
    return <LogoIcon size={size} className={className} />;
  }

  if (variant === "horizontal") {
    return (
      <div className={`inline-flex items-center gap-3 ${className}`}>
        <LogoIcon size={typeof size === "number" ? Math.min(size, 48) : 42} />
        <div className="flex flex-col">
          <div className="flex items-baseline font-black tracking-tight text-xl leading-none font-sans">
            <span
              style={{
                background: "linear-gradient(90deg, #1E50FF 0%, #00C4FE 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              GOGO
            </span>
            <span className={`ml-1.5 ${lightText ? "text-white" : "text-slate-900"}`}>
              LOG
            </span>
          </div>
          {showTagline && (
            <div className="flex items-center gap-1 text-[9px] font-bold tracking-widest uppercase mt-0.5 text-cyan-600">
              <span className="w-2 h-[1.5px] bg-blue-600 inline-block"></span>
              <span className={lightText ? "text-cyan-200" : "text-slate-600"}>TRACK • RECORD • GROW</span>
              <span className="w-2 h-[1.5px] bg-cyan-400 inline-block"></span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Full stacked vertical logo (matching user's uploaded image exactly)
  return (
    <div className={`flex flex-col items-center text-center select-none ${className}`}>
      <LogoIcon size={typeof size === "number" ? size : 140} />
      <div className="mt-3">
        <div className="flex items-center justify-center font-black tracking-tight text-3xl sm:text-4xl leading-none font-sans">
          <span
            style={{
              background: "linear-gradient(90deg, #1E50FF 0%, #0099FF 50%, #00D2B4 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            GOGO
          </span>
          <span className={`ml-2.5 ${lightText ? "text-white" : "text-slate-900"}`}>
            LOG
          </span>
        </div>
        {showTagline && (
          <div className="flex items-center justify-center gap-2 text-xs font-bold tracking-[0.2em] uppercase mt-2">
            <span className="w-4 h-[2px] bg-blue-600 rounded-full inline-block"></span>
            <span className={lightText ? "text-slate-200" : "text-slate-700"}>
              TRACK <span className="text-cyan-500">•</span> RECORD <span className="text-cyan-500">•</span> GROW
            </span>
            <span className="w-4 h-[2px] bg-cyan-400 rounded-full inline-block"></span>
          </div>
        )}
      </div>
    </div>
  );
}
