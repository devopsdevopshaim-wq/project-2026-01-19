/* Bridge from מתאר to ARCHI Studio: the planned layout opens in the studio, where it can be
   renovated (knock down walls, split rooms, add doors), priced with suppliers and rendered with AI.
   The planner's rooms are top-left boxes in metres; walls are segments with openings along them. */
(function () {
  'use strict';
  const TYPE = { master: 'master', kid: 'kids', adult: 'bedroom', office: 'office', guest: 'bedroom', bath: 'bath', wc: 'wc', ensuite: 'bath', utility: 'laundry', corridor: 'hall', kitchen: 'kitchen', dining: 'dining', living: 'living', balcony: 'balcony' };
  const KIND = { door: 'door', window: 'window', slider: 'balcony_door', entry: 'entrance' };
  const r3 = (v) => Math.round(v * 1000) / 1000;

  function toArchi(plan) {
    const rooms = plan.rooms.filter((r) => TYPE[r.kind] && (!r.outdoor || r.kind === 'balcony')).map((r) => ({
      id: r.id, type: r.mamad ? 'safe' : TYPE[r.kind], name: r.name || '', x: r3(r.x + r.w / 2), z: r3(r.y + r.d / 2), w: r3(r.w), d: r3(r.d),
    }));
    const openings = [];
    for (const s of plan.segs) {
      const horiz = Math.abs(s.y1 - s.y2) < 1e-6;
      for (const o of s.open) {
        const kind = KIND[o.type];
        if (!kind) continue;
        const m = (o.t0 + o.t1) / 2;
        openings.push(horiz ? { kind, axis: 'x', x: r3(Math.min(s.x1, s.x2) + m), z: r3(s.y1), w: r3(o.t1 - o.t0) } : { kind, axis: 'z', x: r3(s.x1), z: r3(Math.min(s.y1, s.y2) + m), w: r3(o.t1 - o.t0) });
      }
    }
    // rooms that touch with no wall drawn between them are one open space: no wall in the studio either
    const src = plan.rooms.filter((r) => TYPE[r.kind] && (!r.outdoor || r.kind === 'balcony'));
    const walled = (axis, c, a0, a1) => plan.segs.some((s) => {
      const horiz = Math.abs(s.y1 - s.y2) < 1e-6;
      if ((axis === 'x') !== horiz) return false;
      const sc = horiz ? s.y1 : s.x1, s0 = horiz ? Math.min(s.x1, s.x2) : Math.min(s.y1, s.y2), s1 = horiz ? Math.max(s.x1, s.x2) : Math.max(s.y1, s.y2);
      return Math.abs(sc - c) < 0.05 && Math.min(s1, a1) - Math.max(s0, a0) > (a1 - a0) * 0.5;
    });
    for (let i = 0; i < src.length; i++) for (let j = i + 1; j < src.length; j++) {
      const A = src[i], B = src[j];
      if (A.outdoor || B.outdoor) continue;
      for (const [axis, cA, cB] of [['x', A.y + A.d, B.y], ['x', B.y + B.d, A.y], ['z', A.x + A.w, B.x], ['z', B.x + B.w, A.x]]) {
        if (Math.abs(cA - cB) > 0.05) continue;
        const a0 = axis === 'x' ? Math.max(A.x, B.x) : Math.max(A.y, B.y), a1 = axis === 'x' ? Math.min(A.x + A.w, B.x + B.w) : Math.min(A.y + A.d, B.y + B.d);
        if (a1 - a0 < 0.3 || walled(axis, cA, a0, a1)) continue;
        // an open passage along the whole shared edge (in pieces of up to 5.9 m, the studio's widest opening)
        const n = Math.ceil((a1 - a0) / 5.9), step = (a1 - a0) / n;
        for (let k = 0; k < n; k++) {
          const m = a0 + step * (k + 0.5);
          openings.push(axis === 'x' ? { kind: 'opening', axis, x: r3(m), z: r3(cA), w: r3(step) } : { kind: 'opening', axis, x: r3(cA), z: r3(m), w: r3(step) });
        }
      }
    }
    const title = (document.getElementById('plan-title')?.textContent || '').trim();
    return { name: 'מתאר – ' + (title || 'תכנון'), style: plan.style || '', plan: { h: plan.wallH || 2.7, wallMat: 'paint_white', ceilingMat: 'paint_white', rooms, openings } };
  }

  function open() {
    const p = window.IH && window.IH.currentPlan;
    if (!p) { alert('התכנון עדיין לא מוכן'); return; }
    try {
      localStorage.setItem('archi-import', JSON.stringify(toArchi(p)));
      location.href = '../#import';
    } catch (e) { alert('לא הצלחתי להעביר את התכנון: ' + e.message); }
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-archi-open]')) { e.preventDefault(); open(); } });
  window.IH = window.IH || {};
  window.IH.toArchi = toArchi;
})();
