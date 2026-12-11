import React from 'react';
import { LanguageCode } from '../types/app';

interface MuhawwilIconProps {
  size?: number;
  className?: string;
  animateSplash?: boolean;
  roundedClass?: string;
}

/**
 * Exact un-mirrored Muhawwil icon geometry matching reference 73532_2.jpg (NO scaleX(-1)).
 * Solid #5B6472 Deep Titanium Silver background with flat #FFFFFF vector geometry:
 * 1. layer-source-doc (Upper-Right): Bold white outlined document frame tilted 45° + solid folded dog-ear flap
 * 2. layer-shift-arrows (Center Seam): Opposing hooked shift arrows separated by a crisp #5B6472 diagonal gap
 * 3. layer-converted-card (Lower-Left): Solid white card with stepped dividing gap, diagonal stripes, & 3 notches
 * 4. layer-pixels (Bottom-Left): 5 detached pure white square MIRVA pixels cascading toward bottom-left
 */
export const MuhawwilIcon: React.FC<MuhawwilIconProps> = ({
  size = 48,
  className = '',
  animateSplash = false,
  roundedClass = 'rounded-2xl',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${roundedClass} ${className}`}
      style={{ direction: 'ltr' }}
      aria-label="Muhawwil Icon"
    >
      <rect width="512" height="512" rx="104" fill="#5B6472" />

      {/* Layer 1: Upper-Right Outlined Source Document Frame + Folded Corner Flap */}
      <g className={`layer-source-doc ${animateSplash ? 'splash-source-doc' : ''}`.trim()}>
        <path
          d="M236 154 L306 84 Q312 78 318 84 L407 173 Q412 178 412 186 L412 232 Q412 240 407 245 L345 307"
          stroke="#FFFFFF"
          strokeWidth="14"
          strokeLinecap="butt"
          strokeLinejoin="round"
          fill="none"
        />
        <path
          d="M412 174 L385 201 Q379 207 385 213 L412 240 Z"
          fill="#FFFFFF"
        />
      </g>

      {/* Layer 2: Center Diagonal Seam Opposing Hooked Shift Arrows */}
      <g className="layer-shift-arrows">
        <g className={animateSplash ? 'splash-arrow-upper' : undefined}>
          <polygon
            points="191,154 221,154 296,229 314,211 314,276"
            fill="#FFFFFF"
          />
        </g>
        <g className={animateSplash ? 'splash-arrow-lower' : undefined}>
          <polygon
            points="227,215 356,344 324,344 245,265 227,283"
            fill="#FFFFFF"
          />
        </g>
      </g>

      {/* Layer 3: Lower-Left Transformed Card with Stepped Gap, Stripes & 3 Bottom-Left Notches */}
      <g className={`layer-converted-card ${animateSplash ? 'splash-converted-card' : ''}`.trim()}>
        {/* Solid card silhouette with 3 square notches along bottom-left edge */}
        <path
          d="M193 181 L220 208 L220 288 L244 268 L315 339 L246 417 L215 386 L231 370 L213 352 L197 368 L174 345 L190 329 L172 311 L156 327 L137 308 L153 292 L135 274 L119 290 L103 274 Z"
          fill="#FFFFFF"
        />
        {/* Stepped central dividing gap */}
        <path
          d="M221 205 V293 L244 270 L282 308"
          stroke="#5B6472"
          strokeWidth="10"
          strokeLinecap="butt"
          strokeLinejoin="miter"
          fill="none"
        />
        {/* Upper-left set of 3 parallel diagonal stripes */}
        <line
          x1="188"
          y1="233"
          x2="207"
          y2="252"
          stroke="#5B6472"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <line
          x1="172"
          y1="249"
          x2="206"
          y2="283"
          stroke="#5B6472"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <line
          x1="158"
          y1="265"
          x2="228"
          y2="335"
          stroke="#5B6472"
          strokeWidth="10"
          strokeLinecap="round"
        />
        {/* Lower-right set of 3 parallel diagonal stripes */}
        <line
          x1="238"
          y1="289"
          x2="280"
          y2="331"
          stroke="#5B6472"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <line
          x1="226"
          y1="309"
          x2="265"
          y2="348"
          stroke="#5B6472"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <line
          x1="268"
          y1="282"
          x2="294"
          y2="308"
          stroke="#5B6472"
          strokeWidth="10"
          strokeLinecap="round"
        />
      </g>

      {/* Layer 4: 5 Detached White MIRVA Square Pixels (largest to smallest) */}
      <g className="layer-pixels">
        <rect
          x="84"
          y="332"
          width="30"
          height="30"
          fill="#FFFFFF"
          className={animateSplash ? 'splash-pixel-1' : undefined}
        />
        <rect
          x="138"
          y="349"
          width="25"
          height="25"
          fill="#FFFFFF"
          className={animateSplash ? 'splash-pixel-2' : undefined}
        />
        <rect
          x="180"
          y="391"
          width="23"
          height="23"
          fill="#FFFFFF"
          className={animateSplash ? 'splash-pixel-3' : undefined}
        />
        <rect
          x="130"
          y="402"
          width="18"
          height="18"
          fill="#FFFFFF"
          className={animateSplash ? 'splash-pixel-4' : undefined}
        />
        <rect
          x="93"
          y="421"
          width="14"
          height="14"
          fill="#FFFFFF"
          className={animateSplash ? 'splash-pixel-5' : undefined}
        />
      </g>
    </svg>
  );
};

export const MuhawwilIconAnimated: React.FC<Omit<MuhawwilIconProps, 'animateSplash'>> = (
  props
) => <MuhawwilIcon {...props} animateSplash />;

interface MuhawwilWordmarkProps {
  language: LanguageCode;
  className?: string;
  height?: number;
  accentColor?: string;
}

/**
 * Connected geometric wordmark built with real Alexandria ExtraBold (800) typography
 * (letter-spacing: 0, ligatures/calt enabled) so Arabic letters never detach:
 * - Arabic: Crisp connected "مُحوّل" with subtle circular conversion-arrow badge above و
 *   and 3 tiny white square MIRVA pixels dissolving off bottom-left tail of ل
 * - English: Crisp connected "MUHAWWIL" with 3 tiny white square MIRVA pixels off bottom-right of L
 */
export const MuhawwilWordmark: React.FC<MuhawwilWordmarkProps> = ({
  language,
  className = '',
  height = 38,
  accentColor = '#FFFFFF',
}) => {
  const fontSize = Math.round(height * 0.78);

  if (language === LanguageCode.English) {
    return (
      <span
        dir="ltr"
        className={`relative inline-flex items-center select-none text-white ${className}`}
        style={{
          fontFamily: "'Alexandria', 'IBM Plex Sans Arabic', sans-serif",
          fontWeight: 800,
          fontSize: `${fontSize}px`,
          lineHeight: 1.1,
          letterSpacing: 0,
          fontFeatureSettings: '"liga" 1, "calt" 1',
        }}
        aria-label="MUHAWWIL"
      >
        <span>MUHAWWIL</span>
        {/* 3 tiny white square MIRVA pixels (3px-5px) dissolving off bottom-right foot of L */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={{
            right: '-16px',
            bottom: '3px',
            width: '13px',
            height: '12px',
          }}
        >
          <span
            className="absolute block"
            style={{
              left: 0,
              bottom: '1px',
              width: '5px',
              height: '5px',
              backgroundColor: '#FFFFFF',
            }}
          />
          <span
            className="absolute block"
            style={{
              left: '7px',
              bottom: '6px',
              width: '4px',
              height: '4px',
              backgroundColor: accentColor,
              opacity: 0.9,
            }}
          />
          <span
            className="absolute block"
            style={{
              left: '9px',
              bottom: '0px',
              width: '3px',
              height: '3px',
              backgroundColor: '#FFFFFF',
              opacity: 0.78,
            }}
          />
        </span>
      </span>
    );
  }

  return (
    <span
      dir="rtl"
      className={`relative inline-flex items-center select-none text-white ${className}`}
      style={{
        fontFamily: "'Alexandria', 'IBM Plex Sans Arabic', sans-serif",
        fontWeight: 800,
        fontSize: `${fontSize}px`,
        lineHeight: 1.15,
        letterSpacing: 0,
        fontFeatureSettings: '"liga" 1, "calt" 1',
        paddingTop: '11px',
      }}
      aria-label="مُحوّل"
    >
      <span className="relative inline-block">
        مُحوّل
        {/* Subtle circular conversion-arrow badge integrated cleanly above و without touching shadda */}
        <svg
          aria-hidden="true"
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="pointer-events-none absolute"
          style={{
            top: '-10px',
            left: '28%',
          }}
        >
          <path
            d="M17.5 8.5A7 7 0 0 0 6.8 6.9"
            stroke="#FFFFFF"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <polygon points="18.8,10.2 14.5,9.2 18.2,6" fill="#FFFFFF" />
          <path
            d="M6.5 15.5A7 7 0 0 0 17.2 17.1"
            stroke={accentColor}
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <polygon points="5.2,13.8 9.5,14.8 5.8,18" fill={accentColor} />
        </svg>

        {/* 3 tiny white square MIRVA pixels (3px-5px) dissolving off bottom-left tail of ل */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={{
            left: '-15px',
            bottom: '2px',
            width: '13px',
            height: '12px',
          }}
        >
          <span
            className="absolute block"
            style={{
              right: 0,
              bottom: '2px',
              width: '5px',
              height: '5px',
              backgroundColor: '#FFFFFF',
            }}
          />
          <span
            className="absolute block"
            style={{
              right: '7px',
              bottom: '7px',
              width: '4px',
              height: '4px',
              backgroundColor: accentColor,
              opacity: 0.9,
            }}
          />
          <span
            className="absolute block"
            style={{
              right: '9px',
              bottom: '0px',
              width: '3px',
              height: '3px',
              backgroundColor: '#FFFFFF',
              opacity: 0.78,
            }}
          />
        </span>
      </span>
    </span>
  );
};

/**
 * Compact MIRVA Silver Leaf Logo (28px default, matching 73533.jpg):
 * - Diagonal split leaf rising bottom-left to top-right
 * - Upper-left half + stem in pure #FFFFFF
 * - Lower-right half in Titanium Silver #5B6472 with notched edge + 3 detached #5B6472 micro-pixels
 */
export const MirvaSilverLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 28,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      style={{ direction: 'ltr' }}
      aria-hidden="true"
    >
      {/* Upper-left half + curved bottom-left stem in pure #FFFFFF */}
      <path
        d="M15 113 C13 109 17 104 26 94 C19 68 32 41 59 25 C77 15 97 12 112 12 C80 41 49 71 23 112 C20 116 17 116 15 113 Z"
        fill="#FFFFFF"
      />

      {/* Lower-right half in Titanium Silver #5B6472 with notched right edge */}
      <path
        d="M113 18 C104 42 98 52 94 59 L84 52 L77 60 L85 67 L77 75 L86 83 C72 97 51 102 35 94 C65 65 89 41 113 18 Z"
        fill="#5B6472"
      />

      {/* 3 detached #5B6472 square micro-pixels */}
      <rect x="91" y="68" width="11" height="11" rx="1" fill="#5B6472" />
      <rect x="104" y="54" width="8" height="8" rx="1" fill="#5B6472" />
      <rect x="109" y="70" width="6" height="6" rx="0.5" fill="#5B6472" />
    </svg>
  );
};

/**
 * Compact MIRVA wordmark + Arabic subtitle matching 73533.jpg:
 * - "MIRVA" in 13px Alexandria 700, #FFFFFF, letter-spacing 0.18em, inner triangle of A in #5B6472
 * - "ميرفا" centered underneath in 11px #94A3B8
 */
export const MirvaSilverFooterLogo: React.FC<{ className?: string }> = ({
  className = '',
}) => {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${className}`}>
      <MirvaSilverLogo size={28} />
      <div
        dir="ltr"
        className="mt-1.5 inline-flex items-baseline justify-center select-none"
        style={{
          fontFamily: "'Alexandria', 'IBM Plex Sans Arabic', sans-serif",
          fontWeight: 700,
          fontSize: '13px',
          lineHeight: 1.15,
          letterSpacing: '0.18em',
          color: '#FFFFFF',
          paddingInlineStart: '0.18em',
        }}
        aria-label="MIRVA"
      >
        <span>MIRV</span>
        <span className="relative inline-block" style={{ letterSpacing: 0 }}>
          A
          <svg
            aria-hidden="true"
            viewBox="0 0 12 10"
            className="pointer-events-none absolute left-1/2 -translate-x-1/2"
            style={{ bottom: '2.2px', width: '5.5px', height: '4px' }}
          >
            <polygon points="6,1 1.5,9 10.5,9" fill="#5B6472" />
          </svg>
        </span>
      </div>
      <div
        dir="rtl"
        className="mt-0.5 font-semibold"
        style={{
          fontSize: '11px',
          lineHeight: 1.2,
          color: '#94A3B8',
        }}
      >
        ميرفا
      </div>
    </div>
  );
};

