import { useEffect, useRef, useState } from 'react';
import { CyclotronScene, type CyclotronSceneUpdate, type NucleusKind } from '@/lib/cyclotron3d';

export type { NucleusKind, PathPoint } from '@/lib/cyclotron3d';

export interface Cyclotron3DProps extends CyclotronSceneUpdate {
  /** The particle's name, for the caption under the scene. */
  particleLabel: string;
}

/** What each nucleus is made of, spelled out for the caption. */
const COMPOSITION: Record<NucleusKind, string> = {
  proton: '1 proton',
  deuteron: '1 proton + 1 neutron',
  alpha: '2 protons + 2 neutrons',
  electron: 'an electron — no nucleons'
};

/**
 * Mounts the Three.js cutaway into the stage. Slider changes arrive as prop
 * changes and are pushed onto the existing scene — the scene itself is built
 * once per mount, never rebuilt per frame.
 */
export function Cyclotron3D({ particleLabel, ...update }: Cyclotron3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<CyclotronScene | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    try {
      sceneRef.current = new CyclotronScene(el);
    } catch {
      setFailed(true);
    }
    return () => {
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.update(update);
    // Depend on the fields rather than `update` itself: a fresh object arrives
    // on every render even when the physics has not changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [update.path, update.particle, update.resonant, update.trail, update.fRFMHz, update.fMHz, update.reduced]);

  return (
    <div
      className="apparatus-3d-wrap cyc-3d-wrap"
      role="img"
      aria-label={`Cutaway of a cyclotron: ${particleLabel} spiralling between the two dees`}
    >
      <div ref={containerRef} className="apparatus-3d-container" />
      <div className="cyc-3d-legend">
        <span className="cyc-3d-particle">
          {particleLabel} · {COMPOSITION[update.particle]}
        </span>
        {update.particle === 'electron' ? (
          <span className="cyc-3d-nucleons">
            <i className="nuc nuc-e" /> electron
          </span>
        ) : (
          <span className="cyc-3d-nucleons">
            <i className="nuc nuc-p" /> proton
            <i className="nuc nuc-n" /> neutron
          </span>
        )}
        <span className="cyc-3d-hint">drag to orbit · scroll to zoom</span>
      </div>
      {failed ? (
        <p className="apparatus-3d-note">3D view unavailable — switch back to the 2D top view.</p>
      ) : null}
    </div>
  );
}
