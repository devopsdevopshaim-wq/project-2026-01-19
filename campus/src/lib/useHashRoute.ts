'use client';
import { useEffect } from 'react';
import { useCampus } from '@/store/useCampus';

/** Keeps the URL hash (#/building/room) in sync with the navigation state, both ways. */
export function useHashRoute() {
  useEffect(() => {
    const apply = () => {
      const [b, r] = window.location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
      const s = useCampus.getState();
      if (!b) {
        if (s.buildingId || s.districtId) s.goCampus();
      } else if (b === 'd') {
        if (r && (s.districtId !== r || s.buildingId)) s.goDistrict(r);
      } else if (r) {
        if (s.buildingId !== b || s.roomId !== r) s.goRoom(b, r);
      } else if (s.buildingId !== b || s.roomId) {
        s.goBuilding(b);
      }
    };
    apply();
    window.addEventListener('hashchange', apply);

    const unsub = useCampus.subscribe((s, prev) => {
      if (s.buildingId === prev.buildingId && s.roomId === prev.roomId && s.districtId === prev.districtId) return;
      const parts = s.buildingId ? ([s.buildingId, s.roomId].filter(Boolean) as string[]) : s.districtId ? ['d', s.districtId] : [];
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
