"use client";

import { useEffect, useRef, useState } from "react";
import { Bot } from "lucide-react";
import type { Material, Mesh, MeshStandardMaterial, Object3D, Sprite, WebGLRenderer } from "three";

/** Model Dyna (diekspor dari GLTFExporter). Struktur: Dyna > bot > body > head/lengan, orbit koin, cincin lantai. */
export const DYNA_MODEL_URL = "/models/dyna-robot-v2.glb";

type ThreeModule = typeof import("three");
type DynaMood = "idle" | "happy" | "star" | "wink";

type DynaRobot3DProps = {
  className?: string;
  /** Label aksesibilitas. Kosongkan ("") jika robot hanya dekorasi. */
  label?: string;
  /** "full" = robot + koin mengorbit + cincin lantai; "compact" = robot saja. */
  variant?: "full" | "compact";
  /** Dipanggil saat robot diketuk (atau Enter/Spasi saat fokus). */
  onTap?: () => void;
  /** Ubah nilainya untuk membuat Dyna bereaksi dari luar (mis. tombol pembungkus). */
  reactSignal?: number;
};

let templatePromise: Promise<{ THREE: ThreeModule; template: Object3D }> | null = null;

function loadTemplate() {
  if (!templatePromise) {
    templatePromise = (async () => {
      const [THREE, { GLTFLoader }] = await Promise.all([
        import("three"),
        import("three/addons/loaders/GLTFLoader.js"),
      ]);
      const gltf = await new GLTFLoader().loadAsync(DYNA_MODEL_URL);
      const template = gltf.scene.getObjectByName("Dyna");
      if (!template) throw new Error("Node 'Dyna' tidak ada di model.");
      upgradeMaterials(THREE, template);
      return { THREE, template };
    })();
    templatePromise.catch(() => {
      templatePromise = null;
    });
  }
  return templatePromise;
}

/** Bahan bawaan GLB tanpa clearcoat; ganti dengan bahan fisik yang lebih mengilap. */
function upgradeMaterials(THREE: ThreeModule, root: Object3D) {
  const upgraded = new Map<Material, Material>();
  const upgrade = (material: Material) => {
    const cached = upgraded.get(material);
    if (cached) return cached;
    const standard = material as MeshStandardMaterial;
    const isPlain = standard.isMeshStandardMaterial
      && !material.transparent
      && !standard.emissiveMap
      && standard.emissive.r + standard.emissive.g + standard.emissive.b < 0.01;
    if (!isPlain) {
      upgraded.set(material, material);
      return material;
    }
    const metallic = standard.metalness > 0.5;
    const physical = new THREE.MeshPhysicalMaterial({
      color: standard.color,
      map: standard.map,
      roughness: Math.min(standard.roughness, metallic ? 0.28 : 0.32),
      metalness: standard.metalness,
      clearcoat: metallic ? 0.6 : 1,
      clearcoatRoughness: 0.1,
      sheen: metallic ? 0 : 0.25,
      sheenColor: new THREE.Color(0x9ff7ff),
    });
    upgraded.set(material, physical);
    return physical;
  };
  root.traverse((child) => {
    const mesh = child as Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(upgrade) : upgrade(mesh.material);
  });
}

function radialTexture(THREE: ThreeModule, stops: [number, string][]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [offset, color] of stops) gradient.addColorStop(offset, color);
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function sparkleTexture(THREE: ThreeModule) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d");
  if (context) {
    const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "rgba(255,255,255,1)");
    glow.addColorStop(0.25, "rgba(255,236,170,.55)");
    glow.addColorStop(1, "rgba(255,200,61,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, 64, 64);
    context.fillStyle = "rgba(255,255,255,.95)";
    context.beginPath();
    for (let k = 0; k < 8; k += 1) {
      const angle = -Math.PI / 2 + (k * Math.PI) / 4;
      const radius = k % 2 ? 5 : 30;
      context.lineTo(32 + Math.cos(angle) * radius, 32 + Math.sin(angle) * radius);
    }
    context.closePath();
    context.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export default function DynaRobot3D({
  className = "",
  label = "Dyna, robot pendamping TaQue",
  variant = "full",
  onTap,
  reactSignal,
}: DynaRobot3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onTapRef = useRef(onTap);
  const reactRef = useRef<() => void>(() => {});
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const decorative = label.length === 0;

  useEffect(() => {
    onTapRef.current = onTap;
  }, [onTap]);

  useEffect(() => {
    if (reactSignal) reactRef.current();
  }, [reactSignal]);

  useEffect(() => {
    let disposed = false;
    let frameId = 0;
    let renderer: WebGLRenderer | undefined;
    const cleanups: (() => void)[] = [];
    const owned: { dispose: () => void }[] = [];

    async function initialize() {
      let THREE: ThreeModule;
      let template: Object3D;
      try {
        ({ THREE, template } = await loadTemplate());
      } catch (error) {
        console.error("[DynaRobot3D] Model Dyna gagal dimuat.", error);
        if (!disposed) setStatus("failed");
        return;
      }
      const canvas = canvasRef.current;
      const host = canvas?.parentElement;
      if (disposed || !canvas || !host) return;

      try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
      } catch (error) {
        console.error("[DynaRobot3D] WebGL tidak tersedia.", error);
        setStatus("failed");
        return;
      }
      const full = variant === "full";
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, full ? 2 : 1.5));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);

      /* Pantulan studio: panel putih, teal, dan oranye supaya cat robot terlihat mengilap. */
      const studio = new THREE.Scene();
      studio.background = new THREE.Color(0x2a1766);
      const panel = (color: number, w: number, h: number, x: number, y: number, z: number, rx = 0, ry = 0) => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
        mesh.position.set(x, y, z);
        mesh.rotation.set(rx, ry, 0);
        studio.add(mesh);
        return mesh;
      };
      const panels = [
        panel(0xffffff, 14, 6, 0, 9, 0, Math.PI / 2),
        panel(0x5fe3e6, 6, 10, -9, 1, 0, 0, Math.PI / 2),
        panel(0xffa53d, 5, 8, 9, 0, 2, 0, -Math.PI / 2),
        panel(0xffffff, 8, 4, 0, 3, 9, 0, Math.PI),
        panel(0x6b3fd4, 20, 20, 0, -8, 0, Math.PI / 2),
      ];
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTarget = pmrem.fromScene(studio, 0.04);
      scene.environment = envTarget.texture;
      owned.push(envTarget, pmrem);
      for (const mesh of panels) {
        mesh.geometry.dispose();
        (mesh.material as Material).dispose();
      }

      scene.add(new THREE.HemisphereLight(0xffffff, 0x3a2580, 1.4));
      const key = new THREE.DirectionalLight(0xffffff, 2.6);
      key.position.set(4, 6, 8);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x5fe3e6, 3.2);
      rim.position.set(-6, 3, -5);
      scene.add(rim);
      const warm = new THREE.PointLight(0xf59a2a, 2.6, 14, 0);
      warm.position.set(4, -1, 3);
      scene.add(warm);

      /* Salin model dari cache; bahan dan geometri dipakai bersama antar-instans. */
      const world = template.clone(true);
      scene.add(world);
      const bot = world.children[0];
      const body = bot?.children[0];
      if (!bot || !body) {
        setStatus("failed");
        return;
      }
      const head = body.children.find((child) => child.children.length > 10) ?? body.children[0];
      const [armLeft, armRight] = body.children
        .filter((child) => child.children.length === 4)
        .sort((a, b) => a.position.x - b.position.x);
      const elbowLeft = armLeft?.children[3];
      const elbowRight = armRight?.children[3];
      const orbit = world.children.find((child) => child !== bot && child.children.length === 3);
      const floorRings = world.children.filter((child) => (child as Mesh).isMesh) as Mesh[];
      const coins = (orbit?.children ?? []).map((group, index) => ({
        group,
        coin: group.children[0],
        angle: (index * Math.PI * 2) / 3,
      }));
      if (orbit) orbit.visible = full;
      for (const ring of floorRings) ring.visible = full;

      /* Layar wajah hidup: kedip, mengikuti kursor, dan ekspresi saat diketuk. */
      const faceCanvas = document.createElement("canvas");
      faceCanvas.width = 512;
      faceCanvas.height = 256;
      const face = faceCanvas.getContext("2d");
      const faceTexture = new THREE.CanvasTexture(faceCanvas);
      faceTexture.colorSpace = THREE.SRGBColorSpace;
      const visorMaterial = new THREE.MeshPhysicalMaterial({
        color: 0x05060f,
        emissive: 0xffffff,
        emissiveMap: faceTexture,
        emissiveIntensity: 1,
        roughness: 0.08,
        metalness: 0.2,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
      });
      owned.push(faceTexture, visorMaterial);
      head.traverse((child) => {
        const mesh = child as Mesh;
        if (!mesh.isMesh || Array.isArray(mesh.material)) return;
        const material = mesh.material as MeshStandardMaterial;
        if (material.emissiveMap && material.color.r < 0.05) mesh.material = visorMaterial;
      });

      let mood: DynaMood = "idle";
      let moodTime = 0;
      let blink = 0;
      let nextBlink = 2;
      let lookX = 0;
      let lookY = 0;
      function drawFace() {
        if (!face) return;
        const PI = Math.PI;
        face.fillStyle = "#070a22";
        face.fillRect(0, 0, 512, 256);
        const glow = face.createRadialGradient(256, 120, 10, 256, 120, 260);
        glow.addColorStop(0, "rgba(60,90,200,.35)");
        glow.addColorStop(1, "rgba(0,0,0,0)");
        face.fillStyle = glow;
        face.fillRect(0, 0, 512, 256);
        const offsetX = lookX * 26;
        const offsetY = lookY * 14;
        face.save();
        face.shadowColor = "#2ee6ff";
        face.shadowBlur = 22;
        face.fillStyle = "#8ff6ff";
        face.strokeStyle = "#8ff6ff";
        face.lineWidth = 17;
        face.lineCap = "round";
        [178, 334].forEach((centerX, index) => {
          const x = centerX + offsetX;
          const y = 118 + offsetY;
          if (mood === "happy") {
            face.beginPath();
            face.arc(x, y + 14, 30, PI * 1.12, PI * 1.88);
            face.stroke();
          } else if (mood === "wink" && index === 1) {
            face.beginPath();
            face.moveTo(x - 28, y);
            face.lineTo(x + 28, y);
            face.stroke();
          } else if (mood === "star") {
            face.beginPath();
            for (let k = 0; k < 10; k += 1) {
              const angle = -PI / 2 + (k * PI) / 5;
              const radius = k % 2 ? 15 : 38;
              face.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
            }
            face.closePath();
            face.fillStyle = "#ffd45c";
            face.shadowColor = "#ffb000";
            face.fill();
            face.fillStyle = "#8ff6ff";
            face.shadowColor = "#2ee6ff";
          } else {
            const height = Math.max(6, 62 * (1 - blink));
            face.beginPath();
            if (face.roundRect) face.roundRect(x - 22, y - height / 2, 44, height, 22);
            else face.rect(x - 22, y - height / 2, 44, height);
            face.fill();
            face.save();
            face.shadowBlur = 0;
            face.fillStyle = "rgba(255,255,255,.85)";
            face.beginPath();
            face.arc(x + 8, y - height / 4, Math.max(0.1, 6 * (1 - blink)), 0, PI * 2);
            face.fill();
            face.restore();
          }
        });
        face.shadowBlur = 14;
        face.lineWidth = 9;
        face.beginPath();
        if (mood === "happy" || mood === "star") face.arc(256 + offsetX * 0.6, 178 + offsetY, 26, PI * 0.15, PI * 0.85);
        else face.arc(256 + offsetX * 0.6, 170 + offsetY, 18, PI * 0.2, PI * 0.8);
        face.stroke();
        face.restore();
        face.fillStyle = "rgba(255,120,170,.45)";
        for (const x of [112, 400]) {
          face.beginPath();
          face.ellipse(x + offsetX * 0.5, 176 + offsetY, 30, 13, 0, 0, PI * 2);
          face.fill();
        }
        faceTexture.needsUpdate = true;
      }

      /* Efek tambahan: semburan pendorong, bayangan, halo, dan kilau. */
      const jetTexture = radialTexture(THREE, [[0, "rgba(140,250,255,1)"], [0.35, "rgba(46,230,255,.55)"], [1, "rgba(46,230,255,0)"]]);
      const jetMaterial = new THREE.SpriteMaterial({ map: jetTexture, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
      const jet = new THREE.Sprite(jetMaterial);
      jet.position.set(0, -1.85, 0);
      jet.scale.set(0.9, 1.3, 1);
      body.add(jet);
      owned.push(jetTexture, jetMaterial);

      let shadow: Mesh | undefined;
      let halo: Object3D | undefined;
      const sparkles: { sprite: Sprite; phase: number; speed: number; base: number }[] = [];
      if (full) {
        const shadowTexture = radialTexture(THREE, [[0, "rgba(5,0,20,.55)"], [1, "rgba(5,0,20,0)"]]);
        const shadowGeometry = new THREE.PlaneGeometry(2.6, 2.6);
        const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false });
        shadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = -2.45;
        world.add(shadow);
        owned.push(shadowTexture, shadowGeometry, shadowMaterial);

        const haloTexture = radialTexture(THREE, [[0, "rgba(95,227,230,.42)"], [0.45, "rgba(107,63,212,.22)"], [1, "rgba(107,63,212,0)"]]);
        const haloMaterial = new THREE.SpriteMaterial({ map: haloTexture, depthWrite: false, transparent: true });
        const haloSprite = new THREE.Sprite(haloMaterial);
        haloSprite.position.set(0, 0.2, -2.2);
        haloSprite.scale.set(6.4, 6.4, 1);
        haloSprite.renderOrder = -1;
        world.add(haloSprite);
        halo = haloSprite;
        owned.push(haloTexture, haloMaterial);

        const starTexture = sparkleTexture(THREE);
        owned.push(starTexture);
        for (let index = 0; index < 12; index += 1) {
          const material = new THREE.SpriteMaterial({ map: starTexture, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
          const sprite = new THREE.Sprite(material);
          const angle = (index / 12) * Math.PI * 2 + Math.random() * 0.4;
          const radius = 1.7 + Math.random() * 0.9;
          sprite.position.set(Math.cos(angle) * radius, -1.4 + Math.random() * 3.6, Math.sin(angle) * radius * 0.6 - 0.4);
          const base = 0.12 + Math.random() * 0.14;
          sprite.scale.setScalar(base);
          world.add(sprite);
          sparkles.push({ sprite, phase: Math.random() * Math.PI * 2, speed: 1.2 + Math.random() * 1.8, base });
          owned.push(material);
        }
      }

      /* Kamera menyesuaikan ukuran wadah supaya robot selalu muat. */
      const frame = full
        ? { width: 4.7, height: 5.1, centerY: -0.18 }
        : { width: 3, height: 4.5, centerY: 0.05 };
      function resize() {
        if (!renderer || !host) return;
        const { width, height } = host.getBoundingClientRect();
        if (!width || !height) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const distance = Math.max(frame.height / 2 / tan, frame.width / 2 / (tan * camera.aspect)) * 1.06;
        camera.position.set(0, frame.centerY + distance * 0.035, distance);
        camera.lookAt(0, frame.centerY, 0);
        camera.updateProjectionMatrix();
      }
      resize();
      const resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(host);
      cleanups.push(() => resizeObserver.disconnect());

      /* Interaksi: seret untuk memutar, ketuk untuk bereaksi. */
      let yaw = 0;
      let velocity = 0;
      let dragging = false;
      let lastX = 0;
      let startY = 0;
      let startTime = 0;
      let moved = 0;
      let idle = 9;
      let hop = 0;
      let spin = 0;
      let pointerX = 0;
      let pointerY = 0;
      const moods: DynaMood[] = ["happy", "star", "wink", "happy"];
      let moodIndex = 0;
      const react = () => {
        mood = moods[moodIndex % moods.length];
        moodIndex += 1;
        moodTime = 1.8;
        hop = 1;
        if (!reduceMotion) spin = Math.PI * 2;
      };
      reactRef.current = react;
      cleanups.push(() => {
        reactRef.current = () => {};
      });

      if (!decorative) {
        const onPointerDown = (event: PointerEvent) => {
          dragging = true;
          lastX = event.clientX;
          startY = event.clientY;
          startTime = performance.now();
          moved = 0;
          velocity = 0;
          idle = 0;
          try {
            canvas.setPointerCapture(event.pointerId);
          } catch {
            /* abaikan: sebagian peramban menolak capture pada sentuhan cepat */
          }
        };
        const onPointerMove = (event: PointerEvent) => {
          if (!dragging) return;
          const delta = event.clientX - lastX;
          lastX = event.clientX;
          yaw += delta * 0.011;
          velocity = delta * 0.011;
          moved += Math.abs(delta);
          idle = 0;
        };
        const onPointerUp = (event: PointerEvent) => {
          if (!dragging) return;
          dragging = false;
          if (moved < 6 && Math.abs(event.clientY - startY) < 8 && performance.now() - startTime < 450) {
            react();
            onTapRef.current?.();
          }
        };
        const onPointerCancel = () => {
          dragging = false;
        };
        const onKeyDown = (event: KeyboardEvent) => {
          if (event.key === "ArrowLeft") {
            yaw -= 0.35;
            idle = 0;
            event.preventDefault();
          } else if (event.key === "ArrowRight") {
            yaw += 0.35;
            idle = 0;
            event.preventDefault();
          } else if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            react();
            onTapRef.current?.();
          }
        };
        canvas.addEventListener("pointerdown", onPointerDown);
        canvas.addEventListener("pointermove", onPointerMove);
        canvas.addEventListener("pointerup", onPointerUp);
        canvas.addEventListener("pointercancel", onPointerCancel);
        canvas.addEventListener("keydown", onKeyDown);
        cleanups.push(() => {
          canvas.removeEventListener("pointerdown", onPointerDown);
          canvas.removeEventListener("pointermove", onPointerMove);
          canvas.removeEventListener("pointerup", onPointerUp);
          canvas.removeEventListener("pointercancel", onPointerCancel);
          canvas.removeEventListener("keydown", onKeyDown);
        });
      }
      const onWindowPointerMove = (event: PointerEvent) => {
        const rect = canvas.getBoundingClientRect();
        pointerX = Math.max(-1, Math.min(1, (event.clientX - (rect.left + rect.width / 2)) / (window.innerWidth * 0.4)));
        pointerY = Math.max(-1, Math.min(1, (event.clientY - (rect.top + rect.height * 0.3)) / (window.innerHeight * 0.5)));
      };
      window.addEventListener("pointermove", onWindowPointerMove, { passive: true });
      cleanups.push(() => window.removeEventListener("pointermove", onWindowPointerMove));

      let visible = true;
      const intersectionObserver = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
      });
      intersectionObserver.observe(host);
      cleanups.push(() => intersectionObserver.disconnect());

      const entranceDuration = reduceMotion ? 0 : 0.9;
      let elapsed = 0;
      let wave = 0;
      let last = performance.now();
      let faceTick = 0;

      function render(now: number) {
        frameId = window.requestAnimationFrame(render);
        if (disposed || !renderer || !visible || document.hidden) {
          last = now;
          return;
        }
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        elapsed += dt;

        if (!dragging) {
          yaw += velocity;
          velocity *= 0.93;
          idle += dt;
          if (idle > 2.2) {
            const home = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2;
            yaw += (home - yaw) * 0.04;
          }
        }
        if (spin > 0) {
          const step = Math.min(spin, dt * 9);
          spin -= step;
          yaw += step;
        }
        bot.rotation.y = yaw + (reduceMotion ? 0 : Math.sin(elapsed * 0.45) * 0.12);

        /* Masuk: muncul dari bawah dengan sedikit pantulan. */
        const entrance = entranceDuration ? Math.min(1, elapsed / entranceDuration) : 1;
        const overshoot = 1 + 2.2 * Math.pow(entrance - 1, 3) + 1.2 * Math.pow(entrance - 1, 2);
        bot.scale.setScalar(0.55 + 0.45 * overshoot);
        bot.position.y = (1 - entrance) * -0.8;

        if (moodTime > 0) {
          moodTime -= dt;
          if (moodTime <= 0) mood = "idle";
        }
        if (!reduceMotion) {
          nextBlink -= dt;
          if (nextBlink < 0) {
            blink = Math.min(1, blink + dt * 14);
            if (blink >= 1) nextBlink = 2.4 + Math.random() * 2.5;
          } else {
            blink = Math.max(0, blink - dt * 10);
          }
        }
        lookX += ((dragging ? 0 : pointerX) - lookX) * 0.12;
        lookY += ((dragging ? 0 : pointerY) - lookY) * 0.12;
        faceTick += 1;
        if (faceTick % 2 === 0 || moodTime > 0) drawFace();
        head.rotation.y = lookX * 0.35;
        head.rotation.x = lookY * 0.12;

        if (!reduceMotion) {
          hop = Math.max(0, hop - dt * 1.6);
          const bob = Math.sin(elapsed * 1.7) * 0.09 + Math.sin(hop * Math.PI) * 0.55;
          body.position.y = bob;
          head.rotation.z = Math.sin(elapsed * 1.1) * 0.05;
          const waving = elapsed % 6 < 2.6 ? 1 : 0;
          wave += (waving - wave) * 0.06;
          armRight?.rotation.set(-wave * 0.25, 0, 0.25 + wave * 2.35);
          elbowRight?.rotation.set(0, 0, 0.2 + wave * (0.55 + Math.sin(elapsed * 9) * 0.38));
          armLeft?.rotation.set(-0.5, 0, -0.28 + Math.sin(elapsed * 1.7) * 0.04);
          elbowLeft?.rotation.set(-0.9, 0, 0);
          jetMaterial.opacity = 0.75 + Math.sin(elapsed * 22) * 0.2;
          jet.scale.set(0.85 + Math.sin(elapsed * 18) * 0.06, 1.25 + Math.sin(elapsed * 15) * 0.12, 1);
          if (shadow) shadow.scale.setScalar(1 - bob * 0.35);
          if (floorRings[0]) floorRings[0].scale.setScalar(1 + Math.sin(elapsed * 2) * 0.04);
          if (floorRings[1]) floorRings[1].rotation.z = elapsed * 0.25;
          if (halo) halo.scale.setScalar(6.2 + Math.sin(elapsed * 1.3) * 0.35);
          for (const { group, coin, angle } of coins) {
            const a = angle + elapsed * 0.6;
            group.position.set(Math.cos(a) * 1.95, Math.sin(a * 2) * 0.18 - 0.2, Math.sin(a) * 1.95);
            coin.rotation.set(Math.PI / 2, 0, elapsed * 2.4 + angle);
          }
          for (const sparkle of sparkles) {
            const twinkle = Math.max(0, Math.sin(elapsed * sparkle.speed + sparkle.phase));
            sparkle.sprite.material.opacity = twinkle * 0.9;
            sparkle.sprite.scale.setScalar(sparkle.base * (0.6 + twinkle * 0.8) + (moodTime > 0 ? 0.08 : 0));
          }
        } else {
          armRight?.rotation.set(0, 0, 1.9);
          elbowRight?.rotation.set(0, 0, 0.5);
          armLeft?.rotation.set(-0.5, 0, -0.28);
          elbowLeft?.rotation.set(-0.9, 0, 0);
          for (const { group, coin, angle } of coins) {
            const a = angle + 0.6;
            group.position.set(Math.cos(a) * 1.95, -0.2, Math.sin(a) * 1.95);
            coin.rotation.set(Math.PI / 2, 0, angle);
          }
          for (const sparkle of sparkles) sparkle.sprite.material.opacity = 0.5;
        }
        renderer.render(scene, camera);
      }

      drawFace();
      setStatus("ready");
      frameId = window.requestAnimationFrame(render);
    }

    void initialize();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      for (const cleanup of cleanups) cleanup();
      for (const item of owned) item.dispose();
      renderer?.dispose();
    };
  }, [decorative, variant]);

  return (
    <div className={`dyna-robot-scene ${status === "ready" ? "is-ready" : ""} ${className}`}>
      <canvas
        ref={canvasRef}
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : `${label}. Seret atau pakai panah kiri/kanan untuk memutar, tekan Enter untuk menyapa.`}
        aria-keyshortcuts={decorative ? undefined : "ArrowLeft ArrowRight Enter"}
        aria-hidden={decorative || undefined}
        tabIndex={decorative ? undefined : 0}
      />
      {status === "failed" && <span className="dyna-robot-fallback" aria-hidden="true"><Bot size={30} /></span>}
    </div>
  );
}

