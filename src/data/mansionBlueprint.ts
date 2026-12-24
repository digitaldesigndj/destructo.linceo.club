export type FloorLayer = 'basement' | 'foundation' | 'ground' | 'upper' | 'roof';

export type BlockKind =
  | 'tnt'
  | 'redstone_block'
  | 'deepslate_bricks'
  | 'polished_blackstone'
  | 'polished_blackstone_bricks'
  | 'obsidian'
  | 'crimson_planks'
  | 'dark_oak_planks'
  | 'bookshelf'
  | 'red_stained_glass'
  | 'redstone_lamp'
  | 'redstone_lamp_lit'
  | 'iron_trapdoor'
  | 'crimson_trapdoor'
  | 'sticky_piston'
  | 'piston'
  | 'redstone_wire'
  | 'repeater'
  | 'comparator'
  | 'observer'
  | 'red_carpet'
  | 'gold_block'
  | 'sea_lantern'
  | 'stone_pressure_plate'
  | 'crimson_button'
  | 'lever'
  | 'iron_door'
  | 'crimson_door'
  | 'lectern'
  | 'ladder'
  | 'iron_bars'
  | 'copper_rod'
  | 'redstone_torch'
  | 'grass_block'
  | 'stone_bricks'
  | 'water';

export type MechanismGroup =
  | 'trap_foyer'
  | 'trap_wings'
  | 'secret_library'
  | 'secret_throne'
  | 'secret_hatch'
  | 'core_tnt'
  | 'self_destruct_button'
  | 'beacon_lamp'
  | 'redstone_bus'
  | 'cannon';

export interface VoxelBlock {
  x: number;
  y: number;
  z: number;
  kind: BlockKind;
  mcId: string;
  layer: FloorLayer;
  mechanism?: MechanismGroup;
  isSubPart?: boolean; // thin/flat block like trapdoor, carpet, wire, button, rod
  solid?: boolean;
}

export interface MechanismSpec {
  id: string;
  index: string;
  title: string;
  summary: string;
  trigger: string;
  coords: string;
  command: string;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  cutaway: FloorLayer | 'all';
  actionKey: 'traps' | 'passages' | 'destruct' | 'cannon';
}

export const BLOCK_TO_MC: Record<BlockKind, string> = {
  tnt: 'minecraft:tnt',
  redstone_block: 'minecraft:redstone_block',
  deepslate_bricks: 'minecraft:deepslate_bricks',
  polished_blackstone: 'minecraft:polished_blackstone',
  polished_blackstone_bricks: 'minecraft:polished_blackstone_bricks',
  obsidian: 'minecraft:obsidian',
  crimson_planks: 'minecraft:crimson_planks',
  dark_oak_planks: 'minecraft:dark_oak_planks',
  bookshelf: 'minecraft:bookshelf',
  red_stained_glass: 'minecraft:red_stained_glass',
  redstone_lamp: 'minecraft:redstone_lamp[lit=false]',
  redstone_lamp_lit: 'minecraft:redstone_lamp[lit=true]',
  iron_trapdoor: 'minecraft:iron_trapdoor[facing=north,half=top,open=false]',
  crimson_trapdoor: 'minecraft:crimson_trapdoor[facing=north,half=top,open=false]',
  sticky_piston: 'minecraft:sticky_piston[facing=south]',
  piston: 'minecraft:piston[facing=up]',
  redstone_wire: 'minecraft:redstone_wire[east=side,north=side,south=side,west=side,power=0]',
  repeater: 'minecraft:repeater[facing=north,delay=2,locked=false,powered=false]',
  comparator: 'minecraft:comparator[facing=north,mode=compare,powered=false]',
  observer: 'minecraft:observer[facing=up]',
  red_carpet: 'minecraft:red_carpet',
  gold_block: 'minecraft:gold_block',
  sea_lantern: 'minecraft:sea_lantern',
  stone_pressure_plate: 'minecraft:heavy_weighted_pressure_plate',
  crimson_button: 'minecraft:crimson_button[face=floor,facing=south]',
  lever: 'minecraft:lever[face=floor,facing=north,powered=false]',
  iron_door: 'minecraft:iron_door[facing=south,half=lower,hinge=left,open=false]',
  crimson_door: 'minecraft:crimson_door[facing=south,half=lower,hinge=left,open=false]',
  lectern: 'minecraft:lectern[facing=east,has_book=true]',
  ladder: 'minecraft:ladder[facing=south]',
  iron_bars: 'minecraft:iron_bars',
  copper_rod: 'minecraft:lightning_rod[facing=up]',
  redstone_torch: 'minecraft:redstone_torch[lit=true]',
  grass_block: 'minecraft:grass_block',
  stone_bricks: 'minecraft:stone_bricks',
  water: 'minecraft:water[level=0]',
};

const SUB_PART_KINDS = new Set<BlockKind>([
  'iron_trapdoor',
  'crimson_trapdoor',
  'redstone_wire',
  'repeater',
  'comparator',
  'red_carpet',
  'stone_pressure_plate',
  'crimson_button',
  'lever',
  'ladder',
  'iron_bars',
  'copper_rod',
  'redstone_torch',
]);

export const MECHANISM_SPECS: MechanismSpec[] = [
  {
    id: 'trap-doors',
    index: '01',
    title: 'Automated Trap Doors',
    summary:
      'Dual rows of iron trap doors line the foyer carpet above an obsidian drop pit, flanked by crimson wing chutes that snap open under weighted pressure plates or proximity detection.',
    trigger: 'Heavy pressure plate · /function redstone_mansion:traps/open_all',
    coords: 'X: -1..1 · Y: 0 · Z: 4..6 (Pit drops to Y: -4)',
    command: '/function redstone_mansion:traps/open_all',
    cameraPos: [9, 6.5, 16],
    cameraTarget: [0, 0.5, 5],
    cutaway: 'ground',
    actionKey: 'traps',
  },
  {
    id: 'secret-passages',
    index: '02',
    title: 'Hidden Secret Passages',
    summary:
      'Sticky pistons retract the west library bookshelf wall into a glowing staircase leading down to the subterranean vault, while the east throne slides open to a vertical shaft straight up to the control room.',
    trigger: 'Library lectern button · /function redstone_mansion:passages/toggle_library',
    coords: 'Library: X: -7..-6, Z: -2 · Throne: X: 7..8, Z: -6',
    command: '/function redstone_mansion:passages/toggle_library',
    cameraPos: [-16, 7.5, 9],
    cameraTarget: [-6.5, 2, -2],
    cutaway: 'ground',
    actionKey: 'passages',
  },
  {
    id: 'self-destruct',
    index: '03',
    title: 'Self-Destruct TNT Core',
    summary:
      'Pressing the crimson button on the upper pedestal arms a 10-second siren countdown, lights every roof beacon lamp, and fires four staggered detonation rings from the central basement vault.',
    trigger: 'Pedestal button · /function redstone_mansion:self_destruct/arm',
    coords: 'Button: X: 0, Y: 8, Z: 0 · Vault Core: X: 0, Y: -3, Z: 0',
    command: '/function redstone_mansion:self_destruct/arm',
    cameraPos: [14, 15, 18],
    cameraTarget: [0, 5, 0],
    cutaway: 'all',
    actionKey: 'destruct',
  },
  {
    id: 'tnt-cannon',
    index: '04',
    title: 'TNT Siege Cannon',
    summary:
      'A blast-proof obsidian cannon sits on the southeast courtyard bastion with a water-lined firing trough, gold muzzle collar, and dedicated button launching single shots or 3-round spread salvos safely away from the mansion.',
    trigger: 'Bastion button · /function redstone_mansion:cannon/fire',
    coords: 'Bastion: X: 5..9 · Y: 0..2 · Z: 10..15 (Fires South +Z)',
    command: '/function redstone_mansion:cannon/fire',
    cameraPos: [16, 7.5, 24],
    cameraTarget: [7, 1.5, 14],
    cutaway: 'all',
    actionKey: 'cannon',
  },
];

function keyOf(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

export interface MansionBlueprint {
  blocks: VoxelBlock[];
  blockMap: Map<string, VoxelBlock>;
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
  };
  stats: {
    totalBlocks: number;
    tntCount: number;
    redstoneCount: number;
    trapdoorCount: number;
    obsidianCount: number;
    layerCounts: Record<FloorLayer, number>;
  };
}

function classifyLayer(y: number): FloorLayer {
  if (y < 0) return 'basement';
  if (y === 0) return 'foundation';
  if (y <= 5) return 'ground';
  if (y <= 10) return 'upper';
  return 'roof';
}

export function buildMansionBlueprint(): MansionBlueprint {
  const map = new Map<string, VoxelBlock>();

  const set = (
    x: number,
    y: number,
    z: number,
    kind: BlockKind,
    options?: {
      mcId?: string;
      layer?: FloorLayer;
      mechanism?: MechanismGroup;
    }
  ) => {
    const k = keyOf(x, y, z);
    map.set(k, {
      x,
      y,
      z,
      kind,
      mcId: options?.mcId ?? BLOCK_TO_MC[kind],
      layer: options?.layer ?? classifyLayer(y),
      mechanism: options?.mechanism,
      isSubPart: SUB_PART_KINDS.has(kind),
      solid: !SUB_PART_KINDS.has(kind) && kind !== 'red_stained_glass' && kind !== 'iron_door' && kind !== 'crimson_door',
    });
  };

  const del = (x: number, y: number, z: number) => {
    map.delete(keyOf(x, y, z));
  };

  const fill = (
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    kind: BlockKind,
    options?: {
      mcId?: string;
      layer?: FloorLayer;
      mechanism?: MechanismGroup;
    }
  ) => {
    const ax = Math.min(x1, x2);
    const bx = Math.max(x1, x2);
    const ay = Math.min(y1, y2);
    const by = Math.max(y1, y2);
    const az = Math.min(z1, z2);
    const bz = Math.max(z1, z2);
    for (let x = ax; x <= bx; x++) {
      for (let y = ay; y <= by; y++) {
        for (let z = az; z <= bz; z++) {
          set(x, y, z, kind, options);
        }
      }
    }
  };

  const clear = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => {
    const ax = Math.min(x1, x2);
    const bx = Math.max(x1, x2);
    const ay = Math.min(y1, y2);
    const by = Math.max(y1, y2);
    const az = Math.min(z1, z2);
    const bz = Math.max(z1, z2);
    for (let x = ax; x <= bx; x++) {
      for (let y = ay; y <= by; y++) {
        for (let z = az; z <= bz; z++) {
          del(x, y, z);
        }
      }
    }
  };

  // =========================================================================
  // 1. BASEMENT: Blast-Shielded Obsidian Vault, TNT Core & Secret Escape Tunnel
  // =========================================================================
  // Obsidian bunker floor & outer walls (survives self-destruct!)
  fill(-8, -5, -7, 8, -5, 7, 'obsidian', { layer: 'basement' });
  fill(-8, -4, -7, 8, -1, 7, 'obsidian', { layer: 'basement' });
  clear(-7, -4, -6, 7, -1, 6);

  // Subtle floor grid inside vault with redstone conduits (kept clear of TNT core, wire ring & trap pit)
  for (let x = -7; x <= 7; x++) {
    const nearCore = Math.abs(x) <= 4;
    set(x, -4, 0, !nearCore && x % 2 === 0 ? 'redstone_block' : 'polished_blackstone', {
      layer: 'basement',
      mechanism: !nearCore && x % 2 === 0 ? 'redstone_bus' : undefined,
    });
  }
  for (let z = -6; z <= 6; z++) {
    const nearCoreOrPit = (z >= -4 && z <= 6);
    set(0, -4, z, !nearCoreOrPit && z % 2 === 0 ? 'redstone_block' : 'polished_blackstone', {
      layer: 'basement',
      mechanism: !nearCoreOrPit && z % 2 === 0 ? 'redstone_bus' : undefined,
    });
  }

  // Central TNT Core Chamber (3x3x3 dense charge wrapped around obsidian containment heart)
  fill(-2, -4, -2, 2, -2, 2, 'tnt', { layer: 'basement', mechanism: 'core_tnt' });
  set(0, -3, 0, 'gold_block', { layer: 'basement' });
  // Corner obsidian containment struts around core
  for (const sx of [-2, 2]) {
    for (const sz of [-2, 2]) {
      fill(sx, -4, sz, sx, -1, sz, 'polished_blackstone', { layer: 'basement' });
      set(sx, -2, sz, 'redstone_lamp', { layer: 'basement', mechanism: 'beacon_lamp' });
    }
  }
  // Insulated redstone wire ring on vault floor around TNT core (power=0 until armed)
  for (let x = -3; x <= 3; x++) {
    set(x, -4, -3, 'redstone_wire', { layer: 'basement', mechanism: 'redstone_bus' });
    set(x, -4, 3, 'redstone_wire', { layer: 'basement', mechanism: 'redstone_bus' });
  }
  for (let z = -3; z <= 3; z++) {
    set(-3, -4, z, 'redstone_wire', { layer: 'basement', mechanism: 'redstone_bus' });
    set(3, -4, z, 'redstone_wire', { layer: 'basement', mechanism: 'redstone_bus' });
  }

  // Automated Trap Pit beneath Foyer (X: -2..2, Z: 3..6)
  fill(-2, -4, 3, 2, -1, 6, 'obsidian', { layer: 'basement' });
  clear(-1, -3, 4, 1, -1, 6);
  // TNT bottom of trap pit!
  fill(-1, -4, 4, 1, -4, 6, 'tnt', { layer: 'basement', mechanism: 'core_tnt' });
  set(-2, -2, 5, 'redstone_torch', { layer: 'basement', mcId: 'minecraft:redstone_wall_torch[facing=east,lit=true]' });
  set(2, -2, 5, 'redstone_torch', { layer: 'basement', mcId: 'minecraft:redstone_wall_torch[facing=west,lit=true]' });

  // Secret Escape Tunnel connecting West Library stair to Vault gallery
  clear(-7, -4, -5, -4, -2, -3);
  fill(-7, -4, -6, -4, -4, -6, 'polished_blackstone_bricks', { layer: 'basement' });
  set(-5, -1, -4, 'sea_lantern', { layer: 'basement' });
  set(-6, -4, -4, 'red_carpet', { layer: 'basement' });
  set(-5, -4, -4, 'red_carpet', { layer: 'basement' });
  set(-4, -4, -4, 'red_carpet', { layer: 'basement' });
  // Descending stairs from West Library (X: -7, Z: -2 down to Z: -5)
  fill(-7, -1, -2, -7, -1, -2, 'dark_oak_planks', { layer: 'basement' });
  fill(-7, -2, -3, -7, -2, -3, 'dark_oak_planks', { layer: 'basement' });
  fill(-7, -3, -4, -7, -3, -4, 'dark_oak_planks', { layer: 'basement' });

  // =========================================================================
  // 2. FOUNDATION SLAB (Y = 0) & FRONT ENTRY COURTYARD
  // =========================================================================
  fill(-11, 0, -9, 11, 0, 9, 'polished_blackstone_bricks', { layer: 'foundation' });

  // Insulated TNT & Redstone inlaid perimeter floor band (separated by blackstone spacers)
  const bandKind = (idx: number): BlockKind => {
    const m = ((idx % 4) + 4) % 4;
    if (m === 0) return 'redstone_block';
    if (m === 2) return 'tnt';
    return 'polished_blackstone';
  };
  for (let x = -10; x <= 10; x++) {
    const k = bandKind(x);
    set(x, 0, -8, k, { layer: 'foundation', mechanism: k === 'tnt' ? 'core_tnt' : undefined });
    set(x, 0, 8, k, { layer: 'foundation', mechanism: k === 'tnt' ? 'core_tnt' : undefined });
  }
  for (let z = -8; z <= 8; z++) {
    const k = bandKind(z);
    set(-10, 0, z, k, { layer: 'foundation', mechanism: k === 'tnt' ? 'core_tnt' : undefined });
    set(10, 0, z, k, { layer: 'foundation', mechanism: k === 'tnt' ? 'core_tnt' : undefined });
  }

  // Front Grand Entry Porch & Steps (Z = 10..12)
  fill(-4, 0, 10, 4, 0, 11, 'deepslate_bricks', { layer: 'foundation' });
  fill(-3, 0, 12, 3, 0, 12, 'polished_blackstone', { layer: 'foundation' });
  // Red carpet walkway leading to doors
  fill(-1, 1, 9, 1, 1, 11, 'red_carpet', { layer: 'ground' });
  // Lamp bollards flanking front steps
  for (const sx of [-4, 4]) {
    set(sx, 1, 11, 'polished_blackstone', { layer: 'ground' });
    set(sx, 2, 11, 'redstone_lamp_lit', { layer: 'ground', mechanism: 'beacon_lamp' });
    set(sx, 3, 11, 'copper_rod', { layer: 'ground' });
  }

  // =========================================================================
  // 2B. SOUTH-EAST COURTYARD BASTION: Blast-Proof Obsidian TNT Siege Cannon
  // Positioned at X: 5..9, Z: 10..15 facing South (+Z) away from the mansion
  // =========================================================================
  fill(5, 0, 10, 9, 0, 15, 'polished_blackstone_bricks', { layer: 'foundation', mechanism: 'cannon' });
  // Rear obsidian breech wall
  fill(6, 1, 10, 8, 2, 10, 'obsidian', { layer: 'ground', mechanism: 'cannon' });
  // Left & right blast-proof obsidian barrel rails
  fill(6, 1, 11, 6, 1, 15, 'obsidian', { layer: 'ground', mechanism: 'cannon' });
  fill(8, 1, 11, 8, 1, 15, 'obsidian', { layer: 'ground', mechanism: 'cannon' });
  // Obsidian floor under the water trough
  fill(7, 0, 10, 7, 0, 15, 'obsidian', { layer: 'foundation', mechanism: 'cannon' });
  // Recessed water channel inside barrel (prevents propellant blast damage)
  fill(7, 1, 11, 7, 1, 14, 'water', { layer: 'ground', mechanism: 'cannon' });
  // Muzzle framing collar, warning lamps & aiming sight
  set(6, 2, 15, 'gold_block', { layer: 'ground', mechanism: 'cannon' });
  set(8, 2, 15, 'gold_block', { layer: 'ground', mechanism: 'cannon' });
  set(7, 1, 15, 'polished_blackstone', { layer: 'ground', mechanism: 'cannon' });
  set(6, 2, 14, 'redstone_lamp', { layer: 'ground', mechanism: 'cannon' });
  set(8, 2, 14, 'redstone_lamp', { layer: 'ground', mechanism: 'cannon' });
  set(7, 3, 10, 'copper_rod', { layer: 'ground', mechanism: 'cannon' });
  // Side unpowered redstone firing rail (visual conduit, zero self-ignition risk)
  set(5, 1, 11, 'repeater', {
    layer: 'ground',
    mechanism: 'cannon',
    mcId: 'minecraft:repeater[facing=south,delay=2,locked=false,powered=false]',
  });
  for (let z = 12; z <= 14; z++) {
    set(5, 1, z, 'redstone_wire', {
      layer: 'ground',
      mechanism: 'cannon',
      mcId: 'minecraft:redstone_wire[north=side,south=side,power=0]',
    });
  }
  // Firing control pedestal & crimson trigger button on east flank
  set(9, 1, 11, 'polished_blackstone', { layer: 'ground', mechanism: 'cannon' });
  set(9, 2, 11, 'crimson_button', {
    layer: 'ground',
    mechanism: 'cannon',
    mcId: 'minecraft:crimson_button[face=floor,facing=south]',
  });
  set(9, 1, 14, 'deepslate_bricks', { layer: 'ground', mechanism: 'cannon' });
  set(9, 2, 14, 'redstone_lamp_lit', { layer: 'ground', mechanism: 'beacon_lamp' });

  // Automated Foyer Trap Door Gauntlet (X: -1..1, Z: 4..6, Y: 0)
  for (let x = -1; x <= 1; x++) {
    for (let z = 4; z <= 6; z++) {
      set(x, 0, z, 'iron_trapdoor', {
        layer: 'foundation',
        mechanism: 'trap_foyer',
        mcId: 'minecraft:iron_trapdoor[facing=north,half=top,open=false]',
      });
    }
  }

  // Side Automated Wing Trap Doors (X: -5, 5, Z: 4..5)
  for (const sx of [-5, 5]) {
    for (const sz of [4, 5]) {
      set(sx, 0, sz, 'crimson_trapdoor', {
        layer: 'foundation',
        mechanism: 'trap_wings',
        mcId: 'minecraft:crimson_trapdoor[facing=north,half=top,open=false]',
      });
    }
    // Hidden sub-floor TNT charge directly under side wing chutes
    set(sx, -1, 4, 'tnt', { layer: 'basement', mechanism: 'core_tnt' });
    set(sx, -1, 5, 'tnt', { layer: 'basement', mechanism: 'core_tnt' });
  }

  // Interior opening for secret library descending stair (X: -7, Z: -3..-5)
  clear(-7, 0, -5, -7, 0, -3);

  // =========================================================================
  // 3. GROUND FLOOR (Y = 1..5): Bold Redstone & TNT Architectural Facade
  // =========================================================================
  // Corner & Wing Structural Pillars (Deepslate Bricks)
  const pillarCoords: Array<[number, number]> = [
    [-11, -9], [-11, 0], [-11, 9],
    [-5, -9], [-5, 9],
    [5, -9], [5, 9],
    [11, -9], [11, 0], [11, 9],
    [0, -9],
  ];
  for (const [px, pz] of pillarCoords) {
    fill(px, 1, pz, px, 5, pz, 'deepslate_bricks', { layer: 'ground' });
  }

  // Ground Outer Perimeter Walls — Horizontal insulated Redstone & TNT courses
  // Blackstones at y=2 and y=4 ensure redstone_block NEVER touches tnt orthogonally
  const wallPattern = (_pos: number, y: number): BlockKind => {
    if (y === 1 || y === 5) return 'redstone_block';
    if (y === 3) return 'tnt';
    return 'polished_blackstone';
  };

  for (let x = -10; x <= 10; x++) {
    for (let y = 1; y <= 5; y++) {
      // North rear wall (Z = -9)
      if (x !== -5 && x !== 0 && x !== 5) {
        const k = wallPattern(x, y);
        set(x, y, -9, k, { layer: 'ground', mechanism: k === 'tnt' ? 'core_tnt' : undefined });
      }
      // South front wall (Z = 9)
      if (x !== -5 && x !== 5) {
        const k = wallPattern(x, y);
        set(x, y, 9, k, { layer: 'ground', mechanism: k === 'tnt' ? 'core_tnt' : undefined });
      }
    }
  }
  for (let z = -8; z <= 8; z++) {
    for (let y = 1; y <= 5; y++) {
      if (z === 0) continue;
      const k = wallPattern(z, y);
      set(-11, y, z, k, { layer: 'ground', mechanism: k === 'tnt' ? 'core_tnt' : undefined });
      set(11, y, z, k, { layer: 'ground', mechanism: k === 'tnt' ? 'core_tnt' : undefined });
    }
  }

  // Tall Mullioned Red Stained Glass Windows (Ground Front, Wings, Rear)
  const addWindowZ = (x1: number, x2: number, z: number, y1: number, y2: number, layer: FloorLayer) => {
    fill(x1, y1, z, x2, y2, z, 'red_stained_glass', { layer });
  };
  const addWindowX = (x: number, z1: number, z2: number, y1: number, y2: number, layer: FloorLayer) => {
    fill(x, y1, z1, x, y2, z2, 'red_stained_glass', { layer });
  };

  addWindowZ(-9, -7, 9, 2, 4, 'ground');
  addWindowZ(7, 9, 9, 2, 4, 'ground');
  addWindowZ(-9, -7, -9, 2, 4, 'ground');
  addWindowZ(7, 9, -9, 2, 4, 'ground');
  addWindowX(-11, -6, -3, 2, 4, 'ground');
  addWindowX(-11, 3, 6, 2, 4, 'ground');
  addWindowX(11, -6, -3, 2, 4, 'ground');
  addWindowX(11, 3, 6, 2, 4, 'ground');

  // Grand Entryway Arch & Double Crimson Doors (Z = 9)
  clear(-2, 1, 9, 2, 4, 9);
  fill(-3, 1, 9, -3, 5, 9, 'polished_blackstone', { layer: 'ground' });
  fill(3, 1, 9, 3, 5, 9, 'polished_blackstone', { layer: 'ground' });
  fill(-2, 4, 9, 2, 4, 9, 'redstone_lamp_lit', { layer: 'ground', mechanism: 'beacon_lamp' });
  fill(-1, 1, 9, 1, 3, 9, 'crimson_planks', { layer: 'ground' });
  clear(0, 1, 9, 0, 2, 9);
  set(-1, 1, 9, 'crimson_door', {
    layer: 'ground',
    mcId: 'minecraft:crimson_door[facing=south,half=lower,hinge=left,open=false]',
  });
  set(1, 1, 9, 'crimson_door', {
    layer: 'ground',
    mcId: 'minecraft:crimson_door[facing=south,half=lower,hinge=right,open=false]',
  });
  // Actually keep centered double doorway clean:
  del(-1, 1, 9); del(1, 1, 9);
  set(-1, 1, 9, 'crimson_door', {
    layer: 'ground',
    mcId: 'minecraft:crimson_door[facing=north,half=lower,hinge=right,open=false]',
  });
  set(0, 1, 9, 'crimson_door', {
    layer: 'ground',
    mcId: 'minecraft:crimson_door[facing=north,half=lower,hinge=left,open=false]',
  });
  set(1, 1, 9, 'redstone_block', { layer: 'ground' });
  set(1, 2, 9, 'redstone_block', { layer: 'ground' });

  // Entry Pressure Plates right inside the Foyer (trigger trap doors!)
  for (let x = -1; x <= 1; x++) {
    set(x, 1, 7, 'stone_pressure_plate', { layer: 'ground', mechanism: 'trap_foyer' });
  }
  // Foyer Red Carpet runner flanking trap doors
  for (let z = 1; z <= 3; z++) {
    set(0, 1, z, 'red_carpet', { layer: 'ground' });
  }
  set(-2, 1, 5, 'redstone_lamp_lit', { layer: 'ground', mechanism: 'beacon_lamp' });
  set(2, 1, 5, 'redstone_lamp_lit', { layer: 'ground', mechanism: 'beacon_lamp' });

  // Foyer Interior Partition Walls (separating West Library and East Throne Room)
  for (let z = -7; z <= 3; z++) {
    if (z !== 0 && z !== 1) {
      fill(-5, 1, z, -5, 5, z, 'dark_oak_planks', { layer: 'ground' });
      fill(5, 1, z, 5, 5, z, 'dark_oak_planks', { layer: 'ground' });
    }
  }
  // Archway lintels into side wings
  fill(-5, 4, 0, -5, 5, 1, 'polished_blackstone', { layer: 'ground' });
  fill(5, 4, 0, 5, 5, 1, 'polished_blackstone', { layer: 'ground' });

  // --- WEST LIBRARY & SECRET BOOKSHELF PASSAGE ---
  fill(-10, 1, -2, -8, 4, -2, 'bookshelf', { layer: 'ground' });
  // Retractable Secret Bookshelf Door (slides East/North when triggered!)
  fill(-7, 1, -2, -6, 3, -2, 'bookshelf', { layer: 'ground', mechanism: 'secret_library' });
  set(-7, 4, -2, 'redstone_lamp_lit', { layer: 'ground', mechanism: 'beacon_lamp' });
  set(-6, 4, -2, 'redstone_lamp_lit', { layer: 'ground', mechanism: 'beacon_lamp' });
  // Sticky pistons behind the secret bookshelf wall
  set(-7, 1, -3, 'sticky_piston', {
    layer: 'ground',
    mechanism: 'secret_library',
    mcId: 'minecraft:sticky_piston[facing=south]',
  });
  set(-6, 2, -3, 'sticky_piston', {
    layer: 'ground',
    mechanism: 'secret_library',
    mcId: 'minecraft:sticky_piston[facing=south]',
  });
  // Library Lectern (secret trigger location)
  set(-8, 1, 2, 'lectern', { layer: 'ground' });
  set(-9, 1, 5, 'bookshelf', { layer: 'ground' });
  set(-9, 2, 5, 'bookshelf', { layer: 'ground' });
  set(-9, 1, 4, 'bookshelf', { layer: 'ground' });
  set(-9, 2, 4, 'bookshelf', { layer: 'ground' });
  // Glowing lantern behind bookshelf wall so when it opens the hidden shaft glows!
  set(-7, 1, -6, 'sea_lantern', { layer: 'ground' });

  // --- EAST REDSTONE THRONE & SECRET VERTICAL SHAFT ---
  fill(6, 1, -7, 9, 1, -4, 'polished_blackstone', { layer: 'ground' });
  // Movable Throne Assembly (slides sideways revealing the secret vertical shaft!)
  fill(7, 2, -6, 8, 3, -6, 'redstone_block', { layer: 'ground', mechanism: 'secret_throne' });
  set(7, 2, -5, 'gold_block', { layer: 'ground', mechanism: 'secret_throne' });
  set(8, 2, -5, 'gold_block', { layer: 'ground', mechanism: 'secret_throne' });
  set(7, 4, -6, 'crimson_planks', { layer: 'ground', mechanism: 'secret_throne' });
  set(8, 4, -6, 'crimson_planks', { layer: 'ground', mechanism: 'secret_throne' });
  // Hidden ladder shaft directly behind throne (X: 8, Z: -7, Y: 1..7)
  clear(7, 1, -7, 8, 6, -7);
  for (let y = 1; y <= 7; y++) {
    set(8, y, -7, 'ladder', { layer: y <= 5 ? 'ground' : y === 6 ? 'foundation' : 'upper', mcId: 'minecraft:ladder[facing=south]' });
  }
  set(7, 3, -7, 'sea_lantern', { layer: 'ground' });

  // Interior Grand Staircase from Foyer to Upper Floor (Z: -5..-1, X: -2..2)
  for (let step = 0; step < 5; step++) {
    const z = -1 - step;
    const y = 1 + step;
    fill(-1, y, z, 1, y, z, 'deepslate_bricks', { layer: 'ground' });
    set(-2, y, z, 'redstone_block', { layer: 'ground' });
    set(2, y, z, 'redstone_block', { layer: 'ground' });
  }

  // Visible Rear Redstone Signal Bus (along Z = -7 inside ground hall, insulated from wall & floor TNT)
  for (let x = -4; x <= 4; x++) {
    set(x, 1, -7, x % 3 === 0 ? 'repeater' : 'redstone_wire', {
      layer: 'ground',
      mechanism: 'redstone_bus',
      mcId: x % 3 === 0 ? 'minecraft:repeater[facing=east,delay=2,locked=false,powered=false]' : 'minecraft:redstone_wire[east=side,west=side,power=0]',
    });
  }

  // =========================================================================
  // 4. UPPER FLOOR SLAB (Y = 6) & GRAND FRONT BALCONY
  // =========================================================================
  fill(-11, 6, -9, 11, 6, 9, 'deepslate_bricks', { layer: 'upper' });
  // Redstone & TNT perimeter band visible from outside
  for (let x = -11; x <= 11; x++) {
    set(x, 6, -9, Math.abs(x) % 2 === 0 ? 'polished_blackstone' : 'redstone_block', { layer: 'upper' });
    set(x, 6, 9, Math.abs(x) % 2 === 0 ? 'polished_blackstone' : 'redstone_block', { layer: 'upper' });
  }
  // Cut stairwell opening above grand staircase
  clear(-1, 6, -6, 1, 6, -3);
  // Keep secret ladder hatch open behind throne
  clear(8, 6, -7, 8, 6, -7);

  // Cantilevered Front Balcony (X: -4..4, Z: 10..11, Y = 6)
  fill(-4, 6, 10, 4, 6, 11, 'polished_blackstone', { layer: 'upper' });
  for (let x = -4; x <= 4; x++) {
    set(x, 7, 11, x === -4 || x === 0 || x === 4 ? 'redstone_block' : 'iron_bars', { layer: 'upper' });
  }
  set(-4, 7, 10, 'iron_bars', { layer: 'upper' });
  set(4, 7, 10, 'iron_bars', { layer: 'upper' });
  set(-4, 8, 11, 'redstone_lamp_lit', { layer: 'upper', mechanism: 'beacon_lamp' });
  set(4, 8, 11, 'redstone_lamp_lit', { layer: 'upper', mechanism: 'beacon_lamp' });

  // =========================================================================
  // 5. UPPER FLOOR (Y = 7..10): Self-Destruct Control Room & TNT Galleries
  // =========================================================================
  for (const [px, pz] of pillarCoords) {
    fill(px, 7, pz, px, 10, pz, 'deepslate_bricks', { layer: 'upper' });
  }
  // Outer walls — Horizontal insulated courses (blackstone separates redstone & TNT)
  for (let x = -10; x <= 10; x++) {
    for (let y = 7; y <= 10; y++) {
      if (x === -5 || x === 5 || x === 0) continue;
      const k: BlockKind = y === 7 ? 'redstone_block' : y === 9 ? 'tnt' : 'polished_blackstone';
      set(x, y, -9, k, { layer: 'upper', mechanism: k === 'tnt' ? 'core_tnt' : undefined });
      set(x, y, 9, k, { layer: 'upper', mechanism: k === 'tnt' ? 'core_tnt' : undefined });
    }
  }
  for (let z = -8; z <= 8; z++) {
    for (let y = 7; y <= 10; y++) {
      if (z === 0) continue;
      const k: BlockKind = y === 7 ? 'redstone_block' : y === 9 ? 'tnt' : 'polished_blackstone';
      set(-11, y, z, k, { layer: 'upper', mechanism: k === 'tnt' ? 'core_tnt' : undefined });
      set(11, y, z, k, { layer: 'upper', mechanism: k === 'tnt' ? 'core_tnt' : undefined });
    }
  }
  // Center Balcony Doors & Windows
  clear(-1, 7, 9, 1, 9, 9);
  fill(-1, 7, 9, 1, 9, 9, 'red_stained_glass', { layer: 'upper' });
  clear(0, 7, 9, 0, 8, 9);
  set(0, 7, 9, 'crimson_door', {
    layer: 'upper',
    mcId: 'minecraft:crimson_door[facing=north,half=lower,hinge=left,open=false]',
  });
  addWindowZ(-9, -7, 9, 8, 9, 'upper');
  addWindowZ(7, 9, 9, 8, 9, 'upper');
  addWindowZ(-9, -7, -9, 8, 9, 'upper');
  addWindowZ(7, 9, -9, 8, 9, 'upper');
  addWindowX(-11, -5, -3, 8, 9, 'upper');
  addWindowX(-11, 3, 5, 8, 9, 'upper');
  addWindowX(11, -5, -3, 8, 9, 'upper');
  addWindowX(11, 3, 5, 8, 9, 'upper');

  // --- CENTRAL SELF-DESTRUCT PEDESTAL & BUTTON ---
  fill(-1, 7, -1, 1, 7, 1, 'polished_blackstone', { layer: 'upper' });
  set(0, 7, 0, 'tnt', { layer: 'upper', mechanism: 'core_tnt' });
  set(0, 8, 0, 'crimson_button', {
    layer: 'upper',
    mechanism: 'self_destruct_button',
    mcId: 'minecraft:crimson_button[face=floor,facing=south]',
  });
  // Flanking console instruments
  set(-2, 7, 0, 'polished_blackstone', { layer: 'upper' });
  set(-2, 8, 0, 'lever', { layer: 'upper', mechanism: 'redstone_bus' });
  set(2, 7, 0, 'polished_blackstone', { layer: 'upper' });
  set(2, 8, 0, 'comparator', { layer: 'upper', mechanism: 'redstone_bus' });

  // Radial Redstone wires linking the pedestal directly to TNT display bays!
  for (let x = -8; x <= 8; x++) {
    if (Math.abs(x) >= 3) {
      set(x, 7, 0, 'redstone_wire', { layer: 'upper', mechanism: 'redstone_bus' });
    }
  }
  // Upper East & West TNT Gallery Stacks
  for (const sx of [-9, 9]) {
    fill(sx, 7, -2, sx, 9, 2, 'tnt', { layer: 'upper', mechanism: 'core_tnt' });
    set(sx > 0 ? sx - 1 : sx + 1, 7, 0, 'redstone_lamp_lit', { layer: 'upper', mechanism: 'beacon_lamp' });
  }

  // Secret Roof Hatch in Upper Control Room Ceiling (X: 3..4, Z: 2..3, Y: 11)
  set(3, 11, 2, 'crimson_trapdoor', {
    layer: 'roof',
    mechanism: 'secret_hatch',
    mcId: 'minecraft:crimson_trapdoor[facing=west,half=top,open=false]',
  });
  set(4, 11, 2, 'crimson_trapdoor', {
    layer: 'roof',
    mechanism: 'secret_hatch',
    mcId: 'minecraft:crimson_trapdoor[facing=east,half=top,open=false]',
  });
  for (let y = 7; y <= 10; y++) {
    set(3, y, 3, 'ladder', { layer: 'upper', mcId: 'minecraft:ladder[facing=north]' });
  }

  // =========================================================================
  // 6. ROOF, CORNICE, WATCH TURRETS & CENTRAL DETONATOR SPIRE (Y = 11..19)
  // =========================================================================
  // Wide overhang cornice
  fill(-12, 11, -10, 12, 11, 10, 'polished_blackstone', { layer: 'roof' });
  // Keep roof hatch clear
  set(3, 11, 2, 'crimson_trapdoor', { layer: 'roof', mechanism: 'secret_hatch' });
  set(4, 11, 2, 'crimson_trapdoor', { layer: 'roof', mechanism: 'secret_hatch' });

  // Stepped Mansard Roof tiers (Y = 12..14) — Y=13 insulates Y=12 TNT from Y=14 redstone
  fill(-10, 12, -8, 10, 12, 8, 'deepslate_bricks', { layer: 'roof' });
  fill(-9, 12, -7, 9, 12, 7, 'tnt', { layer: 'roof', mechanism: 'core_tnt' });
  fill(-8, 13, -6, 8, 13, 6, 'polished_blackstone_bricks', { layer: 'roof' });
  fill(-6, 14, -4, 6, 14, 4, 'redstone_block', { layer: 'roof' });
  // Keep hatch accessible inside roof cavity
  clear(3, 12, 2, 4, 12, 2);

  // Decorative Redstone & TNT Dormers on Front & Rear Roof
  for (const sz of [-8, 8]) {
    fill(-2, 12, sz, 2, 13, sz, 'polished_blackstone', { layer: 'roof' });
    set(-1, 13, sz, 'red_stained_glass', { layer: 'roof' });
    set(0, 13, sz, 'redstone_lamp', { layer: 'roof', mechanism: 'beacon_lamp' });
    set(1, 13, sz, 'red_stained_glass', { layer: 'roof' });
    set(0, 14, sz, 'copper_rod', { layer: 'roof' });
  }

  // 4 Corner Watch Turrets (Y = 12..15) — blackstone spacer at Y=13 insulates TNT at Y=12
  const turretCorners: Array<[number, number]> = [
    [-10, -8], [10, -8], [-10, 8], [10, 8],
  ];
  for (const [cx, cz] of turretCorners) {
    fill(cx - 1, 12, cz - 1, cx + 1, 12, cz + 1, 'polished_blackstone', { layer: 'roof' });
    set(cx, 12, cz, 'tnt', { layer: 'roof', mechanism: 'core_tnt' });
    set(cx, 13, cz, 'polished_blackstone', { layer: 'roof' });
    set(cx, 14, cz, 'redstone_lamp', { layer: 'roof', mechanism: 'beacon_lamp' });
    set(cx, 15, cz, 'copper_rod', { layer: 'roof' });
  }

  // Central Detonator Spire (Y = 15..19) — insulated so TNT never auto-ignites
  fill(-2, 15, -2, 2, 15, 2, 'polished_blackstone', { layer: 'roof' });
  fill(-1, 16, -1, 1, 16, 1, 'tnt', { layer: 'roof', mechanism: 'core_tnt' });
  fill(-1, 17, -1, 1, 17, 1, 'polished_blackstone', { layer: 'roof' });
  set(-1, 17, 0, 'redstone_lamp', { layer: 'roof', mechanism: 'beacon_lamp' });
  set(1, 17, 0, 'redstone_lamp', { layer: 'roof', mechanism: 'beacon_lamp' });
  set(0, 17, -1, 'redstone_lamp', { layer: 'roof', mechanism: 'beacon_lamp' });
  set(0, 17, 1, 'redstone_lamp', { layer: 'roof', mechanism: 'beacon_lamp' });
  set(0, 17, 0, 'gold_block', { layer: 'roof' });
  set(0, 18, 0, 'observer', { layer: 'roof', mechanism: 'redstone_bus', mcId: 'minecraft:observer[facing=north]' });
  set(0, 19, 0, 'copper_rod', { layer: 'roof' });

  // Build final array and compute stats
  const blocks = Array.from(map.values());
  let tntCount = 0;
  let redstoneCount = 0;
  let trapdoorCount = 0;
  let obsidianCount = 0;
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  const layerCounts: Record<FloorLayer, number> = {
    basement: 0,
    foundation: 0,
    ground: 0,
    upper: 0,
    roof: 0,
  };

  for (const b of blocks) {
    layerCounts[b.layer]++;
    if (b.kind === 'tnt') tntCount++;
    if (
      b.kind === 'redstone_block' ||
      b.kind === 'redstone_wire' ||
      b.kind === 'repeater' ||
      b.kind === 'comparator' ||
      b.kind === 'redstone_lamp' ||
      b.kind === 'redstone_lamp_lit' ||
      b.kind === 'redstone_torch' ||
      b.kind === 'observer' ||
      b.kind === 'sticky_piston'
    ) {
      redstoneCount++;
    }
    if (b.kind === 'iron_trapdoor' || b.kind === 'crimson_trapdoor') trapdoorCount++;
    if (b.kind === 'obsidian') obsidianCount++;
    if (b.x < minX) minX = b.x;
    if (b.x > maxX) maxX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.y > maxY) maxY = b.y;
    if (b.z < minZ) minZ = b.z;
    if (b.z > maxZ) maxZ = b.z;
  }

  return {
    blocks,
    blockMap: map,
    bounds: { minX, maxX, minY, maxY, minZ, maxZ },
    stats: {
      totalBlocks: blocks.length,
      tntCount,
      redstoneCount,
      trapdoorCount,
      obsidianCount,
      layerCounts,
    },
  };
}
