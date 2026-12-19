import React, { useEffect, useRef, useState } from 'react';
import { animate, motion, useInView, useReducedMotion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { PixelBanner } from './PixelBanner';
import { useApp } from './AppContext';
import { translations } from '../data/i18n';

const EASE_DRAW: [number, number, number, number] = [0.65, 0, 0.35, 1];
const EASE_REVEAL: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface DrawingSpec {
  viewBox: string;
  dur: number;
  paths: Array<{ d: string; w?: number; at?: number }>;
}

const DRAWINGS: Record<string, DrawingSpec> = {
  underline: {
    viewBox: '0 0 200 18',
    dur: 0.55,
    paths: [
      { d: 'M5 11 C 54 4, 118 3, 196 8' },
      { d: 'M16 16 C 68 11, 134 10, 188 13', at: 0.22 },
    ],
  },
  circle: {
    viewBox: '0 0 220 84',
    dur: 0.9,
    paths: [
      {
        d: 'M168 13 C 118 2, 48 7, 21 27 C 2 41, 17 66, 77 76 C 141 86, 207 67, 202 39 C 198 17, 150 9, 101 12',
        w: 2.5,
      },
    ],
  },
  squiggle: {
    viewBox: '0 0 120 14',
    dur: 0.7,
    paths: [{ d: 'M3 8 Q 11 1, 19 8 T 35 8 T 51 8 T 67 8 T 83 8 T 99 8 T 115 7', w: 2.5 }],
  },
  arrow: {
    viewBox: '0 0 110 76',
    dur: 0.6,
    paths: [{ d: 'M7 11 C 44 5, 84 21, 97 60' }, { d: 'M82 50 L99 66 L101 44', at: 0.45 }],
  },
  arrowLeft: {
    viewBox: '0 0 120 44',
    dur: 0.5,
    paths: [{ d: 'M112 12 C 80 6, 44 12, 18 26' }, { d: 'M24 9 L16 27 L36 30', at: 0.4 }],
  },
  tick: { viewBox: '0 0 20 20', dur: 0.3, paths: [{ d: 'M3 11 L8 16 L17 4', w: 2.6 }] },
  sparkle: {
    viewBox: '0 0 40 40',
    dur: 0.24,
    paths: [
      { d: 'M20 4 L20 15', w: 2.4 },
      { d: 'M33 13 L25 20', w: 2.4, at: 0.12 },
      { d: 'M7 13 L15 20', w: 2.4, at: 0.24 },
    ],
  },
  stamp: {
    viewBox: '0 0 80 80',
    dur: 0.55,
    paths: [
      {
        d: 'M62 12 C 44 3, 18 9, 10 28 C 2 47, 14 70, 38 73 C 62 76, 76 58, 73 38 C 71 22, 58 11, 44 9',
        w: 3,
      },
      { d: 'M26 40 L36 51 L56 27', w: 3.4, at: 0.4 },
    ],
  },
};

export const HandDrawnSvg: React.FC<{
  kind: keyof typeof DRAWINGS;
  className?: string;
  delay?: number;
  strokeWidth?: number;
  immediate?: boolean;
  stretch?: boolean;
}> = ({ kind, className, delay = 0, strokeWidth, immediate, stretch }) => {
  const reduced = useReducedMotion();
  const spec = DRAWINGS[kind];
  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  return (
    <svg
      className={className}
      viewBox={spec.viewBox}
      preserveAspectRatio={stretch ? 'none' : 'xMidYMid meet'}
      aria-hidden="true"
      focusable="false"
    >
      {spec.paths.map((p) =>
        reduced ? (
          <path key={p.d} d={p.d} strokeWidth={strokeWidth ?? p.w ?? 3} {...common} />
        ) : (
          <motion.path
            key={p.d}
            d={p.d}
            strokeWidth={strokeWidth ?? p.w ?? 3}
            {...common}
            initial={{ pathLength: 0, opacity: 0 }}
            {...(immediate
              ? { animate: { pathLength: 1, opacity: 1 } }
              : {
                  whileInView: { pathLength: 1, opacity: 1 },
                  viewport: { once: true, margin: '0px 0px -8% 0px' },
                })}
            transition={{
              pathLength: { duration: spec.dur, delay: delay + (p.at ?? 0), ease: EASE_DRAW },
              opacity: { duration: 0.01, delay: delay + (p.at ?? 0) },
            }}
          />
        ),
      )}
    </svg>
  );
};

export const AnimatedMark: React.FC<{
  kind?: 'underline' | 'circle';
  delay?: number;
  className?: string;
  children: React.ReactNode;
}> = ({ kind = 'underline', delay = 0.25, className = 'text-[#b86f50]', children }) => (
  <span className="relative inline-block whitespace-nowrap">
    <span className="relative z-10">{children}</span>
    <HandDrawnSvg
      kind={kind}
      delay={delay}
      stretch
      className={`pointer-events-none absolute ${
        kind === 'underline'
          ? '-bottom-[0.22em] left-[-2%] h-[0.38em] w-[104%]'
          : 'left-[-10%] top-[-22%] h-[144%] w-[120%]'
      } ${className}`}
    />
  </span>
);

export const ScrollReveal: React.FC<{
  slot?: number;
  delay?: number;
  immediate?: boolean;
  as?: 'div' | 'span' | 'section';
  className?: string;
  role?: string;
  'aria-label'?: string;
  children: React.ReactNode;
}> = ({ slot = 0, delay = 0, immediate, as = 'div', children, ...rest }) => {
  const reduced = useReducedMotion();
  if (reduced) {
    const Tag = as;
    return <Tag {...rest}>{children}</Tag>;
  }
  const MotionTag = as === 'span' ? motion.span : as === 'section' ? motion.section : motion.div;
  return (
    <MotionTag
      initial={{ opacity: 0, y: 14 }}
      {...(immediate
        ? { animate: { opacity: 1, y: 0 } }
        : {
            whileInView: { opacity: 1, y: 0 },
            viewport: { once: true, margin: '0px 0px -10% 0px' },
          })}
      transition={{ duration: 0.55, ease: EASE_REVEAL, delay: slot * 0.07 + delay }}
      {...rest}
    >
      {children}
    </MotionTag>
  );
};

const formatCompact = (n: number, lang: 'tr' | 'en') => {
  const fmt = (v: number, digits = 0) =>
    new Intl.NumberFormat(lang === 'en' ? 'en' : 'tr', { maximumFractionDigits: digits }).format(v);
  if (n >= 1_000_000) return `${fmt(n / 1_000_000, n % 1_000_000 ? 1 : 0)}M`;
  if (n >= 10_000) return `${fmt(Math.round(n / 1000))}K`;
  return fmt(n);
};

export const CountUp: React.FC<{
  to: number;
  suffix?: string;
  className?: string;
  duration?: number;
}> = ({ to, suffix = '+', className, duration = 1.05 }) => {
  const { lang } = useApp();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -12% 0px' });
  const reduced = useReducedMotion();
  const [val, setVal] = useState(reduced ? to : 0);

  useEffect(() => {
    if (!inView || reduced) return;
    const ctrl = animate(0, to, {
      duration,
      ease: [0, 0, 0.2, 1],
      onUpdate: (latest) => setVal(latest),
    });
    return () => ctrl.stop();
  }, [inView, reduced, to, duration]);

  return (
    <span ref={ref} className={className}>
      <span aria-hidden="true" className="tabular-nums">
        {formatCompact(Math.round(val), lang)}
        {suffix}
      </span>
      <span className="sr-only">
        {formatCompact(to, lang)}
        {suffix}
      </span>
    </span>
  );
};

export const PAPER_CARD_CLASS =
  'group relative rounded-2xl border border-[#e3d6bf] bg-[#fffdf9] shadow-[0_1px_2px_rgba(35,40,64,0.05),0_8px_22px_rgba(35,40,64,0.05)] transition-[transform,translate,scale,box-shadow,border-color] duration-200 ease-[cubic-bezier(.22,1,.36,1)] hover:-translate-y-1 hover:border-[#b86f50]/60 hover:shadow-[0_14px_32px_rgba(35,40,64,0.12)] active:translate-y-0 active:scale-[0.995] focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#2f6fd6]';

export const Eyebrow: React.FC<{ n: string; children: React.ReactNode; className?: string }> = ({
  n,
  children,
  className = '',
}) => (
  <p
    className={`flex items-center gap-2 font-pixel text-[9px] uppercase tracking-[0.18em] text-[#8d5d42] ${className}`}
  >
    <span className="text-[#9a5438]">{n}</span>
    <span className="text-[#b86f50]">/</span>
    <span>{children}</span>
  </p>
);

export const InteriorShell: React.FC<{
  title: string;
  subtitle?: string;
  markWord?: string;
  eyebrow?: React.ReactNode;
  note?: React.ReactNode;
  onBack: () => void;
  aside?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, subtitle, markWord, eyebrow, note, onBack, aside, children }) => {
  const { lang } = useApp();
  const t = translations[lang];
  const prefix = markWord && title.endsWith(markWord) ? title.slice(0, -markWord.length) : title;

  return (
    <div className="interior-paper h-full w-full overflow-y-auto bg-[#f6efe2] font-sans text-[#262b44] selection:bg-[#e4a672]/60">
      <PixelBanner className="border-b-[3px] border-[#b86f50]" />
      <header className="sticky top-0 z-40 border-b border-[#e3d6bf] bg-[#f6efe2]/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-5 md:px-8">
          <button type="button" onClick={onBack} className="group relative">
            <span className="absolute inset-0 translate-y-[3px] rounded-lg bg-[#b86f50]" />
            <span className="relative flex h-10 items-center gap-2 rounded-lg border-2 border-[#b86f50] bg-[#e4a672] px-3 font-pixel text-[10px] text-[#4a2f22] transition-transform group-hover:brightness-105 group-active:translate-y-[3px]">
              <ArrowLeft size={14} strokeWidth={3} aria-hidden="true" />
              {t.backToVillage}
            </span>
          </button>
          <div className="ml-auto">{aside}</div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-16 pt-8 md:px-8 md:pt-12">
        <div className="relative">
          {eyebrow && (
            <ScrollReveal slot={0} immediate>
              {eyebrow}
            </ScrollReveal>
          )}
          <ScrollReveal slot={1} immediate>
            <h1 className="mt-2 font-heading text-4xl font-extrabold leading-[1.05] tracking-tight md:text-5xl">
              {prefix}
              {markWord && <AnimatedMark delay={0.5}>{markWord}</AnimatedMark>}
            </h1>
          </ScrollReveal>
          {subtitle && (
            <ScrollReveal slot={2} immediate>
              <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-[#5b6075]">{subtitle}</p>
            </ScrollReveal>
          )}
          {note}
        </div>
        {children}
      </main>

      <footer className="border-t border-[#e3d6bf] bg-[#f1e7d4]">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-5 px-5 py-10 text-center md:px-8">
          <span className="font-hand text-[26px] leading-none text-[#9a5438] [rotate:-3deg]">
            {t.footerSign} — Özgür
          </span>
          <button type="button" onClick={onBack} className="group relative">
            <span className="absolute inset-0 translate-y-[3px] rounded-xl bg-[#b86f50]" />
            <span className="relative flex h-12 items-center gap-2 rounded-xl border-2 border-[#b86f50] bg-[#e4a672] px-5 font-pixel text-[10px] text-[#4a2f22] transition-transform group-hover:brightness-105 group-active:translate-y-[3px]">
              <ArrowLeft size={14} strokeWidth={3} aria-hidden="true" />
              {t.backToVillage}
            </span>
          </button>
          <p className="font-pixel text-[8px] uppercase leading-relaxed tracking-[0.14em] text-[#8d5d42]/75">
            © {new Date().getFullYear()} Özgür Güler · {t.credit}
          </p>
        </div>
      </footer>
      <PixelBanner className="pixel-banner-alt border-t-[3px] border-[#b86f50]" />
    </div>
  );
};
