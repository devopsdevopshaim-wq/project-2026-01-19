'use client';
import dynamic from 'next/dynamic';

// browser only: WebGL, the people's animations and the screenshots
const Village = dynamic(() => import('@/village/Village'), { ssr: false });

export default function Page() {
  return <Village />;
}
