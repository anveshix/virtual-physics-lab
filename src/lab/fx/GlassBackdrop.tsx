import { useEffect, useRef } from "react";
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  DirectionalLight,
  EquirectangularReflectionMapping,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PerspectiveCamera,
  PMREMGenerator,
  PointLight,
  Points,
  PointsMaterial,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TetrahedronGeometry,
  TorusGeometry,
  WebGLRenderer,
} from "three";
import { motionAllowed } from "./motion";

/**
 * A three.js glassmorphism backdrop for the Home page: real refractive glass
 * solids (an atom's core, orbiting electrons, drifting prisms and lenses)
 * floating in an aurora-lit void — no generic blue, just violet / mint / rose
 * light refracted through the glass. It is a backdrop for reading, so it stays
 * dim and never grabs the student's attention from the text on top of it.
 *
 * Performance discipline mirrors the ogl AuroraBackdrop it replaces:
 *  · rendered at a capped pixel ratio and paused while the tab is hidden,
 *    while the page scrolls, or when motion is off (one still frame, then stop);
 *  · a slow device steps down (lower resolution, then a frozen still);
 *  · everything is disposed on unmount, including the WebGL context.
 * Without WebGL the host's CSS gradient is the backdrop.
 */

const VIOLET = "#b69cff";
const MINT = "#5ef0c8";
const ROSE = "#ff9ed6";
const GOLD = "#ffd27a";

function glassMaterial(color: string, tint: string): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    color: new Color(color),
    metalness: 0,
    roughness: 0.05,
    transmission: 1,
    thickness: 1.6,
    ior: 1.46,
    clearcoat: 0.7,
    clearcoatRoughness: 0.18,
    iridescence: 0.55,
    iridescenceIOR: 1.32,
    attenuationColor: new Color(tint),
    attenuationDistance: 2.2,
    envMapIntensity: 1.7,
    specularIntensity: 1,
  });
}

/** Vertical aurora gradient used for both the sky and the reflections. */
function auroraCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const g = c.getContext("2d");
  if (!g) return c;
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, "#4a2a86"); // zenith — luminous violet
  grd.addColorStop(0.38, "#241652");
  grd.addColorStop(0.68, "#101a3a");
  grd.addColorStop(1, "#070d1e"); // nadir — near-black indigo
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 256);
  const bloom = (x: number, y: number, r: number, col: string) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, "transparent");
    g.fillStyle = rg;
    g.fillRect(0, 0, 64, 256);
  };
  // Wide, soft colour washes give the glass something vivid to refract.
  bloom(16, 40, 90, "rgba(150,120,255,0.7)");
  bloom(48, 120, 80, "rgba(94,240,200,0.5)");
  bloom(32, 200, 80, "rgba(255,140,210,0.5)");
  bloom(8, 150, 60, "rgba(120,180,255,0.32)");
  // A sprinkle of stars.
  g.fillStyle = "rgba(255,255,255,0.9)";
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 64;
    const y = Math.random() * 256;
    const s = Math.random() * 1.1 + 0.2;
    g.globalAlpha = 0.3 + Math.random() * 0.6;
    g.fillRect(x, y, s, s);
  }
  g.globalAlpha = 1;
  return c;
}

interface Floater {
  mesh: Mesh;
  baseY: number;
  spin: [number, number, number];
  bobAmp: number;
  bobSpeed: number;
  phase: number;
}

type AnyGeo =
  | TorusGeometry
  | IcosahedronGeometry
  | OctahedronGeometry
  | TetrahedronGeometry
  | ConeGeometry
  | SphereGeometry;

export default function GlassBackdrop() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    // jsdom has no WebGL at all — bail before touching getContext so we stay
    // silent in tests (the same guard the ogl AuroraBackdrop uses).
    if (typeof window === "undefined" || typeof WebGLRenderingContext === "undefined")
      return;
    const test = document.createElement("canvas");
    if (!test.getContext("webgl2") && !test.getContext("webgl")) return;

    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }
    const gl = renderer.getContext();
    if (!gl) {
      renderer.dispose();
      return;
    }
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    const canvas = renderer.domElement;
    canvas.className = "aurora-canvas";
    canvas.setAttribute("aria-hidden", "true");
    el.appendChild(canvas);

    const scene = new Scene();

    // Sky + reflections -------------------------------------------------------
    const skyTex = new CanvasTexture(auroraCanvas());
    skyTex.colorSpace = SRGBColorSpace;
    skyTex.mapping = EquirectangularReflectionMapping;
    scene.background = skyTex;

    const pmrem = new PMREMGenerator(renderer);
    const envRT = pmrem.fromEquirectangular(skyTex);
    scene.environment = envRT.texture;

    const camera = new PerspectiveCamera(52, 1, 0.1, 200);
    camera.position.set(0, 0, 9.2);

    // Lights ------------------------------------------------------------------
    scene.add(new AmbientLight(0x6a6a96, 1.25));
    const key = new DirectionalLight(0xfff0d8, 2.1);
    key.position.set(5, 8, 6);
    scene.add(key);
    const violetLight = new PointLight(0x9d8cff, 60, 0, 2);
    violetLight.position.set(-6, 2, 4);
    scene.add(violetLight);
    const mintLight = new PointLight(0x5ef0c8, 36, 0, 2);
    mintLight.position.set(6, -2, 3);
    scene.add(mintLight);

    // The atom ----------------------------------------------------------------
    const atom = new Group();
    scene.add(atom);

    const nucleus = new Mesh(
      new IcosahedronGeometry(1.15, 0),
      glassMaterial("#e7e0ff", VIOLET),
    );
    atom.add(nucleus);

    const orbitDefs: { tilt: [number, number, number]; color: string; dir: number }[] = [
      { tilt: [Math.PI / 2.4, 0, 0], color: MINT, dir: 1 },
      { tilt: [0, Math.PI / 3, 0.5], color: ROSE, dir: -1 },
      { tilt: [Math.PI / 5, Math.PI / 6, 0], color: VIOLET, dir: 1 },
    ];
    const electrons: { mesh: Mesh; radius: number; speed: number; angle: number; dir: number }[] = [];
    for (const o of orbitDefs) {
      const ring = new Mesh(
        new TorusGeometry(2.6, 0.035, 12, 160),
        glassMaterial("#dfe9ff", o.color),
      );
      ring.rotation.set(o.tilt[0], o.tilt[1], o.tilt[2]);
      atom.add(ring);
      const e = new Mesh(
        new SphereGeometry(0.2, 24, 24),
        new MeshStandardMaterial({
          color: 0x05060a,
          emissive: new Color(o.color),
          emissiveIntensity: 4.2,
          roughness: 0.4,
        }),
      );
      // A soft additive halo so the electron reads as a glowing charge.
      const halo = new Mesh(
        new SphereGeometry(0.42, 20, 20),
        new MeshBasicMaterial({
          color: new Color(o.color),
          transparent: true,
          opacity: 0.28,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      );
      e.add(halo);
      atom.add(e);
      electrons.push({
        mesh: e,
        radius: 2.6,
        speed: 0.9 + Math.random() * 0.5,
        angle: Math.random() * Math.PI * 2,
        dir: o.dir,
      });
    }

    // Drifting glass solids (lenses, prisms, crystals) -------------------------
    const floaters: Floater[] = [];
    const addFloater = (
      geo: AnyGeo,
      color: string,
      tint: string,
      pos: [number, number, number],
      scale: number,
    ) => {
      const m = new Mesh(geo, glassMaterial(color, tint));
      m.position.set(pos[0], pos[1], pos[2]);
      m.scale.setScalar(scale);
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      scene.add(m);
      floaters.push({
        mesh: m,
        baseY: pos[1],
        spin: [
          (Math.random() - 0.5) * 0.18,
          (Math.random() - 0.5) * 0.22,
          (Math.random() - 0.5) * 0.14,
        ],
        bobAmp: 0.25 + Math.random() * 0.4,
        bobSpeed: 0.3 + Math.random() * 0.4,
        phase: Math.random() * Math.PI * 2,
      });
    };
    addFloater(new IcosahedronGeometry(1, 0), "#e7e0ff", VIOLET, [-5.2, 1.6, -2], 1.15);
    addFloater(new OctahedronGeometry(1, 0), "#d6fff0", MINT, [5.4, -1.8, -1.5], 1.05);
    addFloater(new ConeGeometry(0.9, 1.8, 6), "#ffe6f4", ROSE, [4.6, 2.2, -3], 1.2);
    addFloater(new TetrahedronGeometry(1.1, 0), "#fff0d6", GOLD, [-4.8, -2.2, -2.5], 1.0);
    addFloater(new SphereGeometry(1, 32, 32), "#ece6ff", VIOLET, [0.4, -2.7, -4], 0.8);
    addFloater(new OctahedronGeometry(1, 0), "#d6fff0", MINT, [-1.4, 2.8, -3.5], 0.8);
    addFloater(new IcosahedronGeometry(0.7, 0), "#e7e0ff", ROSE, [3.0, 1.4, -4.5], 0.8);
    addFloater(new TetrahedronGeometry(0.8, 0), "#fff0d6", VIOLET, [-3.0, -0.6, -4], 0.7);
    // A large central lens, catching the aurora — the hero's quiet focus.
    const lens = new Mesh(
      new SphereGeometry(2.1, 48, 48),
      glassMaterial("#f2eeff", VIOLET),
    );
    lens.position.set(0, 0, -6);
    lens.scale.set(1, 1.35, 0.5);
    scene.add(lens);
    floaters.push({
      mesh: lens,
      baseY: 0,
      spin: [0.05, 0.08, 0],
      bobAmp: 0.0,
      bobSpeed: 0,
      phase: 0,
    });

    // Faint dust + a brighter starfield --------------------------------------
    const dustCount = 320;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 26;
      dustPos[i * 3 + 1] = (Math.random() - 0.5) * 16;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 12 - 2;
    }
    const dustGeo = new BufferGeometry();
    dustGeo.setAttribute("position", new BufferAttribute(dustPos, 3));
    const dust = new Points(
      dustGeo,
      new PointsMaterial({
        color: 0xbfd0ff,
        size: 0.04,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
    );
    scene.add(dust);

    const starCount = 220;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 18 + Math.random() * 22;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      starPos[i * 3 + 1] = r * Math.cos(ph);
      starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th) - 6;
    }
    const starGeo = new BufferGeometry();
    starGeo.setAttribute("position", new BufferAttribute(starPos, 3));
    const stars = new Points(
      starGeo,
      new PointsMaterial({
        color: 0xffffff,
        size: 0.12,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    scene.add(stars);

    // --- sizing & loop -------------------------------------------------------
    let pr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      renderer.setPixelRatio(pr);
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();

    const target = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      target.x = (e.clientX / window.innerWidth) * 2 - 1;
      target.y = (e.clientY / window.innerHeight) * 2 - 1;
    };

    let raf = 0;
    let last = 0;
    let prevTick = 0;
    let slowMs = 0;
    let budget: "full" | "low" | "still" = "full";
    let holdUntil = 0;
    let t = 0;

    const frame = (now: number) => {
      raf = 0;
      const gap = prevTick ? now - prevTick : 16;
      prevTick = now;
      if (budget !== "still") {
        slowMs = gap > 42 ? slowMs + gap : Math.max(0, slowMs - gap * 2);
        if (slowMs > 1200) {
          slowMs = 0;
          if (budget === "full") {
            budget = "low";
            pr = 1;
            resize();
          } else {
            budget = "still";
          }
        }
      }
      const animate =
        motionAllowed() && !document.hidden && budget !== "still" && now >= holdUntil;
      if (animate) {
        const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
        last = now;
        t += dt;

        atom.rotation.y += dt * 0.18;
        atom.rotation.x = Math.sin(t * 0.12) * 0.18;
        nucleus.rotation.y += dt * 0.4;
        for (const e of electrons) {
          e.angle += e.dir * e.speed * dt;
          e.mesh.position.set(
            Math.cos(e.angle) * e.radius,
            Math.sin(e.angle) * e.radius,
            0,
          );
        }
        for (const f of floaters) {
          f.mesh.rotation.x += f.spin[0] * dt;
          f.mesh.rotation.y += f.spin[1] * dt;
          f.mesh.rotation.z += f.spin[2] * dt;
          f.mesh.position.y = f.baseY + Math.sin(t * f.bobSpeed + f.phase) * f.bobAmp;
        }
        dust.rotation.y += dt * 0.02;
        stars.rotation.y += dt * 0.01;

        cur.x += (target.x - cur.x) * 0.05;
        cur.y += (target.y - cur.y) * 0.05;
        const orbit = t * 0.04;
        camera.position.x = Math.sin(orbit) * 0.6 + cur.x * 1.1;
        camera.position.y = -cur.y * 0.7;
        camera.position.z = 9.2 + Math.cos(orbit) * 0.6;
        camera.lookAt(0, 0, 0);
      }
      renderer.render(scene, camera);
      if (animate) raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (raf) return;
      last = 0;
      prevTick = 0;
      raf = requestAnimationFrame(frame);
    };
    start();

    const onScroll = () => {
      holdUntil = performance.now() + 220;
    };

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) start();
    });
    const mo = new MutationObserver(() => start());
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-motion"],
    });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      mo.disconnect();
      scene.traverse((obj) => {
        const m = obj as Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material;
        if (mat) (Array.isArray(mat) ? mat : [mat]).forEach((x) => x.dispose());
      });
      skyTex.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    };
  }, []);

  return <div ref={host} className="aurora" aria-hidden="true" />;
}
