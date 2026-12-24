import * as THREE from 'three';
import type { BlockKind } from '../data/mansionBlueprint';

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(size = 16): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function toTex(canvas: HTMLCanvasElement, maxAnisotropy: number, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function drawTntSide(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  const rand = seeded(101);
  // Base red vertical stripes
  for (let x = 0; x < 16; x++) {
    const shade = x % 4 === 0 ? '#a8231d' : x % 2 === 0 ? '#c93028' : '#da3c32';
    ctx.fillStyle = shade;
    ctx.fillRect(x, 0, 1, 16);
    for (let y = 0; y < 16; y++) {
      if (rand() > 0.72) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,220,200,0.09)' : 'rgba(40,0,0,0.14)';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  // White center label band
  ctx.fillStyle = '#e7e5e0';
  ctx.fillRect(0, 5, 16, 6);
  ctx.fillStyle = '#d4d0c8';
  ctx.fillRect(0, 5, 16, 1);
  ctx.fillRect(0, 10, 16, 1);
  // Crisp pixel "TNT"
  ctx.fillStyle = '#18181b';
  // T
  ctx.fillRect(2, 6, 3, 1);
  ctx.fillRect(3, 7, 1, 3);
  // N
  ctx.fillRect(6, 6, 1, 4);
  ctx.fillRect(9, 6, 1, 4);
  ctx.fillRect(7, 7, 1, 1);
  ctx.fillRect(8, 8, 1, 1);
  // T
  ctx.fillRect(11, 6, 3, 1);
  ctx.fillRect(12, 7, 1, 3);
  return toTex(c, maxAniso);
}

function drawTntTop(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  for (let x = 0; x < 16; x++) {
    for (let y = 0; y < 16; y++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#c93028' : '#b22720';
      ctx.fillRect(x, y, 1, 1);
    }
  }
  ctx.fillStyle = '#2d2926';
  ctx.fillRect(2, 2, 12, 12);
  ctx.fillStyle = '#4f4944';
  ctx.fillRect(4, 4, 8, 8);
  ctx.fillStyle = '#e7e5e0';
  ctx.fillRect(7, 7, 2, 2);
  return toTex(c, maxAniso);
}

function drawRedstoneBlock(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  const rand = seeded(202);
  ctx.fillStyle = '#9e130c';
  ctx.fillRect(0, 0, 16, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = rand();
      if (x === 0 || y === 0 || x === 15 || y === 15) {
        ctx.fillStyle = n > 0.5 ? '#6d0a06' : '#850e08';
      } else if (n > 0.78) {
        ctx.fillStyle = '#ef3c29';
      } else if (n > 0.52) {
        ctx.fillStyle = '#c81f14';
      } else if (n > 0.25) {
        ctx.fillStyle = '#a7140b';
      } else {
        ctx.fillStyle = '#820c06';
      }
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // Crystalline highlight glint
  ctx.fillStyle = '#ff6b57';
  ctx.fillRect(3, 3, 2, 2);
  ctx.fillRect(9, 10, 3, 2);
  ctx.fillRect(11, 4, 2, 1);
  return toTex(c, maxAniso);
}

function drawBrickTexture(
  base: string,
  mortar: string,
  hi: string,
  seed: number,
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  const rand = seeded(seed);
  ctx.fillStyle = mortar;
  ctx.fillRect(0, 0, 16, 16);
  const rows = [
    [0, 0, 7, 3], [8, 0, 8, 3],
    [0, 4, 3, 3], [4, 4, 7, 3], [12, 4, 4, 3],
    [0, 8, 7, 3], [8, 8, 8, 3],
    [0, 12, 3, 3], [4, 12, 7, 3], [12, 12, 4, 3],
  ];
  for (const [rx, ry, rw, rh] of rows) {
    ctx.fillStyle = base;
    ctx.fillRect(rx, ry, rw, rh);
    for (let x = rx; x < rx + rw; x++) {
      for (let y = ry; y < ry + rh; y++) {
        const n = rand();
        if (n > 0.8) {
          ctx.fillStyle = hi;
          ctx.fillRect(x, y, 1, 1);
        } else if (n < 0.18) {
          ctx.fillStyle = mortar;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }
  return toTex(c, maxAniso);
}

function drawNoiseTexture(
  colors: string[],
  seed: number,
  maxAniso: number,
  borderColor?: string
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  const rand = seeded(seed);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (borderColor && (x === 0 || y === 0 || x === 15 || y === 15)) {
        ctx.fillStyle = borderColor;
      } else {
        ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
      }
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return toTex(c, maxAniso);
}

function drawBookshelf(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  ctx.fillStyle = '#6f4f28';
  ctx.fillRect(0, 0, 16, 16);
  // Shelf planks
  ctx.fillStyle = '#8b6534';
  ctx.fillRect(0, 0, 16, 2);
  ctx.fillRect(0, 7, 16, 2);
  ctx.fillRect(0, 14, 16, 2);
  // Book spines
  const palette = ['#b8322b', '#2f5d8c', '#4c7c44', '#c9972e', '#6f4678', '#d5c7a3'];
  const rand = seeded(505);
  for (const rowY of [2, 9]) {
    let x = 1;
    while (x < 15) {
      const w = rand() > 0.65 ? 2 : 1;
      const h = rand() > 0.7 ? 4 : 5;
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.fillRect(x, rowY + (5 - h), w, h);
      x += w;
    }
  }
  return toTex(c, maxAniso);
}

function drawLamp(lit: boolean, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  ctx.fillStyle = lit ? '#f8be5a' : '#573620';
  ctx.fillRect(0, 0, 16, 16);
  // Dark wood/iron frame
  ctx.fillStyle = '#312218';
  ctx.fillRect(0, 0, 16, 2);
  ctx.fillRect(0, 14, 16, 2);
  ctx.fillRect(0, 0, 2, 16);
  ctx.fillRect(14, 0, 2, 16);
  // Lattice
  ctx.fillStyle = lit ? '#ffd98a' : '#734a2e';
  ctx.fillRect(3, 3, 10, 10);
  if (lit) {
    ctx.fillStyle = '#fff5cf';
    ctx.fillRect(5, 5, 6, 6);
  }
  ctx.fillStyle = '#472c1a';
  ctx.fillRect(7, 2, 2, 12);
  ctx.fillRect(2, 7, 12, 2);
  return toTex(c, maxAniso);
}

function drawTrapdoor(color: string, dark: string, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, 16, 2);
  ctx.fillRect(0, 14, 16, 2);
  ctx.fillRect(0, 0, 2, 16);
  ctx.fillRect(14, 0, 2, 16);
  // Ventilation cutouts painted darker for depth
  ctx.fillStyle = '#181a1f';
  ctx.fillRect(4, 4, 3, 3);
  ctx.fillRect(9, 4, 3, 3);
  ctx.fillRect(4, 9, 3, 3);
  ctx.fillRect(9, 9, 3, 3);
  return toTex(c, maxAniso);
}

function drawPlanks(base: string, line: string, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = line;
  ctx.fillRect(0, 3, 16, 1);
  ctx.fillRect(0, 7, 16, 1);
  ctx.fillRect(0, 11, 16, 1);
  ctx.fillRect(0, 15, 16, 1);
  ctx.fillRect(4, 0, 1, 3);
  ctx.fillRect(11, 4, 1, 3);
  ctx.fillRect(6, 8, 1, 3);
  ctx.fillRect(13, 12, 1, 3);
  return toTex(c, maxAniso);
}

function drawGrassGroundTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64);
  const rand = seeded(909);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const n = rand();
      ctx.fillStyle = n > 0.72 ? '#7ea457' : n > 0.35 ? '#70954b' : '#648840';
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const tex = toTex(c, maxAniso);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

export interface MaterialLibrary {
  materials: Record<BlockKind, THREE.Material | THREE.Material[]>;
  groundTexture: THREE.CanvasTexture;
  primedTntMaterial: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createBlockMaterialLibrary(maxAniso: number): MaterialLibrary {
  const textures: THREE.Texture[] = [];
  const mats: THREE.Material[] = [];

  const trackT = (t: THREE.CanvasTexture) => {
    textures.push(t);
    return t;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const tntSide = trackT(drawTntSide(maxAniso));
  const tntTop = trackT(drawTntTop(maxAniso));
  const redstoneTex = trackT(drawRedstoneBlock(maxAniso));
  const deepslateTex = trackT(drawBrickTexture('#4b5059', '#2b2e35', '#626975', 301, maxAniso));
  const blackstoneTex = trackT(drawNoiseTexture(['#2b2730', '#332f39', '#252129', '#3d3744'], 302, maxAniso, '#1d1921'));
  const blackstoneBrickTex = trackT(drawBrickTexture('#342f3a', '#1d1921', '#484250', 303, maxAniso));
  const obsidianTex = trackT(drawNoiseTexture(['#171121', '#221830', '#120c1b', '#332148'], 304, maxAniso));
  const crimsonPlankTex = trackT(drawPlanks('#6d3043', '#491d2b', maxAniso));
  const darkOakPlankTex = trackT(drawPlanks('#48301b', '#312011', maxAniso));
  const bookshelfTex = trackT(drawBookshelf(maxAniso));
  const lampOffTex = trackT(drawLamp(false, maxAniso));
  const lampOnTex = trackT(drawLamp(true, maxAniso));
  const ironTrapTex = trackT(drawTrapdoor('#c6cbd1', '#8e959e', maxAniso));
  const crimsonTrapTex = trackT(drawTrapdoor('#7d3348', '#521f2e', maxAniso));
  const goldTex = trackT(drawNoiseTexture(['#f4c542', '#e6b22c', '#ffd966', '#c9931a'], 401, maxAniso, '#b37d10'));
  const seaLanternTex = trackT(drawNoiseTexture(['#d6f4ef', '#a9dfd7', '#effbf9', '#83c8c0'], 402, maxAniso, '#70b3ad'));
  const stoneBrickTex = trackT(drawBrickTexture('#8b8d8e', '#5d6062', '#a5a7a8', 405, maxAniso));
  const groundTexture = trackT(drawGrassGroundTexture(maxAniso));

  const tntSideMat = trackM(new THREE.MeshStandardMaterial({ map: tntSide, roughness: 0.78, metalness: 0.04 }));
  const tntTopMat = trackM(new THREE.MeshStandardMaterial({ map: tntTop, roughness: 0.85, metalness: 0.02 }));
  const tntMulti = [tntSideMat, tntSideMat, tntTopMat, tntTopMat, tntSideMat, tntSideMat];

  const redstoneMat = trackM(
    new THREE.MeshStandardMaterial({
      map: redstoneTex,
      roughness: 0.28,
      metalness: 0.35,
      emissive: new THREE.Color('#6b0905'),
      emissiveIntensity: 0.35,
    })
  );

  const primedTntMaterial = trackM(
    new THREE.MeshStandardMaterial({
      color: '#fff4ed',
      emissive: new THREE.Color('#ff5522'),
      emissiveIntensity: 1.4,
      roughness: 0.4,
    })
  );

  const lampOnMat = trackM(
    new THREE.MeshStandardMaterial({
      map: lampOnTex,
      emissive: new THREE.Color('#ffaa3b'),
      emissiveIntensity: 0.95,
      roughness: 0.3,
    })
  );

  const materials: Record<BlockKind, THREE.Material | THREE.Material[]> = {
    tnt: tntMulti,
    redstone_block: redstoneMat,
    deepslate_bricks: trackM(new THREE.MeshStandardMaterial({ map: deepslateTex, roughness: 0.76, metalness: 0.12 })),
    polished_blackstone: trackM(new THREE.MeshStandardMaterial({ map: blackstoneTex, roughness: 0.46, metalness: 0.2 })),
    polished_blackstone_bricks: trackM(new THREE.MeshStandardMaterial({ map: blackstoneBrickTex, roughness: 0.58, metalness: 0.16 })),
    obsidian: trackM(new THREE.MeshStandardMaterial({ map: obsidianTex, roughness: 0.32, metalness: 0.28 })),
    crimson_planks: trackM(new THREE.MeshStandardMaterial({ map: crimsonPlankTex, roughness: 0.8, metalness: 0.04 })),
    dark_oak_planks: trackM(new THREE.MeshStandardMaterial({ map: darkOakPlankTex, roughness: 0.82, metalness: 0.02 })),
    bookshelf: trackM(new THREE.MeshStandardMaterial({ map: bookshelfTex, roughness: 0.82, metalness: 0.04 })),
    red_stained_glass: trackM(
      new THREE.MeshPhysicalMaterial({
        color: '#b82520',
        roughness: 0.12,
        metalness: 0.0,
        transparent: true,
        opacity: 0.58,
        clearcoat: 0.9,
      })
    ),
    redstone_lamp: trackM(new THREE.MeshStandardMaterial({ map: lampOffTex, roughness: 0.65, metalness: 0.1 })),
    redstone_lamp_lit: lampOnMat,
    iron_trapdoor: trackM(new THREE.MeshStandardMaterial({ map: ironTrapTex, roughness: 0.32, metalness: 0.78 })),
    crimson_trapdoor: trackM(new THREE.MeshStandardMaterial({ map: crimsonTrapTex, roughness: 0.65, metalness: 0.1 })),
    sticky_piston: trackM(new THREE.MeshStandardMaterial({ color: '#6b944f', roughness: 0.72, metalness: 0.12 })),
    piston: trackM(new THREE.MeshStandardMaterial({ color: '#9c8660', roughness: 0.75, metalness: 0.1 })),
    redstone_wire: trackM(
      new THREE.MeshStandardMaterial({
        color: '#e61c12',
        emissive: new THREE.Color('#c8140a'),
        emissiveIntensity: 0.7,
        roughness: 0.5,
      })
    ),
    repeater: trackM(new THREE.MeshStandardMaterial({ color: '#9c9c9c', roughness: 0.65, metalness: 0.2 })),
    comparator: trackM(new THREE.MeshStandardMaterial({ color: '#a8a29e', roughness: 0.6, metalness: 0.25 })),
    observer: trackM(new THREE.MeshStandardMaterial({ map: deepslateTex, color: '#8f939a', roughness: 0.58, metalness: 0.28 })),
    red_carpet: trackM(new THREE.MeshStandardMaterial({ color: '#a92222', roughness: 0.92, metalness: 0.0 })),
    gold_block: trackM(new THREE.MeshStandardMaterial({ map: goldTex, roughness: 0.2, metalness: 0.88 })),
    sea_lantern: trackM(
      new THREE.MeshStandardMaterial({
        map: seaLanternTex,
        emissive: new THREE.Color('#a0eee5'),
        emissiveIntensity: 0.85,
        roughness: 0.25,
      })
    ),
    stone_pressure_plate: trackM(new THREE.MeshStandardMaterial({ color: '#d4d6db', roughness: 0.35, metalness: 0.65 })),
    crimson_button: trackM(
      new THREE.MeshStandardMaterial({
        color: '#e11d48',
        emissive: new THREE.Color('#be123c'),
        emissiveIntensity: 0.55,
        roughness: 0.3,
        metalness: 0.25,
      })
    ),
    lever: trackM(new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.6, metalness: 0.35 })),
    iron_door: trackM(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.3, metalness: 0.82 })),
    crimson_door: trackM(new THREE.MeshStandardMaterial({ map: crimsonPlankTex, roughness: 0.68, metalness: 0.08 })),
    lectern: trackM(new THREE.MeshStandardMaterial({ map: darkOakPlankTex, color: '#9c6e3b', roughness: 0.78 })),
    ladder: trackM(new THREE.MeshStandardMaterial({ color: '#966d3e', roughness: 0.85 })),
    iron_bars: trackM(new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.32, metalness: 0.85 })),
    copper_rod: trackM(new THREE.MeshStandardMaterial({ color: '#d47452', roughness: 0.28, metalness: 0.86 })),
    redstone_torch: trackM(
      new THREE.MeshStandardMaterial({
        color: '#ff2b1c',
        emissive: new THREE.Color('#ff2200'),
        emissiveIntensity: 1.2,
        roughness: 0.3,
      })
    ),
    grass_block: trackM(new THREE.MeshStandardMaterial({ map: groundTexture, roughness: 0.92 })),
    stone_bricks: trackM(new THREE.MeshStandardMaterial({ map: stoneBrickTex, roughness: 0.82 })),
    water: trackM(
      new THREE.MeshPhysicalMaterial({
        color: '#2573d9',
        roughness: 0.14,
        metalness: 0.02,
        transparent: true,
        opacity: 0.72,
        clearcoat: 0.85,
      })
    ),
  };

  return {
    materials,
    groundTexture,
    primedTntMaterial,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
