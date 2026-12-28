'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BedDouble, FileText, Footprints, House, LogOut, Ruler, Sofa, X } from 'lucide-react';
import { asset } from '@/lib/utils';
import { selectVilla, setWalk, useVillage, visitShow, walkShow, type ShowFloor } from './layout';

const COLOR = '#f2b36b';
const FLOORS: { id: ShowFloor; name: string; Icon: typeof House }[] = [
  { id: 'out', name: 'מבחוץ', Icon: House },
  { id: 'ground', name: 'קומת קרקע', Icon: Sofa },
  { id: 'first', name: 'קומה ראשונה', Icon: BedDouble },
];
const ABOUT: Record<ShowFloor, string> = {
  out: 'שתי קומות, 204 מ"ר בנוי, על מגרש של 15×18 מ׳. הבית תוכנן בשרטוטים, ונבנה כאן מהם במידות אמיתיות.',
  ground: 'סלון ופינת אוכל 49 מ"ר, מטבח 15 מ"ר, מבואה, שירותי אורחים ומדרגות.',
  first: 'חדר הורים עם חדר ארונות וחדר רחצה, שני חדרי ילדים, חדר רחצה ומבואה.',
};
const PLANS = [
  { src: '/models/villa/plan-ground.webp', name: 'תכנית קומת קרקע' },
  { src: '/models/villa/plan-first.webp', name: 'תכנית קומה ראשונה' },
];
const BTN = 'flex min-h-10 items-center gap-1.5 rounded-lg border border-white/20 px-3 py-2 hover:bg-white/10';

function Plans({ onClose, first }: { onClose: () => void; first: boolean }) {
  const [k, setK] = useState(first ? 1 : 0);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus(), []);
  useEffect(() => {
    // before the page's own Esc, which would leave the villa
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    };
    addEventListener('keydown', esc, true);
    return () => removeEventListener('keydown', esc, true);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label="תוכניות הווילה" className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 p-3" onClick={onClose}>
      <figure className="panel flex max-h-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/20 bg-slate-950 text-slate-100" onClick={(e) => e.stopPropagation()}>
        {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
        <img src={asset(PLANS[k].src)} alt={`${PLANS[k].name} עם שמות החדרים, שטחים ומידות`} className="min-h-0 w-full bg-white object-contain" />
        <figcaption className="flex flex-wrap items-center gap-2 p-3 text-sm">
          {PLANS.map((p, i) => (
            <button key={p.src} onClick={() => setK(i)} aria-pressed={i === k} className={`${BTN} ${i === k ? 'border-amber-300 text-amber-200' : ''}`}>
              {p.name}
            </button>
          ))}
          <a href={asset('/models/villa/drawings.pdf')} target="_blank" rel="noreferrer" className={BTN}>
            <FileText className="size-4" aria-hidden /> כל השרטוטים (PDF)
          </a>
          <span className="flex-1 text-xs text-slate-300">תכנון רעיוני, לא לבנייה</span>
          <button ref={close} onClick={onClose} className={BTN}>
            סגור
          </button>
        </figcaption>
      </figure>
    </div>
  );
}

/** The show villa's card: its floors, its plans, and the way in on foot. */
export function ShowCard() {
  const on = useVillage((s) => s.place === 'show' && !s.walk);
  const floor = useVillage((s) => s.floor);
  const [plans, setPlans] = useState(false);
  if (!on) return null;
  return (
    <>
      <section aria-label="וילה לדוגמה" className="panel absolute inset-x-2 bottom-2 z-30 mx-auto max-w-2xl rounded-2xl border bg-slate-950/92 p-3 text-slate-100 shadow-2xl backdrop-blur" style={{ borderColor: COLOR + 'aa' }}>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-extrabold leading-tight">וילה לדוגמה</h2>
            <p className="mt-1 text-sm text-slate-200">{ABOUT[floor]}</p>
          </div>
          <button onClick={() => selectVilla(null)} aria-label="חזרה לשכונה" className="rounded-lg p-2 hover:bg-white/10">
            <X className="size-5" />
          </button>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1.5 text-sm" role="group" aria-label="מה לראות">
          {FLOORS.map(({ id, name, Icon }) => (
            <button key={id} onClick={() => visitShow(id)} aria-pressed={floor === id} className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-2 py-2 font-bold ${floor === id ? 'border-amber-300 ring-2 ring-amber-300' : 'border-white/15 hover:border-white/40'}`}>
              <Icon className="size-4 max-sm:hidden" aria-hidden /> {name}
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <button onClick={walkShow} className="flex min-h-10 items-center gap-1.5 rounded-lg px-4 py-2 text-base font-extrabold text-slate-950" style={{ background: COLOR }}>
            <Footprints className="size-5" aria-hidden /> כניסה ברגל
          </button>
          <button onClick={() => setPlans(true)} className={BTN}>
            <Ruler className="size-4" aria-hidden /> תוכניות הבית
          </button>
        </div>
      </section>
      {plans && <Plans first={floor === 'first'} onClose={() => setPlans(false)} />}
    </>
  );
}

/** While walking in the show villa. */
export function ShowWalkHud({ pad }: { pad: ReactNode }) {
  const on = useVillage((s) => s.place === 'show' && s.walk);
  const room = useVillage((s) => s.showRoom);
  if (!on) return null;
  return (
    <>
      <section aria-label="הליכה בווילה לדוגמה" className="panel absolute inset-x-2 bottom-2 z-30 mx-auto flex max-w-2xl flex-wrap items-center gap-2 rounded-2xl border bg-slate-950/92 p-3 text-slate-100 shadow-2xl backdrop-blur" style={{ borderColor: COLOR + 'aa' }}>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-extrabold leading-tight">וילה לדוגמה · {room ?? 'בגינה'}</h2>
          <p className="text-xs leading-relaxed text-slate-300">W / ↑ קדימה · S / ↓ אחורה · A / D צעד לצד · ← / → סיבוב · גרירה — הסתכלות · Shift — מהר · Esc — יציאה</p>
        </div>
        <button onClick={() => setWalk(false)} className={BTN}>
          <LogOut className="size-4" aria-hidden /> יציאה מההליכה
        </button>
      </section>
      {pad}
    </>
  );
}
