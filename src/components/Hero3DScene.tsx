import React, { useEffect, useRef } from 'react';
import type { Device } from '../shared/types';

interface Hero3DSceneProps {
  devices: Device[];
  selectedDeviceId: number;
  onSelectDevice?: (deviceId: number) => void;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function rotatePoint(p: Vec3, yaw: number, pitch: number): Vec3 {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const x1 = p.x * cosY - p.z * sinY;
  const z1 = p.x * sinY + p.z * cosY;

  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const y2 = p.y * cosP - z1 * sinP;
  const z2 = p.y * sinP + z1 * cosP;

  return { x: x1, y: y2, z: z2 };
}

function projectPoint(p: Vec3, width: number, height: number, fov = 420) {
  const dist = fov / (fov + p.z + 240);
  return {
    sx: width / 2 + p.x * dist,
    sy: height / 2 + p.y * dist,
    scale: dist,
    z: p.z,
  };
}

const CUBE_VERTICES: Vec3[] = [
  { x: -64, y: -64, z: -64 },
  { x: 64, y: -64, z: -64 },
  { x: 64, y: 64, z: -64 },
  { x: -64, y: 64, z: -64 },
  { x: -64, y: -64, z: 64 },
  { x: 64, y: -64, z: 64 },
  { x: 64, y: 64, z: 64 },
  { x: -64, y: 64, z: 64 },
];

const CUBE_EDGES: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 0],
  [4, 5],
  [5, 6],
  [6, 7],
  [7, 4],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
];

export const Hero3DScene: React.FC<Hero3DSceneProps> = ({
  devices,
  selectedDeviceId,
  onSelectDevice,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const devicesRef = useRef<Device[]>(devices);
  const selectedIdRef = useRef<number>(selectedDeviceId);
  const hitTargetsRef = useRef<Array<{ id: number; x: number; y: number; r: number }>>([]);
  const onSelectRef = useRef(onSelectDevice);

  useEffect(() => {
    devicesRef.current = devices;
  }, [devices]);

  useEffect(() => {
    selectedIdRef.current = selectedDeviceId;
  }, [selectedDeviceId]);

  useEffect(() => {
    onSelectRef.current = onSelectDevice;
  }, [onSelectDevice]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let yaw = 0.4;
    let pitch = 0.28;
    let targetYaw = 0.4;
    let targetPitch = 0.28;
    let isPointerActive = false;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      canvas.height = Math.max(280, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      isPointerActive = true;
      targetYaw = nx * 1.4;
      targetPitch = -ny * 0.9;
    };

    const onPointerLeave = () => {
      isPointerActive = false;
    };

    const onClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      for (const hit of hitTargetsRef.current) {
        const dx = mx - hit.x;
        const dy = my - hit.y;
        if (dx * dx + dy * dy <= (hit.r + 12) * (hit.r + 12)) {
          onSelectRef.current?.(hit.id);
          break;
        }
      }
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('click', onClick);

    let tick = 0;

    const render = () => {
      tick += 0.012;
      if (!isPointerActive) {
        targetYaw = Math.sin(tick * 0.4) * 0.65 + tick * 0.35;
        targetPitch = 0.25 + Math.cos(tick * 0.5) * 0.14;
      }

      yaw += (targetYaw - yaw) * 0.06;
      pitch += (targetPitch - pitch) * 0.06;

      const width = canvas.clientWidth || 440;
      const height = canvas.clientHeight || 340;
      ctx.clearRect(0, 0, width, height);

      const radial = ctx.createRadialGradient(
        width / 2,
        height / 2,
        16,
        width / 2,
        height / 2,
        width * 0.48,
      );
      radial.addColorStop(0, 'rgba(34, 211, 238, 0.24)');
      radial.addColorStop(0.55, 'rgba(59, 130, 246, 0.09)');
      radial.addColorStop(1, 'rgba(2, 6, 23, 0)');
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, width, height);

      // Orbiting ring
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const rp = rotatePoint({ x: Math.cos(a) * 145, y: 0, z: Math.sin(a) * 145 }, yaw, pitch);
        const pp = projectPoint(rp, width, height);
        if (i === 0) ctx.moveTo(pp.sx, pp.sy);
        else ctx.lineTo(pp.sx, pp.sy);
      }
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Central 3D Cold-Chain Core Cube
      const projectedCube = CUBE_VERTICES.map((v) =>
        projectPoint(rotatePoint(v, yaw, pitch), width, height),
      );

      for (const [a, b] of CUBE_EDGES) {
        const p1 = projectedCube[a];
        const p2 = projectedCube[b];
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.58)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      const coreProj = projectPoint(rotatePoint({ x: 0, y: 0, z: 0 }, yaw, pitch), width, height);
      ctx.beginPath();
      ctx.arc(coreProj.sx, coreProj.sy, 18 * coreProj.scale, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
      ctx.fill();
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const activeDevices = devicesRef.current.slice(0, 6);
      const nodes = activeDevices.map((dev, index) => {
        const angle = (index / Math.max(1, activeDevices.length)) * Math.PI * 2 + tick * 0.45;
        const pos: Vec3 = {
          x: Math.cos(angle) * 145,
          y: Math.sin(angle * 2 + index) * 38,
          z: Math.sin(angle) * 145,
        };
        const rot = rotatePoint(pos, yaw, pitch);
        const proj = projectPoint(rot, width, height);
        return { dev, proj };
      });

      nodes.sort((a, b) => b.proj.z - a.proj.z);
      const nextHits: Array<{ id: number; x: number; y: number; r: number }> = [];

      for (const { dev, proj } of nodes) {
        const isAlert = dev.isAlarmed || dev.status !== 'active';
        const isSelected = dev.id === selectedIdRef.current;
        const color = isAlert ? '#fb7185' : '#22d3ee';

        ctx.beginPath();
        ctx.moveTo(coreProj.sx, coreProj.sy);
        ctx.lineTo(proj.sx, proj.sy);
        ctx.strokeStyle = isSelected
          ? 'rgba(103, 232, 249, 0.7)'
          : isAlert
            ? 'rgba(251, 113, 133, 0.35)'
            : 'rgba(34, 211, 238, 0.24)';
        ctx.lineWidth = isSelected ? 2 : 1;
        ctx.stroke();

        const r = Math.max(7, (isSelected ? 12 : 10) * proj.scale);
        if (isSelected) {
          ctx.beginPath();
          ctx.arc(proj.sx, proj.sy, r + 5 + Math.sin(tick * 5) * 2, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(34, 211, 238, 0.75)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(proj.sx, proj.sy, r, 0, Math.PI * 2);
        ctx.fillStyle = isAlert ? 'rgba(244, 63, 94, 0.9)' : 'rgba(6, 182, 212, 0.9)';
        ctx.fill();
        ctx.strokeStyle = isSelected ? '#fde047' : '#f8fafc';
        ctx.lineWidth = isSelected ? 2 : 1.2;
        ctx.stroke();

        ctx.font = '600 11px Inter, system-ui, sans-serif';
        const label = `${dev.temperature.toFixed(1)}°C`;
        ctx.fillStyle = color;
        ctx.fillText(label, proj.sx + r + 5, proj.sy + 4);

        nextHits.push({ id: dev.id, x: proj.sx, y: proj.sy, r });
      }

      hitTargetsRef.current = nextHits;
      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('click', onClick);
    };
  }, []);

  const activeDevice = devices.find((d) => d.id === selectedDeviceId) ?? devices[0];

  return (
    <div className="preserve-dark relative h-[320px] w-full overflow-hidden rounded-2xl border border-cyan-500/25 bg-slate-950/85 shadow-2xl shadow-cyan-500/10 sm:h-[360px]">
      <canvas ref={canvasRef} className="h-full w-full cursor-pointer" />
      <div className="pointer-events-none absolute top-3 left-3 rounded-lg border border-white/10 bg-slate-950/75 px-2.5 py-1 text-[11px] font-medium text-cyan-300 backdrop-blur-md">
        3D Digital Twin • Orbit or click any node to control
      </div>
      {activeDevice && (
        <div className="pointer-events-none absolute right-3 bottom-3 left-3 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/80 px-3 py-2 text-[11px] text-slate-200 backdrop-blur-md">
          <span className="truncate font-semibold text-white">{activeDevice.name}</span>
          <span className="shrink-0 font-mono text-cyan-300">
            {activeDevice.temperature.toFixed(1)}°C • {activeDevice.status.toUpperCase()} •{' '}
            {activeDevice.doorOpen ? 'DOOR OPEN' : 'SEALED'}
          </span>
        </div>
      )}
    </div>
  );
};
