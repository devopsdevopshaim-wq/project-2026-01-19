import type { ReactNode } from 'react';
import type { Program } from '../shared/types';
import mark from '../../assets/brand/icon-transparent.svg';

const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
export const Icon = {
  check: (s = 12) => <svg width={s} height={s} viewBox="0 0 24 24" {...p} strokeWidth={3}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
  search: () => <svg width="16" height="16" viewBox="0 0 24 24" {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>,
  sun: () => <svg width="14" height="14" viewBox="0 0 24 24" {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>,
  moon: () => <svg width="14" height="14" viewBox="0 0 24 24" {...p}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></svg>,
  globe: () => <svg width="14" height="14" viewBox="0 0 24 24" {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" /></svg>,
  plus: () => <svg width="15" height="15" viewBox="0 0 24 24" {...p}><path d="M12 5v14M5 12h14" /></svg>,
  x: (s = 14) => <svg width={s} height={s} viewBox="0 0 24 24" {...p} strokeWidth={2.5}><path d="M6 6l12 12M18 6L6 18" /></svg>,
  spin: () => <svg width="16" height="16" viewBox="0 0 24 24" {...p} strokeWidth={2.5}><path d="M12 3a9 9 0 1 0 9 9" /></svg>,
  clock: () => <svg width="15" height="15" viewBox="0 0 24 24" {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
  skip: () => <svg width="15" height="15" viewBox="0 0 24 24" {...p}><path d="M5 5l9 7-9 7zM18 5v14" /></svg>,
  arrow: () => <svg width="15" height="15" viewBox="0 0 24 24" {...p} className="flip-rtl"><path d="M5 12h14M13 6l6 6-6 6" /></svg>,
  done: () => <svg width="40" height="40" viewBox="0 0 24 24" {...p} strokeWidth={2.4}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
};

export function Mark({ size = 20 }: { size?: number }) {
  return <img src={mark} width={size} height={size} alt="" draggable={false} />;
}
export const markUrl = mark;

const HUES: Record<string, [string, string]> = {
  browsers: ['#f97316', '#facc15'], development: ['#4f46e5', '#06b6d4'], media: ['#db2777', '#f97316'],
  utilities: ['#0ea5e9', '#22d3ee'], security: ['#059669', '#34d399'], communication: ['#7c3aed', '#c084fc'],
  office: ['#2563eb', '#60a5fa'], gaming: ['#dc2626', '#fb7185'], design: ['#c026d3', '#f472b6'],
};

export function Tile({ program }: { program: Program }) {
  if (program.icon) return <div className="tile emoji" aria-hidden>{program.icon}</div>;
  const [a, b] = HUES[program.category] || ['#4f46e5', '#06b6d4'];
  const letters = program.name.replace(/[^A-Za-z0-9א-ת ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return <div className="tile" style={{ background: `linear-gradient(135deg, ${a}, ${b})` }} aria-hidden>{letters || '•'}</div>;
}

export function Bar({ value, state }: { value: number | null; state?: string }) {
  return (
    <div className={`bar ${value === null && state === 'running' ? 'indeterminate' : ''} ${state ?? ''}`} role="progressbar"
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={value ?? undefined}>
      <i style={{ width: `${value ?? (state === 'done' ? 100 : 0)}%` }} />
    </div>
  );
}

export function Glass({ children, className = '', ...rest }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`glass ${className}`} {...rest}>{children}</div>;
}
