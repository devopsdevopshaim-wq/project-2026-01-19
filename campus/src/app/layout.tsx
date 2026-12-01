import type { Metadata, Viewport } from 'next';
import '@fontsource/heebo/400.css';
import '@fontsource/heebo/500.css';
import '@fontsource/heebo/700.css';
import '@fontsource/heebo/800.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'קמפוס דיגיטלי',
  description: 'מערכת ניהול ופורטפוליו תלת-ממדית: כל האתרים והמערכות כמתחם אחד.',
  icons: { icon: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/icon.svg` },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#060a14',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <body className="font-sans">{children}</body>
    </html>
  );
}
