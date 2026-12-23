/**
 * Three.js cutaway of a cyclotron, for the 3D view of "Acceleration of a
 * Charged Particle".
 *
 * The chamber is drawn with a wedge of its wall and lid cut away, so the two
 * hollow dees, the gap between them and the spiral the ion describes are all
 * visible at once — a cross-section the student can walk round with the mouse.
 * The ion itself is a small cluster of nucleons (protons and neutrons), so a
 * deuteron visibly has two nucleons, an alpha particle four, and an electron —
 * which has none at all — is a single much smaller sphere.
 *
 * Kept out of the React tree's render path, like `apparatus3d.ts`: the scene
 * is built once per mount and updated in place, never rebuilt per frame.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export type NucleusKind = 'proton' | 'deuteron' | 'alpha' | 'electron';

/** A point on the ion's path, in the 2D stage's pixel coordinates. */
export interface PathPoint {
  x: number;
  y: number;
  t: number;
  /** Which half-turn the point belongs to; -1 for the run out to the target. */
  half?: number;
}

export interface CyclotronSceneUpdate {
  path: PathPoint[];
  /** The centre of the 2D drawing, so the path can be recentred. */
  cx: number;
  cy: number;
  particle: NucleusKind;
  resonant: boolean;
  trail: boolean;
  /** Applied and cyclotron frequencies in MHz, for the dee polarity. */
  fRFMHz: number;
  fMHz: number;
  reduced: boolean;
}

/* Sizes in scene units; the chamber's radius is 1. */
const CHAMBER_R = 1.0;
const CHAMBER_H = 0.52;
const DEE_R = 0.78;
const GAP = 0.18;
const DEE_T = 0.2;
const PLATE = 0.03;
/** The wedge cut out of the chamber wall and lid, facing the camera. */
const CUT = Math.PI * 0.68;

const NUCLEON_R = 0.055;
const ELECTRON_R = 0.024;
const PROTON_COLOR = 0xff7a63;
const NEUTRON_COLOR = 0x6f8dff;
const ELECTRON_COLOR = 0x7af0dc;

/** Nucleon positions for each nucleus, with the proton/neutron assignment. */
const CLUSTERS: Record<NucleusKind, { at: [number, number, number]; proton: boolean }[]> = {
  proton: [{ at: [0, 0, 0], proton: true }],
  deuteron: [
    { at: [-0.046, 0, 0], proton: true },
    { at: [0.046, 0, 0], proton: false }
  ],
  alpha: [
    { at: [0.044, 0.044, 0.044], proton: true },
    { at: [-0.044, -0.044, 0.044], proton: false },
    { at: [-0.044, 0.044, -0.044], proton: true },
    { at: [0.044, -0.044, -0.044], proton: false }
  ],
  // An electron has no nucleons; it is drawn as one small sphere instead.
  electron: [{ at: [0, 0, 0], proton: true }]
};

/** One dee's outline: a half disc whose flat side faces the gap. */
function deeShape(gapHalf: number, side: 1 | -1): THREE.Shape {
  const cx = side * gapHalf;
  const shape = new THREE.Shape();
  if (side > 0) {
    shape.moveTo(cx, -DEE_R);
    shape.absarc(cx, 0, DEE_R, -Math.PI / 2, Math.PI / 2, false);
    shape.lineTo(cx, -DEE_R);
  } else {
    shape.moveTo(cx, DEE_R);
    shape.absarc(cx, 0, DEE_R, Math.PI / 2, Math.PI * 1.5, false);
    shape.lineTo(cx, DEE_R);
  }
  return shape;
}

/** The lip left along the top of a dee once its lid is cut away. */
function lipShape(gapHalf: number, side: 1 | -1): THREE.Shape {
  const cx = side * gapHalf;
  const outer = DEE_R;
  const inner = DEE_R - 0.1;
  const a0 = side > 0 ? -Math.PI / 2 : Math.PI / 2;
  const a1 = side > 0 ? Math.PI / 2 : Math.PI * 1.5;
  const shape = new THREE.Shape();
  shape.moveTo(cx + outer * Math.cos(a0), outer * Math.sin(a0));
  shape.absarc(cx, 0, outer, a0, a1, false);
  shape.absarc(cx, 0, inner, a1, a0, true);
  shape.closePath();
  return shape;
}

/** Lays a shape built in the XY plane flat in the XZ plane, `depth` thick. */
function flat(shape: THREE.Shape, depth: number, material: THREE.Material): THREE.Mesh {
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  return new THREE.Mesh(geometry, material);
}

/** A soft round glow, drawn on a canvas so it needs no image asset. */
function glowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255, 224, 130, 0.95)');
    g.addColorStop(0.35, 'rgba(255, 196, 87, 0.45)');
    g.addColorStop(1, 'rgba(255, 180, 60, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return new THREE.CanvasTexture(canvas);
}

/** Frees everything a group of meshes owns. */
function disposeGroup(group: THREE.Object3D): void {
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
    }
  });
}

/** The sample index reached at time `t` — the same binary search the 2D stage uses. */
function sampleAt(path: PathPoint[], t: number): number {
  let lo = 0;
  let hi = path.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if ((path[mid] as PathPoint).t <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** The machine itself, plus the materials the scene animates. */
export interface CyclotronModel {
  group: THREE.Group;
  leftMaterial: THREE.MeshStandardMaterial;
  rightMaterial: THREE.MeshStandardMaterial;
  gapMaterial: THREE.MeshBasicMaterial;
}

/**
 * Builds the chamber, the two dees and the field arrows. Nothing here needs a
 * renderer, so the geometry can be inspected — and tested — headlessly.
 */
export function buildCyclotronModel(): CyclotronModel {
  const group = new THREE.Group();
  const leftMaterial = new THREE.MeshStandardMaterial({
    color: 0xb2c5bc, metalness: 0.35, roughness: 0.34, side: THREE.DoubleSide
  });
  const rightMaterial = leftMaterial.clone();
  const gapMaterial = new THREE.MeshBasicMaterial({
    color: 0xffd257, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide
  });

  const shell = new THREE.MeshStandardMaterial({
    color: 0x3e544a, metalness: 0.3, roughness: 0.55, side: THREE.DoubleSide
  });
  const lid = new THREE.MeshStandardMaterial({
    color: 0x546f62, metalness: 0.35, roughness: 0.45, side: THREE.DoubleSide
  });

  // The bench the machine stands on, so the cutaway has something to sit in.
  const bench = new THREE.Mesh(
    new THREE.CircleGeometry(2.3, 64),
    new THREE.MeshStandardMaterial({ color: 0x0a2518, roughness: 0.95, metalness: 0.05 })
  );
  bench.name = 'bench';
  bench.rotation.x = -Math.PI / 2;
  bench.position.y = -CHAMBER_H / 2 - 0.02;
  bench.receiveShadow = true;
  group.add(bench);

  // Floor: a full disc — the spiral sits just above it.
  const floor = new THREE.Mesh(new THREE.CircleGeometry(CHAMBER_R, 72), shell);
  floor.name = 'chamber-floor';
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -CHAMBER_H / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Wall, with the wedge that faces the camera removed.
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(CHAMBER_R, CHAMBER_R, CHAMBER_H, 72, 1, true, CUT / 2, Math.PI * 2 - CUT),
    shell
  );
  wall.name = 'chamber-wall';
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  // The lid is cut back to a band around the rim, so the top of the chamber is
  // open and the dees can be seen from above. The shape's frame is rotated on
  // to the floor, hence the quarter-turn.
  const lidBand = new THREE.Shape();
  lidBand.absarc(0, 0, CHAMBER_R, 0, Math.PI * 2, false);
  lidBand.holes.push(new THREE.Path().absarc(0, 0, CHAMBER_R - 0.07, 0, Math.PI * 2, true));
  const lidMesh = flat(lidBand, 0.05, lid);
  lidMesh.name = 'chamber-lid';
  lidMesh.position.y = CHAMBER_H / 2 - 0.05;
  lidMesh.castShadow = true;
  lidMesh.receiveShadow = true;
  group.add(lidMesh);

  // A bright rim along the cut edge, so the section reads as a cut.
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x8fd0ff, metalness: 0.2, roughness: 0.4 });
  for (const phi of [CUT / 2, Math.PI * 2 - CUT / 2]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, CHAMBER_H, 6), rimMat);
    post.position.set(Math.sin(phi) * CHAMBER_R, 0, Math.cos(phi) * CHAMBER_R);
    group.add(post);
  }

  // The gap the ion is accelerated across is empty space; only a glowing sheet
  // marks it, so it never hides the ion as it crosses.
  const gap = new THREE.Mesh(new THREE.PlaneGeometry(DEE_R * 2, CHAMBER_H * 0.8), gapMaterial);
  gap.name = 'gap';
  gap.rotation.y = Math.PI / 2;
  group.add(gap);

  // The dees: a bottom plate, the curved wall that makes the D hollow, and the
  // lip left along the rim once the lid is cut away.
  const gapHalf = GAP / 2;
  const lip = DEE_T / 2 - PLATE;
  for (const side of [-1, 1] as const) {
    const material = side < 0 ? leftMaterial : rightMaterial;
    const cx = side * gapHalf;
    const name = side < 0 ? 'dee-left' : 'dee-right';

    const bottom = flat(deeShape(gapHalf, side), PLATE, material);
    bottom.name = `${name}-plate`;
    bottom.position.y = -DEE_T / 2;
    bottom.castShadow = true;
    bottom.receiveShadow = true;
    group.add(bottom);

    const deeWall = new THREE.Mesh(
      new THREE.CylinderGeometry(DEE_R, DEE_R, DEE_T, 64, 1, true, side > 0 ? 0 : Math.PI, Math.PI),
      material
    );
    deeWall.name = `${name}-wall`;
    deeWall.position.x = cx;
    deeWall.castShadow = true;
    deeWall.receiveShadow = true;
    group.add(deeWall);

    const top = flat(lipShape(gapHalf, side), PLATE, material);
    top.name = `${name}-lip`;
    top.position.y = lip;
    top.castShadow = true;
    group.add(top);
  }

  // The field threads the chamber vertically; the arrows stand in the space
  // between the dees and the wall.
  const shaftMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc, emissive: 0x2f9fd8, emissiveIntensity: 0.9, transparent: true, opacity: 0.75
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 1.1, transparent: true, opacity: 0.9
  });
  for (const deg of [-150, -90, -30, 30, 90, 150]) {
    const phi = (deg * Math.PI) / 180;
    const arrow = new THREE.Group();
    arrow.name = 'field-arrow';
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.7, 6), shaftMat);
    arrow.add(shaft);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 10), headMat);
    head.position.y = 0.4;
    arrow.add(head);
    arrow.position.y = 0.12;
    arrow.position.set(Math.sin(phi) * 0.9, 0, Math.cos(phi) * 0.9);
    group.add(arrow);
  }

  return { group, leftMaterial, rightMaterial, gapMaterial };
}

/** One nucleus as a cluster of nucleons — a deuteron visibly has two, an alpha four. */
export function buildNucleus(kind: NucleusKind): THREE.Group {
  const group = new THREE.Group();
  if (kind === 'electron') {
    const material = new THREE.MeshStandardMaterial({
      color: ELECTRON_COLOR, emissive: ELECTRON_COLOR, emissiveIntensity: 0.55, roughness: 0.25
    });
    group.add(new THREE.Mesh(new THREE.SphereGeometry(ELECTRON_R, 20, 14), material));
    return group;
  }
  for (const nucleon of CLUSTERS[kind]) {
    const color = nucleon.proton ? PROTON_COLOR : NEUTRON_COLOR;
    const material = new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: 0.22, roughness: 0.35, metalness: 0.1
    });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(NUCLEON_R, 22, 16), material);
    sphere.position.set(...nucleon.at);
    group.add(sphere);
  }
  return group;
}

export class CyclotronScene {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly resizeObserver?: ResizeObserver;
  private leftMaterial!: THREE.MeshStandardMaterial;
  private rightMaterial!: THREE.MeshStandardMaterial;
  private gapMaterial!: THREE.MeshBasicMaterial;
  private readonly particle = new THREE.Group();
  private readonly trail: THREE.Line;

  private nucleons: THREE.Group | null = null;
  private trailPositions: Float32Array = new Float32Array(0);
  private kind: NucleusKind | null = null;
  private path: PathPoint[] = [];
  /** Stage pixels per scene unit, chosen so the spiral exactly fills the dees. */
  private scale = 1;
  private cx = 0;
  private cy = 0;
  private duration = 1;
  private time = 0;
  private last = 0;
  private resonant = true;
  private reduced = false;
  private fRFMHz = 15.25;
  private fMHz = 15.25;
  private frameId = 0;
  private disposed = false;

  constructor(container: HTMLElement) {
    this.container = container;

    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    this.camera = new THREE.PerspectiveCamera(38, w / h, 0.05, 60);
    this.camera.position.set(1.5, 2.05, 2.1);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    if (THREE.PCFSoftShadowMap !== undefined) this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(0x14402f);
    this.scene.fog = new THREE.Fog(0x14402f, 5, 12);

    const controls = new OrbitControls(this.camera, this.renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.3;
    controls.maxDistance = 6;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(0, -0.05, 0);
    this.controls = controls;

    this.buildLights();
    const model = buildCyclotronModel();
    this.leftMaterial = model.leftMaterial;
    this.rightMaterial = model.rightMaterial;
    this.gapMaterial = model.gapMaterial;
    this.scene.add(model.group);
    this.particle.add(this.makeGlow());
    this.scene.add(this.particle);

    const trailGeometry = new THREE.BufferGeometry();
    trailGeometry.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3));
    this.trail = new THREE.Line(
      trailGeometry,
      new THREE.LineBasicMaterial({ color: 0xffd257, transparent: true, opacity: 0.55 })
    );
    this.scene.add(this.trail);

    this.handleResize = this.handleResize.bind(this);
    window.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(container);
    }

    this.animate = this.animate.bind(this);
    this.frameId = requestAnimationFrame(this.animate);
  }

  private buildLights(): void {
    this.scene.add(new THREE.AmbientLight(0x7fa392, 0.7));
    this.scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x193427, 0.55));
    const key = new THREE.DirectionalLight(0xe4f1ff, 1.5);
    key.position.set(2.2, 3.2, 2.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 12;
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.5);
    rim.position.set(-2.5, 1.2, -2.2);
    this.scene.add(rim);
  }

  private makeGlow(): THREE.Sprite {
    const material = new THREE.SpriteMaterial({
      map: glowTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(0.3, 0.3, 1);
    return sprite;
  }

  /** Rebuilds the nucleon cluster when the particle changes. */
  private buildNucleus(kind: NucleusKind): void {
    if (this.nucleons) {
      this.particle.remove(this.nucleons);
      disposeGroup(this.nucleons);
      this.nucleons = null;
    }
    this.nucleons = buildNucleus(kind);
    this.particle.add(this.nucleons);
  }

  /** Pushes a new parameter set onto the existing scene. */
  update(u: CyclotronSceneUpdate): void {
    this.cx = u.cx;
    this.cy = u.cy;
    this.resonant = u.resonant;
    this.reduced = u.reduced;
    this.fRFMHz = u.fRFMHz;
    this.fMHz = u.fMHz;
    this.trail.visible = u.trail;

    if (u.particle !== this.kind) {
      this.kind = u.particle;
      this.buildNucleus(u.particle);
    }

    this.setPath(u.path);
    const lastT = u.path.length ? (u.path[u.path.length - 1] as PathPoint).t : 1;
    this.duration = Math.max(0.5, lastT + (u.resonant ? 0.9 : 0));
    if (this.time > this.duration) this.time = 0;
    this.poseParticle();
  }

  private setPath(path: PathPoint[]): void {
    this.path = path;
    // The spiral's outermost half-turn is drawn on the dee radius in the 2D
    // stage; scaling by that measurement puts it exactly on the dees here too.
    let maxR = 0;
    for (const pt of path) {
      if ((pt.half ?? 0) < 0) continue;
      maxR = Math.max(maxR, Math.hypot(pt.x - this.cx, pt.y - this.cy));
    }
    this.scale = maxR > 0 ? maxR / DEE_R : 1;
    const needed = Math.max(path.length, 2) * 3;
    if (this.trailPositions.length !== needed) {
      this.trailPositions = new Float32Array(needed);
      this.trail.geometry.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3));
    }
    path.forEach((pt, i) => {
      this.trailPositions[i * 3] = (pt.x - this.cx) / this.scale;
      this.trailPositions[i * 3 + 1] = 0;
      this.trailPositions[i * 3 + 2] = (pt.y - this.cy) / this.scale;
    });
    (this.trail.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    this.trail.geometry.setDrawRange(0, 0);
    this.trail.geometry.computeBoundingSphere();
  }

  /** Places the ion on its path and lights the gap when it is crossing it. */
  private poseParticle(): void {
    if (!this.path.length) return;
    const t = this.reduced ? this.duration : this.time;
    const i = sampleAt(this.path, t);
    const a = this.path[i] as PathPoint;
    const b = this.path[Math.min(i + 1, this.path.length - 1)] as PathPoint;
    const span = b.t - a.t;
    const u = span > 0 ? Math.min(1, (t - a.t) / span) : 0;
    this.particle.position.set(
      (a.x + (b.x - a.x) * u - this.cx) / this.scale,
      0,
      (a.y + (b.y - a.y) * u - this.cy) / this.scale
    );
    this.trail.geometry.setDrawRange(0, i + 1);

    // The dees alternate at the applied frequency, whether or not the ion keeps step.
    const rfHalf = 0.36 * (this.fMHz / Math.max(this.fRFMHz, 1e-3));
    const towardsRight = Math.floor(t / Math.max(rfHalf, 1e-6)) % 2 === 1;
    this.leftMaterial.emissive.setHex(towardsRight ? 0x1d4ed8 : 0xb45309);
    this.leftMaterial.emissiveIntensity = 0.35;
    this.rightMaterial.emissive.setHex(towardsRight ? 0xb45309 : 0x1d4ed8);
    this.rightMaterial.emissiveIntensity = 0.35;

    this.gapMaterial.opacity = this.resonant && i < this.path.length - 2 ? 0.4 : 0.12;
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private animate(): void {
    if (this.disposed) return;
    const now = performance.now();
    const dt = this.last ? Math.min((now - this.last) / 1000, 0.05) : 0;
    this.last = now;
    if (!this.reduced) this.time = (this.time + dt) % this.duration;
    this.poseParticle();
    if (this.nucleons) this.nucleons.rotation.y += dt * 0.9;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.frameId = requestAnimationFrame(this.animate);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
    this.scene.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
        child.geometry.dispose();
        const material = child.material as THREE.Material | THREE.Material[];
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material.dispose();
      }
    });
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
