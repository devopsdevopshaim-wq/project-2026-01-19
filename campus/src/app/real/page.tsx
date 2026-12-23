'use client';
import dynamic from 'next/dynamic';

// browser only: the tiles renderer needs window, WebGL and the key from localStorage
const RealCity = dynamic(() => import('@/real/RealCity'), { ssr: false });

export default function Page() {
  return <RealCity />;
}
