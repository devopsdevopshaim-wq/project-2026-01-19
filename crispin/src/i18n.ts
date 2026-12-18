import { createContext, useContext } from 'react';
import type { Lang, Localized } from './shared/types';

const dict = {
  appName: { en: 'Crispin Software Home', he: 'קריספין – בית לתוכנה' },
  tagline: { en: 'Your software, and the tools a developer needs, installed in one go.', he: 'התוכנות שלך והכלים שמפתח צריך, בהתקנה אחת.' },
  getStarted: { en: 'Get started', he: 'בואו נתחיל' },
  welcomeStats: { en: '{n} programs · {m} of them yours', he: '{n} תוכנות · {m} מהן שלך' },
  mockNotice: { en: 'Demo mode: not on Windows, installs are simulated.', he: 'מצב הדגמה: לא על Windows, ההתקנות מדומות.' },
  noWinget: { en: 'winget was not found. Install "App Installer" from the Microsoft Store; until then, direct downloads are used.', he: 'winget לא נמצא. התקינו את "App Installer" מ-Microsoft Store; עד אז ההתקנה תהיה בהורדה ישירה.' },

  stepWelcome: { en: 'Welcome', he: 'ברוכים הבאים' },
  stepChoose: { en: 'Choose', he: 'בחירה' },
  stepReview: { en: 'Review', he: 'סקירה' },
  stepInstall: { en: 'Install', he: 'התקנה' },
  stepFinish: { en: 'Finish', he: 'סיום' },

  search: { en: 'Search programs…', he: 'חיפוש תוכנות…' },
  all: { en: 'All', he: 'הכול' },
  selectRecommended: { en: 'Select recommended', he: 'בחירת המומלצות' },
  selectAll: { en: 'Select all', he: 'בחירת הכול' },
  clear: { en: 'Clear', he: 'ניקוי' },
  addProgram: { en: 'Add program', he: 'הוספת תוכנה' },
  recommended: { en: 'Recommended', he: 'מומלץ' },
  installed: { en: 'Installed', he: 'מותקן' },
  updateTo: { en: 'Update to {v}', he: 'עדכון ל-{v}' },
  update: { en: 'Update', he: 'עדכון' },
  checking: { en: 'Checking what is installed…', he: 'בודק מה כבר מותקן…' },
  selectedCount: { en: '{n} selected', he: '{n} נבחרו' },
  next: { en: 'Next', he: 'הבא' },
  back: { en: 'Back', he: 'חזרה' },
  noResults: { en: 'No programs match.', he: 'לא נמצאו תוכנות.' },
  unverified: { en: 'Site not checked', he: 'האתר לא נבדק' },
  myOwn: { en: 'Yours', he: 'שלך' },

  methodWinget: { en: 'winget', he: 'winget' },
  methodExe: { en: 'Installer from GitHub Releases', he: 'מתקין מ-GitHub Releases' },
  methodShortcut: { en: 'App window + shortcuts', he: 'חלון אפליקציה + קיצורי דרך' },
  methodDownload: { en: 'Download to the Downloads folder', he: 'הורדה לתיקיית ההורדות' },
  methodDirect: { en: 'Direct installer', he: 'מתקין ישיר' },

  reviewTitle: { en: 'Ready to install', he: 'מוכן להתקנה' },
  reviewSub: { en: 'Each program installs silently, one after another. Windows may ask for permission (UAC) for some of them.', he: 'כל תוכנה מותקנת בשקט, אחת אחרי השנייה. ייתכן ש-Windows יבקש אישור (UAC) לחלק מהן.' },
  toInstall: { en: 'To install ({n})', he: 'להתקנה ({n})' },
  toUpdate: { en: 'To update ({n})', he: 'לעדכון ({n})' },
  installNow: { en: 'Install now', he: 'להתקין עכשיו' },
  nothingSelected: { en: 'Nothing selected yet.', he: 'עדיין לא נבחר כלום.' },

  installTitle: { en: 'Installing', he: 'מתקין' },
  overall: { en: '{d} of {n} finished', he: '{d} מתוך {n} הסתיימו' },
  retry: { en: 'Retry', he: 'לנסות שוב' },
  skip: { en: 'Skip', he: 'דילוג' },
  cancelRest: { en: 'Stop the rest', he: 'עצירת השאר' },
  showLog: { en: 'Log', he: 'יומן' },
  finish: { en: 'Finish', he: 'לסיום' },
  status_queued: { en: 'Waiting', he: 'ממתין' },
  status_running: { en: 'Installing', he: 'מתקין' },
  status_done: { en: 'Done', he: 'הסתיים' },
  status_failed: { en: 'Failed', he: 'נכשל' },
  status_skipped: { en: 'Skipped', he: 'דולג' },
  phase_winget: { en: 'Installing with winget', he: 'מתקין עם winget' },
  phase_download: { en: 'Downloading', he: 'מוריד' },
  phase_verify: { en: 'Checking signature', he: 'בודק חתימה' },
  phase_run: { en: 'Running installer', he: 'מריץ מתקין' },
  phase_shortcut: { en: 'Creating shortcuts', he: 'יוצר קיצורי דרך' },
  fallbackUsed: { en: 'via direct download', he: 'בהורדה ישירה' },

  finishTitle: { en: 'All done', he: 'הכול מוכן' },
  finishSub: { en: '{ok} installed · {failed} failed · {skipped} skipped', he: '{ok} הותקנו · {failed} נכשלו · {skipped} דולגו' },
  reboot: { en: 'Some programs need a Windows restart to finish.', he: 'חלק מהתוכנות צריכות הפעלה מחדש של Windows כדי להשלים.' },
  openLogs: { en: 'Open logs folder', he: 'פתיחת תיקיית היומנים' },
  backToCatalog: { en: 'Back to the catalog', he: 'חזרה לקטלוג' },

  addTitle: { en: 'Add a program', he: 'הוספת תוכנה' },
  addKind: { en: 'Source', he: 'מקור' },
  kindWinget: { en: 'winget id', he: 'מזהה winget' },
  kindInstaller: { en: 'Installer URL (.exe/.msi)', he: 'קישור למתקין (.exe/.msi)' },
  kindWeb: { en: 'Website', he: 'אתר' },
  fName: { en: 'Name', he: 'שם' },
  fCategory: { en: 'Category', he: 'קטגוריה' },
  fReason: { en: 'Why (one line)', he: 'למה (שורה אחת)' },
  fWinget: { en: 'winget id, e.g. Publisher.Package', he: 'מזהה winget, למשל Publisher.Package' },
  fUrl: { en: 'https:// address', he: 'כתובת https://' },
  fArgs: { en: 'Silent switches (optional)', he: 'מתגים להתקנה שקטה (לא חובה)' },
  fHome: { en: 'Official page (optional)', he: 'עמוד רשמי (לא חובה)' },
  save: { en: 'Save', he: 'שמירה' },
  cancel: { en: 'Cancel', he: 'ביטול' },
  remove: { en: 'Remove', he: 'הסרה' },
  savedTo: { en: 'Saved to your catalog (custom-programs.json).', he: 'נשמר בקטלוג שלך (custom-programs.json).' },

  theme: { en: 'Theme', he: 'ערכת צבע' },
  language: { en: 'עברית', he: 'English' },
} satisfies Record<string, Localized>;

export type Key = keyof typeof dict;

export function translate(lang: Lang, key: Key, vars: Record<string, string | number> = {}): string {
  let s: string = dict[key][lang];
  for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

export const LangContext = createContext<Lang>('he');
export function useT() {
  const lang = useContext(LangContext);
  return {
    lang,
    t: (key: Key, vars?: Record<string, string | number>) => translate(lang, key, vars),
    loc: (l: Localized | undefined) => (l ? l[lang] || l.en : ''),
  };
}
