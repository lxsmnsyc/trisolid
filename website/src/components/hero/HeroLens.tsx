import type { JSX } from '@solidjs/web';
import { createRenderEffect, onCleanup } from 'solid-js';
import { Color, PerspectiveCamera } from 'three';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { HorizontalTiltShiftShader } from 'three/addons/shaders/HorizontalTiltShiftShader.js';
import { VerticalTiltShiftShader } from 'three/addons/shaders/VerticalTiltShiftShader.js';
import { useFrame, useThree } from 'trisolid';
import { look } from './look';

const LENS_OFF = 0;
const LENS_MACRO = 1;

/**
 * A camera lens for the hero, to make the pile look like a small real object.
 * Macro blurs by depth around a sharp plane (`BokehPass`). Tilt-shift blurs the
 * top and bottom of the frame around a sharp band. While a lens is on, this
 * renders the frame through an `EffectComposer`, which `useFrame` with a
 * priority above 0 allows.
 */
export default function HeroLens(props: { background: () => string }): JSX.Element {
  const three = useThree();
  const composer = new EffectComposer(three.renderer);
  const bokeh = new BokehPass(three.scene, three.camera, {
    focus: 14,
    aperture: 0.004,
    maxblur: 0.01,
  });
  const tiltX = new ShaderPass(HorizontalTiltShiftShader);
  const tiltY = new ShaderPass(VerticalTiltShiftShader);
  const scenePass = new RenderPass(three.scene, three.camera);
  composer.addPass(scenePass);
  composer.addPass(bokeh);
  composer.addPass(tiltX);
  composer.addPass(tiltY);
  composer.addPass(new OutputPass());
  onCleanup(() => {
    composer.dispose();
  });

  // The hero's background color, read again each frame so a theme switch carries over.
  const background = new Color();
  let backgroundStyle = '';
  // A theme switch changes no prop, so it asks for a frame itself.
  const themeObserver = new MutationObserver(() => {
    three.invalidate();
  });
  themeObserver.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  onCleanup(() => {
    themeObserver.disconnect();
  });

  // Each setting is its own effect, and every change draws a new frame.
  createRenderEffect(
    () => look.lens,
    (lens) => {
      bokeh.enabled = lens === LENS_MACRO;
      tiltX.enabled = lens > LENS_MACRO;
      tiltY.enabled = lens > LENS_MACRO;
      // The bokeh pass writes opaque pixels, so the scene gets the hero's own background.
      three.scene.background = lens === LENS_MACRO ? background : null;
      three.invalidate();
    },
  );
  createRenderEffect(
    () => [look.focus, look.aperture, look.maxBlur, look.tiltFocus] as const,
    ([focus, aperture, maxBlur, tiltFocus]) => {
      bokeh.materialBokeh.uniforms.focus.value = focus;
      bokeh.materialBokeh.uniforms.aperture.value = aperture;
      bokeh.materialBokeh.uniforms.maxblur.value = maxBlur;
      // Tilt-shift shares the blur slider: its step size grows with it.
      tiltX.uniforms.h.value = maxBlur / 2;
      tiltY.uniforms.v.value = maxBlur / 2;
      tiltX.uniforms.r.value = tiltFocus;
      tiltY.uniforms.r.value = tiltFocus;
      three.invalidate();
    },
  );
  createRenderEffect(
    () => [three.size.width, three.size.height, three.dpr] as const,
    ([width, height, dpr]) => {
      composer.setPixelRatio(dpr);
      composer.setSize(width, height);
    },
  );

  // With the lens off, draw the plain frame as the default loop would.
  useFrame(() => {
    if (look.lens === LENS_OFF) {
      three.renderer.render(three.scene, three.camera);
    } else {
      // The scene's own camera replaces the default one after mount, so the passes follow it.
      const style = props.background();
      if (style !== backgroundStyle) {
        backgroundStyle = style;
        background.setStyle(style);
      }
      const camera = three.camera;
      scenePass.camera = camera;
      bokeh.camera = camera;
      if (camera instanceof PerspectiveCamera) {
        const uniforms = bokeh.materialBokeh.uniforms;
        uniforms.nearClip.value = camera.near;
        uniforms.farClip.value = camera.far;
        uniforms.aspect.value = camera.aspect;
      }
      composer.render();
    }
  }, 1);

  return null;
}
