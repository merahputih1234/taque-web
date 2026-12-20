"use client";

import { useEffect, useRef, useState } from "react";
import { Bot } from "lucide-react";
import type { Group, Mesh, Object3D, WebGLRenderer } from "three";

type DynaRobot3DProps = {
  className?: string;
  label?: string;
};

function disposeObject(object: Object3D) {
  object.traverse((child) => {
    if (!("isMesh" in child) || !child.isMesh) return;
    const mesh = child as Mesh;
    mesh.geometry.dispose();
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      material.dispose();
    }
  });
}

export default function DynaRobot3D({
  className = "",
  label = "Dyna, robot pendamping TaQue",
}: DynaRobot3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const decorative = label.length === 0;

  useEffect(() => {
    let disposed = false;
    let frameId = 0;
    let renderer: WebGLRenderer | undefined;
    let resizeObserver: ResizeObserver | undefined;
    let dyna: Group | undefined;
    let leftArm: Object3D | undefined;
    let rightArm: Object3D | undefined;
    let leftLeg: Object3D | undefined;
    let rightLeg: Object3D | undefined;
    let baseY = 0;
    let baseLeftArmZ = 0;
    let baseRightArmZ = 0;
    let baseLeftLegX = 0;
    let baseRightLegX = 0;
    let sizeY = 4;
    let userYaw = 0;
    let lastX = 0;
    let dragging = false;
    let visible = true;
    let intersectionObserver: IntersectionObserver | undefined;

    async function initialize() {
      try {
        const [THREE, { GLTFLoader }] = await Promise.all([
          import("three"),
          import("three/addons/loaders/GLTFLoader.js"),
        ]);
        if (disposed || !canvasRef.current) return;

        const canvas = canvasRef.current;
        const host = canvas.parentElement;
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        renderer = new THREE.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: true,
          powerPreference: "low-power",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.1;

        scene.add(new THREE.HemisphereLight(0xffffff, 0x564778, 2));
        const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
        keyLight.position.set(3, 5, 6);
        scene.add(keyLight);
        const rimLight = new THREE.DirectionalLight(0x33d1c6, 1.3);
        rimLight.position.set(-4, 2, -4);
        scene.add(rimLight);

        const groundRing = new THREE.Mesh(
          new THREE.TorusGeometry(1.05, 0.025, 8, 48),
          new THREE.MeshBasicMaterial({ color: 0x43c9c4, transparent: true, opacity: 0.72 }),
        );
        groundRing.rotation.x = Math.PI / 2;
        groundRing.position.y = 0.03;
        scene.add(groundRing);

        const loader = new GLTFLoader();
        loader.load(
          "/models/dyna-robot.glb",
          (gltf) => {
            if (disposed) {
              disposeObject(gltf.scene);
              return;
            }

            const model = gltf.scene.getObjectByName("Dyna");
            if (!model) {
              setFailed(true);
              return;
            }

            dyna = model as Group;
            scene.add(dyna);
            const bounds = new THREE.Box3().setFromObject(dyna);
            const center = bounds.getCenter(new THREE.Vector3());
            const size = bounds.getSize(new THREE.Vector3());
            sizeY = size.y;
            dyna.position.x -= center.x;
            dyna.position.y -= bounds.min.y;
            baseY = dyna.position.y;

            const assembly = dyna.children.find((child) => child.children.length > 10);
            const joints = assembly?.children.filter((child) => child.children.length >= 4) ?? [];
            const arms = joints.filter((child) => child.position.y > 0.25);
            const legs = joints.filter((child) => child.position.y < -0.25);
            leftArm = arms.find((child) => child.position.x < 0);
            rightArm = arms.find((child) => child.position.x > 0);
            leftLeg = legs.find((child) => child.position.x < 0);
            rightLeg = legs.find((child) => child.position.x > 0);
            baseLeftArmZ = leftArm?.rotation.z ?? 0;
            baseRightArmZ = rightArm?.rotation.z ?? 0;
            baseLeftLegX = leftLeg?.rotation.x ?? 0;
            baseRightLegX = rightLeg?.rotation.x ?? 0;
            resize();
          },
          undefined,
          () => {
            if (!disposed) setFailed(true);
          },
        );

        function resize() {
          if (!renderer || !host) return;
          const { width, height } = host.getBoundingClientRect();
          if (!width || !height) return;
          renderer.setSize(width, height, false);
          camera.aspect = width / height;
          const visibleSize = Math.max(sizeY, sizeY / camera.aspect);
          const distance = visibleSize / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.28;
          camera.position.set(0, sizeY * 0.51, distance);
          camera.lookAt(0, sizeY * 0.5, 0);
          camera.updateProjectionMatrix();
        }

        const onPointerDown = (event: PointerEvent) => {
          dragging = true;
          lastX = event.clientX;
          canvas.setPointerCapture(event.pointerId);
        };
        const onPointerMove = (event: PointerEvent) => {
          if (!dragging) return;
          userYaw += (event.clientX - lastX) * 0.012;
          lastX = event.clientX;
        };
        const onPointerEnd = () => { dragging = false; };
        const onKeyDown = (event: KeyboardEvent) => {
          if (event.key === "ArrowLeft") userYaw -= 0.25;
          if (event.key === "ArrowRight") userYaw += 0.25;
        };

        if (!decorative) {
          canvas.addEventListener("pointerdown", onPointerDown);
          canvas.addEventListener("pointermove", onPointerMove);
          canvas.addEventListener("pointerup", onPointerEnd);
          canvas.addEventListener("pointercancel", onPointerEnd);
          canvas.addEventListener("keydown", onKeyDown);
        }
        resizeObserver = new ResizeObserver(resize);
        if (host) resizeObserver.observe(host);
        intersectionObserver = new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
        });
        if (host) intersectionObserver.observe(host);

        let start = 0;
        function render(now: number) {
          frameId = window.requestAnimationFrame(render);
          if (disposed || !renderer || !visible || document.hidden) return;
          if (!start) start = now;
          const time = (now - start) / 1000;
          if (dyna && !reduceMotion) {
            const greeting = Math.max(0, Math.sin(((time + 1.2) % 8) * Math.PI / 2.4));
            dyna.position.y = baseY + Math.sin(time * 2.1) * 0.055;
            dyna.rotation.y = userYaw + Math.sin(time * 0.55) * 0.11;
            dyna.rotation.z = Math.sin(time * 0.8) * 0.025;
            if (leftArm) leftArm.rotation.z = baseLeftArmZ + Math.sin(time * 1.05 + 1.4) * 0.16;
            if (rightArm) rightArm.rotation.z = baseRightArmZ + Math.sin(time * 1.25) * 0.14 + greeting * 0.42;
            if (leftLeg) leftLeg.rotation.x = baseLeftLegX + Math.sin(time * 2.5) * 0.045;
            if (rightLeg) rightLeg.rotation.x = baseRightLegX + Math.sin(time * 2.5 + Math.PI) * 0.045;
            groundRing.material.opacity = 0.56 + Math.sin(time * 2) * 0.14;
          } else if (dyna) {
            dyna.rotation.y = userYaw;
          }
          renderer.render(scene, camera);
        }
        frameId = window.requestAnimationFrame(render);

        return () => {
          if (!decorative) {
            canvas.removeEventListener("pointerdown", onPointerDown);
            canvas.removeEventListener("pointermove", onPointerMove);
            canvas.removeEventListener("pointerup", onPointerEnd);
            canvas.removeEventListener("pointercancel", onPointerEnd);
            canvas.removeEventListener("keydown", onKeyDown);
          }
        };
      } catch {
        if (!disposed) setFailed(true);
      }
    }

    let removeCanvasListeners: (() => void) | undefined;
    void initialize().then((cleanup) => { removeCanvasListeners = cleanup; });

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      removeCanvasListeners?.();
      if (dyna) disposeObject(dyna);
      renderer?.dispose();
    };
  }, [decorative]);

  return (
    <div className={`dyna-robot-scene ${className}`}>
      <canvas
        ref={canvasRef}
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : `${label}. Gunakan tombol panah kiri/kanan atau seret untuk memutar.`}
        aria-keyshortcuts={decorative ? undefined : "ArrowLeft ArrowRight"}
        aria-hidden={decorative || undefined}
        tabIndex={decorative ? undefined : 0}
      />
      {failed && <span className="dyna-robot-fallback" aria-hidden="true"><Bot size={30} /></span>}
    </div>
  );
}
