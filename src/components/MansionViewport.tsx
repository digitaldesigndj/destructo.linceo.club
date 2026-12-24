import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import type { BlockKind, FloorLayer, MansionBlueprint, VoxelBlock } from '../data/mansionBlueprint';
import { createBlockMaterialLibrary } from '../utils/textures';

export type CutawayMode = 'all' | FloorLayer;
export type DestructPhase = 'idle' | 'countdown' | 'destroyed';

export interface CameraRequest {
  id: number;
  position: [number, number, number];
  target: [number, number, number];
}

interface MansionViewportProps {
  blueprint: MansionBlueprint;
  cutaway: CutawayMode;
  onCutawayChange: (mode: CutawayMode) => void;
  trapsOpen: boolean;
  onToggleTraps: () => void;
  passagesOpen: boolean;
  onTogglePassages: () => void;
  destructPhase: DestructPhase;
  countdownSeconds: number;
  onTriggerDestruct: () => void;
  onRebuild: () => void;
  cannonFireCount: number;
  onFireCannon: () => void;
  cameraRequest: CameraRequest | null;
}

const LAYER_ORDER: Record<FloorLayer, number> = {
  basement: 0,
  foundation: 1,
  ground: 2,
  upper: 3,
  roof: 4,
};

const CUTAWAY_MAX_ORDER: Record<CutawayMode, number> = {
  basement: 0,
  foundation: 1,
  ground: 2,
  upper: 3,
  roof: 4,
  all: 4,
};

const CUTAWAY_LABELS: Array<{ id: CutawayMode; label: string }> = [
  { id: 'all', label: 'All Floors' },
  { id: 'roof', label: 'Roof' },
  { id: 'upper', label: 'Upper' },
  { id: 'ground', label: 'Ground' },
  { id: 'basement', label: 'Basement' },
];

const CAMERA_PRESETS: Array<{
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  cutaway?: CutawayMode;
}> = [
  { id: 'exterior', label: 'Exterior', position: [25, 19, 30], target: [0, 5, 1], cutaway: 'all' },
  { id: 'foyer', label: 'Foyer Traps', position: [10, 8, 16], target: [0, 0.5, 5], cutaway: 'ground' },
  { id: 'secret', label: 'Secret Passage', position: [-16, 8, 9], target: [-6.5, 2, -2], cutaway: 'ground' },
  { id: 'core', label: 'TNT Core', position: [12, 5, 13], target: [0, -2.5, 0], cutaway: 'basement' },
  { id: 'cannon', label: 'TNT Cannon', position: [16, 7.5, 24], target: [7, 1.5, 14], cutaway: 'all' },
  { id: 'spire', label: 'Control Room', position: [13, 14, 14], target: [0, 7.5, 0], cutaway: 'upper' },
];

const _dummy = new THREE.Object3D();
const _vec3 = new THREE.Vector3();
const _targetVec3 = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function getSubPartGeometry(kind: BlockKind): THREE.BufferGeometry {
  switch (kind) {
    case 'iron_trapdoor':
    case 'crimson_trapdoor':
      return new THREE.BoxGeometry(0.98, 0.18, 0.98);
    case 'redstone_wire':
      return new THREE.BoxGeometry(0.86, 0.08, 0.86);
    case 'repeater':
    case 'comparator':
      return new THREE.BoxGeometry(0.92, 0.16, 0.92);
    case 'red_carpet':
      return new THREE.BoxGeometry(1.0, 0.08, 1.0);
    case 'stone_pressure_plate':
      return new THREE.BoxGeometry(0.84, 0.09, 0.84);
    case 'crimson_button':
      return new THREE.BoxGeometry(0.38, 0.18, 0.28);
    case 'lever':
      return new THREE.BoxGeometry(0.32, 0.45, 0.32);
    case 'ladder':
      return new THREE.BoxGeometry(0.86, 0.98, 0.12);
    case 'iron_bars':
      return new THREE.BoxGeometry(0.18, 1.0, 0.18);
    case 'copper_rod':
      return new THREE.CylinderGeometry(0.1, 0.14, 1.0, 8);
    case 'redstone_torch':
      return new THREE.BoxGeometry(0.18, 0.65, 0.18);
    default:
      return new THREE.BoxGeometry(1, 1, 1);
  }
}

function getSubPartOffsetY(kind: BlockKind): number {
  switch (kind) {
    case 'iron_trapdoor':
    case 'crimson_trapdoor':
      return 0.41;
    case 'redstone_wire':
    case 'red_carpet':
      return -0.46;
    case 'stone_pressure_plate':
      return -0.45;
    case 'repeater':
    case 'comparator':
      return -0.42;
    case 'crimson_button':
      return -0.41;
    case 'lever':
      return -0.27;
    default:
      return 0;
  }
}

export function MansionViewport({
  blueprint,
  cutaway,
  onCutawayChange,
  trapsOpen,
  onToggleTraps,
  passagesOpen,
  onTogglePassages,
  destructPhase,
  countdownSeconds,
  onTriggerDestruct,
  onRebuild,
  cannonFireCount,
  onFireCannon,
  cameraRequest,
}: MansionViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [dockOpen, setDockOpen] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  const stateRef = useRef({
    cutaway,
    trapsOpen,
    passagesOpen,
    destructPhase,
    countdownSeconds,
    cannonFireCount,
  });
  stateRef.current = { cutaway, trapsOpen, passagesOpen, destructPhase, countdownSeconds, cannonFireCount };

  const cameraGoalRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    active: boolean;
  }>({
    pos: new THREE.Vector3(25, 19, 30),
    target: new THREE.Vector3(0, 5, 1),
    active: false,
  });

  const lastCameraReqIdRef = useRef<number>(-1);
  const onDemandWakeRef = useRef<() => void>(() => {});

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (cameraRequest && cameraRequest.id !== lastCameraReqIdRef.current) {
      lastCameraReqIdRef.current = cameraRequest.id;
      cameraGoalRef.current.pos.set(...cameraRequest.position);
      cameraGoalRef.current.target.set(...cameraRequest.target);
      cameraGoalRef.current.active = true;
      onDemandWakeRef.current();
    }
  }, [cameraRequest]);

  useEffect(() => {
    onDemandWakeRef.current();
  }, [cutaway, trapsOpen, passagesOpen, destructPhase, countdownSeconds, cannonFireCount]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#dce9f2');
    scene.fog = new THREE.FogExp2('#dce9f2', 0.0085);

    const width = mount.clientWidth || 1280;
    const height = mount.clientHeight || 720;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 260);
    camera.position.set(25, 19, 30);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const handleLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

    // Mandatory studio environment map for PBR sheen on redstone, gold, iron, copper
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 5, 1);
    controls.minDistance = 8;
    controls.maxDistance = 78;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    controls.addEventListener('start', () => {
      cameraGoalRef.current.active = false;
    });

    // Warm/cool 3-point lighting rig
    const hemi = new THREE.HemisphereLight('#d6ebff', '#577341', 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff2d6', 2.2);
    keyLight.position.set(28, 42, 24);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 110;
    keyLight.shadow.camera.left = -26;
    keyLight.shadow.camera.right = 26;
    keyLight.shadow.camera.top = 26;
    keyLight.shadow.camera.bottom = -26;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#c4dcf8', 0.7);
    rimLight.position.set(-24, 18, -28);
    scene.add(rimLight);

    // Core glow inside the basement vault
    const vaultLight = new THREE.PointLight('#ff4526', 6, 18, 1.5);
    vaultLight.position.set(0, -2.5, 0);
    scene.add(vaultLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const matLib = createBlockMaterialLibrary(maxAniso);

    // === NATURAL OUTDOOR GROUND & LANDSCAPING ===
    const terrainGroup = new THREE.Group();
    // Large rolling horizon ground with a recessed cutout area matching the mansion plot
    // so open foyer trap doors reveal the glowing obsidian TNT pit underneath
    const grassMat = new THREE.MeshStandardMaterial({
      map: matLib.groundTexture,
      roughness: 0.94,
      metalness: 0.0,
    });
    const addGrassStrip = (w: number, d: number, cx: number, cz: number) => {
      const g = new THREE.PlaneGeometry(w, d);
      const m = new THREE.Mesh(g, grassMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(cx, -0.52, cz);
      m.receiveShadow = true;
      terrainGroup.add(m);
      return g;
    };
    const grassGeo = addGrassStrip(240, 110, 0, -64.5); // North
    const grassGeoS = addGrassStrip(240, 110, 0, 64.5); // South
    const grassGeoW = addGrassStrip(108.5, 19, -65.75, 0); // West
    const grassGeoE = addGrassStrip(108.5, 19, 65.75, 0); // East

    // Raised stone entry path leading south from the mansion steps
    const pathGeo = new THREE.BoxGeometry(7.2, 0.14, 14);
    const pathMat = new THREE.MeshStandardMaterial({ color: '#6b6f75', roughness: 0.88 });
    const entryPath = new THREE.Mesh(pathGeo, pathMat);
    entryPath.position.set(0, -0.46, 18.8);
    entryPath.receiveShadow = true;
    terrainGroup.add(entryPath);

    // Soft contact grounding shadow beneath mansion plinth
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sctx = shadowCanvas.getContext('2d')!;
    const grad = sctx.createRadialGradient(64, 64, 24, 64, 64, 64);
    grad.addColorStop(0, 'rgba(15,20,25,0.42)');
    grad.addColorStop(1, 'rgba(15,20,25,0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 128, 128);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 30),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.5 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, -5.54, 0.5);
    terrainGroup.add(shadowPlane);

    // Composite procedural voxel trees surrounding the estate perimeter
    const trunkGeo = new THREE.BoxGeometry(1, 3.6, 1);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4028', roughness: 0.9 });
    const leafGeo1 = new THREE.BoxGeometry(4.2, 2.2, 4.2);
    const leafGeo2 = new THREE.BoxGeometry(2.6, 1.8, 2.6);
    const leafColors = ['#4d7c3e', '#588946', '#446d36'];
    const treePositions: Array<[number, number, number]> = [
      [-19, 14, 1.0], [-23, 3, 1.15], [-20, -13, 0.95], [-10, -19, 1.1],
      [11, -19, 1.05], [21, -12, 1.0], [23, 4, 1.12], [19, 15, 0.96],
      [-28, -4, 1.2], [29, -3, 1.18], [-15, 22, 0.92], [15, 22, 0.95],
    ];
    for (let i = 0; i < treePositions.length; i++) {
      const [tx, tz, sc] = treePositions[i];
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 1.8;
      trunk.castShadow = !isSoftwareGl;
      trunk.receiveShadow = true;
      tree.add(trunk);

      const leafMat = new THREE.MeshStandardMaterial({ color: leafColors[i % leafColors.length], roughness: 0.88 });
      const crown1 = new THREE.Mesh(leafGeo1, leafMat);
      crown1.position.y = 4.2;
      crown1.castShadow = !isSoftwareGl;
      tree.add(crown1);

      const crown2 = new THREE.Mesh(leafGeo2, leafMat);
      crown2.position.y = 5.9;
      crown2.castShadow = !isSoftwareGl;
      tree.add(crown2);

      tree.position.set(tx, -0.52, tz);
      tree.scale.setScalar(sc);
      terrainGroup.add(tree);
    }

    scene.add(terrainGroup);

    // === VOXEL MANSION LAYERS & ANIMATED MECHANISM GROUPS ===
    const layerGroups: Record<FloorLayer, THREE.Group> = {
      basement: new THREE.Group(),
      foundation: new THREE.Group(),
      ground: new THREE.Group(),
      upper: new THREE.Group(),
      roof: new THREE.Group(),
    };
    (Object.keys(layerGroups) as FloorLayer[]).forEach((l) => scene.add(layerGroups[l]));

    const trapDoorPivots: THREE.Group[] = [];
    const secretLibraryMeshes: Array<{ mesh: THREE.Object3D; basePos: THREE.Vector3 }> = [];
    const secretThroneMeshes: Array<{ mesh: THREE.Object3D; basePos: THREE.Vector3 }> = [];
    const beaconMeshes: THREE.Mesh[] = [];
    const coreTntMeshes: THREE.Mesh[] = [];
    const blastableMeshes: Array<{
      mesh: THREE.Object3D;
      layer: FloorLayer;
      isObsidian: boolean;
    }> = [];

    const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    const createdGeos: THREE.BufferGeometry[] = [unitBoxGeo, grassGeo, grassGeoS, grassGeoW, grassGeoE, pathGeo, trunkGeo, leafGeo1, leafGeo2];
    const subGeoCache = new Map<BlockKind, THREE.BufferGeometry>();

    const getGeo = (kind: BlockKind, isSubPart?: boolean) => {
      if (!isSubPart) return unitBoxGeo;
      let g = subGeoCache.get(kind);
      if (!g) {
        g = getSubPartGeometry(kind);
        subGeoCache.set(kind, g);
        createdGeos.push(g);
      }
      return g;
    };

    // Group purely static blocks by (layer, kind) for ultra-fast InstancedMesh batching
    const staticBuckets = new Map<string, { layer: FloorLayer; kind: BlockKind; items: VoxelBlock[] }>();
    const instancedByLayer: Array<{
      mesh: THREE.InstancedMesh;
      layer: FloorLayer;
      kind: BlockKind;
    }> = [];

    for (const blk of blueprint.blocks) {
      const isTrap =
        blk.mechanism === 'trap_foyer' ||
        blk.mechanism === 'trap_wings' ||
        blk.mechanism === 'secret_hatch';
      const isDynamic =
        (isTrap && (blk.kind === 'iron_trapdoor' || blk.kind === 'crimson_trapdoor')) ||
        blk.mechanism === 'secret_library' ||
        blk.mechanism === 'secret_throne' ||
        blk.mechanism === 'beacon_lamp' ||
        blk.kind === 'tnt';

      if (!isDynamic) {
        const bk = `${blk.layer}|${blk.kind}`;
        let bucket = staticBuckets.get(bk);
        if (!bucket) {
          bucket = { layer: blk.layer, kind: blk.kind, items: [] };
          staticBuckets.set(bk, bucket);
        }
        bucket.items.push(blk);
        continue;
      }

      const geo = getGeo(blk.kind, blk.isSubPart);
      const mat = matLib.materials[blk.kind];

      if (isTrap && (blk.kind === 'iron_trapdoor' || blk.kind === 'crimson_trapdoor')) {
        // Pivot on north edge so trapdoor swings downward like Minecraft
        const pivot = new THREE.Group();
        pivot.position.set(blk.x, blk.y + 0.41, blk.z - 0.48);
        const leaf = new THREE.Mesh(geo, mat);
        leaf.position.set(0, 0, 0.48);
        leaf.castShadow = !isSoftwareGl;
        leaf.receiveShadow = true;
        pivot.add(leaf);
        layerGroups[blk.layer].add(pivot);
        trapDoorPivots.push(pivot);
        blastableMeshes.push({ mesh: pivot, layer: blk.layer, isObsidian: false });
        continue;
      }

      const mesh = new THREE.Mesh(geo, mat);
      const offY = blk.isSubPart ? getSubPartOffsetY(blk.kind) : 0;
      mesh.position.set(blk.x, blk.y + offY, blk.z);
      mesh.castShadow = !isSoftwareGl && blk.kind !== 'red_stained_glass';
      mesh.receiveShadow = true;
      layerGroups[blk.layer].add(mesh);

      if (blk.mechanism === 'secret_library') {
        secretLibraryMeshes.push({ mesh, basePos: mesh.position.clone() });
      }
      if (blk.mechanism === 'secret_throne') {
        secretThroneMeshes.push({ mesh, basePos: mesh.position.clone() });
      }
      if (blk.mechanism === 'beacon_lamp') {
        beaconMeshes.push(mesh);
      }
      if (blk.kind === 'tnt') {
        coreTntMeshes.push(mesh);
      }
      blastableMeshes.push({ mesh, layer: blk.layer, isObsidian: blk.kind === 'obsidian' });
    }

    // Flush static InstancedMeshes
    for (const bucket of staticBuckets.values()) {
      const { layer, kind, items } = bucket;
      const isSub = items[0].isSubPart;
      const geo = getGeo(kind, isSub);
      const mat = matLib.materials[kind];
      const im = new THREE.InstancedMesh(geo, mat, items.length);
      im.castShadow = !isSoftwareGl && kind !== 'red_stained_glass' && kind !== 'red_carpet' && kind !== 'water';
      im.receiveShadow = true;
      const offY = isSub ? getSubPartOffsetY(kind) : 0;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        _dummy.position.set(it.x, it.y + offY, it.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        im.setMatrixAt(i, _dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      layerGroups[layer].add(im);
      instancedByLayer.push({ mesh: im, layer, kind });
    }

    // Double doors upper leaves (visual fidelity matching datapack half=upper)
    const doorGeo = new THREE.BoxGeometry(0.98, 1.0, 0.2);
    createdGeos.push(doorGeo);
    const doorMat = matLib.materials.crimson_door;
    const upperDoorCoords: Array<[number, number, number]> = [
      [-1, 2, 9], [0, 2, 9], [0, 8, 9],
    ];
    for (const [dx, dy, dz] of upperDoorCoords) {
      const dm = new THREE.Mesh(doorGeo, doorMat);
      dm.position.set(dx, dy, dz);
      const lyr: FloorLayer = dy < 6 ? 'ground' : 'upper';
      layerGroups[lyr].add(dm);
    }

    // === EXPLOSION DEBRIS & SMOKE PARTICLES ===
    const debrisGroup = new THREE.Group();
    scene.add(debrisGroup);
    const debrisGeo = new THREE.BoxGeometry(0.85, 0.85, 0.85);
    createdGeos.push(debrisGeo);
    interface DebrisItem {
      mesh: THREE.Mesh;
      vel: THREE.Vector3;
      rotVel: THREE.Vector3;
      active: boolean;
    }
    const debrisColors = ['#c93028', '#a1160e', '#3c3a42', '#702c40', '#f5f2eb'];
    const debrisMats = debrisColors.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 })
    );
    const debrisPool: DebrisItem[] = [];
    for (let i = 0; i < 64; i++) {
      const dm = new THREE.Mesh(debrisGeo, debrisMats[i % debrisMats.length]);
      dm.visible = false;
      dm.castShadow = !isSoftwareGl;
      debrisGroup.add(dm);
      debrisPool.push({
        mesh: dm,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        active: false,
      });
    }

    const smokeGeo = new THREE.BoxGeometry(1.4, 1.4, 1.4);
    createdGeos.push(smokeGeo);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: '#47474d',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const smokePool: Array<{ mesh: THREE.Mesh; life: number; maxLife: number; vel: THREE.Vector3 }> = [];
    for (let i = 0; i < 32; i++) {
      const sm = new THREE.Mesh(smokeGeo, smokeMat);
      sm.visible = false;
      debrisGroup.add(sm);
      smokePool.push({ mesh: sm, life: 0, maxLife: 1.5, vel: new THREE.Vector3() });
    }

    const blastFlash = new THREE.PointLight('#ff943b', 0, 48, 1.2);
    blastFlash.position.set(0, 6, 0);
    scene.add(blastFlash);

    // === TNT CANNON PROJECTILE & MUZZLE FLASH ===
    const cannonFlash = new THREE.PointLight('#ff9e38', 0, 26, 1.4);
    cannonFlash.position.set(7, 2.2, 15.8);
    scene.add(cannonFlash);

    const shellGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
    createdGeos.push(shellGeo);
    interface CannonShell {
      mesh: THREE.Mesh;
      vel: THREE.Vector3;
      rotVel: THREE.Vector3;
      age: number;
      active: boolean;
    }
    const cannonShells: CannonShell[] = [];
    for (let i = 0; i < 6; i++) {
      const sm = new THREE.Mesh(shellGeo, matLib.materials.tnt);
      sm.visible = false;
      sm.castShadow = !isSoftwareGl;
      debrisGroup.add(sm);
      cannonShells.push({
        mesh: sm,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        age: 0,
        active: false,
      });
    }

    const launchCannonShell = () => {
      cannonFlash.position.set(7, 2.2, 15.8);
      cannonFlash.intensity = 90;
      const shell = cannonShells.find((c) => !c.active) ?? cannonShells[0];
      shell.active = true;
      shell.age = 0;
      shell.mesh.visible = true;
      shell.mesh.material = matLib.materials.tnt;
      shell.mesh.position.set(7, 1.75, 14.8);
      shell.mesh.rotation.set(0, 0, 0);
      shell.vel.set((Math.random() - 0.5) * 1.4, 11.2, 24.5);
      shell.rotVel.set(2.4, (Math.random() - 0.5) * 2.0, (Math.random() - 0.5) * 1.4);
      // Spawn thick muzzle smoke puff
      for (let i = 0; i < 5; i++) {
        const free = smokePool.find((s) => s.life <= 0);
        if (!free) break;
        free.life = 0.01;
        free.maxLife = 1.0 + Math.random() * 0.6;
        free.mesh.visible = true;
        free.mesh.position.set(7 + (Math.random() - 0.5) * 0.8, 1.8 + Math.random() * 0.5, 15.5 + Math.random() * 0.6);
        free.vel.set((Math.random() - 0.5) * 2.4, 2.2 + Math.random() * 2.5, 4.5 + Math.random() * 3.5);
      }
    };

    const spawnImpactBurst = (ix: number, iz: number) => {
      cannonFlash.position.set(ix, 2.2, iz);
      cannonFlash.intensity = 120;
      for (let i = 0; i < 8; i++) {
        const free = smokePool.find((s) => s.life <= 0);
        if (!free) break;
        free.life = 0.01;
        free.maxLife = 1.3 + Math.random() * 0.9;
        free.mesh.visible = true;
        free.mesh.position.set(ix + (Math.random() - 0.5) * 2.2, 0.5 + Math.random() * 1.2, iz + (Math.random() - 0.5) * 2.2);
        free.vel.set((Math.random() - 0.5) * 5.0, 4.0 + Math.random() * 5.5, (Math.random() - 0.5) * 5.0);
      }
      for (let i = 0; i < 12; i++) {
        const d = debrisPool.find((item) => !item.active);
        if (!d) break;
        d.active = true;
        d.mesh.visible = true;
        d.mesh.position.set(ix, 0.4, iz);
        const a = Math.random() * Math.PI * 2;
        const spd = 4 + Math.random() * 8;
        d.vel.set(Math.cos(a) * spd, 7 + Math.random() * 9, Math.sin(a) * spd);
        d.rotVel.set((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
      }
    };

    let prevPhase: DestructPhase = 'idle';
    let prevCannonCount = stateRef.current.cannonFireCount;
    let trapOpenAmount = 0;
    let passageOpenAmount = 0;
    let smokeTimer = 0;

    const triggerBlastBurst = () => {
      blastFlash.intensity = 160;
      for (let i = 0; i < debrisPool.length; i++) {
        const d = debrisPool[i];
        d.active = true;
        d.mesh.visible = true;
        const angle = (i / debrisPool.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const speed = 7 + Math.random() * 14;
        d.mesh.position.set(
          (Math.random() - 0.5) * 14,
          1 + Math.random() * 11,
          (Math.random() - 0.5) * 11
        );
        d.vel.set(Math.cos(angle) * speed, 8 + Math.random() * 13, Math.sin(angle) * speed);
        d.rotVel.set((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
      }
      for (let i = 0; i < smokePool.length; i++) {
        const s = smokePool[i];
        s.life = 0.01;
        s.maxLife = 1.6 + Math.random() * 1.4;
        s.mesh.visible = true;
        s.mesh.position.set((Math.random() - 0.5) * 14, 2 + Math.random() * 10, (Math.random() - 0.5) * 12);
        s.vel.set((Math.random() - 0.5) * 4, 4 + Math.random() * 6, (Math.random() - 0.5) * 4);
      }
    };

    const resetDebris = () => {
      for (const d of debrisPool) {
        d.active = false;
        d.mesh.visible = false;
      }
      for (const s of smokePool) {
        s.life = 0;
        s.mesh.visible = false;
      }
      blastFlash.intensity = 0;
    };

    const applyVisibility = (cut: CutawayMode, phase: DestructPhase) => {
      const maxOrder = CUTAWAY_MAX_ORDER[cut];
      const destroyed = phase === 'destroyed';
      (Object.keys(layerGroups) as FloorLayer[]).forEach((lyr) => {
        if (destroyed && (lyr === 'ground' || lyr === 'upper' || lyr === 'roof')) {
          layerGroups[lyr].visible = false;
        } else {
          layerGroups[lyr].visible = LAYER_ORDER[lyr] <= maxOrder;
        }
      });

      // Keep obsidian vault foundation dramatic after self-destruct
      for (const item of instancedByLayer) {
        if (destroyed && item.layer === 'foundation' && item.kind !== 'polished_blackstone_bricks') {
          item.mesh.visible = false;
        } else if (destroyed && item.layer === 'basement' && item.kind !== 'obsidian' && item.kind !== 'polished_blackstone') {
          item.mesh.visible = false;
        } else {
          item.mesh.visible = true;
        }
      }
      for (const b of blastableMeshes) {
        if (destroyed && !b.isObsidian && (b.layer === 'basement' || b.layer === 'foundation')) {
          b.mesh.visible = false;
        } else {
          b.mesh.visible = true;
        }
      }
      // Hide grass plane when inspecting basement cutaway so the obsidian vault stands unobstructed
      terrainGroup.visible = cut !== 'basement';
    };

    // Resize handling
    const handleResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || 1280;
      const h = mount.clientHeight || 720;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      wakeLoop();
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(mount);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Coalesced render / animation pacing (software-WebGL safe)
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    let loopRunning = false;
    const wakeLoop = () => {
      if (disposed || loopRunning) return;
      loopRunning = true;
      lastTime = performance.now();
      frameId = requestAnimationFrame(step);
    };
    onDemandWakeRef.current = wakeLoop;
    controls.addEventListener('change', wakeLoop);

    const step = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      elapsed += dt;

      const { cutaway: cut, trapsOpen: tOpen, passagesOpen: pOpen, destructPhase: dPhase, cannonFireCount: cCount } = stateRef.current;

      if (cCount > prevCannonCount) {
        launchCannonShell();
        prevCannonCount = cCount;
      }

      if (dPhase === 'destroyed' && prevPhase !== 'destroyed') {
        triggerBlastBurst();
      } else if (dPhase === 'idle' && prevPhase !== 'idle') {
        resetDebris();
      }
      prevPhase = dPhase;

      applyVisibility(cut, dPhase);

      let keepAnimating = false;

      // Smooth camera preset glide
      if (cameraGoalRef.current.active) {
        const k = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(cameraGoalRef.current.pos, k);
        controls.target.lerp(cameraGoalRef.current.target, k);
        if (
          camera.position.distanceTo(cameraGoalRef.current.pos) < 0.08 &&
          controls.target.distanceTo(cameraGoalRef.current.target) < 0.08
        ) {
          cameraGoalRef.current.active = false;
        } else {
          keepAnimating = true;
        }
      }

      // Smooth trap door hinge rotation
      const targetTrap = tOpen ? 1 : 0;
      const nextTrap = THREE.MathUtils.damp(trapOpenAmount, targetTrap, 10, dt);
      if (Math.abs(nextTrap - targetTrap) > 0.002) keepAnimating = true;
      trapOpenAmount = nextTrap;
      const trapAngle = trapOpenAmount * (Math.PI * 0.48);
      for (const pivot of trapDoorPivots) {
        pivot.rotation.x = trapAngle;
      }

      // Smooth secret passage piston retraction
      const targetPassage = pOpen ? 1 : 0;
      const nextPassage = THREE.MathUtils.damp(passageOpenAmount, targetPassage, 7, dt);
      if (Math.abs(nextPassage - targetPassage) > 0.002) keepAnimating = true;
      passageOpenAmount = nextPassage;

      for (const item of secretLibraryMeshes) {
        item.mesh.position.set(
          item.basePos.x - passageOpenAmount * 1.9,
          item.basePos.y,
          item.basePos.z - passageOpenAmount * 0.9
        );
      }
      for (const item of secretThroneMeshes) {
        item.mesh.position.set(
          item.basePos.x + passageOpenAmount * 2.1,
          item.basePos.y,
          item.basePos.z
        );
      }

      // Self-destruct countdown visuals (flashing primed TNT + smoke plumes)
      if (dPhase === 'countdown') {
        keepAnimating = true;
        const flashOn = Math.floor(elapsed * 7) % 2 === 0;
        for (const tnt of coreTntMeshes) {
          tnt.material = flashOn ? matLib.primedTntMaterial : matLib.materials.tnt;
        }
        for (const lamp of beaconMeshes) {
          lamp.scale.setScalar(flashOn ? 1.12 : 1.0);
        }
        vaultLight.intensity = flashOn ? 18 : 6;
        smokeTimer += dt;
        if (smokeTimer > 0.14) {
          smokeTimer = 0;
          const free = smokePool.find((s) => s.life <= 0);
          if (free) {
            free.life = 0.01;
            free.maxLife = 1.4;
            free.mesh.visible = true;
            free.mesh.position.set((Math.random() - 0.5) * 3, 18.2, (Math.random() - 0.5) * 3);
            free.vel.set((Math.random() - 0.5) * 1.5, 4.5 + Math.random() * 2, (Math.random() - 0.5) * 1.5);
          }
        }
      } else {
        for (const tnt of coreTntMeshes) {
          if (tnt.material !== matLib.materials.tnt) tnt.material = matLib.materials.tnt;
        }
        for (const lamp of beaconMeshes) {
          if (lamp.scale.x !== 1) lamp.scale.setScalar(1);
        }
        vaultLight.intensity = 6;
      }

      // Blast flash decay & debris physics
      if (blastFlash.intensity > 0.2) {
        blastFlash.intensity *= Math.exp(-3.5 * dt);
        keepAnimating = true;
      } else {
        blastFlash.intensity = 0;
      }

      for (const d of debrisPool) {
        if (!d.active) continue;
        keepAnimating = true;
        d.vel.y -= 24 * dt;
        d.mesh.position.addScaledVector(d.vel, dt);
        d.mesh.rotation.x += d.rotVel.x * dt;
        d.mesh.rotation.y += d.rotVel.y * dt;
        d.mesh.rotation.z += d.rotVel.z * dt;
        if (d.mesh.position.y < -0.1) {
          d.mesh.position.y = -0.1;
          d.vel.y *= -0.35;
          d.vel.x *= 0.65;
          d.vel.z *= 0.65;
          d.rotVel.multiplyScalar(0.65);
          if (Math.abs(d.vel.y) < 0.8 && d.vel.lengthSq() < 1.2) {
            d.active = false;
          }
        }
      }

      if (cannonFlash.intensity > 0.2) {
        cannonFlash.intensity *= Math.exp(-5.0 * dt);
        keepAnimating = true;
      } else {
        cannonFlash.intensity = 0;
      }

      for (const sh of cannonShells) {
        if (!sh.active) continue;
        keepAnimating = true;
        sh.age += dt;
        sh.vel.y -= 20 * dt;
        sh.mesh.position.addScaledVector(sh.vel, dt);
        sh.mesh.rotation.x += sh.rotVel.x * dt;
        sh.mesh.rotation.y += sh.rotVel.y * dt;
        sh.mesh.rotation.z += sh.rotVel.z * dt;
        // Flash primed shell before detonation
        const flashOn = Math.floor(sh.age * 10) % 2 === 0;
        sh.mesh.material = flashOn ? matLib.primedTntMaterial : matLib.materials.tnt;
        if (sh.mesh.position.y <= 0 || sh.age >= 2.6) {
          sh.active = false;
          sh.mesh.visible = false;
          spawnImpactBurst(sh.mesh.position.x, sh.mesh.position.z);
        }
      }

      for (const s of smokePool) {
        if (s.life <= 0) continue;
        keepAnimating = true;
        s.life += dt;
        if (s.life >= s.maxLife) {
          s.life = 0;
          s.mesh.visible = false;
          continue;
        }
        s.mesh.position.addScaledVector(s.vel, dt);
        const p = s.life / s.maxLife;
        s.mesh.scale.setScalar(0.8 + p * 2.2);
      }

      // Keep OrbitControls damping alive on real GPUs
      const prevCam = _vec3.copy(camera.position);
      const prevTgt = _targetVec3.copy(controls.target);
      controls.update();
      if (
        !isSoftwareGl &&
        (prevCam.distanceToSquared(camera.position) > 0.00001 ||
          prevTgt.distanceToSquared(controls.target) > 0.00001)
      ) {
        keepAnimating = true;
      }

      renderer.render(scene, camera);

      if (keepAnimating) {
        if (isSoftwareGl) afterDraw(step);
        else frameId = requestAnimationFrame(step);
      } else {
        loopRunning = false;
      }
    };

    wakeLoop();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
      createdGeos.forEach((g) => g.dispose());
      debrisMats.forEach((m) => m.dispose());
      smokeMat.dispose();
      grassMat.dispose();
      pathMat.dispose();
      trunkMat.dispose();
      shadowTex.dispose();
      envTex.dispose();
      matLib.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [blueprint]);

  const handlePresetClick = (preset: (typeof CAMERA_PRESETS)[number]) => {
    if (preset.cutaway) onCutawayChange(preset.cutaway);
    cameraGoalRef.current.pos.set(...preset.position);
    cameraGoalRef.current.target.set(...preset.target);
    cameraGoalRef.current.active = true;
    onDemandWakeRef.current();
  };

  return (
    <div className="relative w-full h-full bg-[#dce9f2] overflow-hidden select-none">
      {/* Dedicated isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#181a20]/90 text-white z-20 p-6 text-center">
          <div>
            <p className="text-lg font-semibold mb-1">3D viewport paused</p>
            <p className="text-sm text-zinc-300">WebGL context was lost. Refresh the page to restore the interactive preview.</p>
          </div>
        </div>
      )}

      {/* Minimal unboxed spec caption in top-left */}
      <div className="pointer-events-none absolute top-4 left-5 z-10 text-xs font-medium text-zinc-800 bg-white/80 px-3 py-1.5 rounded-md border border-zinc-900/10 tabular-nums">
        <span>{blueprint.stats.totalBlocks.toLocaleString()} blocks</span>
        <span className="mx-1.5 text-zinc-400" aria-hidden="true">·</span>
        <span>{blueprint.stats.tntCount} TNT</span>
        <span className="mx-1.5 text-zinc-400" aria-hidden="true">·</span>
        <span>{blueprint.stats.trapdoorCount} trap doors</span>
      </div>

      {/* Countdown alert banner ONLY when actively armed */}
      {destructPhase === 'countdown' && (
        <div
          role="alert"
          className="absolute top-4 left-1/2 -translate-x-1/2 z-20 px-5 py-2.5 rounded-lg bg-[#991b1b] text-white border border-red-300/30 shadow-lg flex items-center gap-3"
        >
          <span className="text-sm font-semibold tracking-wide tabular-nums">
            Self-destruct in {countdownSeconds}s
          </span>
          <button
            type="button"
            onClick={onRebuild}
            className="px-2.5 py-1 text-xs font-medium bg-white/15 hover:bg-white/25 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Abort
          </button>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96vw]">
        <button
          type="button"
          onClick={() => setDockOpen((prev) => !prev)}
          className="mb-1.5 px-3 py-1 rounded-t-md text-xs font-medium text-zinc-200 bg-[#14161b]/90 hover:bg-[#1f232b] border border-white/10 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          aria-expanded={dockOpen}
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
        </button>

        {dockOpen && (
          <div className="bg-[#14161b]/92 border border-white/12 rounded-xl px-4 py-3 shadow-2xl flex flex-wrap lg:flex-nowrap items-center gap-4 text-xs text-zinc-100">
            {/* Floor Cutaway */}
            <div className="flex items-center gap-1 bg-white/6 p-1 rounded-lg">
              {CUTAWAY_LABELS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onCutawayChange(item.id)}
                  className={`px-2.5 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cutaway === item.id
                      ? 'bg-white text-zinc-950'
                      : 'text-zinc-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="hidden lg:block w-px h-6 bg-white/12 shrink-0" aria-hidden="true" />

            {/* Camera Views */}
            <div className="flex items-center gap-1">
              {CAMERA_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handlePresetClick(preset)}
                  className="px-2.5 py-1.5 rounded-md text-zinc-300 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="hidden lg:block w-px h-6 bg-white/12 shrink-0" aria-hidden="true" />

            {/* Interactive Mansion Actions */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleTraps}
                className={`px-3 py-1.5 rounded-md font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  trapsOpen
                    ? 'bg-amber-500 text-zinc-950 border-amber-400'
                    : 'bg-white/8 text-zinc-100 border-white/12 hover:bg-white/14'
                }`}
              >
                {trapsOpen ? 'Close Traps' : 'Open Traps'}
              </button>

              <button
                type="button"
                onClick={onTogglePassages}
                className={`px-3 py-1.5 rounded-md font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  passagesOpen
                    ? 'bg-sky-400 text-zinc-950 border-sky-300'
                    : 'bg-white/8 text-zinc-100 border-white/12 hover:bg-white/14'
                }`}
              >
                {passagesOpen ? 'Seal Passages' : 'Secret Passages'}
              </button>

              <button
                type="button"
                onClick={onFireCannon}
                disabled={destructPhase === 'destroyed'}
                className="px-3 py-1.5 rounded-md font-medium border bg-orange-600 text-white border-orange-500 hover:bg-orange-500 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Fire Cannon
              </button>

              {destructPhase === 'destroyed' ? (
                <button
                  type="button"
                  onClick={onRebuild}
                  className="px-3 py-1.5 rounded-md font-semibold bg-white text-zinc-950 hover:bg-zinc-200 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Rebuild</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onTriggerDestruct}
                  disabled={destructPhase === 'countdown'}
                  className="px-3 py-1.5 rounded-md font-semibold bg-[#c81e1e] text-white hover:bg-[#dc2626] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {destructPhase === 'countdown' ? `Armed (${countdownSeconds})` : 'Self-Destruct'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
