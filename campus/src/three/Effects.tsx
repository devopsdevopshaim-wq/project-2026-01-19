'use client';
import { Bloom, EffectComposer, N8AO, Outline, SMAA, Vignette } from '@react-three/postprocessing';
import { useCampus } from '@/store/useCampus';

/**
 * Bloom, outline (hover) and SMAA always. Ambient occlusion in full quality,
 * dropped only while the performance monitor says the device is struggling.
 */
export default function Effects() {
  const quality = useCampus((s) => s.quality);
  const degraded = useCampus((s) => s.degraded);
  const ao = quality === 'high' && !degraded;
  const outline = <Outline visibleEdgeColor={0x7dd3fc} hiddenEdgeColor={0x1e3a5f} edgeStrength={6} blur xRay={false} width={1400} />;
  const bloom = <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.25} intensity={0.85} radius={0.75} />;
  if (ao) {
    return (
      <EffectComposer multisampling={0} key="ao">
        <N8AO halfRes quality="medium" aoRadius={2.4} distanceFalloff={1} intensity={2} color="#01030a" />
        {outline}
        {bloom}
        <SMAA />
        <Vignette offset={0.28} darkness={0.6} />
      </EffectComposer>
    );
  }
  return (
    <EffectComposer multisampling={0} key="no-ao">
      {outline}
      {bloom}
      <SMAA />
      <Vignette offset={0.28} darkness={0.6} />
    </EffectComposer>
  );
}
