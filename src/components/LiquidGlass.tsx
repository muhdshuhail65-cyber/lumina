import React, { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  Atom,
  BookOpen,
  Brain,
  CalendarCheck,
  Code2,
  Compass,
  Crown,
  FileSearch,
  FileText,
  Flame,
  FlaskConical,
  Footprints,
  Globe,
  Layers,
  Music,
  Palette,
  Sigma,
  Target,
  Timer,
  Trophy,
} from 'lucide-react';
import type { AchievementIconKey, ConceptNode, ConceptRelation, SubjectIconKey } from '../types/lumina';

interface LiquidGlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  tilt?: boolean;
  interactive?: boolean;
  className?: string;
}

export function LiquidGlassPanel({
  children,
  tilt = false,
  interactive = false,
  className = '',
  ...rest
}: LiquidGlassPanelProps) {
  const prefersReduced = useReducedMotion();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });
  const [tiltDeg, setTiltDeg] = useState<{ rx: number; ry: number; pressed: boolean }>({
    rx: 0,
    ry: 0,
    pressed: false,
  });

  const updateFromCoords = (clientX: number, clientY: number, pressed = false) => {
    if (prefersReduced || !panelRef.current) return;
    const rect = panelRef.current.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    panelRef.current.style.setProperty('--mx', `${xPct.toFixed(1)}%`);
    panelRef.current.style.setProperty('--my', `${yPct.toFixed(1)}%`);
    if (interactive || tilt) {
      setPointer({ x: xPct, y: yPct, active: true });
    }
    if (tilt) {
      const rx = ((yPct - 50) / 50) * -2.6;
      const ry = ((xPct - 50) / 50) * 2.6;
      setTiltDeg({ rx, ry, pressed });
    }
  };

  const resetPointer = () => {
    setPointer((prev) => ({ ...prev, active: false }));
    setTiltDeg({ rx: 0, ry: 0, pressed: false });
  };

  return (
    <motion.div
      ref={panelRef}
      onMouseMove={(e) => updateFromCoords(e.clientX, e.clientY, false)}
      onMouseLeave={resetPointer}
      onTouchStart={(e) => {
        const touch = e.touches[0];
        if (touch) updateFromCoords(touch.clientX, touch.clientY, true);
      }}
      onTouchMove={(e) => {
        const touch = e.touches[0];
        if (touch) updateFromCoords(touch.clientX, touch.clientY, true);
      }}
      onTouchEnd={resetPointer}
      animate={
        tilt && !prefersReduced
          ? {
              rotateX: tiltDeg.rx,
              rotateY: tiltDeg.ry,
              scale: tiltDeg.pressed ? 0.992 : 1,
            }
          : undefined
      }
      transition={{ type: 'spring', stiffness: 280, damping: 26, mass: 0.6 }}
      style={{ transformPerspective: 1100 }}
      className={`liquid-glass relative overflow-hidden rounded-[24px] dark:text-zinc-100 ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {/* Top Fresnel Specular Glass Sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/90 to-transparent dark:via-cyan-200/35"
      />

      {/* Interactive Specular Reflection & Prismatic Caustic Follow */}
      {(interactive || tilt) && !prefersReduced && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            opacity: pointer.active ? 1 : 0,
            background: `radial-gradient(380px circle at ${pointer.x}% ${pointer.y}%, color-mix(in srgb, var(--accent-primary, #3B82F6) 15%, transparent), color-mix(in srgb, var(--accent-secondary, #8B5CF6) 8%, transparent) 42%, transparent 72%)`,
          }}
        />
      )}

      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
}

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  children: React.ReactNode;
}

export function MagneticButton({
  variant = 'primary',
  children,
  className = '',
  disabled,
  ...rest
}: MagneticButtonProps) {
  const prefersReduced = useReducedMotion();
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (prefersReduced || disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - (rect.left + rect.width / 2)) / rect.width) * 6;
    const dy = ((e.clientY - (rect.top + rect.height / 2)) / rect.height) * 4;
    setOffset({ x: dx, y: dy });
  };

  const baseStyles =
    'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

  const variantStyles = {
    primary:
      'text-white shadow-[0_10px_24px_-8px_var(--accent-glow)] hover:brightness-110 [background:linear-gradient(135deg,var(--accent-primary),var(--accent-secondary))]',
    secondary:
      'bg-white/80 dark:bg-white/10 text-zinc-900 dark:text-zinc-100 border border-zinc-900/10 dark:border-white/15 hover:bg-white dark:hover:bg-white/15 shadow-sm backdrop-blur-md',
    ghost:
      'bg-transparent text-zinc-700 dark:text-zinc-300 hover:bg-zinc-900/5 dark:hover:bg-white/10 hover:text-zinc-950 dark:hover:text-white',
  }[variant];

  return (
    <motion.button
      onMouseMove={handleMove}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      animate={prefersReduced ? undefined : { x: offset.x, y: offset.y }}
      whileTap={prefersReduced || disabled ? undefined : { scale: 0.97, y: 1 }}
      transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
      disabled={disabled}
      className={`${baseStyles} ${variantStyles} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  );
}

export function GlassSwitch({
  checked,
  onChange,
  label,
  description,
  id,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  id?: string;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-medium text-zinc-900 dark:text-zinc-100 cursor-pointer">
          {label}
        </label>
        {description && (
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{description}</p>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
          checked
            ? 'border-transparent [background:linear-gradient(135deg,var(--accent-primary),var(--accent-secondary))]'
            : 'border-zinc-900/12 dark:border-white/15 bg-zinc-900/10 dark:bg-white/10'
        }`}
      >
        <motion.span
          layout
          transition={
            prefersReduced
              ? { duration: 0 }
              : { type: 'spring', stiffness: 520, damping: 32 }
          }
          className={`h-5.5 w-5.5 rounded-full bg-white shadow-md ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function GlassSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
  id,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
  id?: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="font-medium text-zinc-700 dark:text-zinc-300">
          {label}
        </label>
        <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
          {value}
          {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-zinc-900/10 dark:bg-white/15 accent-blue-600"
      />
    </div>
  );
}

export function CrystalBackdropOrbs({
  ambientOpacity = 0.7,
  reducedMotion = false,
}: {
  ambientOpacity?: number;
  reducedMotion?: boolean;
}) {
  const opacity = Math.max(0.05, Math.min(1, ambientOpacity));
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-0 overflow-hidden"
      style={{ opacity }}
    >
      <div
        className={`absolute -left-24 -top-24 h-[440px] w-[440px] rounded-full blur-3xl ${
          reducedMotion ? '' : 'crystal-orb'
        }`}
        style={{
          background:
            'radial-gradient(circle, color-mix(in srgb, var(--accent-primary, #3B82F6) 24%, transparent) 0%, transparent 70%)',
        }}
      />
      <div
        className={`absolute -right-20 top-1/4 h-[400px] w-[400px] rounded-full blur-3xl ${
          reducedMotion ? '' : 'crystal-orb'
        }`}
        style={{
          animationDelay: '-5s',
          background:
            'radial-gradient(circle, color-mix(in srgb, var(--accent-secondary, #8B5CF6) 20%, transparent) 0%, transparent 70%)',
        }}
      />
      <div
        className={`absolute left-1/3 -bottom-24 h-[360px] w-[360px] rounded-full blur-3xl ${
          reducedMotion ? '' : 'crystal-orb'
        }`}
        style={{
          animationDelay: '-9s',
          background:
            'radial-gradient(circle, rgba(56, 189, 248, 0.14) 0%, transparent 70%)',
        }}
      />
    </div>
  );
}

export function SubjectIconGlyph({
  icon,
  className = 'h-4 w-4',
}: {
  icon: SubjectIconKey;
  className?: string;
}) {
  const map: Record<SubjectIconKey, React.ComponentType<{ className?: string }>> = {
    atom: Atom,
    brain: Brain,
    sigma: Sigma,
    code: Code2,
    book: BookOpen,
    globe: Globe,
    flask: FlaskConical,
    compass: Compass,
    music: Music,
    palette: Palette,
  };
  const Icon = map[icon] || BookOpen;
  return <Icon className={className} />;
}

export function AchievementIconGlyph({
  icon,
  className = 'h-4 w-4',
}: {
  icon: AchievementIconKey;
  className?: string;
}) {
  const map: Record<AchievementIconKey, React.ComponentType<{ className?: string }>> = {
    footprints: Footprints,
    timer: Timer,
    trophy: Trophy,
    layers: Layers,
    calendar: CalendarCheck,
    target: Target,
    crown: Crown,
    flame: Flame,
    notes: FileText,
    document: FileSearch,
  };
  const Icon = map[icon] || Trophy;
  return <Icon className={className} />;
}

export function ProgressRing({
  percent,
  size = 96,
  strokeWidth = 7,
  label,
  sublabel,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          className="text-zinc-900/10 dark:text-white/10"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#luminaRingGrad)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        />
        <defs>
          <linearGradient id="luminaRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--accent-primary, #2563EB)" />
            <stop offset="100%" stopColor="var(--accent-secondary, #7C3AED)" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
          {label ?? `${clamped}%`}
        </span>
        {sublabel && <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{sublabel}</span>}
      </div>
    </div>
  );
}

export function ErrorBanner({
  message,
  onDismiss,
}: {
  message: string | null;
  onDismiss?: () => void;
}) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-4 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/90 dark:bg-rose-950/50 px-4 py-3 text-sm text-rose-900 dark:text-rose-200 backdrop-blur-md"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
        <p className="leading-relaxed">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 text-xs font-medium text-rose-700 dark:text-rose-300 hover:underline"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 via-white to-violet-50 dark:from-slate-800 dark:via-slate-900 dark:to-indigo-950 p-4 text-center ${className}`}
      >
        <BookOpen className="mb-2 h-6 w-6 text-blue-600/70 dark:text-blue-400/80" />
        {fallbackTitle && (
          <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">{fallbackTitle}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function MindMapView({
  concepts,
  relationships,
}: {
  concepts: ConceptNode[];
  relationships: ConceptRelation[];
}) {
  const nodes = concepts.slice(0, 6);
  const width = 900;
  const height = 400;
  const cx = width / 2;
  const cy = height / 2;
  const outerCount = Math.max(1, nodes.length - 1);
  const startAngle = outerCount === 4 ? -Math.PI / 4 : -Math.PI / 2;

  const positions = nodes.map((node, i) => {
    if (i === 0) return { ...node, x: cx, y: cy };
    const angle = ((i - 1) / outerCount) * Math.PI * 2 + startAngle;
    const rx = outerCount === 4 ? 315 : 310;
    const ry = outerCount === 4 ? 126 : 138;
    return {
      ...node,
      x: cx + Math.cos(angle) * rx,
      y: cy + Math.sin(angle) * ry,
    };
  });

  const findPos = (label: string) =>
    positions.find((p) => p.label.toLowerCase() === label.toLowerCase()) ||
    positions.find((p) => p.label.toLowerCase().includes(label.toLowerCase().slice(0, 6)));

  const distPointToSegment = (
    px: number,
    py: number,
    ax: number,
    ay: number,
    bx: number,
    by: number
  ) => {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq === 0) return Math.hypot(px - ax, py - ay);
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
    return Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
  };

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[340px] w-full min-w-[600px]"
        role="img"
        aria-label="Concept relationship mind map"
      >
        <defs>
          <linearGradient id="edgeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(37, 99, 235, 0.42)" />
            <stop offset="100%" stopColor="rgba(124, 58, 237, 0.42)" />
          </linearGradient>
        </defs>

        {relationships.map((rel, idx) => {
          const fromPos = findPos(rel.from) || positions[0];
          const toPos = findPos(rel.to) || positions[(idx + 1) % positions.length];
          if (!fromPos || !toPos || fromPos.id === toPos.id) return null;
          const dx = toPos.x - fromPos.x;
          const dy = toPos.y - fromPos.y;
          const dist = Math.hypot(dx, dy) || 1;
          const touchesCenter = fromPos.id === positions[0]?.id || toPos.id === positions[0]?.id;
          const passesNearCenter =
            !touchesCenter && distPointToSegment(cx, cy, fromPos.x, fromPos.y, toPos.x, toPos.y) < 55;
          const sign = idx % 2 === 0 ? 1 : -1;
          const ctrlX = passesNearCenter
            ? Math.abs(dx) >= Math.abs(dy)
              ? cx
              : cx + sign * 220
            : (fromPos.x + toPos.x) / 2 + (-dy / dist) * (28 * sign);
          const ctrlY = passesNearCenter
            ? Math.abs(dx) >= Math.abs(dy)
              ? cy - sign * 210
              : cy
            : (fromPos.y + toPos.y) / 2 + (dx / dist) * (28 * sign);
          const labelX = 0.25 * fromPos.x + 0.5 * ctrlX + 0.25 * toPos.x;
          const labelY = 0.25 * fromPos.y + 0.5 * ctrlY + 0.25 * toPos.y;
          return (
            <g key={`${rel.from}-${rel.to}-${idx}`}>
              <path
                d={`M ${fromPos.x} ${fromPos.y} Q ${ctrlX} ${ctrlY} ${toPos.x} ${toPos.y}`}
                fill="none"
                stroke="url(#edgeGrad)"
                strokeWidth="2"
              />
              <text
                x={labelX}
                y={labelY}
                textAnchor="middle"
                dominantBaseline="central"
                style={{
                  paintOrder: 'stroke',
                  strokeWidth: '6px',
                  strokeLinejoin: 'round',
                }}
                className="fill-zinc-600 dark:fill-slate-300 stroke-white/95 dark:stroke-[#0A1022] text-[10.5px] font-medium"
              >
                {rel.relation}
              </text>
            </g>
          );
        })}

        {positions.map((node, idx) => {
          const isCenter = idx === 0;
          return (
            <g key={node.id} transform={`translate(${node.x}, ${node.y})`}>
              <rect
                x={isCenter ? -92 : -84}
                y={-22}
                width={isCenter ? 184 : 168}
                height={44}
                rx={14}
                className={
                  isCenter
                    ? 'fill-blue-50 dark:fill-blue-950/90 stroke-blue-500/50 dark:stroke-cyan-400/55'
                    : 'fill-white dark:fill-slate-900/95 stroke-slate-900/15 dark:stroke-white/20'
                }
                strokeWidth="1.25"
              />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                className={`text-[12px] font-semibold ${
                  isCenter
                    ? 'fill-blue-900 dark:fill-cyan-100'
                    : 'fill-zinc-800 dark:fill-slate-100'
                }`}
              >
                {node.label.length > 22 ? `${node.label.slice(0, 20)}…` : node.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
