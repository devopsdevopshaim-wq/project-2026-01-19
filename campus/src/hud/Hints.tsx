'use client';
import { useCampus } from '@/store/useCampus';

export default function Hints() {
  const level = useCampus((s) => (s.roomId ? 'room' : s.buildingId ? 'building' : 'campus'));
  const text =
    level === 'campus'
      ? 'גרירה: סיבוב · גלגלת/צביטה: זום · לחיצה על בניין: כניסה'
      : level === 'building'
        ? 'לחיצה על חדר: פתיחת פעולות · Esc: חזרה למתחם'
        : 'Esc: חזרה לבניין';
  return (
    <p className="pointer-events-none absolute bottom-[78px] inset-x-0 z-10 hidden text-center text-xs text-slate-400/80 sm:block">{text}</p>
  );
}
