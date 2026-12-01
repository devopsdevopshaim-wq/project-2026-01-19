'use client';
import { Bloom, EffectComposer, N8AO, Vignette } from '@react-three/postprocessing';
import { useCampus } from '@/store/useCampus';

/** Subtle bloom always; ambient occlusion only while the device keeps up (quality = high). */
export default function Effects() {
  const quality = useCampus((s) => s.quality);
  if (quality === 'high') {
    return (
      <EffectComposer multisampling={4}>
        <N8AO halfRes quality="medium" aoRadius={2.2} distanceFalloff={1} intensity={1.6} color="#020617" />
        <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.75} radius={0.72} />
        <Vignette offset={0.3} darkness={0.55} />
      </EffectComposer>
    );
  }
  return (
    <EffectComposer multisampling={0}>
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.6} radius={0.65} />
    </EffectComposer>
  );
}
