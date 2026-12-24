import JSZip from 'jszip';
import {
  buildMansionBlueprint,
  type FloorLayer,
  type MansionBlueprint,
  type VoxelBlock,
} from '../data/mansionBlueprint';

export type McVersionTarget = '26.1-26.2+' | '26.1' | '26.2+';

export interface DatapackFile {
  path: string;
  content: string;
  category: 'meta' | 'build' | 'traps' | 'passages' | 'cannon' | 'self_destruct' | 'core' | 'docs';
  description: string;
}

export interface GeneratedDatapack {
  target: McVersionTarget;
  namespace: string;
  files: DatapackFile[];
  totalCommands: number;
  zipFilename: string;
}

const VERSION_FORMATS: Record<
  McVersionTarget,
  { min: [number, number]; max: [number, number]; label: string }
> = {
  '26.1-26.2+': { min: [101, 1], max: [120, 0], label: 'Java 26.1 – 26.2+ (101.1–120.0)' },
  '26.1': { min: [101, 1], max: [101, 1], label: 'Java 26.1 – 26.1.2 (101.1)' },
  '26.2+': { min: [107, 1], max: [120, 0], label: 'Java 26.2+ (107.1–120.0)' },
};

export const VERSION_OPTIONS: Array<{ id: McVersionTarget; label: string }> = [
  { id: '26.1-26.2+', label: '26.1 – 26.2+' },
  { id: '26.1', label: '26.1 only' },
  { id: '26.2+', label: '26.2+' },
];

/**
 * Greedy 3D box compression to emit clean, minimal /fill & /setblock commands.
 * Preserves exact block coordinates and states from the 3D blueprint.
 */
function compressLayerToCommands(blocks: VoxelBlock[], layer: FloorLayer): string[] {
  const layerBlocks = blocks.filter((b) => b.layer === layer);
  const grid = new Map<string, VoxelBlock>();
  for (const b of layerBlocks) {
    grid.set(`${b.x},${b.y},${b.z}`, b);
  }

  const visited = new Set<string>();
  const sorted = [...layerBlocks].sort((a, b) => a.y - b.y || a.z - b.z || a.x - b.x);
  const cmds: string[] = [];

  const getUnvisited = (x: number, y: number, z: number, mcId: string): boolean => {
    const k = `${x},${y},${z}`;
    if (visited.has(k)) return false;
    const blk = grid.get(k);
    return !!blk && blk.mcId === mcId;
  };

  for (const b of sorted) {
    const startKey = `${b.x},${b.y},${b.z}`;
    if (visited.has(startKey)) continue;

    // Expand along +X
    let maxX = b.x;
    while (getUnvisited(maxX + 1, b.y, b.z, b.mcId)) {
      maxX++;
    }

    // Expand along +Z keeping full X span
    let maxZ = b.z;
    while (true) {
      let ok = true;
      for (let x = b.x; x <= maxX; x++) {
        if (!getUnvisited(x, b.y, maxZ + 1, b.mcId)) {
          ok = false;
          break;
        }
      }
      if (!ok) break;
      maxZ++;
    }

    // Expand along +Y keeping full X-Z rectangle
    let maxY = b.y;
    while (true) {
      let ok = true;
      for (let x = b.x; x <= maxX && ok; x++) {
        for (let z = b.z; z <= maxZ; z++) {
          if (!getUnvisited(x, maxY + 1, z, b.mcId)) {
            ok = false;
            break;
          }
        }
      }
      if (!ok) break;
      maxY++;
    }

    for (let x = b.x; x <= maxX; x++) {
      for (let y = b.y; y <= maxY; y++) {
        for (let z = b.z; z <= maxZ; z++) {
          visited.add(`${x},${y},${z}`);
        }
      }
    }

    // Single block uses setblock; larger spans use fill
    if (b.x === maxX && b.y === maxY && b.z === maxZ) {
      cmds.push(`setblock ~${b.x} ~${b.y} ~${b.z} ${b.mcId}`);
    } else {
      cmds.push(`fill ~${b.x} ~${b.y} ~${b.z} ~${maxX} ~${maxY} ~${maxZ} ${b.mcId}`);
    }

    // Emit matching upper half for double-tall doors
    if (b.kind === 'crimson_door' || b.kind === 'iron_door') {
      const upperId = b.mcId.replace('half=lower', 'half=upper');
      cmds.push(`setblock ~${b.x} ~${b.y + 1} ~${b.z} ${upperId}`);
    }
  }

  return cmds;
}

export function generateDatapack(
  target: McVersionTarget = '26.1-26.2+',
  blueprint?: MansionBlueprint
): GeneratedDatapack {
  const bp = blueprint ?? buildMansionBlueprint();
  const ns = 'redstone_mansion';
  const fmt = VERSION_FORMATS[target];

  const foundationCmds = compressLayerToCommands(bp.blocks, 'foundation');
  const basementCmds = compressLayerToCommands(bp.blocks, 'basement');
  const groundCmds = compressLayerToCommands(bp.blocks, 'ground');
  const upperCmds = compressLayerToCommands(bp.blocks, 'upper');
  const roofCmds = compressLayerToCommands(bp.blocks, 'roof');

  const files: DatapackFile[] = [
    // --- Metadata & Tags ---
    {
      path: 'pack.mcmeta',
      category: 'meta',
      description: 'Datapack format manifest for Minecraft Java 26+.',
      content: JSON.stringify(
        {
          pack: {
            description:
              'Redstone & TNT Mansion (Java 26+) — Automated trap doors, secret passages & self-destruct core',
            min_format: fmt.min,
            max_format: fmt.max,
          },
        },
        null,
        2
      ),
    },
    {
      path: `data/${ns}/tags/function/load.json`,
      category: 'meta',
      description: 'Runs initialization on world load or /reload.',
      content: JSON.stringify({ values: [`${ns}:load`] }, null, 2),
    },
    {
      path: `data/${ns}/tags/function/tick.json`,
      category: 'meta',
      description: 'Drives automated trap sensors and countdown timer every tick.',
      content: JSON.stringify({ values: [`${ns}:tick`] }, null, 2),
    },

    // --- Core Functions ---
    {
      path: `data/${ns}/function/load.mcfunction`,
      category: 'core',
      description: 'Initializes scoreboards and displays clickable Java 26+ SNBT intro.',
      content: [
        '# Redstone & TNT Mansion — Java 26+ Load Handler',
        'scoreboard objectives add rm_state dummy',
        'scoreboard objectives add rm_trap_timer dummy',
        'scoreboard objectives add rm_countdown dummy',
        'scoreboard objectives add rm_tick dummy',
        '',
        'tellraw @a ["", {text: "[Redstone Manor] ", color: "red", bold: true}, {text: "Loaded for Java 26+. ", color: "white"}, {text: "[Build Mansion]", color: "gold", underlined: true, click_event: {action: "run_command", command: "/function redstone_mansion:build"}, hover_event: {action: "show_text", value: "Construct the mansion at your feet (~ ~ ~)"}}, {text: "  "}, {text: "[Open Control Menu]", color: "aqua", underlined: true, click_event: {action: "run_command", command: "/function redstone_mansion:menu"}, hover_event: {action: "show_text", value: "Toggle traps, secret passages, or self-destruct"}}]',
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/menu.mcfunction`,
      category: 'core',
      description: 'Interactive SNBT chat control panel for all mansion systems.',
      content: [
        '# Interactive Control Menu (Java 26+ SNBT click_event syntax)',
        'tellraw @s ["", {text: "──── Redstone & TNT Mansion ────", color: "dark_red", bold: true}]',
        'tellraw @s ["", {text: "Build: ", color: "gray"}, {text: "[Build Here]", color: "gold", click_event: {action: "run_command", command: "/function redstone_mansion:build"}}, {text: "  "}, {text: "[Remove]", color: "dark_gray", click_event: {action: "run_command", command: "/function redstone_mansion:remove"}}]',
        'tellraw @s ["", {text: "Traps: ", color: "gray"}, {text: "[Open All]", color: "red", click_event: {action: "run_command", command: "/function redstone_mansion:traps/open_all"}}, {text: "  "}, {text: "[Close All]", color: "green", click_event: {action: "run_command", command: "/function redstone_mansion:traps/close_all"}}]',
        'tellraw @s ["", {text: "Passages: ", color: "gray"}, {text: "[Library]", color: "yellow", click_event: {action: "run_command", command: "/function redstone_mansion:passages/toggle_library"}}, {text: "  "}, {text: "[Throne]", color: "yellow", click_event: {action: "run_command", command: "/function redstone_mansion:passages/toggle_throne"}}, {text: "  "}, {text: "[Roof Hatch]", color: "yellow", click_event: {action: "run_command", command: "/function redstone_mansion:passages/toggle_roof_hatch"}}]',
        'tellraw @s ["", {text: "Cannon: ", color: "gray"}, {text: "[Fire Shot]", color: "gold", bold: true, click_event: {action: "run_command", command: "/function redstone_mansion:cannon/fire"}}, {text: "  "}, {text: "[3-Shot Salvo]", color: "red", click_event: {action: "run_command", command: "/function redstone_mansion:cannon/salvo"}}]',
        'tellraw @s ["", {text: "Core: ", color: "gray"}, {text: "[ARM SELF-DESTRUCT]", color: "red", bold: true, click_event: {action: "run_command", command: "/function redstone_mansion:self_destruct/arm"}}, {text: "  "}, {text: "[Abort]", color: "aqua", click_event: {action: "run_command", command: "/function redstone_mansion:self_destruct/abort"}}]',
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/tick.mcfunction`,
      category: 'core',
      description: 'Automated proximity trap doors, redstone pulses, and self-destruct tick loop.',
      content: [
        '# Tick loop anchored to the rm_origin marker entity',
        'execute if entity @e[type=minecraft:marker,tag=rm_origin] run scoreboard players add #global rm_tick 1',
        '',
        '# --- Automated Foyer Trap Door Proximity Sensor ---',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s positioned ~0 ~1 ~5 if entity @a[distance=..2.6] run function redstone_mansion:traps/trigger_auto',
        'execute if score #trap rm_trap_timer matches 1.. run scoreboard players remove #trap rm_trap_timer 1',
        'execute if score #trap rm_trap_timer matches 1 as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run function redstone_mansion:traps/close_all',
        '',
        '# --- Self-Destruct Countdown Tick ---',
        'execute if score #destruct rm_countdown matches 1.. as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run function redstone_mansion:self_destruct/tick',
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/build.mcfunction`,
      category: 'build',
      description: 'Places origin anchor, clears plot, and constructs every floor.',
      content: [
        '# Build the complete Redstone & TNT Mansion centered at ~ ~ ~',
        '# Remove any previous anchor marker',
        'kill @e[type=minecraft:marker,tag=rm_origin]',
        'summon minecraft:marker ~ ~ ~ {Tags:["rm_origin"]}',
        '',
        '# Reset state flags',
        'scoreboard players set #lib_open rm_state 0',
        'scoreboard players set #throne_open rm_state 0',
        'scoreboard players set #hatch_open rm_state 0',
        'scoreboard players set #trap rm_trap_timer 0',
        'scoreboard players set #destruct rm_countdown 0',
        '',
        '# Clear air volume and build flat perimeter apron',
        'fill ~-13 ~1 ~-11 ~13 ~20 ~17 minecraft:air',
        'fill ~-13 ~-1 ~-11 ~13 ~-1 ~17 minecraft:grass_block',
        'fill ~-12 ~-5 ~-10 ~12 ~-1 ~10 minecraft:dirt',
        '',
        '# Construct mansion layers from the shared voxel blueprint',
        `function ${ns}:build_basement`,
        `function ${ns}:build_foundation`,
        `function ${ns}:build_ground`,
        `function ${ns}:build_upper`,
        `function ${ns}:build_roof`,
        `function ${ns}:build_redstone`,
        '',
        'playsound minecraft:block.anvil.use master @a ~ ~ ~ 0.9 1.1',
        'particle minecraft:dust{color:[0.95,0.12,0.1],scale:1.5} ~ ~4 ~ 10 4 8 0 120',
        'title @a title {text: "Redstone Manor Built", color: "red", bold: true}',
        'title @a subtitle {text: "Run /function redstone_mansion:menu for controls", color: "gold"}',
        'tellraw @a ["", {text: "[Redstone Manor] ", color: "red", bold: true}, {text: "Construction complete! ", color: "green"}, {text: "[Open Menu]", color: "aqua", underlined: true, click_event: {action: "run_command", command: "/function redstone_mansion:menu"}}]',
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/build_basement.mcfunction`,
      category: 'build',
      description: `Obsidian vault, TNT core, trap pit & escape tunnel (${basementCmds.length} commands).`,
      content: [
        '# Basement Layer (Y: -5..-1) — Obsidian Vault & TNT Core',
        ...basementCmds,
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/build_foundation.mcfunction`,
      category: 'build',
      description: `Main floor slab, front steps & trap doors (${foundationCmds.length} commands).`,
      content: [
        '# Foundation Slab (Y: 0) — Entry Plinth & Trap Door Gauntlet',
        ...foundationCmds,
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/build_ground.mcfunction`,
      category: 'build',
      description: `Grand facade, foyer, library & throne room (${groundCmds.length} commands).`,
      content: [
        '# Ground Floor (Y: 1..5) — Facade, Library & Throne Room',
        ...groundCmds,
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/build_upper.mcfunction`,
      category: 'build',
      description: `Balcony, self-destruct control room & TNT galleries (${upperCmds.length} commands).`,
      content: [
        '# Upper Floor (Y: 6..10) — Self-Destruct Pedestal & TNT Galleries',
        ...upperCmds,
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/build_roof.mcfunction`,
      category: 'build',
      description: `Mansard roof, corner watch turrets & detonator spire (${roofCmds.length} commands).`,
      content: [
        '# Roof Layer (Y: 11..19) — Watch Turrets & Detonator Spire',
        ...roofCmds,
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/build_redstone.mcfunction`,
      category: 'build',
      description: 'Places interactive signposts and command block triggers for in-world buttons.',
      content: [
        '# Interactive In-World Wiring & Signposts',
        '# Self-Destruct Command Block directly beneath upper pedestal TNT',
        'setblock ~0 ~6 ~0 minecraft:command_block[facing=up]{Command:"function redstone_mansion:self_destruct/arm",auto:0b}',
        '# Library Secret Passage Command Block beneath lectern',
        'setblock ~-8 ~0 ~2 minecraft:command_block[facing=up]{Command:"function redstone_mansion:passages/toggle_library",auto:0b}',
        'setblock ~-8 ~2 ~2 minecraft:crimson_button[face=wall,facing=east]',
        '# Throne Secret Shaft Command Block',
        'setblock ~6 ~0 ~-5 minecraft:command_block[facing=up]{Command:"function redstone_mansion:passages/toggle_throne",auto:0b}',
        'setblock ~6 ~2 ~-5 minecraft:crimson_button[face=wall,facing=west]',
        '# Roof Hatch trigger button',
        'setblock ~2 ~7 ~2 minecraft:polished_blackstone',
        'setblock ~2 ~8 ~2 minecraft:crimson_button[face=floor,facing=east]',
        'setblock ~2 ~6 ~2 minecraft:command_block[facing=up]{Command:"function redstone_mansion:passages/toggle_roof_hatch",auto:0b}',
        '# TNT Siege Cannon firing trigger (beneath bastion pedestal button at X:9 Y:2 Z:11)',
        'setblock ~9 ~0 ~11 minecraft:command_block[facing=up]{Command:"function redstone_mansion:cannon/fire",auto:0b}',
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/remove.mcfunction`,
      category: 'build',
      description: 'Cleanly clears the mansion plot and removes the anchor marker.',
      content: [
        '# Remove the Redstone & TNT Mansion and reset anchor',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run fill ~-13 ~-5 ~-11 ~13 ~20 ~17 minecraft:air',
        'kill @e[type=minecraft:marker,tag=rm_origin]',
        'scoreboard players set #destruct rm_countdown 0',
        'tellraw @a {text: "[Redstone Manor] Mansion removed.", color: "gray"}',
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/give_remote.mcfunction`,
      category: 'core',
      description: 'Gives a named Redstone Control Remote using Java 26+ data components.',
      content: [
        '# Java 26+ Item Component Syntax',
        'give @s minecraft:redstone_torch[minecraft:custom_name={text:"Manor Control Remote",color:"red",bold:true,italic:false},minecraft:lore=[{text:"Run /function redstone_mansion:menu",color:"gray",italic:false}]] 1',
      ].join('\n'),
    },

    // --- Automated Trap Doors ---
    {
      path: `data/${ns}/function/traps/trigger_auto.mcfunction`,
      category: 'traps',
      description: 'Triggered automatically when an intruder steps onto the foyer plates.',
      content: [
        '# Only fire if trap doors are not already open',
        'execute if score #trap rm_trap_timer matches 0 run function redstone_mansion:traps/open_all',
        'scoreboard players set #trap rm_trap_timer 60',
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/traps/open_all.mcfunction`,
      category: 'traps',
      description: 'Snaps open foyer iron trap doors and flanking crimson wing chutes.',
      content: [
        '# Open Foyer Iron Trap Door Gauntlet (drops intruders into Obsidian TNT Pit)',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run fill ~-1 ~0 ~4 ~1 ~0 ~6 minecraft:iron_trapdoor[facing=north,half=top,open=true]',
        '# Open Flanking Crimson Wing Chutes',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run fill ~-5 ~0 ~4 ~-5 ~0 ~5 minecraft:crimson_trapdoor[facing=north,half=top,open=true]',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run fill ~5 ~0 ~4 ~5 ~0 ~5 minecraft:crimson_trapdoor[facing=north,half=top,open=true]',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run playsound minecraft:block.iron_trapdoor.open master @a ~ ~1 ~4 1.0 0.8',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run playsound minecraft:block.wooden_trapdoor.open master @a ~ ~1 ~4 0.8 0.7',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run particle minecraft:crit ~ ~0.2 ~5 1.5 0.2 1.2 0.1 24',
        'title @a actionbar {text: "TRAP DOORS OPENED!", color: "red", bold: true}',
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/traps/close_all.mcfunction`,
      category: 'traps',
      description: 'Resets all automated trap doors flush with the mansion floor.',
      content: [
        '# Reset Foyer Iron Trap Doors & Wing Chutes',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run fill ~-1 ~0 ~4 ~1 ~0 ~6 minecraft:iron_trapdoor[facing=north,half=top,open=false]',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run fill ~-5 ~0 ~4 ~-5 ~0 ~5 minecraft:crimson_trapdoor[facing=north,half=top,open=false]',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run fill ~5 ~0 ~4 ~5 ~0 ~5 minecraft:crimson_trapdoor[facing=north,half=top,open=false]',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run playsound minecraft:block.iron_trapdoor.close master @a ~ ~1 ~4 1.0 1.0',
        'title @a actionbar {text: "Trap doors reset", color: "gray"}',
      ].join('\n'),
    },

    // --- Secret Passages ---
    {
      path: `data/${ns}/function/passages/toggle_library.mcfunction`,
      category: 'passages',
      description: 'Retracts or restores the West Library secret bookshelf passage.',
      content: [
        '# Toggle West Library Secret Bookshelf Passage (X: -7..-6, Y: 1..3, Z: -2)',
        'execute if score #lib_open rm_state matches 0 as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run fill ~-7 ~1 ~-2 ~-6 ~3 ~-2 minecraft:air',
        'execute if score #lib_open rm_state matches 1 as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run fill ~-7 ~1 ~-2 ~-6 ~3 ~-2 minecraft:bookshelf',
        'execute if score #lib_open rm_state matches 0 as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run playsound minecraft:block.piston.contract master @a ~-6 ~2 ~-2 1.0 0.85',
        'execute if score #lib_open rm_state matches 1 as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run playsound minecraft:block.piston.extend master @a ~-6 ~2 ~-2 1.0 0.9',
        'execute if score #lib_open rm_state matches 0 as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run particle minecraft:dust{color:[0.9,0.1,0.1],scale:1.2} ~-6.5 ~2 ~-2 0.8 1.2 0.3 0 25',
        'execute if score #lib_open rm_state matches 0 run title @a actionbar {text: "Secret library passage opened", color: "gold"}',
        'execute if score #lib_open rm_state matches 1 run title @a actionbar {text: "Secret library passage sealed", color: "gray"}',
        'execute if score #lib_open rm_state matches 0 run scoreboard players set #lib_open rm_state 2',
        'execute if score #lib_open rm_state matches 1 run scoreboard players set #lib_open rm_state 0',
        'execute if score #lib_open rm_state matches 2 run scoreboard players set #lib_open rm_state 1',
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/passages/toggle_throne.mcfunction`,
      category: 'passages',
      description: 'Slides the East Redstone Throne open revealing the hidden control shaft.',
      content: [
        '# Toggle East Throne Secret Ladder Shaft (X: 7..8, Y: 2..4, Z: -6)',
        'execute if score #throne_open rm_state matches 0 as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run fill ~7 ~2 ~-6 ~8 ~4 ~-6 minecraft:air',
        'execute if score #throne_open rm_state matches 0 as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run fill ~7 ~2 ~-5 ~8 ~2 ~-5 minecraft:air',
        'execute if score #throne_open rm_state matches 1 as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run fill ~7 ~2 ~-6 ~8 ~3 ~-6 minecraft:redstone_block',
        'execute if score #throne_open rm_state matches 1 as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run fill ~7 ~4 ~-6 ~8 ~4 ~-6 minecraft:crimson_planks',
        'execute if score #throne_open rm_state matches 1 as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run fill ~7 ~2 ~-5 ~8 ~2 ~-5 minecraft:gold_block',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run playsound minecraft:block.piston.extend master @a ~7 ~2 ~-6 1.0 0.75',
        'execute if score #throne_open rm_state matches 0 run title @a actionbar {text: "Throne shaft unlocked", color: "gold"}',
        'execute if score #throne_open rm_state matches 1 run title @a actionbar {text: "Throne shaft concealed", color: "gray"}',
        'execute if score #throne_open rm_state matches 0 run scoreboard players set #throne_open rm_state 2',
        'execute if score #throne_open rm_state matches 1 run scoreboard players set #throne_open rm_state 0',
        'execute if score #throne_open rm_state matches 2 run scoreboard players set #throne_open rm_state 1',
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/passages/toggle_roof_hatch.mcfunction`,
      category: 'passages',
      description: 'Opens or closes the secret upper roof hatch leading to the spire.',
      content: [
        '# Toggle Upper Control Room Secret Roof Hatch (X: 3..4, Y: 11, Z: 2)',
        'execute if score #hatch_open rm_state matches 0 as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run fill ~3 ~11 ~2 ~4 ~11 ~2 minecraft:crimson_trapdoor[facing=west,half=top,open=true]',
        'execute if score #hatch_open rm_state matches 1 as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run fill ~3 ~11 ~2 ~4 ~11 ~2 minecraft:crimson_trapdoor[facing=west,half=top,open=false]',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run playsound minecraft:block.wooden_trapdoor.open master @a ~3 ~11 ~2 0.9 1.0',
        'execute if score #hatch_open rm_state matches 0 run scoreboard players set #hatch_open rm_state 2',
        'execute if score #hatch_open rm_state matches 1 run scoreboard players set #hatch_open rm_state 0',
        'execute if score #hatch_open rm_state matches 2 run scoreboard players set #hatch_open rm_state 1',
      ].join('\n'),
    },

    // --- Self-Destruct Core ---
    {
      path: `data/${ns}/function/self_destruct/arm.mcfunction`,
      category: 'self_destruct',
      description: 'Arms the 10-second self-destruct countdown siren and lights roof beacons.',
      content: [
        '# Arm 10-second (200 tick) Self-Destruct Sequence',
        'scoreboard players set #destruct rm_countdown 200',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run playsound minecraft:entity.wither.spawn master @a ~ ~8 ~ 1.0 1.4',
        'title @a times 5 20 10',
        'title @a title {text: "SELF-DESTRUCT ARMED", color: "dark_red", bold: true}',
        'title @a subtitle {text: "10 seconds until detonation", color: "gold"}',
        'tellraw @a ["", {text: "[WARNING] ", color: "dark_red", bold: true}, {text: "Self-destruct armed! ", color: "red"}, {text: "[ABORT NOW]", color: "aqua", bold: true, underlined: true, click_event: {action: "run_command", command: "/function redstone_mansion:self_destruct/abort"}}]',
        '# Light up roof beacon lamps',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run setblock ~-10 ~14 ~-8 minecraft:redstone_block',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run setblock ~10 ~14 ~-8 minecraft:redstone_block',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run setblock ~-10 ~14 ~8 minecraft:redstone_block',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run setblock ~10 ~14 ~8 minecraft:redstone_block',
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/self_destruct/abort.mcfunction`,
      category: 'self_destruct',
      description: 'Safely cancels an active self-destruct countdown.',
      content: [
        '# Abort active self-destruct sequence',
        'scoreboard players set #destruct rm_countdown 0',
        'kill @e[type=minecraft:tnt,tag=rm_charge]',
        'playsound minecraft:block.beacon.deactivate master @a ~ ~6 ~ 1.0 1.2',
        'title @a title {text: "ABORTED", color: "aqua", bold: true}',
        'title @a subtitle {text: "Core disarmed safely", color: "gray"}',
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/self_destruct/tick.mcfunction`,
      category: 'self_destruct',
      description: 'Ticks countdown siren, smoke plumes, and fires detonation at zero.',
      content: [
        '# Called every tick while #destruct rm_countdown >= 1',
        'scoreboard players remove #destruct rm_countdown 1',
        'particle minecraft:campfire_cosy_smoke ~ ~19 ~ 1.2 1.0 1.2 0.04 6',
        '',
        '# Second-by-second alarm chimes & titles',
        'execute if score #destruct rm_countdown matches 180 run playsound minecraft:block.note_block.pling master @a ~ ~8 ~ 1.0 0.8',
        'execute if score #destruct rm_countdown matches 160 run title @a title {text: "8", color: "gold", bold: true}',
        'execute if score #destruct rm_countdown matches 140 run title @a title {text: "7", color: "gold", bold: true}',
        'execute if score #destruct rm_countdown matches 120 run title @a title {text: "6", color: "gold", bold: true}',
        'execute if score #destruct rm_countdown matches 100 run title @a title {text: "5", color: "red", bold: true}',
        'execute if score #destruct rm_countdown matches 80 run title @a title {text: "4", color: "red", bold: true}',
        'execute if score #destruct rm_countdown matches 60 run title @a title {text: "3", color: "dark_red", bold: true}',
        'execute if score #destruct rm_countdown matches 40 run title @a title {text: "2", color: "dark_red", bold: true}',
        'execute if score #destruct rm_countdown matches 20 run title @a title {text: "1", color: "dark_red", bold: true}',
        'execute if score #destruct rm_countdown matches 100 run playsound minecraft:block.note_block.pling master @a ~ ~8 ~ 1.0 1.3',
        'execute if score #destruct rm_countdown matches 60 run playsound minecraft:block.note_block.pling master @a ~ ~8 ~ 1.0 1.6',
        'execute if score #destruct rm_countdown matches 20 run playsound minecraft:entity.tnt.primed master @a ~ ~8 ~ 1.0 0.9',
        '',
        '# Detonate when countdown reaches 1',
        `execute if score #destruct rm_countdown matches 1 run function ${ns}:self_destruct/detonate`,
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/self_destruct/detonate.mcfunction`,
      category: 'self_destruct',
      description: 'Staged 4-ring TNT chain detonation using Java 26+ lowercase {fuse} NBT.',
      content: [
        '# Staged 4-Ring TNT Detonation Wave (lowercase fuse key for modern Java 26+)',
        'scoreboard players set #destruct rm_countdown 0',
        'title @a title {text: "DETONATION", color: "dark_red", bold: true}',
        'playsound minecraft:entity.tnt.primed master @a ~ ~6 ~ 1.0 0.6',
        '',
        '# Ring 1 — Roof Spire & Control Pedestal (immediate)',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~0 ~17 ~0 {fuse:12,Tags:["rm_charge"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~0 ~8 ~0 {fuse:14,Tags:["rm_charge"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~-10 ~13 ~-8 {fuse:18,Tags:["rm_charge"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~10 ~13 ~-8 {fuse:18,Tags:["rm_charge"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~-10 ~13 ~8 {fuse:18,Tags:["rm_charge"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~10 ~13 ~8 {fuse:18,Tags:["rm_charge"]}',
        '',
        '# Ring 2 — Upper TNT Galleries',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~-9 ~8 ~0 {fuse:26,Tags:["rm_charge"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~9 ~8 ~0 {fuse:26,Tags:["rm_charge"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~0 ~8 ~-8 {fuse:28,Tags:["rm_charge"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~0 ~8 ~8 {fuse:28,Tags:["rm_charge"]}',
        '',
        '# Ring 3 — Ground Wings & Grand Facade',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~-10 ~3 ~0 {fuse:36,Tags:["rm_charge"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~10 ~3 ~0 {fuse:36,Tags:["rm_charge"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~-6 ~3 ~8 {fuse:38,Tags:["rm_charge"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~6 ~3 ~8 {fuse:38,Tags:["rm_charge"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~0 ~3 ~-8 {fuse:40,Tags:["rm_charge"]}',
        '',
        '# Ring 4 — Basement Core Surge (Obsidian shell survives!)',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~0 ~-2 ~0 {fuse:48,Tags:["rm_charge"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~-2 ~-2 ~-2 {fuse:50,Tags:["rm_charge"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~2 ~-2 ~2 {fuse:50,Tags:["rm_charge"]}',
        'tellraw @a ["", {text: "[Redstone Manor] ", color: "red", bold: true}, {text: "Mansion destroyed. ", color: "gray"}, {text: "[Rebuild]", color: "gold", underlined: true, click_event: {action: "run_command", command: "/function redstone_mansion:build"}}]',
      ].join('\n'),
    },

    // --- TNT Siege Cannon ---
    {
      path: `data/${ns}/function/cannon/fire.mcfunction`,
      category: 'cannon',
      description: 'Launches a primed TNT shell south from the obsidian bastion cannon barrel.',
      content: [
        '# Fire a single TNT shell from the South-East Courtyard Bastion cannon (Java 26+ lowercase fuse)',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~7 ~1.8 ~14.5 {fuse:58,Motion:[0.0,0.48,1.55],Tags:["rm_cannon_shell"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run playsound minecraft:entity.generic.explode master @a ~7 ~2 ~15 1.1 0.85',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run playsound minecraft:entity.tnt.primed master @a ~7 ~2 ~15 1.0 1.2',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run particle minecraft:campfire_cosy_smoke ~7 ~1.8 ~15.4 0.35 0.35 0.6 0.08 18',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run particle minecraft:flame ~7 ~1.7 ~15.3 0.25 0.25 0.45 0.09 14',
        'title @a actionbar {text: "TNT Cannon fired!", color: "gold", bold: true}',
      ].join('\n'),
    },
    {
      path: `data/${ns}/function/cannon/salvo.mcfunction`,
      category: 'cannon',
      description: 'Fires a 3-round spread salvo safely south away from the mansion.',
      content: [
        '# 3-Shot Spread Salvo from the Courtyard Bastion cannon',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~7 ~1.8 ~14.5 {fuse:55,Motion:[-0.14,0.46,1.50],Tags:["rm_cannon_shell"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~7 ~1.9 ~14.7 {fuse:62,Motion:[0.0,0.52,1.68],Tags:["rm_cannon_shell"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run summon minecraft:tnt ~7 ~1.8 ~14.5 {fuse:58,Motion:[0.14,0.46,1.50],Tags:["rm_cannon_shell"]}',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run playsound minecraft:entity.generic.explode master @a ~7 ~2 ~15 1.4 0.7',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run particle minecraft:explosion_emitter ~7 ~1.8 ~15.4 0.3 0.3 0.3 0 1',
        'execute as @e[type=minecraft:marker,tag=rm_origin,limit=1] at @s run particle minecraft:campfire_cosy_smoke ~7 ~1.8 ~15.6 0.6 0.5 0.9 0.1 28',
        'title @a actionbar {text: "3-Shot TNT Salvo launched!", color: "red", bold: true}',
      ].join('\n'),
    },

    // --- README ---
    {
      path: 'README.md',
      category: 'docs',
      description: 'Installation steps, command index, and coordinates guide.',
      content: [
        '# Redstone & TNT Mansion — Minecraft Java 26+ Datapack',
        '',
        `Target format: \`${fmt.label}\``,
        `Total blueprint blocks: ${bp.stats.totalBlocks.toLocaleString()} (${bp.stats.tntCount} TNT · ${bp.stats.redstoneCount} Redstone blocks/components · ${bp.stats.trapdoorCount} Trap doors)`,
        '',
        '## Installation',
        '1. Open your Minecraft saves folder: `.minecraft/saves/<YourWorld>/datapacks/`',
        '2. Drop this downloaded `.zip` file directly inside `datapacks/` (do not unzip).',
        '3. Load the world (with commands enabled) and run `/reload`.',
        '4. Stand in a flat open clearing and run:',
        '   ```',
        '   /function redstone_mansion:build',
        '   ```',
        '',
        '## Commands',
        '- `/function redstone_mansion:menu` — Open the clickable SNBT chat menu',
        '- `/function redstone_mansion:traps/open_all` — Open foyer & wing trap doors',
        '- `/function redstone_mansion:traps/close_all` — Reset all trap doors',
        '- `/function redstone_mansion:passages/toggle_library` — Toggle bookshelf secret passage',
        '- `/function redstone_mansion:passages/toggle_throne` — Toggle throne secret ladder shaft',
        '- `/function redstone_mansion:passages/toggle_roof_hatch` — Toggle roof spire hatch',
        '- `/function redstone_mansion:cannon/fire` — Launch a TNT shell south from the bastion cannon',
        '- `/function redstone_mansion:cannon/salvo` — Fire a 3-round spread salvo from the cannon',
        '- `/function redstone_mansion:self_destruct/arm` — Arm 10-second self-destruct countdown',
        '- `/function redstone_mansion:self_destruct/abort` — Disarm self-destruct before detonation',
        '- `/function redstone_mansion:give_remote` — Give named Manor Control Remote item',
        '- `/function redstone_mansion:remove` — Remove the mansion cleanly',
      ].join('\n'),
    },
  ];

  let totalCommands = 0;
  for (const f of files) {
    if (f.path.endsWith('.mcfunction')) {
      totalCommands += f.content
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0 && !l.startsWith('#')).length;
    }
  }

  return {
    target,
    namespace: ns,
    files,
    totalCommands,
    zipFilename: `redstone-tnt-mansion-java-${target.replace(/[^a-z0-9.+]/gi, '')}.zip`,
  };
}

function createPackIconPng(): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.imageSmoothingEnabled = false;
      // Dark obsidian frame
      ctx.fillStyle = '#171121';
      ctx.fillRect(0, 0, 128, 128);
      // Crimson redstone border
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(8, 8, 112, 112);
      // TNT inner block
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#b91c1c';
        ctx.fillRect(16 + i * 12, 16, 12, 96);
      }
      // White label band
      ctx.fillStyle = '#f5f2eb';
      ctx.fillRect(16, 46, 96, 36);
      // Bold pixel "TNT"
      ctx.fillStyle = '#18181b';
      // T
      ctx.fillRect(28, 54, 18, 6);
      ctx.fillRect(34, 60, 6, 14);
      // N
      ctx.fillRect(54, 54, 6, 20);
      ctx.fillRect(68, 54, 6, 20);
      ctx.fillRect(60, 58, 4, 6);
      ctx.fillRect(64, 64, 4, 6);
      // T
      ctx.fillRect(82, 54, 18, 6);
      ctx.fillRect(88, 60, 6, 14);
      c.toBlob((blob) => resolve(blob), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

export async function downloadDatapackZip(datapack: GeneratedDatapack): Promise<void> {
  const zip = new JSZip();
  for (const file of datapack.files) {
    zip.file(file.path, file.content);
  }
  const icon = await createPackIconPng();
  if (icon) {
    zip.file('pack.png', icon);
  }
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = datapack.zipFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadSingleFile(file: DatapackFile): void {
  const name = file.path.split('/').pop() || 'file.txt';
  const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
