// Circuit Breaker — Nairobi City Expansion: Pure Warring Tasks & Theater Definitions
// Zero DOM/WebGL dependencies so all warfare objectives run deterministically in browser and Node tests.

export const MAPS = {
  bay: {
    id: 'bay',
    label: 'Robotics Bay',
    shortLabel: 'Robotics Bay',
    tagline: 'Indoor CNC kinetic test bay · 5-wave survival',
    description:
      'Pilot a 3D CNC-machined pulse rover across an industrial robotics test bay with dynamic trending beats. Collect brass signal cores to charge piercing rail lances.',
  },
  nairobi: {
    id: 'nairobi',
    label: 'Nairobi City',
    shortLabel: 'Nairobi City',
    tagline: 'Urban warfare expansion · 5 tactical operations',
    description:
      'Deploy into Nairobi CBD beneath the KICC skyline and Expressway. Complete 5 tactical warring tasks—secure relays, demolish signal jammers, intercept warhead convoys, and liberate Command.',
  },
};

export const MAP_ORDER = ['bay', 'nairobi'];

export const NAIROBI_OPERATIONS = [
  {
    sector: 1,
    code: 'OP 01',
    district: 'KICC PLAZA',
    title: 'SECURE KICC RELAY',
    shortTitle: 'Secure KICC Relay',
    kind: 'capture',
    briefing: 'Hold inside the KICC Plaza relay ring until synchronization reaches 100%.',
    zoneX: 450,
    zoneY: 250,
    zoneRadius: 88,
    captureDuration: 6.5,
    rewardScore: 450,
  },
  {
    sector: 2,
    code: 'OP 02',
    district: 'UHURU HIGHWAY',
    title: 'DESTROY JAMMER TOWERS',
    shortTitle: 'Destroy Jammers',
    kind: 'destroy',
    briefing: 'Demolish all 3 armored signal jammer pylons blocking CBD communications.',
    targets: [
      { kind: 'jammer', label: 'JAMMER A', x: 215, y: 175, radius: 24, hp: 7, fires: false },
      { kind: 'jammer', label: 'JAMMER B', x: 685, y: 175, radius: 24, hp: 7, fires: false },
      { kind: 'jammer', label: 'JAMMER C', x: 450, y: 395, radius: 24, hp: 8, fires: false },
    ],
    rewardScore: 600,
  },
  {
    sector: 3,
    code: 'OP 03',
    district: 'EXPRESSWAY INTERCHANGE',
    title: 'INTERCEPT WARHEAD CORES',
    shortTitle: 'Recover Warheads',
    kind: 'collect',
    briefing: 'Seize 4 encrypted warhead cores dropped along the Nairobi Expressway corridor.',
    requiredCount: 4,
    initialDrops: [
      { x: 230, y: 165 },
      { x: 670, y: 165 },
      { x: 250, y: 390 },
      { x: 650, y: 390 },
    ],
    rewardScore: 750,
  },
  {
    sector: 4,
    code: 'OP 04',
    district: 'TIMES TOWER CORRIDOR',
    title: 'NEUTRALIZE SIEGE TURRETS',
    shortTitle: 'Neutralize Turrets',
    kind: 'destroy',
    briefing: 'Eliminate 4 active plasma siege turrets fortifying the Times Tower approach.',
    targets: [
      { kind: 'turret', label: 'TURRET NW', x: 185, y: 155, radius: 23, hp: 8, fires: true, fireCooldown: 2.3 },
      { kind: 'turret', label: 'TURRET NE', x: 715, y: 155, radius: 23, hp: 8, fires: true, fireCooldown: 2.7 },
      { kind: 'turret', label: 'TURRET SW', x: 205, y: 395, radius: 23, hp: 8, fires: true, fireCooldown: 2.5 },
      { kind: 'turret', label: 'TURRET SE', x: 695, y: 395, radius: 23, hp: 8, fires: true, fireCooldown: 2.9 },
    ],
    rewardScore: 900,
  },
  {
    sector: 5,
    code: 'OP 05',
    district: 'NAIROBI COMMAND',
    title: 'DESTROY COMMAND CITADELS',
    shortTitle: 'Destroy Citadels',
    kind: 'destroy',
    briefing: 'Shatter 3 fortified Command Uplinks defending central Nairobi to liberate the city.',
    targets: [
      { kind: 'command', label: 'UPLINK W', x: 200, y: 265, radius: 26, hp: 11, fires: true, fireCooldown: 2.2 },
      { kind: 'command', label: 'UPLINK N', x: 450, y: 145, radius: 28, hp: 13, fires: true, fireCooldown: 2.0 },
      { kind: 'command', label: 'UPLINK E', x: 700, y: 265, radius: 26, hp: 11, fires: true, fireCooldown: 2.2 },
    ],
    rewardScore: 1200,
  },
];

export function resolveMapId(rawId) {
  return MAPS[rawId] ? rawId : 'bay';
}

export function getNairobiOperationSpec(waveNumber) {
  const idx = Math.max(0, (Math.floor(waveNumber) - 1) % NAIROBI_OPERATIONS.length);
  const loopCycle = Math.floor(Math.max(0, Math.floor(waveNumber) - 1) / NAIROBI_OPERATIONS.length);
  const base = NAIROBI_OPERATIONS[idx];

  const hpScale = 1 + loopCycle * 0.35;
  const code = `OP ${String(waveNumber).padStart(2, '0')}`;

  return {
    ...base,
    sector: waveNumber,
    code,
    captureDuration: base.captureDuration ? Number((base.captureDuration + loopCycle * 1.5).toFixed(2)) : undefined,
    requiredCount: base.requiredCount ? base.requiredCount + loopCycle : undefined,
    rewardScore: Math.round(base.rewardScore * (1 + loopCycle * 0.4)),
    targets: base.targets
      ? base.targets.map((t) => ({
          ...t,
          hp: Math.round(t.hp * hpScale),
        }))
      : undefined,
  };
}

export function createNairobiTaskState(waveNumber, nextIdFn) {
  const spec = getNairobiOperationSpec(waveNumber);
  const task = {
    sector: spec.sector,
    code: spec.code,
    district: spec.district,
    title: spec.title,
    shortTitle: spec.shortTitle,
    kind: spec.kind,
    briefing: spec.briefing,
    rewardScore: spec.rewardScore,
    completed: false,
    progress: 0,
    goal: 100,
    zone: null,
    targets: [],
    collected: 0,
    requiredCount: 0,
  };

  if (spec.kind === 'capture') {
    task.goal = spec.captureDuration;
    task.progress = 0;
    task.zone = {
      x: spec.zoneX,
      y: spec.zoneY,
      radius: spec.zoneRadius,
      playerInside: false,
      contested: false,
      pulse: 0,
    };
  } else if (spec.kind === 'destroy') {
    task.targets = (spec.targets || []).map((t, idx) => ({
      id: typeof nextIdFn === 'function' ? nextIdFn() : 1000 + idx,
      kind: t.kind,
      label: t.label,
      x: t.x,
      y: t.y,
      radius: t.radius,
      hp: t.hp,
      maxHp: t.hp,
      destroyed: false,
      hitFlashTimer: 0,
      fires: Boolean(t.fires),
      fireCooldown: t.fireCooldown || 2.4,
      fireTimer: 1.5 + idx * 0.45,
      telegraphTimer: 0,
      aimAngle: 0,
    }));
    task.goal = task.targets.length;
    task.progress = 0;
  } else if (spec.kind === 'collect') {
    task.requiredCount = spec.requiredCount || 4;
    task.goal = task.requiredCount;
    task.collected = 0;
    task.progress = 0;
  }

  return task;
}

export function formatTaskProgressLabel(task) {
  if (!task) return '';
  if (task.kind === 'capture') {
    const pct = Math.min(100, Math.round((task.progress / Math.max(0.01, task.goal)) * 100));
    const status = task.zone?.contested
      ? ' · CONTESTED'
      : task.zone?.playerInside
      ? ' · CAPTURING'
      : ' · HOLD ZONE';
    return `${pct}%${status}`;
  }
  if (task.kind === 'destroy') {
    const noun = task.targets[0]?.kind === 'turret'
      ? 'TURRETS'
      : task.targets[0]?.kind === 'command'
      ? 'CITADELS'
      : 'JAMMERS';
    return `${task.progress}/${task.goal} ${noun}`;
  }
  if (task.kind === 'collect') {
    return `${task.collected}/${task.requiredCount} CORES`;
  }
  return '';
}

export function getTaskFraction(task) {
  if (!task || task.goal <= 0) return 0;
  const val = task.kind === 'collect' ? task.collected : task.progress;
  return Math.max(0, Math.min(1, val / task.goal));
}
