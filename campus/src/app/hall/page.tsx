'use client';
import dynamic from 'next/dynamic';

// browser only: WebGL, the people's animations and the screenshots
const Hall = dynamic(() => import('@/hall/Hall'), { ssr: false });

export default function Page() {
  return <Hall />;
}
