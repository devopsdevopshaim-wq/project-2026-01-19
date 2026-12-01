import type { RoomKind } from '@/data/types';

export const KIND_LABEL: Record<RoomKind, string> = {
  dashboard: 'לוח בקרה',
  analytics: 'אנליטיקה',
  clients: 'ניהול לקוחות',
  admin: 'חדר שרתים',
  data: 'נתונים',
  preview: 'תצוגה חיה',
  lab: 'מעבדה',
};
