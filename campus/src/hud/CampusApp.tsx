'use client';
import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion } from 'framer-motion';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useHashRoute } from '@/lib/useHashRoute';
import { useLiveConditions } from '@/lib/live';
import DigestPanel from './DigestPanel';
import MailPanel from './MailPanel';
import JarvisPanel from './JarvisPanel';
import { useCampus } from '@/store/useCampus';
import TopBar from './TopBar';
import SidePanel from './SidePanel';
import Dock from './Dock';
import Minimap from './Minimap';
import BuildingPanel from './BuildingPanel';
import RoomPanel from './RoomPanel';
import SearchCommand from './SearchCommand';
import EmbedModal from './EmbedModal';
import HealthBoard from './HealthBoard';
import Hints from './Hints';
import { FloorPanel, FloorTooltip, TowerDirectory, VisitBanner } from './TowerHud';

const CampusCanvas = dynamic(() => import('@/three/CampusCanvas'), { ssr: false });

function useKeyboard() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useCampus.getState();
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName));
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        s.setSearchOpen(!s.searchOpen);
        return;
      }
      // Dialogs handle their own Escape.
      if (e.key === 'Escape' && !s.searchOpen && !s.embed && !s.healthOpen && !e.defaultPrevented) s.back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

function WebGLCheck({ children }: { children: React.ReactNode }) {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      const c = document.createElement('canvas');
      setOk(!!(c.getContext('webgl2') || c.getContext('webgl')));
    } catch {
      setOk(false);
    }
  }, []);
  if (ok === false) {
    return (
      <div className="fixed inset-0 grid place-items-center p-6 text-center">
        <div className="glass max-w-md rounded-2xl p-6">
          <h1 className="mb-2 text-xl font-bold">הדפדפן לא תומך בתלת-ממד</h1>
          <p className="text-slate-300">כדי לראות את הקמפוס צריך דפדפן עם WebGL (Chrome, Edge, Safari או Firefox עדכניים).</p>
        </div>
      </div>
    );
  }
  return ok ? <>{children}</> : null;
}

export default function CampusApp() {
  useHashRoute();
  useKeyboard();
  useLiveConditions();
  const [ready, setReady] = useState(false);
  // first-person walk into a building: only the "where to / skip" banner stays on screen
  const walking = useCampus((s) => (!!s.visit && !s.visit.skip) || (!!s.entry && !s.entry.skip));

  return (
    <TooltipProvider delayDuration={250}>
      <main className="fixed inset-0 select-none">
        <WebGLCheck>
          <div className="absolute inset-0">
            <CampusCanvas onReady={() => setTimeout(() => setReady(true), 250)} />
          </div>
        </WebGLCheck>

        <AnimatePresence>
          {!ready && (
            <motion.div
              key="loader"
              className="pointer-events-none absolute inset-0 z-40 grid place-items-center bg-[#060a14]"
              exit={{ opacity: 0 }}
              transition={{ duration: 0.8 }}
            >
              <div className="text-center">
                <div className="mx-auto mb-4 size-12 animate-spin rounded-full border-2 border-sky-400/20 border-t-sky-400" />
                <p className="text-lg font-bold tracking-wide">טוען את הקמפוס…</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {ready && (
          <>
            {/* the rail comes first: its buttons are the visible ones on large screens */}
            {!walking && (
              <>
                <SidePanel />
                <TopBar />
                <BuildingPanel />
                <RoomPanel />
                <FloorPanel />
                <TowerDirectory />
                <FloorTooltip />
              </>
            )}
            <VisitBanner />
            {!walking && (
              <>
                <Minimap />
                <Dock />
                <Hints />
              </>
            )}
          </>
        )}
        {/* the walk ends by stepping through the apartment door into the light */}
        <div aria-hidden className="pointer-events-none absolute inset-0 z-30 bg-[#fffaf0]" style={{ opacity: 'var(--visit-fade, 0)' }} />
        <SearchCommand />
        <EmbedModal />
        <HealthBoard />
        <DigestPanel />
        <MailPanel />
        <JarvisPanel inDock={!walking} />
      </main>
    </TooltipProvider>
  );
}
