"use client";

import { NeuralCanvas } from "./NeuralCanvas";

/**
 * Site atmosphere: exact ExlAthena hero gradient + neural plexus canvas.
 * Replaces the previous orbit / PortalScene3D / HeroScene3D stack.
 */
export function AmbientField() {
  return (
    <div className="exlc-ambient" aria-hidden="true">
      <span className="exlc-ambient-swirl" />
      <NeuralCanvas />
    </div>
  );
}
