import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildCyclotronModel, buildNucleus } from './cyclotron3d';

const model = buildCyclotronModel();
const byName = (name: string) => model.group.getObjectByName(name) as THREE.Mesh | undefined;
const corners = (mesh: THREE.Mesh) => {
  mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox as THREE.Box3;
  return { min: box.min, max: box.max };
};

describe('the 3D cyclotron model', () => {
  it('cuts a wedge out of the chamber wall that faces the camera', () => {
    const wall = byName('chamber-wall');
    expect(wall).toBeTruthy();
    const positions = wall!.geometry.getAttribute('position');
    let nearest = Infinity;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const z = positions.getZ(i);
      // Angle measured away from +z, the direction the default camera looks from.
      nearest = Math.min(nearest, Math.abs(Math.atan2(x, z)));
    }
    // The wedge is about 61° wide either side of the axis, so nothing may sit
    // in front of the machine where it would block the view.
    expect(nearest).toBeGreaterThan((55 * Math.PI) / 180);
    expect(nearest).toBeLessThan((70 * Math.PI) / 180);
  });

  it('leaves the top of the chamber open, so the dees can be seen from above', () => {
    const lid = byName('chamber-lid');
    expect(lid).toBeTruthy();
    const positions = lid!.geometry.getAttribute('position');
    let innermost = Infinity;
    for (let i = 0; i < positions.count; i++) {
      innermost = Math.min(innermost, Math.hypot(positions.getX(i), positions.getZ(i)));
    }
    // Only a band around the rim is left; nothing covers the middle.
    expect(innermost).toBeGreaterThan(0.9);
  });

  it('sits the two dees inside the chamber with a clear gap between them', () => {
    const left = corners(byName('dee-left-plate') as THREE.Mesh);
    const right = corners(byName('dee-right-plate') as THREE.Mesh);
    // Extruded plates run from y = 0 to their depth before being positioned.
    expect(left.max.x).toBeLessThanOrEqual(-0.05);
    expect(right.min.x).toBeGreaterThanOrEqual(0.05);
    expect(Math.max(left.max.x, right.max.x)).toBeLessThan(1);
    expect(Math.min(left.min.x, right.min.x)).toBeGreaterThan(-1);
  });

  it('draws the dees as hollow boxes: a floor, a curved wall and a lip', () => {
    for (const side of ['left', 'right']) {
      expect(byName(`dee-${side}-plate`)).toBeTruthy();
      expect(byName(`dee-${side}-wall`)).toBeTruthy();
      expect(byName(`dee-${side}-lip`)).toBeTruthy();
    }
  });

  it('threads the chamber with vertical field arrows', () => {
    const arrows = model.group.children.filter((child) => child.name === 'field-arrow');
    expect(arrows).toHaveLength(6);
    for (const arrow of arrows) {
      const head = arrow.children[1] as THREE.Mesh;
      // The cone points up: its tip sits above its base.
      head.geometry.computeBoundingBox();
      const box = head.geometry.boundingBox as THREE.Box3;
      expect(box.max.y).toBeGreaterThan(box.min.y);
      expect(Math.hypot(arrow.position.x, arrow.position.z)).toBeGreaterThan(0.8);
      expect(Math.hypot(arrow.position.x, arrow.position.z)).toBeLessThan(1);
    }
  });
});

describe('the nucleus drawn for each particle', () => {
  const meshes = (kind: Parameters<typeof buildNucleus>[0]) => buildNucleus(kind).children.length;

  it('shows one nucleon for a proton and two for a deuteron', () => {
    expect(meshes('proton')).toBe(1);
    expect(meshes('deuteron')).toBe(2);
  });

  it('shows four nucleons for an alpha particle', () => {
    expect(meshes('alpha')).toBe(4);
  });

  it('draws the electron as a single, much smaller sphere', () => {
    const group = buildNucleus('electron');
    expect(group.children).toHaveLength(1);
    const sphere = group.children[0] as THREE.Mesh;
    sphere.geometry.computeBoundingBox();
    const box = sphere.geometry.boundingBox as THREE.Box3;
    const radius = (box.max.y - box.min.y) / 2;
    expect(radius).toBeLessThan(0.03);

    const nucleon = buildNucleus('proton').children[0] as THREE.Mesh;
    nucleon.geometry.computeBoundingBox();
    const nucleonBox = nucleon.geometry.boundingBox as THREE.Box3;
    expect(radius).toBeLessThan((nucleonBox.max.y - nucleonBox.min.y) / 2);
  });

  it('gives the deuteron one proton and one neutron', () => {
    const group = buildNucleus('deuteron');
    const colours = group.children.map(
      (child) => ((child as THREE.Mesh).material as THREE.MeshStandardMaterial).color.getHex()
    );
    expect(new Set(colours).size).toBe(2);
  });
});
