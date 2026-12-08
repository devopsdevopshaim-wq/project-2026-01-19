'use client';
import { useEffect } from 'react';
import { useCampus } from '@/store/useCampus';
import { floorById } from '@/data/floors';

/** Keeps the URL hash (#/building/room) in sync with the navigation state, both ways. */
export function useHashRoute() {
  useEffect(() => {
    const apply = () => {
      const [b, r] = window.location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
      const s = useCampus.getState();
      if (b === 'health') {
        if (!s.healthOpen) s.setHealthOpen(true);
        return;
      }
      if (s.healthOpen) s.setHealthOpen(false);
      if (b === 'floor') {
        // deep link to a tower floor: send a person there
        const f = r ? floorById.get(r) : undefined;
        if (f && s.visit?.floor !== f.index && s.activeFloor !== f.index) s.startVisit(f.index);
        return;
      }
      if (!b) {
        if (s.buildingId) s.goCampus();
      } else if (r) {
        if (s.buildingId !== b || s.roomId !== r) s.goRoom(b, r);
      } else if (s.buildingId !== b || s.roomId) {
        s.goBuilding(b);
      }
    };
    apply();
    window.addEventListener('hashchange', apply);

    const unsub = useCampus.subscribe((s, prev) => {
      if (s.healthOpen !== prev.healthOpen) {
        const onBoard = window.location.hash === '#/health';
        if (s.healthOpen && !onBoard) history.pushState(null, '', '#/health');
        // closing: back to the place the board was opened from (or a clean URL on a direct link)
        if (!s.healthOpen && onBoard) {
          const parts = [s.buildingId, s.roomId].filter(Boolean) as string[];
          history.replaceState(null, '', parts.length ? `#/${parts.map(encodeURIComponent).join('/')}` : window.location.pathname + window.location.search);
        }
        return;
      }
      if (s.buildingId === prev.buildingId && s.roomId === prev.roomId) return;
      const parts = [s.buildingId, s.roomId].filter(Boolean) as string[];
      const next = parts.length ? `#/${parts.map(encodeURIComponent).join('/')}` : '';
      if (window.location.hash !== next) {
        // pushState keeps the browser back button working without triggering hashchange.
        history.pushState(null, '', next || window.location.pathname + window.location.search);
      }
    });
    window.addEventListener('popstate', apply);
    return () => {
      window.removeEventListener('hashchange', apply);
      window.removeEventListener('popstate', apply);
      unsub();
    };
  }, []);
}
