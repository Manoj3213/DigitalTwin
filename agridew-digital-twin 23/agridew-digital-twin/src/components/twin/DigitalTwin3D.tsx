import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Activity,
  ArrowUpFromLine,
  BatteryCharging,
  CloudRain,
  Container,
  Droplet,
  Eye,
  Grid,
  Layers,
  Maximize2,
  Minimize2,
  Moon,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Snowflake,
  Sprout,
  Square,
  Sun,
  Tag,
  Wind,
  X,
} from 'lucide-react';
import { CROP_PROFILES, SOIL_PROFILES } from '../../../shared/domainData';
import type {
  DigitalTwinState,
  TwinCameraPreset,
  TwinComponentId,
} from '../../../shared/types';
import { TWIN_CAMERA_PRESETS, TWIN_COMPONENT_SPECS } from './twinMetadata';

// Pre-allocated math helpers outside render loop (zero GC pressure)
const _vec3 = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _colorC = new THREE.Color();
const _dummy = new THREE.Object3D();

interface DigitalTwin3DProps {
  state: DigitalTwinState;
  onToggleSimulation?: (running: boolean) => void;
  onChangeSpeed?: (speed: number) => void;
  onToggleCutaway?: (cutaway: boolean) => void;
  onChangeDayNight?: (mode: 'day' | 'night' | 'auto', simTimeHours?: number) => void;
  onChangeSeason?: (season: 'kharif' | 'rabi' | 'zaid') => void;
  onToggleDrone?: (enabled: boolean) => void;
  onIrrigationAction?: (action: 'start' | 'stop') => void;
  onToggleFieldRecovery?: (enabled: boolean) => void;
  onTestTank?: (action: 'low' | 'restore') => void;
  compactHeightClass?: string;
}

const FLOATING_LABEL_ANCHORS: Array<{
  id: TwinComponentId;
  shortLabel: string;
  pos: [number, number, number];
}> = [
  { id: 'solar_array', shortLabel: 'Solar PV', pos: [-4.8, 3.6, -2.9] },
  { id: 'battery_unit', shortLabel: 'Battery', pos: [-4.8, 1.75, -0.75] },
  { id: 'awh_condenser', shortLabel: 'AWH Condenser', pos: [-2.5, 2.95, -2.6] },
  { id: 'storage_tank', shortLabel: 'Water Tank', pos: [0.15, 3.85, -2.6] },
  { id: 'irrigation_pump', shortLabel: 'Pump & Pipes', pos: [1.85, 1.55, -0.65] },
  { id: 'agricultural_field', shortLabel: 'Crop Field', pos: [6.45, 2.1, 2.1] },
];

// --- PROCEDURAL PBR CANVAS TEXTURES (zero external asset 404s) ---
function createGrassTerrainTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#5a7846';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle organic earth & turf mottling
  for (let i = 0; i < 2400; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    const r = 1.5 + (i % 5);
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(72, 102, 52, 0.35)'
        : i % 3 === 1
        ? 'rgba(116, 134, 78, 0.25)'
        : 'rgba(84, 74, 52, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSoilFurrowTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 512;
  colorCanvas.height = 512;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#a8967c';
  cCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  // Tilled crop furrow ridges running along X
  const ridgeCount = 12;
  const rh = 512 / ridgeCount;
  for (let r = 0; r < ridgeCount; r++) {
    const y = r * rh;
    const cGrad = cCtx.createLinearGradient(0, y, 0, y + rh);
    cGrad.addColorStop(0, 'rgba(40, 28, 18, 0.28)');
    cGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.08)');
    cGrad.addColorStop(1, 'rgba(35, 25, 16, 0.32)');
    cCtx.fillStyle = cGrad;
    cCtx.fillRect(0, y, 512, rh);

    const bGrad = bCtx.createLinearGradient(0, y, 0, y + rh);
    bGrad.addColorStop(0, '#303030');
    bGrad.addColorStop(0.5, '#e8e8e8');
    bGrad.addColorStop(1, '#2a2a2a');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(0, y, 512, rh);
  }

  // Granular soil clods
  for (let i = 0; i < 1600; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 512;
    const sz = 1 + (i % 3);
    cCtx.fillStyle = i % 2 === 0 ? 'rgba(48,34,22,0.18)' : 'rgba(220,205,185,0.14)';
    cCtx.fillRect(x, y, sz, sz);
    bCtx.fillStyle = i % 2 === 0 ? 'rgba(30,30,30,0.3)' : 'rgba(240,240,240,0.25)';
    bCtx.fillRect(x, y, sz, sz);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

function createConcreteTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#a7ada8';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 1800; i++) {
    const x = (i * 67) % 512;
    const y = (i * 149) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(60,65,68,0.09)' : 'rgba(235,238,240,0.09)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(55, 65, 70, 0.25)';
  ctx.lineWidth = 3;
  for (let g = 128; g < 512; g += 128) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(512, g);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCorrugatedRoofTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  for (let x = 0; x < 256; x += 16) {
    const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, '#64748b');
    grad.addColorStop(0.5, '#cbd5e1');
    grad.addColorStop(1, '#475569');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 16, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSolarCellTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0d223d';
  ctx.fillRect(0, 0, 512, 512);

  const cols = 6;
  const rows = 6;
  const cw = 512 / cols;
  const ch = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw + 3;
      const y = r * ch + 3;
      const grad = ctx.createLinearGradient(x, y, x + cw, y + ch);
      grad.addColorStop(0, '#12325a');
      grad.addColorStop(0.5, '#1c4d84');
      grad.addColorStop(1, '#0e2849');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, cw - 6, ch - 6);

      ctx.strokeStyle = 'rgba(205, 226, 245, 0.4)';
      ctx.lineWidth = 1;
      for (let b = 1; b <= 3; b++) {
        const bx = x + ((cw - 6) * b) / 4;
        ctx.beginPath();
        ctx.moveTo(bx, y);
        ctx.lineTo(bx, y + ch - 6);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createTankGaugeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 512);
  ctx.fillStyle = 'rgba(240, 249, 255, 0.2)';
  ctx.fillRect(0, 0, 128, 512);

  ctx.strokeStyle = '#0f172a';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px monospace';
  for (let i = 0; i <= 10; i++) {
    const y = 480 - i * 44;
    ctx.lineWidth = i % 2 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(14, y);
    ctx.lineTo(i % 2 === 0 ? 48 : 34, y);
    ctx.stroke();
    if (i % 2 === 0) {
      ctx.fillText(`${i * 12}L`, 56, y + 6);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export const DigitalTwin3D: React.FC<DigitalTwin3DProps> = ({
  state,
  onToggleSimulation,
  onChangeSpeed,
  onToggleCutaway,
  onChangeDayNight,
  onChangeSeason,
  onToggleDrone,
  onIrrigationAction,
  onToggleFieldRecovery,
  onTestTank,
  compactHeightClass = 'h-[620px]',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<DigitalTwinState>(state);
  stateRef.current = state;

  const [cameraPreset, setCameraPreset] = useState<TwinCameraPreset>('overview');
  const [selectedComponent, setSelectedComponent] = useState<TwinComponentId | null>(null);
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [showFlows, setShowFlows] = useState(true);
  const [wireframeMode, setWireframeMode] = useState(false);

  const showLabelsRef = useRef(showLabels);
  showLabelsRef.current = showLabels;
  const showFlowsRef = useRef(showFlows);
  showFlowsRef.current = showFlows;
  const wireframeRef = useRef(wireframeMode);
  wireframeRef.current = wireframeMode;
  const labelDomRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const cameraTweenRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...TWIN_CAMERA_PRESETS.overview.pos),
    target: new THREE.Vector3(...TWIN_CAMERA_PRESETS.overview.target),
  });

  const applyCameraPreset = (preset: TwinCameraPreset) => {
    setCameraPreset(preset);
    const p = TWIN_CAMERA_PRESETS[preset];
    cameraTweenRef.current.pos.set(...p.pos);
    cameraTweenRef.current.target.set(...p.target);
    cameraTweenRef.current.active = true;
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 1000;
    const height = container.clientHeight || 620;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#c9dfea');
    scene.fog = new THREE.FogExp2('#c9dfea', 0.011);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 220);
    camera.position.set(...TWIN_CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.enablePan = true;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 1.0;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.minDistance = 2.8;
    controls.maxDistance = 42;
    controls.target.set(...TWIN_CAMERA_PRESETS.overview.target);
    controls.update();

    controls.addEventListener('start', () => {
      cameraTweenRef.current.active = false;
    });

    // --- LIGHTING RIG (Strictly <= 1 shadow caster) ---
    const hemiLight = new THREE.HemisphereLight('#d6ecff', '#5c5340', 0.8);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff4de', 2.2);
    sunLight.position.set(16, 20, 12);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 65;
    sunLight.shadow.camera.left = -18;
    sunLight.shadow.camera.right = 18;
    sunLight.shadow.camera.top = 18;
    sunLight.shadow.camera.bottom = -18;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#93c5fd', 0.45);
    rimLight.position.set(-14, 9, -12);
    scene.add(rimLight);

    // Night yard floodlights (no shadow casting)
    const padFloodLight = new THREE.PointLight('#fde68a', 0, 22, 1.4);
    padFloodLight.position.set(-1.5, 4.4, -1.2);
    scene.add(padFloodLight);

    const fieldFloodLight = new THREE.PointLight('#fed7aa', 0, 24, 1.4);
    fieldFloodLight.position.set(5.5, 4.6, 1.5);
    scene.add(fieldFloodLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Disposables registry
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const wireframeCandidates: Array<THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial> = [];
    const textures: THREE.Texture[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial) {
        wireframeCandidates.push(m);
      }
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      textures.push(t);
      return t;
    };

    const clickables: THREE.Object3D[] = [];
    const tagClickable = (obj: THREE.Object3D, id: TwinComponentId) => {
      obj.traverse((child) => {
        child.userData.componentId = id;
      });
      clickables.push(obj);
    };

    // --- CELESTIAL SUN / MOON ORB & STARFIELD ---
    const sunOrbMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#fde047' })
    );
    const celestialOrb = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(1.4, 18, 18)),
      sunOrbMat
    );
    scene.add(celestialOrb);

    const starCount = 260;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = (i * 2.39996) % (Math.PI * 2);
      const phi = Math.acos(0.15 + ((i * 0.61803) % 0.84));
      const r = 72;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = trackGeo(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = trackMat(
      new THREE.PointsMaterial({
        color: '#f8fafc',
        size: 0.45,
        transparent: true,
        opacity: 0,
      })
    );
    const starsPoints = new THREE.Points(starGeo, starMat);
    scene.add(starsPoints);

    // --- 1. REALISTIC FARM TERRAIN, ROADS, WIND-BREAK TREES & FENCING ---
    const grassTex = trackTex(createGrassTerrainTexture(maxAniso));
    const groundMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: grassTex,
        color: '#b7cb9e',
        roughness: 0.94,
        metalness: 0.0,
      })
    );
    const groundMesh = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(105, 64)),
      groundMat
    );
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Rolling perimeter hills (low berms in distance)
    const hillMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#6b8554', roughness: 0.96 })
    );
    const hillSpecs: Array<[number, number, number, number, number]> = [
      [-28, -24, 18, 4.2, 12],
      [6, -30, 24, 5.1, 14],
      [34, -20, 20, 3.8, 15],
      [-32, 10, 16, 3.2, 18],
    ];
    hillSpecs.forEach(([hx, hz, rx, ry, rz]) => {
      const hill = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1, 20, 12)), hillMat);
      hill.position.set(hx, -0.4, hz);
      hill.scale.set(rx, ry, rz);
      scene.add(hill);
    });

    // Gravel farm access track
    const gravelMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#9c9282', roughness: 0.95 })
    );
    const roadMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(24, 0.05, 2.2)),
      gravelMat
    );
    roadMesh.position.set(0.5, 0.025, -6.4);
    roadMesh.receiveShadow = true;
    scene.add(roadMesh);

    // Concrete equipment pad
    const concreteTex = trackTex(createConcreteTexture(maxAniso));
    const padMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: concreteTex,
        color: '#d4d8d4',
        roughness: 0.85,
        metalness: 0.04,
      })
    );
    const equipmentPad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(9.2, 0.16, 4.8)),
      padMat
    );
    equipmentPad.position.set(-2.2, 0.08, -2.5);
    equipmentPad.receiveShadow = true;
    scene.add(equipmentPad);

    // Timber shelterbelt trees (InstancedMesh trunks + crowns)
    const treePositions: Array<[number, number, number]> = [
      [-13, -10, 1.2],
      [-10, -12, 1.0],
      [-6, -13, 1.35],
      [1, -13.5, 1.1],
      [8, -12.5, 1.25],
      [14, -10.5, 1.15],
      [17, -4, 1.0],
      [17.5, 4, 1.3],
      [-13.5, -2, 1.1],
      [-14, 6, 1.2],
      [-10, 11, 1.05],
      [14.5, 10, 1.15],
    ];
    const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#5c4028', roughness: 0.92 }));
    const foliageMat = trackMat(new THREE.MeshStandardMaterial({ color: '#3b6e32', roughness: 0.84 }));
    const trunkInst = new THREE.InstancedMesh(
      trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 2.2, 8)),
      trunkMat,
      treePositions.length
    );
    const crownInst = new THREE.InstancedMesh(
      trackGeo(new THREE.DodecahedronGeometry(1.35, 1)),
      foliageMat,
      treePositions.length
    );
    treePositions.forEach(([tx, tz, sc], idx) => {
      _dummy.position.set(tx, 1.1 * sc, tz);
      _dummy.scale.set(sc, sc, sc);
      _dummy.rotation.set(0, idx * 0.7, 0);
      _dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(tx, 2.75 * sc, tz);
      _dummy.scale.set(sc * 1.05, sc * 1.25, sc * 1.05);
      _dummy.updateMatrix();
      crownInst.setMatrixAt(idx, _dummy.matrix);
    });
    trunkInst.castShadow = true;
    crownInst.castShadow = true;
    scene.add(trunkInst, crownInst);

    // Timber perimeter fence posts + horizontal rails around farm plot
    const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: '#6b4e34', roughness: 0.88 }));
    const fencePosts: Array<[number, number]> = [
      [-8.5, -5.0],
      [-2.5, -5.0],
      [4.5, -5.0],
      [12.0, -5.0],
      [12.0, 1.0],
      [12.0, 7.2],
      [4.5, 7.2],
      [-2.5, 7.2],
      [-8.5, 7.2],
      [-8.5, 1.0],
    ];
    fencePosts.forEach(([fx, fz]) => {
      const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 1.05, 8)), woodMat);
      post.position.set(fx, 0.52, fz);
      post.castShadow = true;
      scene.add(post);
    });

    // --- 2. FARM PUMP & TOOL SHED + WEATHER ANEMOMETER MAST ---
    const shedGroup = new THREE.Group();
    shedGroup.position.set(-8.6, 0, -2.5);
    scene.add(shedGroup);

    const shedWallMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#b4926c', roughness: 0.88 })
    );
    const shedBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 2.3, 3.4)), shedWallMat);
    shedBody.position.y = 1.15;
    shedBody.castShadow = true;
    shedBody.receiveShadow = true;
    shedGroup.add(shedBody);

    const roofTex = trackTex(createCorrugatedRoofTexture(maxAniso));
    const roofMat = trackMat(
      new THREE.MeshStandardMaterial({ map: roofTex, metalness: 0.65, roughness: 0.42 })
    );
    const roofLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.85, 0.08, 3.7)), roofMat);
    roofLeft.position.set(-0.78, 2.55, 0);
    roofLeft.rotation.z = 0.34;
    roofLeft.castShadow = true;
    const roofRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.85, 0.08, 3.7)), roofMat);
    roofRight.position.set(0.78, 2.55, 0);
    roofRight.rotation.z = -0.34;
    roofRight.castShadow = true;
    shedGroup.add(roofLeft, roofRight);

    const shedWindowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#334155',
        emissive: '#fbbf24',
        emissiveIntensity: 0.05,
        roughness: 0.25,
      })
    );
    const shedWindow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.9, 0.7)), shedWindowMat);
    shedWindow.rotation.y = Math.PI / 2;
    shedWindow.position.set(1.41, 1.35, 0.6);
    shedGroup.add(shedWindow);

    const shedDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 1.75, 1.0)), woodMat);
    shedDoor.position.set(1.41, 0.88, -0.75);
    shedGroup.add(shedDoor);

    // Weather station mast + rotating anemometer
    const steelMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.82, roughness: 0.28 })
    );
    const aluminumMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.88, roughness: 0.22 })
    );
    const darkHousingMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#25323d', metalness: 0.45, roughness: 0.52 })
    );
    const pipeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#3b82f6', metalness: 0.28, roughness: 0.36 })
    );
    const returnPipeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#0284c7', metalness: 0.35, roughness: 0.32 })
    );
    const dripPipeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.15, roughness: 0.65 })
    );

    const weatherMast = new THREE.Group();
    weatherMast.position.set(-6.4, 0.16, -0.4);
    scene.add(weatherMast);
    const mastPole = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 3.2, 10)),
      steelMat
    );
    mastPole.position.y = 1.6;
    mastPole.castShadow = true;
    weatherMast.add(mastPole);

    const anemometerRotor = new THREE.Group();
    anemometerRotor.position.set(0, 3.22, 0);
    weatherMast.add(anemometerRotor);
    for (let c = 0; c < 3; c++) {
      const armAng = (c * Math.PI * 2) / 3;
      const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.02, 0.02)), aluminumMat);
      arm.position.set(Math.cos(armAng) * 0.16, 0, Math.sin(armAng) * 0.16);
      arm.rotation.y = -armAng;
      const cup = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 8)), aluminumMat);
      cup.position.set(Math.cos(armAng) * 0.32, 0, Math.sin(armAng) * 0.32);
      anemometerRotor.add(arm, cup);
    }

    // Floodlight pole near pad
    const lightBulbMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: '#f59e0b',
        emissiveIntensity: 0,
      })
    );
    const floodPole = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 4.3, 10)),
      steelMat
    );
    floodPole.position.set(-1.5, 2.15, -4.6);
    scene.add(floodPole);
    const floodLamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.16, 0.24)), lightBulbMat);
    floodLamp.position.set(-1.5, 4.3, -4.45);
    scene.add(floodLamp);

    // --- 3. SOLAR PV ARRAY & BATTERY BANK (solar_array, battery_unit) ---
    const solarGroup = new THREE.Group();
    solarGroup.position.set(-4.8, 0.16, -2.9);
    scene.add(solarGroup);

    const solarBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.32, 0.38, 0.14, 16)),
      steelMat
    );
    solarBase.position.y = 0.07;
    solarBase.castShadow = true;
    solarGroup.add(solarBase);

    const solarMast = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 2.3, 16)),
      steelMat
    );
    solarMast.position.y = 1.2;
    solarMast.castShadow = true;
    solarGroup.add(solarMast);

    const solarPivot = new THREE.Group();
    solarPivot.position.set(0, 2.35, 0);
    solarGroup.add(solarPivot);

    const panelFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.9, 0.09, 1.85)),
      aluminumMat
    );
    panelFrame.castShadow = true;
    solarPivot.add(panelFrame);

    const solarTex = trackTex(createSolarCellTexture(maxAniso));
    const panelSurface = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2.76, 1.72)),
      trackMat(
        new THREE.MeshPhysicalMaterial({
          map: solarTex,
          roughness: 0.14,
          metalness: 0.25,
          clearcoat: 0.85,
          clearcoatRoughness: 0.08,
        })
      )
    );
    panelSurface.rotation.x = -Math.PI / 2;
    panelSurface.position.y = 0.05;
    solarPivot.add(panelSurface);
    tagClickable(solarGroup, 'solar_array');

    const batteryGroup = new THREE.Group();
    batteryGroup.position.set(-4.8, 0.16, -0.75);
    scene.add(batteryGroup);

    const battCabinet = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.1, 0.95, 0.72)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.45 }))
    );
    battCabinet.position.y = 0.475;
    battCabinet.castShadow = true;
    batteryGroup.add(battCabinet);

    const battTopCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.16, 0.08, 0.78)), steelMat);
    battTopCap.position.y = 0.98;
    batteryGroup.add(battTopCap);

    const battMeterBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.64, 0.12, 0.04)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: '#22c55e',
          emissive: '#166534',
          emissiveIntensity: 0.5,
          roughness: 0.3,
        })
      )
    );
    battMeterBar.position.set(0, 0.65, 0.37);
    batteryGroup.add(battMeterBar);
    tagClickable(batteryGroup, 'battery_unit');

    const powerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.8, 2.25, -2.9),
      new THREE.Vector3(-4.8, 0.65, -1.8),
      new THREE.Vector3(-4.8, 0.65, -0.75),
      new THREE.Vector3(-3.7, 0.28, -1.6),
      new THREE.Vector3(-2.6, 0.9, -2.6),
    ]);
    const conduitMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(powerCurve, 32, 0.036, 8, false)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.5 }))
    );
    scene.add(conduitMesh);

    // --- 4. AWH PELTIER CONDENSER TOWER (awh_condenser) ---
    const condenserGroup = new THREE.Group();
    condenserGroup.position.set(-2.5, 0.16, -2.6);
    scene.add(condenserGroup);

    const condenserFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.7, 2.15, 1.38)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#3b584d', metalness: 0.38, roughness: 0.45 }))
    );
    condenserFrame.position.y = 1.075;
    condenserFrame.castShadow = true;
    condenserGroup.add(condenserFrame);

    const condenserCoverMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#4b6b5e',
        metalness: 0.35,
        roughness: 0.42,
        transparent: true,
        opacity: 1,
      })
    );
    const condenserFrontDoor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.56, 1.94, 0.08)),
      condenserCoverMat
    );
    condenserFrontDoor.position.set(0, 1.07, 0.7);
    condenserGroup.add(condenserFrontDoor);

    const fanShroud = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.24, 24)),
      darkHousingMat
    );
    fanShroud.rotation.z = Math.PI / 2;
    fanShroud.position.set(-0.88, 1.5, 0);
    condenserGroup.add(fanShroud);

    const fanRotor = new THREE.Group();
    fanRotor.position.set(-0.92, 1.5, 0);
    condenserGroup.add(fanRotor);
    const fanHub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 16)), steelMat);
    fanHub.rotation.z = Math.PI / 2;
    fanRotor.add(fanHub);
    for (let b = 0; b < 6; b++) {
      const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.34, 0.09)), aluminumMat);
      const ang = (b * Math.PI) / 3;
      blade.position.set(0, Math.cos(ang) * 0.22, Math.sin(ang) * 0.22);
      blade.rotation.x = ang;
      blade.rotation.y = 0.35;
      fanRotor.add(blade);
    }

    const finGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.92, 0.95));
    const finMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#93c5fd',
        emissive: '#38bdf8',
        emissiveIntensity: 0.14,
        metalness: 0.85,
        roughness: 0.2,
      })
    );
    const finCount = 12;
    const finsInstanced = new THREE.InstancedMesh(finGeo, finMat, finCount);
    for (let i = 0; i < finCount; i++) {
      _dummy.position.set(-0.44 + i * 0.08, 1.42, 0);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      finsInstanced.setMatrixAt(i, _dummy.matrix);
    }
    finsInstanced.instanceMatrix.needsUpdate = true;
    condenserGroup.add(finsInstanced);

    // Chilled Vapor Mist Cloud inside Condenser (glows when condensing)
    const condMistMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#7dd3fc',
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    const condMistMesh = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.62, 16, 12)),
      condMistMat
    );
    condMistMesh.position.set(0, 1.38, 0);
    condMistMesh.scale.set(1.15, 0.72, 0.88);
    condenserGroup.add(condMistMesh);

    const trayMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 0.1, 1.0)), aluminumMat);
    trayMesh.position.set(0, 0.62, 0);
    condenserGroup.add(trayMesh);
    tagClickable(condenserGroup, 'awh_condenser');

    const drainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.65, 0.74, -2.6),
      new THREE.Vector3(-1.05, 0.74, -2.6),
      new THREE.Vector3(-0.85, 2.45, -2.6),
      new THREE.Vector3(-0.1, 2.8, -2.6),
    ]);
    const drainPipe = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(drainCurve, 32, 0.055, 10, false)),
      pipeMat
    );
    drainPipe.castShadow = true;
    scene.add(drainPipe);

    // --- 5. INSULATED WATER STORAGE TANKER (storage_tank) ---
    const tankGroup = new THREE.Group();
    tankGroup.position.set(0.15, 0.16, -2.6);
    scene.add(tankGroup);

    for (let l = 0; l < 4; l++) {
      const ang = (l * Math.PI) / 2 + Math.PI / 4;
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.6, 10)), steelMat);
      leg.position.set(Math.cos(ang) * 0.85, 0.3, Math.sin(ang) * 0.85);
      leg.castShadow = true;
      tankGroup.add(leg);
    }

    const tankBottom = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.12, 1.05, 0.15, 32)), steelMat);
    tankBottom.position.y = 0.6;
    tankGroup.add(tankBottom);

    const tankTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.98, 1.12, 0.24, 32)), steelMat);
    tankTop.position.y = 2.95;
    tankTop.castShadow = true;
    tankGroup.add(tankTop);

    const ultrasonicCap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.2, 0.22, 0.18, 16)),
      darkHousingMat
    );
    ultrasonicCap.position.y = 3.12;
    tankGroup.add(ultrasonicCap);

    const maxWaterH = 2.18;
    const waterGeo = trackGeo(new THREE.CylinderGeometry(1.02, 1.02, 1.0, 32));
    waterGeo.translate(0, 0.5, 0);
    const waterMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#0284c7',
        roughness: 0.1,
        metalness: 0.05,
        transparent: true,
        opacity: 0.86,
      })
    );
    const tankWaterMesh = new THREE.Mesh(waterGeo, waterMat);
    tankWaterMesh.position.y = 0.67;
    tankWaterMesh.renderOrder = 1;
    tankGroup.add(tankWaterMesh);

    const tankShellMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#e2e8f0',
        roughness: 0.18,
        metalness: 0.1,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    const tankShell = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.1, 1.1, 2.22, 32, 1, true)),
      tankShellMat
    );
    tankShell.position.y = 1.78;
    tankShell.renderOrder = 2;
    tankGroup.add(tankShell);

    const gaugeTex = trackTex(createTankGaugeTexture(maxAniso));
    const gaugeStrip = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.36, 1.95)),
      trackMat(new THREE.MeshBasicMaterial({ map: gaugeTex, transparent: true, depthWrite: false }))
    );
    gaugeStrip.position.set(0, 1.78, 1.12);
    gaugeStrip.renderOrder = 3;
    tankGroup.add(gaugeStrip);
    tagClickable(tankGroup, 'storage_tank');

    // --- 6. IRRIGATION PUMP + PIPELINE HEADER + SPRINKLER RISERS (irrigation_pump) ---
    const pumpGroup = new THREE.Group();
    pumpGroup.position.set(1.85, 0.16, -0.65);
    scene.add(pumpGroup);

    const pumpBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0, 0.12, 0.68)), steelMat);
    pumpBase.position.y = 0.06;
    pumpGroup.add(pumpBase);

    const pumpMotor = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.25, 0.25, 0.58, 20)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#0f766e', metalness: 0.62, roughness: 0.34 }))
    );
    pumpMotor.rotation.z = Math.PI / 2;
    pumpMotor.position.set(-0.15, 0.38, 0);
    pumpMotor.castShadow = true;
    pumpGroup.add(pumpMotor);

    const impellerHousing = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.27, 0.27, 0.18, 20)),
      trackMat(
        new THREE.MeshPhysicalMaterial({
          color: '#cbd5e1',
          transparent: true,
          opacity: 0.44,
          depthWrite: false,
        })
      )
    );
    impellerHousing.rotation.z = Math.PI / 2;
    impellerHousing.position.set(0.24, 0.38, 0);
    impellerHousing.renderOrder = 2;
    pumpGroup.add(impellerHousing);

    const impellerRotor = new THREE.Group();
    impellerRotor.position.set(0.24, 0.38, 0);
    pumpGroup.add(impellerRotor);
    const brassMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.86, roughness: 0.24 })
    );
    for (let i = 0; i < 4; i++) {
      const vane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.4, 0.04)), brassMat);
      vane.rotation.x = (i * Math.PI) / 4;
      impellerRotor.add(vane);
    }
    tagClickable(pumpGroup, 'irrigation_pump');

    const tankToPumpCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.15, 0.86, -2.1),
      new THREE.Vector3(1.5, 0.86, -1.3),
      new THREE.Vector3(1.75, 0.54, -0.65),
    ]);
    const tankToPumpPipe = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(tankToPumpCurve, 24, 0.055, 10, false)),
      pipeMat
    );
    scene.add(tankToPumpPipe);

    // Main irrigation manifold pipe running down along the 3 field plots
    const headerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.15, 0.54, -0.65),
      new THREE.Vector3(2.15, 0.24, -0.2),
      new THREE.Vector3(2.15, 0.24, 4.7),
    ]);
    const headerPipe = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(headerCurve, 24, 0.055, 10, false)),
      pipeMat
    );
    scene.add(headerPipe);

    // 4 Lateral distribution pipes + 12 vertical sprinkler risers across the large field
    const lateralZs = [-0.15, 1.35, 2.85, 4.35];
    const sprinklerPositions: Array<[number, number]> = [];
    lateralZs.forEach((lz) => {
      const lateral = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 8.6, 8)),
        dripPipeMat
      );
      lateral.rotation.z = Math.PI / 2;
      lateral.position.set(6.45, 0.19, lz);
      scene.add(lateral);

      [3.6, 6.45, 9.3].forEach((sx) => {
        sprinklerPositions.push([sx, lz]);
        const riser = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.022, 0.025, 0.55, 8)),
          steelMat
        );
        riser.position.set(sx, 0.45, lz);
        riser.castShadow = true;
        scene.add(riser);

        const nozzle = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.05, 0.03, 0.08, 10)),
          brassMat
        );
        nozzle.position.set(sx, 0.74, lz);
        scene.add(nozzle);
      });
    });

    // --- 7. LARGE CULTIVATED FARM FIELD (3 PLOTS, TEXTURED FURROWS, 72 CROPS) ---
    const fieldGroup = new THREE.Group();
    fieldGroup.position.set(6.45, 0, 2.1);
    scene.add(fieldGroup);

    const soilTextures = createSoilFurrowTexture(maxAniso);
    trackTex(soilTextures.map);
    trackTex(soilTextures.bumpMap);

    const subsoilMat = trackMat(
      new THREE.MeshStandardMaterial({ color: SOIL_PROFILES.loamy.subsurfaceHex, roughness: 0.92 })
    );
    const subsoilBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.2, 0.4, 6.4)), subsoilMat);
    subsoilBox.position.set(0, -0.1, 0);
    fieldGroup.add(subsoilBox);

    const topsoilMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: soilTextures.map,
        bumpMap: soilTextures.bumpMap,
        bumpScale: 0.06,
        color: SOIL_PROFILES.loamy.colorHex,
        roughness: 0.9,
      })
    );
    const topsoilBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.28, 0.18, 6.48)), topsoilMat);
    topsoilBox.position.set(0, 0.09, 0);
    topsoilBox.receiveShadow = true;
    fieldGroup.add(topsoilBox);

    // Raised timber plot dividers separating 3 crop beds
    [-1.4, 1.6].forEach((dividerX) => {
      const divider = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.26, 6.52)), woodMat);
      divider.position.set(dividerX, 0.13, 0);
      fieldGroup.add(divider);
    });

    // 72 Multi-Part Crop Plants (InstancedMesh stems, foliage, fruits for high frame rate)
    const cropRows = 6;
    const cropCols = 12;
    const cropTotal = cropRows * cropCols;

    const cropStemMat = trackMat(new THREE.MeshStandardMaterial({ color: '#3f7d20', roughness: 0.72 }));
    const cropLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4d9629', roughness: 0.62 }));
    const cropFruitMat = trackMat(new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.52 }));

    const stemInst = new THREE.InstancedMesh(
      trackGeo(new THREE.CylinderGeometry(0.025, 0.038, 0.72, 6)),
      cropStemMat,
      cropTotal
    );
    const leafAInst = new THREE.InstancedMesh(
      trackGeo(new THREE.DodecahedronGeometry(0.24, 0)),
      cropLeafMat,
      cropTotal
    );
    const fruitInst = new THREE.InstancedMesh(
      trackGeo(new THREE.SphereGeometry(0.07, 8, 8)),
      cropFruitMat,
      cropTotal
    );
    stemInst.castShadow = true;
    leafAInst.castShadow = true;
    fieldGroup.add(stemInst, leafAInst, fruitInst);

    const cropCoords: Array<{ x: number; z: number; baseScale: number }> = [];
    for (let r = 0; r < cropRows; r++) {
      for (let c = 0; c < cropCols; c++) {
        cropCoords.push({
          x: -4.0 + c * 0.72,
          z: -2.55 + r * 1.02,
          baseScale: 0.88 + ((r * cropCols + c) % 4) * 0.07,
        });
      }
    }
    tagClickable(fieldGroup, 'agricultural_field');

    // --- 8. FIELD DRAINAGE SUMP BASIN & RAINWATER RETURN PUMP -> TANK ---
    const sumpGroup = new THREE.Group();
    sumpGroup.position.set(6.45, 0.02, 6.25);
    scene.add(sumpGroup);

    const basinWallMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.88 })
    );
    const sumpOuter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 0.28, 1.35)), basinWallMat);
    sumpOuter.position.y = 0.08;
    sumpOuter.receiveShadow = true;
    sumpGroup.add(sumpOuter);

    const sumpWaterGeo = trackGeo(new THREE.BoxGeometry(8.4, 1.0, 1.05));
    sumpWaterGeo.translate(0, 0.5, 0);
    const sumpWaterMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#0ea5e9',
        roughness: 0.12,
        metalness: 0.08,
        transparent: true,
        opacity: 0.85,
      })
    );
    const sumpWaterMesh = new THREE.Mesh(sumpWaterGeo, sumpWaterMat);
    sumpWaterMesh.position.y = 0.12;
    sumpGroup.add(sumpWaterMesh);

    // Return Pump Station on Left of Sump
    const returnPumpBody = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.52, 16)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#0369a1', metalness: 0.55, roughness: 0.35 }))
    );
    returnPumpBody.rotation.z = Math.PI / 2;
    returnPumpBody.position.set(1.5, 0.32, 6.25);
    returnPumpBody.castShadow = true;
    scene.add(returnPumpBody);

    const recoveryRotor = new THREE.Group();
    recoveryRotor.position.set(1.18, 0.32, 6.25);
    scene.add(recoveryRotor);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.36, 0.04)), brassMat);
      blade.rotation.x = (i * Math.PI) / 4;
      recoveryRotor.add(blade);
    }

    // Overhead Blue Return Pipe from Field Sump Pump -> Main Tank Top!
    const recoveryCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.2, 0.24, 6.25),
      new THREE.Vector3(1.5, 0.35, 6.25),
      new THREE.Vector3(0.9, 0.4, 5.2),
      new THREE.Vector3(0.9, 2.85, 0.2),
      new THREE.Vector3(0.65, 2.95, -2.5),
    ]);
    const recoveryPipe = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(recoveryCurve, 44, 0.052, 10, false)),
      returnPipeMat
    );
    recoveryPipe.castShadow = true;
    scene.add(recoveryPipe);

    // --- 9. FLYING AGRICULTURAL MONITORING DRONE ---
    const droneGroup = new THREE.Group();
    droneGroup.position.set(6.0, 5.0, 2.0);
    scene.add(droneGroup);

    const droneBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.54, 0.16, 0.72)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.25, roughness: 0.32 }))
    );
    droneBody.castShadow = true;
    droneGroup.add(droneBody);

    const droneCameraGimbal = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.11, 12, 12)),
      darkHousingMat
    );
    droneCameraGimbal.position.set(0, -0.14, 0.18);
    droneGroup.add(droneCameraGimbal);

    // Translucent NDVI Scanning Cone below Drone
    const scanConeGeo = trackGeo(new THREE.ConeGeometry(1.1, 3.2, 20, 1, true));
    scanConeGeo.translate(0, -1.6, 0);
    const scanConeMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#22c55e',
        transparent: true,
        opacity: 0.11,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const scanCone = new THREE.Mesh(scanConeGeo, scanConeMat);
    scanCone.position.set(0, -0.16, 0.18);
    droneGroup.add(scanCone);

    const droneRotors: THREE.Group[] = [];
    const armOffsets: Array<[number, number, string]> = [
      [-0.46, -0.46, '#ef4444'],
      [0.46, -0.46, '#ef4444'],
      [-0.46, 0.46, '#22c55e'],
      [0.46, 0.46, '#22c55e'],
    ];
    armOffsets.forEach(([ax, az, ledHex]) => {
      const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.045, 0.06)), darkHousingMat);
      arm.position.set(ax * 0.55, 0.02, az * 0.55);
      arm.rotation.y = Math.atan2(az, ax);
      droneGroup.add(arm);

      const motorPod = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 10)),
        steelMat
      );
      motorPod.position.set(ax, 0.06, az);
      droneGroup.add(motorPod);

      const led = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.035, 8, 8)),
        trackMat(new THREE.MeshBasicMaterial({ color: ledHex }))
      );
      led.position.set(ax, -0.02, az);
      droneGroup.add(led);

      const rotor = new THREE.Group();
      rotor.position.set(ax, 0.12, az);
      const bladeA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.012, 0.045)), aluminumMat);
      const bladeB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.012, 0.46)), aluminumMat);
      rotor.add(bladeA, bladeB);
      droneGroup.add(rotor);
      droneRotors.push(rotor);
    });

    // --- 10. INSTANCED PARTICLE FLOWS (Condenser, Pipe Flow + Sprinklers, Sump Recovery, Solar, Rain) ---
    const dropGeo = trackGeo(new THREE.SphereGeometry(0.045, 8, 8));
    const dropMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.15, metalness: 0.1 })
    );
    const condDropCount = 24;
    const condDrops = new THREE.InstancedMesh(dropGeo, dropMat, condDropCount);
    condDrops.frustumCulled = false;
    scene.add(condDrops);

    // Pipe flow + arcing sprinkler water jets
    const irrCount = 96;
    const irrDrops = new THREE.InstancedMesh(dropGeo, dropMat, irrCount);
    irrDrops.frustumCulled = false;
    scene.add(irrDrops);

    // Field-to-Tank rainwater sump recovery water pulses
    const recCount = 28;
    const recMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
    const recPulses = new THREE.InstancedMesh(
      trackGeo(new THREE.SphereGeometry(0.065, 8, 8)),
      recMat,
      recCount
    );
    recPulses.frustumCulled = false;
    scene.add(recPulses);

    // Solar power pulses
    const energyGeo = trackGeo(new THREE.SphereGeometry(0.05, 8, 8));
    const energyMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f59e0b' }));
    const energyCount = 16;
    const energyPulses = new THREE.InstancedMesh(energyGeo, energyMat, energyCount);
    energyPulses.frustumCulled = false;
    scene.add(energyPulses);

    // Rain streaks
    const rainGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.5, 4));
    const rainMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.65 })
    );
    const rainCount = 135;
    const rainDrops = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    rainDrops.frustumCulled = false;
    scene.add(rainDrops);

    // Sunbeams / Photon Streaks falling onto Solar PV Panels (Solar -> Condenser start)
    const solarRayGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 6));
    const solarRayMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.78 })
    );
    const solarRayCount = 18;
    const solarRays = new THREE.InstancedMesh(solarRayGeo, solarRayMat, solarRayCount);
    solarRays.frustumCulled = false;
    scene.add(solarRays);

    // Ambient Humid Air Vapor swirling into Condenser Intake Fan
    const airVaporGeo = trackGeo(new THREE.SphereGeometry(0.065, 8, 8));
    const airVaporMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#a5f3fc', transparent: true, opacity: 0.55 })
    );
    const airIntakeCount = 26;
    const airIntakeParticles = new THREE.InstancedMesh(airVaporGeo, airVaporMat, airIntakeCount);
    airIntakeParticles.frustumCulled = false;
    scene.add(airIntakeParticles);

    // Seasonal: Rainy Storm Clouds (Kharif)
    const cloudGeo = trackGeo(new THREE.SphereGeometry(1.1, 12, 10));
    const cloudMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.95, metalness: 0.02 })
    );
    const cloudCount = 24;
    const stormClouds = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
    stormClouds.frustumCulled = false;
    scene.add(stormClouds);

    // Seasonal: Winter Morning Mist Layers (Rabi)
    const mistGeo = trackGeo(new THREE.CylinderGeometry(1.8, 2.2, 0.28, 14));
    const mistMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#e0f2fe',
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    );
    const mistCount = 14;
    const winterMist = new THREE.InstancedMesh(mistGeo, mistMat, mistCount);
    winterMist.frustumCulled = false;
    scene.add(winterMist);

    // Seasonal: Summer Soil Heat Shimmer / Evaporation Vapor (Zaid)
    const heatGeo = trackGeo(new THREE.SphereGeometry(0.08, 8, 8));
    const heatMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#fef3c7', transparent: true, opacity: 0.42 })
    );
    const heatCount = 24;
    const summerHeatVapor = new THREE.InstancedMesh(heatGeo, heatMat, heatCount);
    summerHeatVapor.frustumCulled = false;
    scene.add(summerHeatVapor);

    // Raycaster for component click inspection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (ev: PointerEvent) => {
      cameraTweenRef.current.active = false;
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerUp = (ev: PointerEvent) => {
      const moved = Math.hypot(
        ev.clientX - pointerDownPos.x,
        ev.clientY - pointerDownPos.y
      );
      if (moved > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickables, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !obj.userData.componentId) {
          obj = obj.parent;
        }
        if (obj?.userData.componentId) {
          setSelectedComponent(obj.userData.componentId as TwinComponentId);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1000;
      const h = container.clientHeight || 620;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const syncState = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (syncState === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(0.1, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const s = stateRef.current;

      // 1. Camera Preset Tween (automatically cancels on user drag)
      if (cameraTweenRef.current.active) {
        const lambda = 6.5;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          cameraTweenRef.current.pos.x,
          lambda,
          delta
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          cameraTweenRef.current.pos.y,
          lambda,
          delta
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          cameraTweenRef.current.pos.z,
          lambda,
          delta
        );
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          cameraTweenRef.current.target.x,
          lambda,
          delta
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          cameraTweenRef.current.target.y,
          lambda,
          delta
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          cameraTweenRef.current.target.z,
          lambda,
          delta
        );
        if (
          camera.position.distanceTo(cameraTweenRef.current.pos) < 0.05 &&
          controls.target.distanceTo(cameraTweenRef.current.target) < 0.05
        ) {
          cameraTweenRef.current.active = false;
        }
      }
      controls.update();

      // 2. Day / Night & Celestial Lighting
      const effectiveHour =
        s.dayNightMode === 'day'
          ? 13.5
          : s.dayNightMode === 'night'
          ? 23.0
          : s.simTimeHours;
      const daylightRaw = Math.sin(((effectiveHour - 6) / 12) * Math.PI);
      const daylight = Math.max(0, Math.min(1, daylightRaw));
      const isNight = daylight < 0.14;

      const orbAngle = ((effectiveHour - 6) / 24) * Math.PI * 2;
      celestialOrb.position.set(
        Math.cos(orbAngle) * 46,
        Math.max(4, Math.abs(Math.sin(orbAngle)) * 34 + (isNight ? 8 : 0)),
        -26
      );
      sunOrbMat.color.set(isNight ? '#e2e8f0' : daylight < 0.35 ? '#fb923c' : '#fde047');

      sunLight.position.set(
        Math.cos(orbAngle) * 24,
        Math.max(8, daylight * 24),
        14
      );

      const rainDark = s.environment.rainfallMmHr > 1 ? 0.55 : 1.0;
      const targetSunInt = (isNight ? 0.35 : 0.65 + daylight * 1.95) * rainDark;
      sunLight.intensity = THREE.MathUtils.damp(sunLight.intensity, targetSunInt, 4, delta);
      sunLight.color.set(isNight ? '#93c5fd' : daylight < 0.35 ? '#fdba74' : '#fff5e0');
      hemiLight.intensity = THREE.MathUtils.damp(
        hemiLight.intensity,
        isNight ? 0.28 : 0.78 * rainDark,
        4,
        delta
      );

      // Night floodlights & shed window glow
      const nightGlow = isNight ? 1.0 : 0.0;
      padFloodLight.intensity = THREE.MathUtils.damp(padFloodLight.intensity, nightGlow * 28, 5, delta);
      fieldFloodLight.intensity = THREE.MathUtils.damp(fieldFloodLight.intensity, nightGlow * 32, 5, delta);
      lightBulbMat.emissiveIntensity = isNight ? 2.0 : 0.0;
      shedWindowMat.emissiveIntensity = isNight ? 1.3 : 0.05;
      starMat.opacity = THREE.MathUtils.damp(starMat.opacity, isNight ? 0.9 : 0, 4, delta);

      // Sky & fog mood (Season + Day/Night + Rain)
      const isKharif = s.environment.season === 'kharif';
      const isRabi = s.environment.season === 'rabi';
      const isZaid = s.environment.season === 'zaid';

      _colorA.set('#0f172a'); // night sky
      _colorB.set(
        s.environment.rainfallMmHr > 1.5 || isKharif
          ? '#8ca0ae'
          : isRabi
          ? '#d8eaf6'
          : isZaid
          ? '#d9e6dc'
          : '#c6dfee'
      );
      _colorA.lerp(_colorB, daylight);
      (scene.background as THREE.Color).copy(_colorA);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(_colorA);
        scene.fog.density = isRabi ? 0.018 : isKharif ? 0.014 : 0.01;
      }

      // 3. Seasonal Ground & Tree Foliage Tint + Wetness + Wireframe Sync
      const seasonGroundHex = isKharif ? '#689b4d' : isRabi ? '#9cb376' : '#c0ad6d';
      const seasonTreeHex = isKharif ? '#2a6f29' : isRabi ? '#4b7a38' : '#788446';
      groundMat.color.lerp(_colorC.set(seasonGroundHex), 0.08);
      foliageMat.color.lerp(_colorC.set(seasonTreeHex), 0.08);
      groundMat.roughness = THREE.MathUtils.damp(
        groundMat.roughness,
        s.environment.rainfallMmHr > 1 || isKharif ? 0.48 : 0.94,
        4,
        delta
      );
      finMat.emissiveIntensity = THREE.MathUtils.damp(
        finMat.emissiveIntensity,
        isRabi ? 0.42 : s.water.condensationActive ? 0.25 : 0.05,
        4,
        delta
      );

      // Sync wireframe toggle safely without triggering React state
      const wf = wireframeRef.current;
      if (wireframeCandidates.length > 0 && wireframeCandidates[0].wireframe !== wf) {
        wireframeCandidates.forEach((m) => {
          m.wireframe = wf;
        });
      }

      // 4. Cutaway Mode
      condenserCoverMat.opacity = THREE.MathUtils.damp(
        condenserCoverMat.opacity,
        s.cutawayMode ? 0.14 : 0.88,
        8,
        delta
      );
      condenserFrontDoor.visible = condenserCoverMat.opacity > 0.08;
      tankShellMat.opacity = THREE.MathUtils.damp(
        tankShellMat.opacity,
        s.cutawayMode ? 0.18 : 0.34,
        8,
        delta
      );

      // 5. Solar Tilt, Battery LED, Condenser Fan, Tank & Sump Water Volumes, Anemometer
      solarPivot.rotation.x = THREE.MathUtils.damp(
        solarPivot.rotation.x,
        THREE.MathUtils.degToRad(s.energy.solarPanelTiltDeg),
        6,
        delta
      );

      if (s.energy.batterySocPct <= 20) battMeterBar.material.color.set('#dc2626');
      else if (s.energy.batterySocPct <= 45) battMeterBar.material.color.set('#d97706');
      else battMeterBar.material.color.set('#16a34a');
      battMeterBar.scale.x = Math.max(0.08, s.energy.batterySocPct / 100);

      if (s.energy.condenserPowerW > 10 && s.simulationRunning) {
        fanRotor.rotation.x += delta * 8.5;
      }
      anemometerRotor.rotation.y += delta * (0.6 + s.environment.windSpeedMs * 1.1);

      const tankFillFrac = Math.max(0.02, Math.min(1, s.water.tankPercentage / 100));
      tankWaterMesh.scale.y = THREE.MathUtils.damp(
        tankWaterMesh.scale.y,
        tankFillFrac * maxWaterH,
        6,
        delta
      );

      const sumpFillFrac = Math.max(0.02, Math.min(1, s.water.fieldSumpWaterL / 45));
      sumpWaterMesh.scale.y = THREE.MathUtils.damp(sumpWaterMesh.scale.y, sumpFillFrac * 0.22, 6, delta);

      if (s.irrigation.pumpConfirmed && s.simulationRunning) {
        impellerRotor.rotation.x += delta * 15;
      }
      if (s.water.fieldRecoveryPumpRunning && s.simulationRunning) {
        recoveryRotor.rotation.x += delta * 13;
      }

      // 6. Soil Color & Wetness Sheen + 72 Crop Plants
      const soilProf = SOIL_PROFILES[s.soil.soilType];
      const moistureFrac = Math.min(1, s.soil.moisturePct / 80);
      _colorA.set(soilProf.colorHex);
      _colorB.set(soilProf.subsurfaceHex);
      _colorA.lerp(_colorB, moistureFrac * 0.62);
      topsoilMat.color.copy(_colorA);
      topsoilMat.roughness = 0.95 - moistureFrac * 0.35;
      subsoilMat.color.set(soilProf.subsurfaceHex);

      const cropProf = CROP_PROFILES[s.selectedCrop];
      const stageScaleMap = {
        seedling: 0.45,
        vegetative: 0.74,
        flowering: 0.92,
        fruiting: 1.02,
        maturity: 1.06,
      };
      const stageHeightMap = {
        paddy: 0.95,
        groundnut: 0.65,
        maize: 1.38,
        millets: 1.18,
        pulses: 0.75,
        cotton: 1.12,
        tomato: 0.9,
        chilli: 0.84,
        sunflower: 1.34,
      };
      const targetPlantScale =
        stageScaleMap[s.growthStage] * (stageHeightMap[s.selectedCrop] ?? 1.0);
      const showFruit = s.growthStage === 'fruiting' || s.growthStage === 'maturity';

      const stressGap = Math.max(0, cropProf.optimalMoistureMin - s.soil.moisturePct);
      const stressFrac = Math.min(1, stressGap / 24);
      _colorA.set(s.environment.season === 'zaid' ? '#65a30d' : '#4d9629');
      _colorB.set('#b49b3b');
      _colorA.lerp(_colorB, stressFrac);
      cropLeafMat.color.copy(_colorA);

      for (let i = 0; i < cropCoords.length; i++) {
        const cp = cropCoords[i];
        const sc = targetPlantScale * cp.baseScale;
        const sway =
          Math.sin(elapsed * (1.3 + s.environment.windSpeedMs * 0.25) + i * 0.7) *
          0.03 *
          Math.min(3, s.environment.windSpeedMs);

        _dummy.position.set(cp.x, 0.18 + 0.35 * sc, cp.z);
        _dummy.rotation.set(0, i * 0.4, sway);
        _dummy.scale.set(sc, sc, sc);
        _dummy.updateMatrix();
        stemInst.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(cp.x, 0.18 + 0.62 * sc, cp.z);
        _dummy.scale.set(sc * 1.15, sc * 0.85, sc * 1.15);
        _dummy.updateMatrix();
        leafAInst.setMatrixAt(i, _dummy.matrix);

        if (showFruit) {
          _dummy.position.set(cp.x + 0.08 * sc, 0.18 + 0.7 * sc, cp.z + 0.04 * sc);
          _dummy.scale.set(sc, sc, sc);
        } else {
          _dummy.scale.setScalar(0);
        }
        _dummy.updateMatrix();
        fruitInst.setMatrixAt(i, _dummy.matrix);
      }
      stemInst.instanceMatrix.needsUpdate = true;
      leafAInst.instanceMatrix.needsUpdate = true;
      fruitInst.instanceMatrix.needsUpdate = true;

      // 7. Agricultural Drone Figure-8 Patrol over Crop Field
      if (s.dronePatrolEnabled && s.simulationRunning) {
        const t = elapsed * 0.45;
        const targetX = 6.45 + Math.sin(t) * 3.9;
        const targetZ = 2.1 + Math.sin(t * 2) * 2.4;
        const targetY = 4.65 + Math.sin(elapsed * 2.2) * 0.18;

        _vec3B.set(targetX, targetY, targetZ);
        droneGroup.position.lerp(_vec3B, Math.min(1, delta * 3.5));

        const nextX = 6.45 + Math.sin(t + 0.12) * 3.9;
        const nextZ = 2.1 + Math.sin((t + 0.12) * 2) * 2.4;
        droneGroup.rotation.y = Math.atan2(nextX - targetX, nextZ - targetZ);
        droneGroup.rotation.x = 0.09;
        scanCone.visible = true;
        scanConeMat.opacity = isNight ? 0.22 : 0.11;
        droneRotors.forEach((r, idx) => {
          r.rotation.y += delta * (idx % 2 === 0 ? 28 : -28);
        });
      } else {
        // Dock gently beside shed when paused
        _vec3B.set(-6.8, 1.35, 1.8);
        droneGroup.position.lerp(_vec3B, Math.min(1, delta * 2.2));
        droneGroup.rotation.x = THREE.MathUtils.damp(droneGroup.rotation.x, 0, 4, delta);
        scanCone.visible = false;
      }

      // 8. Particle Systems & Solar-to-Water Condensation Animation
      const flowsEnabled = showFlowsRef.current;

      // Chilled Condensation Mist inside Condenser Housing
      const condActive = s.water.condensationActive && s.simulationRunning;
      condMistMat.opacity =
        condActive && flowsEnabled
          ? 0.24 + 0.14 * Math.sin(elapsed * 3.0)
          : 0;
      condMistMesh.visible = condMistMat.opacity > 0.01;

      // A. Sunbeams onto Solar Panel
      const sunActive = s.energy.solarPowerW > 20 && s.simulationRunning && flowsEnabled && !isNight;
      for (let i = 0; i < solarRayCount; i++) {
        if (!sunActive) {
          _dummy.scale.setScalar(0);
        } else {
          const t = (elapsed * 0.9 + i / solarRayCount) % 1;
          const col = (i % 6) - 2.5;
          const row = Math.floor(i / 6) - 1;
          const targetX = -4.8 + col * 0.42;
          const targetZ = -2.9 + row * 0.48;
          _dummy.position.set(
            targetX + (1 - t) * 2.1,
            2.45 + (1 - t) * 5.2,
            targetZ + (1 - t) * 1.4
          );
          _dummy.rotation.set(0.25, 0, -0.38);
          _dummy.scale.set(1, 1, 1);
        }
        _dummy.updateMatrix();
        solarRays.setMatrixAt(i, _dummy.matrix);
      }
      solarRays.instanceMatrix.needsUpdate = true;

      // B. Ambient Air Moisture swirling into Condenser Intake Fan
      const intakeActive = s.energy.condenserPowerW > 10 && s.simulationRunning && flowsEnabled;
      for (let i = 0; i < airIntakeCount; i++) {
        if (!intakeActive) {
          _dummy.scale.setScalar(0);
        } else {
          const t = (elapsed * 0.72 + i / airIntakeCount) % 1;
          const angle = t * Math.PI * 3.5 + i * 0.6;
          const rad = (1 - t) * 0.55;
          _dummy.position.set(
            -4.45 + t * 1.15,
            1.66 + Math.sin(angle) * rad * 0.45,
            -2.6 + Math.cos(angle) * rad * 0.55
          );
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(0.85 + (1 - t) * 0.45);
        }
        _dummy.updateMatrix();
        airIntakeParticles.setMatrixAt(i, _dummy.matrix);
      }
      airIntakeParticles.instanceMatrix.needsUpdate = true;

      // C. Condenser Water Droplets -> Tank
      for (let i = 0; i < condDropCount; i++) {
        if (!condActive || !flowsEnabled) {
          _dummy.scale.setScalar(0);
        } else {
          const t = (elapsed * (0.45 + s.water.condensationRateLph * 0.18) + i / condDropCount) % 1;
          if (t < 0.45) {
            const localT = t / 0.45;
            _dummy.position.set(
              -2.85 + (i % 5) * 0.16,
              1.68 - localT * 0.9,
              -2.85 + ((i * 7) % 5) * 0.12
            );
          } else {
            drainCurve.getPoint((t - 0.45) / 0.55, _vec3);
            _dummy.position.copy(_vec3);
          }
          _dummy.scale.setScalar(1);
        }
        _dummy.rotation.set(0, 0, 0);
        _dummy.updateMatrix();
        condDrops.setMatrixAt(i, _dummy.matrix);
      }
      condDrops.instanceMatrix.needsUpdate = true;

      // D. Irrigation Pipe Flow + Arcing Sprinkler Jets onto Crop Plots
      const irrActive = s.irrigation.pumpConfirmed && s.simulationRunning && flowsEnabled;
      for (let i = 0; i < irrCount; i++) {
        if (!irrActive) {
          _dummy.scale.setScalar(0);
        } else if (i < 24) {
          const t = (elapsed * 0.85 + i / 24) % 1;
          if (t < 0.42) {
            tankToPumpCurve.getPoint(t / 0.42, _vec3);
          } else {
            headerCurve.getPoint((t - 0.42) / 0.58, _vec3);
          }
          _dummy.position.copy(_vec3);
          _dummy.scale.setScalar(1.05);
        } else {
          const sprayIdx = i - 24;
          const nozzleIdx = sprayIdx % sprinklerPositions.length;
          const [sx, sz] = sprinklerPositions[nozzleIdx];
          const phase = (elapsed * 1.4 + sprayIdx * 0.17) % 1;
          const angle = elapsed * 2.2 + sprayIdx * 1.05;
          const radius = phase * 0.95;
          const arcY = 0.76 + Math.sin(phase * Math.PI) * 0.45 - phase * 0.62;
          _dummy.position.set(sx + Math.cos(angle) * radius, Math.max(0.16, arcY), sz + Math.sin(angle) * radius);
          _dummy.scale.setScalar(0.82);
        }
        _dummy.rotation.set(0, 0, 0);
        _dummy.updateMatrix();
        irrDrops.setMatrixAt(i, _dummy.matrix);
      }
      irrDrops.instanceMatrix.needsUpdate = true;

      // E. Field-to-Tank Rainwater Recovery Pipe Flow
      const recActive = s.water.fieldRecoveryPumpRunning && s.simulationRunning && flowsEnabled;
      for (let i = 0; i < recCount; i++) {
        if (!recActive) {
          _dummy.scale.setScalar(0);
        } else {
          const t = (elapsed * 0.75 + i / recCount) % 1;
          recoveryCurve.getPoint(t, _vec3);
          _dummy.position.copy(_vec3);
          _dummy.scale.setScalar(1.05);
        }
        _dummy.rotation.set(0, 0, 0);
        _dummy.updateMatrix();
        recPulses.setMatrixAt(i, _dummy.matrix);
      }
      recPulses.instanceMatrix.needsUpdate = true;

      // F. Solar Energy DC Conduit Pulses (Solar -> Battery -> Condenser)
      const solarFlow = s.energy.solarPowerW > 20 && s.simulationRunning && flowsEnabled;
      for (let i = 0; i < energyCount; i++) {
        if (!solarFlow) {
          _dummy.scale.setScalar(0);
        } else {
          const speed = 0.28 + (s.energy.solarPowerW / 320) * 0.6;
          const t = (elapsed * speed + i / energyCount) % 1;
          powerCurve.getPoint(t, _vec3);
          _dummy.position.copy(_vec3);
          _dummy.scale.setScalar(0.9);
        }
        _dummy.rotation.set(0, 0, 0);
        _dummy.updateMatrix();
        energyPulses.setMatrixAt(i, _dummy.matrix);
      }
      energyPulses.instanceMatrix.needsUpdate = true;

      // G. Rainy Season Clouds & Rain Streaks
      const raining = (s.environment.rainfallMmHr > 0.5 || isKharif) && s.simulationRunning;
      for (let i = 0; i < cloudCount; i++) {
        if (!isKharif && s.environment.rainfallMmHr <= 0.5) {
          _dummy.scale.setScalar(0);
        } else {
          const cluster = Math.floor(i / 6);
          const sub = i % 6;
          const baseCx = -6 + cluster * 5.5 + Math.sin(elapsed * 0.14 + cluster) * 2.2;
          const baseCz = -3.5 + (cluster % 2) * 5.8;
          _dummy.position.set(
            baseCx + (sub - 2.5) * 0.75,
            11.4 + (sub % 2) * 0.45,
            baseCz + ((sub * 3) % 4) * 0.45
          );
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(1.25, 0.72, 1.05);
        }
        _dummy.updateMatrix();
        stormClouds.setMatrixAt(i, _dummy.matrix);
      }
      stormClouds.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < rainCount; i++) {
        if (!raining) {
          _dummy.scale.setScalar(0);
        } else {
          const fallT = (elapsed * 2.1 + (i * 0.11) % 1) % 1;
          _dummy.position.set(
            -9 + ((i * 2.3) % 21),
            11.0 - fallT * 10.9,
            -6.5 + ((i * 3.1) % 15)
          );
          _dummy.scale.set(1, 1, 1);
        }
        _dummy.rotation.set(0, 0, 0);
        _dummy.updateMatrix();
        rainDrops.setMatrixAt(i, _dummy.matrix);
      }
      rainDrops.instanceMatrix.needsUpdate = true;

      // H. Winter Morning Mist Layers (Rabi)
      for (let i = 0; i < mistCount; i++) {
        if (!isRabi) {
          _dummy.scale.setScalar(0);
        } else {
          const drift = Math.sin(elapsed * 0.25 + i * 0.8) * 1.4;
          _dummy.position.set(
            -6 + (i % 5) * 4.5 + drift,
            0.55 + (i % 3) * 0.35,
            -4 + Math.floor(i / 5) * 4.8
          );
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(1, 1, 1);
        }
        _dummy.updateMatrix();
        winterMist.setMatrixAt(i, _dummy.matrix);
      }
      winterMist.instanceMatrix.needsUpdate = true;

      // I. Summer Evaporation / Soil Heat Shimmer (Zaid)
      const summerVapor = (isZaid || s.environment.temperatureC >= 33) && s.simulationRunning;
      for (let i = 0; i < heatCount; i++) {
        if (!summerVapor) {
          _dummy.scale.setScalar(0);
        } else {
          const riseT = (elapsed * 0.42 + i / heatCount) % 1;
          _dummy.position.set(
            2.4 + ((i * 1.7) % 8.2),
            0.35 + riseT * 2.3,
            -0.8 + ((i * 2.3) % 5.6)
          );
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(0.8 + Math.sin(riseT * Math.PI) * 0.6);
        }
        _dummy.updateMatrix();
        summerHeatVapor.setMatrixAt(i, _dummy.matrix);
      }
      summerHeatVapor.instanceMatrix.needsUpdate = true;

      // 9. Project Floating 3D Component Labels (zero React re-renders)
      const canvasW = renderer.domElement.clientWidth;
      const canvasH = renderer.domElement.clientHeight;
      if (showLabelsRef.current) {
        FLOATING_LABEL_ANCHORS.forEach((anchor) => {
          const el = labelDomRefs.current[anchor.id];
          if (!el) return;
          _vec3.set(anchor.pos[0], anchor.pos[1], anchor.pos[2]);
          _vec3.project(camera);
          if (_vec3.z > 1 || _vec3.z < -1) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
          } else {
            const x = (_vec3.x * 0.5 + 0.5) * canvasW;
            const y = (-_vec3.y * 0.5 + 0.5) * canvasH;
            el.style.opacity = '1';
            el.style.pointerEvents = 'auto';
            el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
          }
        });
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  const selectedSpec = selectedComponent
    ? TWIN_COMPONENT_SPECS[selectedComponent]
    : null;
  const selectedStatus = selectedSpec ? selectedSpec.getStatus(state) : null;
  const totalProducedL =
    state.water.waterCollectedTodayL +
    state.water.rainwaterCollectedTodayL +
    state.water.fieldRecoveryTodayL;

  const pipelineStages = [
    {
      label: 'Sunlight',
      sub: `${state.environment.solarIrradianceWm2} W/m²`,
      active: state.environment.solarIrradianceWm2 > 20,
      Icon: Sun,
    },
    {
      label: 'Solar PV',
      sub: `${state.energy.solarPowerW.toFixed(0)} W`,
      active: state.energy.solarPowerW > 15,
      Icon: Activity,
    },
    {
      label: 'Battery',
      sub: `${state.energy.batterySocPct.toFixed(0)}%`,
      active: state.energy.batterySocPct > 18,
      Icon: BatteryCharging,
    },
    {
      label: 'Air Intake',
      sub: `${state.environment.humidityPct}% RH`,
      active: state.energy.condenserPowerW > 10,
      Icon: Wind,
    },
    {
      label: 'Peltier Cool',
      sub: `${state.water.condenserSurfaceTempC}°C`,
      active: state.water.condensationActive,
      Icon: Snowflake,
    },
    {
      label: 'Dew Water',
      sub: `${state.water.condensationRateLph.toFixed(2)} L/h`,
      active: state.water.condensationActive,
      Icon: Droplet,
    },
    {
      label: 'Storage Tank',
      sub: `${state.water.tankVolumeL.toFixed(1)} L`,
      active: state.water.tankVolumeL > 5,
      Icon: Container,
    },
    {
      label: 'Irrigation',
      sub: state.irrigation.pumpConfirmed ? 'Spraying' : 'Standby',
      active: state.irrigation.pumpConfirmed,
      Icon: Sprout,
    },
  ];

  return (
    <div className="space-y-3">
      <div
        className={`relative w-full overflow-hidden rounded-xl border border-stone-200 dark:border-slate-800 bg-[#c9dfea] ${
          isFullscreen ? 'fixed inset-3 z-50 h-[calc(100vh-24px)]' : compactHeightClass
        }`}
      >
        {/* Isolated WebGL Mount Container */}
        <div
          ref={mountRef}
          className="w-full h-full cursor-grab active:cursor-grabbing"
          aria-label="Interactive 3D Solar Water Harvesting and Smart Irrigation Farmstead"
        />

        {/* Projected Floating 3D Component Labels (zero backdrop-blur) */}
        {showLabels && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-[5]">
            {FLOATING_LABEL_ANCHORS.map((anchor) => (
              <button
                key={anchor.id}
                ref={(el) => {
                  labelDomRefs.current[anchor.id] = el;
                }}
                type="button"
                onClick={() => setSelectedComponent(anchor.id)}
                style={{ opacity: 0 }}
                className={`absolute top-0 left-0 px-2 py-0.5 rounded-md text-[11px] font-semibold border shadow-sm transition-colors whitespace-nowrap ${
                  selectedComponent === anchor.id
                    ? 'bg-emerald-900 text-white border-emerald-950'
                    : 'bg-white/95 dark:bg-slate-900/95 text-stone-800 dark:text-slate-100 border-stone-300 dark:border-slate-700 hover:border-emerald-700'
                }`}
              >
                {anchor.shortLabel}
              </button>
            ))}
          </div>
        )}

        {contextLost && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-stone-900/80 text-white p-6 text-center">
            <p className="font-display text-lg font-semibold">3D Viewport Paused</p>
            <p className="text-sm text-stone-300 mt-1">
              Graphics context is recovering automatically.
            </p>
          </div>
        )}

        {/* Top-Left Compact Live Status Strip (icon-first, pointer-events-none wrapper) */}
        <div className="absolute top-3 left-3 z-10 pointer-events-none flex flex-wrap items-center gap-2 max-w-[calc(100%-340px)]">
          <div className="pointer-events-auto flex flex-wrap items-center gap-3 bg-white/95 dark:bg-slate-900/95 border border-stone-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-stone-800 dark:text-slate-100 shadow-sm tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Container className="w-3.5 h-3.5 text-sky-600" />
              <span>Tank {state.water.tankVolumeL.toFixed(1)}L</span>
            </span>
            <span className="text-stone-300 dark:text-slate-600">|</span>
            <span className="inline-flex items-center gap-1.5">
              <Droplet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>
                Used {state.water.irrigationConsumedTodayL.toFixed(1)}L · Produced{' '}
                {totalProducedL.toFixed(1)}L
              </span>
            </span>
            <span className="hidden md:inline text-stone-300 dark:text-slate-600">|</span>
            <span className="hidden md:inline text-stone-500 dark:text-slate-400">
              Drag 360° · Scroll zoom
            </span>
          </div>
        </div>

        {/* Top-Right Direct Irrigation, Rain Return Pump, Tank Test, Reset & Fullscreen */}
        <div className="absolute top-3 right-3 z-10 flex flex-wrap items-center justify-end gap-1.5 pointer-events-auto">
          {onIrrigationAction && (
            <button
              type="button"
              onClick={() =>
                onIrrigationAction(state.irrigation.pumpConfirmed ? 'stop' : 'start')
              }
              disabled={!state.irrigation.pumpConfirmed && Boolean(state.irrigation.safetyInterlockReason)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg shadow-sm whitespace-nowrap shrink-0 transition-colors ${
                state.irrigation.pumpConfirmed
                  ? 'bg-red-700 hover:bg-red-800 text-white'
                  : 'bg-emerald-900 hover:bg-emerald-800 disabled:bg-stone-400 text-white'
              }`}
              title={
                state.irrigation.safetyInterlockReason ||
                (state.irrigation.pumpConfirmed ? 'Stop field sprinklers' : 'Start field sprinklers')
              }
            >
              {state.irrigation.pumpConfirmed ? (
                <>
                  <Square className="w-3.5 h-3.5" />
                  <span>Stop Irrigation</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Start Irrigation</span>
                </>
              )}
            </button>
          )}

          {onToggleFieldRecovery && (
            <button
              type="button"
              onClick={() => onToggleFieldRecovery(!state.water.fieldRecoveryPumpEnabled)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border shadow-sm whitespace-nowrap shrink-0 ${
                state.water.fieldRecoveryPumpRunning
                  ? 'bg-sky-700 text-white border-sky-700'
                  : state.water.fieldRecoveryPumpEnabled
                  ? 'bg-white/95 dark:bg-slate-900/95 text-sky-800 dark:text-sky-300 border-sky-300 dark:border-sky-700'
                  : 'bg-white/95 dark:bg-slate-900/95 text-stone-700 dark:text-slate-200 border-stone-200 dark:border-slate-700'
              }`}
              title="Pump rainwater from field drainage sump back to main tank"
            >
              <ArrowUpFromLine className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {state.water.fieldRecoveryPumpRunning ? 'Returning Rain' : 'Field → Tank'}
              </span>
            </button>
          )}

          {onTestTank && (
            <button
              type="button"
              onClick={() => onTestTank(state.water.tankVolumeL <= 6 ? 'restore' : 'low')}
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-white/95 dark:bg-slate-900/95 border border-stone-200 dark:border-slate-700 text-stone-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800 shadow-sm whitespace-nowrap shrink-0"
              title="Test 5L low-tank safety interlock or restore tank to 72L"
            >
              <span>{state.water.tankVolumeL <= 6 ? 'Restore Tank (72L)' : 'Test Low Tank'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => applyCameraPreset('overview')}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-white/95 dark:bg-slate-900/95 border border-stone-200 dark:border-slate-700 text-stone-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 shadow-sm"
            title="Reset camera angle"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            className="flex items-center justify-center p-1.5 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-stone-200 dark:border-slate-700 text-stone-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800 shadow-sm"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen 3D view'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Component Inspection Modal Card (only on click) */}
        {selectedSpec && selectedStatus && (
          <div className="absolute top-14 right-3 z-20 w-80 max-w-[calc(100vw-2rem)] bg-white/95 dark:bg-slate-900/95 border border-stone-200 dark:border-slate-700 rounded-xl p-4 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-stone-500 dark:text-slate-400">
                  {selectedStatus.label}
                </p>
                <h4 className="font-display text-sm font-semibold text-stone-900 dark:text-slate-100 mt-0.5">
                  {state.mode === 'farmer' ? selectedSpec.farmerName : selectedSpec.name}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedComponent(null)}
                className="p-1 rounded-md text-stone-500 hover:text-stone-900 dark:text-slate-400 dark:hover:text-white"
                aria-label="Close component details"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-stone-600 dark:text-slate-300 mt-2 leading-relaxed">
              {selectedSpec.purpose}
            </p>
            <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-stone-200 dark:border-slate-800">
              {selectedStatus.readings.map((r) => (
                <div key={r.label}>
                  <div className="text-[11px] text-stone-500 dark:text-slate-400">
                    {r.label}
                  </div>
                  <div className="text-xs font-mono font-semibold text-stone-900 dark:text-slate-100 tabular-nums">
                    {r.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Icon-First Collapsible Bottom Control Dock (Zero Center Occlusion) */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(1060px,calc(100%-24px))] flex flex-col items-center pointer-events-none">
          <button
            type="button"
            onClick={() => setHudCollapsed((c) => !c)}
            className="pointer-events-auto mb-1 px-3 py-1 rounded-t-lg bg-white/95 dark:bg-slate-900/95 border border-stone-200 dark:border-slate-700 text-[11px] font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800 shadow-sm whitespace-nowrap shrink-0"
          >
            {hudCollapsed ? '▲ Show Farm Controls' : '▼ Hide Controls'}
          </button>

          {!hudCollapsed && (
            <div className="pointer-events-auto w-full bg-white/95 dark:bg-slate-900/95 border border-stone-200 dark:border-slate-700 rounded-xl px-3 py-2 shadow-md space-y-2">
              {/* Row 1: Camera Views + Visual Overlays + Simulation Speed */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 overflow-x-auto max-w-full">
                  <Eye className="w-3.5 h-3.5 text-stone-500 shrink-0 mr-1" />
                  {(Object.keys(TWIN_CAMERA_PRESETS) as TwinCameraPreset[]).map((presetKey) => (
                    <button
                      key={presetKey}
                      type="button"
                      onClick={() => applyCameraPreset(presetKey)}
                      className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        cameraPreset === presetKey
                          ? 'bg-emerald-900 text-white dark:bg-emerald-700'
                          : 'text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {TWIN_CAMERA_PRESETS[presetKey].label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowLabels((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border whitespace-nowrap ${
                      showLabels
                        ? 'bg-emerald-800 text-white border-emerald-800'
                        : 'bg-stone-50 dark:bg-slate-800 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700'
                    }`}
                    title="Toggle floating 3D component labels"
                  >
                    <Tag className="w-3 h-3" />
                    <span>Labels</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowFlows((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border whitespace-nowrap ${
                      showFlows
                        ? 'bg-sky-700 text-white border-sky-700'
                        : 'bg-stone-50 dark:bg-slate-800 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700'
                    }`}
                    title="Toggle solar, air vapor, condensation & water flow animations"
                  >
                    <Wind className="w-3 h-3" />
                    <span>Flows</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setWireframeMode((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border whitespace-nowrap ${
                      wireframeMode
                        ? 'bg-indigo-700 text-white border-indigo-700'
                        : 'bg-stone-50 dark:bg-slate-800 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700'
                    }`}
                    title="Toggle CAD wireframe structural inspection"
                  >
                    <Grid className="w-3 h-3" />
                    <span>Wire</span>
                  </button>

                  {onToggleDrone && (
                    <button
                      type="button"
                      onClick={() => onToggleDrone(!state.dronePatrolEnabled)}
                      className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border whitespace-nowrap ${
                        state.dronePatrolEnabled
                          ? 'bg-emerald-800 text-white border-emerald-800'
                          : 'bg-stone-50 dark:bg-slate-800 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700'
                      }`}
                      title="Toggle overhead agricultural monitoring drone"
                    >
                      <Navigation className="w-3 h-3" />
                      <span>Drone</span>
                    </button>
                  )}

                  {onToggleCutaway && (
                    <button
                      type="button"
                      onClick={() => onToggleCutaway(!state.cutawayMode)}
                      className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border whitespace-nowrap ${
                        state.cutawayMode
                          ? 'bg-sky-700 text-white border-sky-700'
                          : 'bg-stone-50 dark:bg-slate-800 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700'
                      }`}
                      title="Cutaway internal condenser view"
                    >
                      <Layers className="w-3 h-3" />
                      <span>Cutaway</span>
                    </button>
                  )}

                  {onToggleSimulation && (
                    <button
                      type="button"
                      onClick={() => onToggleSimulation(!state.simulationRunning)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md bg-stone-100 dark:bg-slate-800 text-stone-800 dark:text-slate-100 hover:bg-stone-200 whitespace-nowrap"
                    >
                      {state.simulationRunning ? (
                        <Pause className="w-3 h-3" />
                      ) : (
                        <Play className="w-3 h-3" />
                      )}
                      <span>{state.simulationRunning ? 'Pause' : 'Play'}</span>
                    </button>
                  )}

                  {onChangeSpeed && (
                    <div className="flex items-center gap-0.5 bg-stone-100 dark:bg-slate-800 rounded-md p-0.5">
                      {[1, 2, 5].map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => onChangeSpeed(spd)}
                          className={`px-1.5 py-0.5 text-[11px] font-mono rounded whitespace-nowrap ${
                            state.simulationSpeed === spd
                              ? 'bg-white dark:bg-slate-700 text-stone-900 dark:text-white shadow-xs'
                              : 'text-stone-600 dark:text-slate-400'
                          }`}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Row 2: Seasonal Controls (Rainy / Winter / Summer) & Day / Night Lighting */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-stone-100 dark:border-slate-800">
                {onChangeSeason && (
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-stone-500 dark:text-slate-400 mr-1">
                      Season:
                    </span>
                    {(
                      [
                        { id: 'kharif', label: 'Rainy', Icon: CloudRain },
                        { id: 'rabi', label: 'Winter', Icon: Snowflake },
                        { id: 'zaid', label: 'Summer', Icon: Sun },
                      ] as const
                    ).map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onChangeSeason(id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          state.environment.season === id
                            ? 'bg-emerald-900 text-white dark:bg-emerald-700'
                            : 'bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-300 hover:bg-stone-200'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {onChangeDayNight && (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1 bg-stone-100 dark:bg-slate-800 rounded-md p-0.5">
                      <button
                        type="button"
                        onClick={() => onChangeDayNight('day', 13)}
                        className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded whitespace-nowrap ${
                          state.dayNightMode === 'day'
                            ? 'bg-amber-500 text-white'
                            : 'text-stone-700 dark:text-slate-300'
                        }`}
                        title="Daylight lighting"
                      >
                        <Sun className="w-3.5 h-3.5" />
                        <span>Day</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeDayNight('night', 22)}
                        className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded whitespace-nowrap ${
                          state.dayNightMode === 'night'
                            ? 'bg-indigo-700 text-white'
                            : 'text-stone-700 dark:text-slate-300'
                        }`}
                        title="Night floodlights & stars"
                      >
                        <Moon className="w-3.5 h-3.5" />
                        <span>Night</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeDayNight('auto')}
                        className={`px-2 py-1 text-xs font-medium rounded whitespace-nowrap ${
                          state.dayNightMode === 'auto'
                            ? 'bg-white dark:bg-slate-700 text-stone-900 dark:text-white shadow-xs'
                            : 'text-stone-600 dark:text-slate-400'
                        }`}
                      >
                        Auto
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-stone-600 dark:text-slate-300 tabular-nums">
                      <span>{String(Math.floor(state.simTimeHours)).padStart(2, '0')}:00</span>
                      <input
                        type="range"
                        min={0}
                        max={23}
                        step={1}
                        value={Math.round(state.simTimeHours)}
                        onChange={(e) => onChangeDayNight('auto', Number(e.target.value))}
                        className="w-20 agri-slider bg-stone-200 dark:bg-slate-700"
                        aria-label="Time of day hour"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live Solar-to-Water-to-Crop Pipeline Stepper */}
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {pipelineStages.map((st, idx) => {
            const Icon = st.Icon;
            return (
              <div
                key={st.label}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs ${
                  st.active
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-950 dark:text-emerald-200'
                    : 'bg-stone-50 dark:bg-slate-800/60 border-stone-200 dark:border-slate-700 text-stone-500 dark:text-slate-400'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    st.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-400'
                  }`}
                />
                <div className="min-w-0">
                  <div className="font-medium truncate">
                    {idx + 1}. {st.label}
                  </div>
                  <div className="font-mono text-[11px] tabular-nums truncate opacity-80">
                    {st.sub}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
