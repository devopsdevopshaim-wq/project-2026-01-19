'use client';
import { Bloom, EffectComposer, GodRays, N8AO, Outline, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useCampus } from '@/store/useCampus';
import { useSun } from './world/Atmosphere';

/**
 * Post-processing. Always: outline on hover, bloom, neutral tone mapping, SMAA, vignette.
 * The composer switches the renderer's own tone mapping off, so it has to happen here: without
 * it, bright light is simply clipped (flat, washed-out highlights) instead of rolling off as a
 * camera would. Khronos PBR Neutral keeps the materials’ own colours and only rolls off the highlights.
 * Full quality adds ambient occlusion (dropped only while the device struggles) and,
 * in daylight, god-rays from the low golden-hour sun when it is in view.
 */
export default function Effects() {
  const quality = useCampus((s) => s.quality);
  const degraded = useCampus((s) => s.degraded);
  const day = useCampus((s) => s.timeOfDay === 'day');
  const sunny = useCampus((s) => s.weather === 'sunny');
  const sun = useSun((s) => s.mesh);
  const ao = quality === 'high' && !degraded;
  const rays = day && sunny && quality === 'high' && !!sun;

  const outline = <Outline visibleEdgeColor={0x7dd3fc} hiddenEdgeColor={0x1e3a5f} edgeStrength={6} blur xRay={false} width={1400} />;
  const bloom = day ? (
    <Bloom mipmapBlur luminanceThreshold={1.15} luminanceSmoothing={0.3} intensity={0.45} radius={0.7} />
  ) : (
    <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.25} intensity={0.85} radius={0.75} />
  );
  const occlusion = <N8AO halfRes quality="medium" aoRadius={2.4} distanceFalloff={1} intensity={day ? 2.4 : 2} color={day ? '#1a1208' : '#01030a'} />;
  const godRays = sun ? <GodRays sun={sun} samples={48} density={0.94} decay={0.93} weight={0.35} exposure={0.45} clampMax={1} blur /> : <></>;
  const tone = <ToneMapping mode={ToneMappingMode.NEUTRAL} />;
  const key = `${ao}-${rays}-${day}`;

  if (ao && rays) {
    return (
      <EffectComposer multisampling={0} autoClear={false} key={key}>
        {occlusion}
        {godRays}
        {outline}
        {bloom}
        {tone}
        <SMAA />
        <Vignette offset={0.3} darkness={0.45} />
      </EffectComposer>
    );
  }
  if (ao) {
    return (
      <EffectComposer multisampling={0} autoClear={false} key={key}>
        {occlusion}
        {outline}
        {bloom}
        {tone}
        <SMAA />
        <Vignette offset={0.3} darkness={day ? 0.45 : 0.6} />
      </EffectComposer>
    );
  }
  return (
    <EffectComposer multisampling={0} autoClear={false} key={key}>
      {outline}
      {bloom}
      {tone}
      <SMAA />
      <Vignette offset={0.3} darkness={day ? 0.45 : 0.6} />
    </EffectComposer>
  );
}
