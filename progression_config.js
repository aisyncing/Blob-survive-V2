// Difficulty progression: the ONE config. Every number from the difficulty spec lives here (settings, enemy roles,
// the Level 1 wave list, the night scaling table). Edit a value and rebuild with patch_progress.mjs, or change it live
// in the browser console through __PG.config before starting a run.
// Step status (spec section 10): 1 = this config + the data-driven wave list (done). 2 = pacing/time limits, 3 = debug
// overlay, 4 = hidden adjustment, 5 = harder nights. Values marked "used from step N" are stored now and read later.
var __PG_CONFIG = {
  // false = fall back to the old threat-budget director (director.js)
  use_level_waves: true,

  // spec section 3
  settings: {
    player_max_hearts: 3,
    hit_damage: { small: 0.25, mid: 0.375, big: 1 }, // hearts lost per hit, by furry size (12 / 8 / 3 hits from full health)
    wave_time_limit: 25,      // seconds; enforced from step 2
    fast_clear_time: 15,      // seconds; used from step 4
    adjust_enabled: true,     // on/off switch for the hidden adjustment; off = adjust stays at adjust_start and no extra health drop
    adjust_start: 1.0,        // used from step 4
    adjust_step: 0.10,        // used from step 4
    adjust_min: 0.80,         // used from step 4
    adjust_max: 1.30,         // used from step 4
    adjust_after_deaths: 0.90, // start value after dying on the same wave of the same level in the last two runs
    max_living_enemies: 40,
    min_spawn_distance: 6,    // world units (the game's tiles)
    spawn_warning_time: 0.8,  // seconds of warning before a new enemy can hurt
    // not in the spec table: two small beats so the run does not start or flip waves in one frame
    first_wave_delay: 1.5,
    wave_start_delay: 0.5,
  },

  // spec section 4, "Enemy roles". The game maps each role onto one of its three existing furry tiers.
  // shooter, giant, boss and treasure do not exist in the game yet; shooter/giant/boss use placeholder tiers
  // (marked in placeholders) and treasure spawns nothing, until those enemies are built.
  role_tier: {
    walker: "mid",
    runner: "small",
    splitter: "big",
    shooter: "mid",              // placeholder: no ranged attack yet
    giant: "big",                // placeholder: same body as the splitter
    boss: "big",                 // placeholder: same body as the splitter
    weapon_drop_walker: "mid",   // drop behaviour comes in a later step; plain walker for now
    health_drop_walker: "mid",   // drops a heart when killed
    treasure: null,              // not built; skipped
  },
  placeholders: ["shooter", "giant", "boss", "weapon_drop_walker", "treasure"],

  // spec role table, kept as the target values. Not applied yet: the game's own furry stats are used until the
  // roles are tuned (speed is a fraction of the player's speed; health is basic-gun shots).
  roles: {
    walker:   { speed: 0.60, health: 2,  threat: 1 },
    runner:   { speed: 1.15, health: 1,  threat: 2 },
    splitter: { speed: 0.50, health: 8,  threat: 5, splits_into: { walker: 3 } },
    shooter:  { speed: 0.55, health: 5,  threat: 4 },
    giant:    { speed: 0.45, health: 25, threat: 10 },
  },

  // formation name -> the game's spawn pattern
  formation_pattern: { circle: "ring", line: "line", box: "box", single: "scatter" },

  // spec section 4, "Level 1 wave list".
  // kind: intro | combat | rest | miniboss | boss.  groups: formation + enemies (+ delay seconds, + flip = other side).
  // ends: timer {seconds} | alive_at_most {n} | key_dead {role}.  time_limit: wave_time_limit applies (combat only).
  // repeat: the same group spawned again every N seconds while the wave runs (boss walkers).
  waves: [
    { id: 0, kind: "intro",    label: "Get ready", groups: [],
      ends: { type: "timer", seconds: 6 }, time_limit: false, teaches: "The goal" },
    { id: 1, kind: "combat",   label: "Wave 1",
      groups: [{ formation: "line",   enemies: { walker: 8 } }],
      ends: { type: "alive_at_most", n: 2 }, time_limit: true, teaches: "Aim and back away" },
    { id: 2, kind: "combat",   label: "Wave 2",
      groups: [{ formation: "circle", enemies: { walker: 14 } }],
      ends: { type: "alive_at_most", n: 4 }, time_limit: true, teaches: "Break out of a ring" },
    { id: 3, kind: "combat",   label: "Wave 3",
      groups: [{ formation: "line", enemies: { walker: 5, runner: 2 } },
               { formation: "line", flip: true, enemies: { walker: 5, runner: 1 } }],
      ends: { type: "alive_at_most", n: 4 }, time_limit: true, teaches: "Shoot fast enemies first" },
    { id: 4, kind: "rest",     label: "Rest",
      groups: [{ formation: "single", enemies: { weapon_drop_walker: 1, treasure: 1 } }],
      ends: { type: "timer", seconds: 10 }, time_limit: false, teaches: "Breathe and collect" },
    { id: 5, kind: "combat",   label: "Wave 5",
      groups: [{ formation: "box", enemies: { walker: 16, splitter: 2 } }],
      ends: { type: "alive_at_most", n: 5 }, time_limit: true, teaches: "Choose targets" },
    { id: 6, kind: "combat",   label: "Wave 6",
      groups: [{ formation: "circle", enemies: { walker: 6, runner: 2, shooter: 1 } },
               { formation: "line", delay: 5, enemies: { walker: 6, runner: 2, shooter: 1 } }],
      ends: { type: "alive_at_most", n: 5 }, time_limit: true, teaches: "Use cover" },
    { id: 7, kind: "miniboss", label: "Mini-boss",
      groups: [{ formation: "single", enemies: { giant: 1 } },
               { formation: "circle", enemies: { walker: 8 } }],
      ends: { type: "key_dead", role: "giant" }, time_limit: false, teaches: "Test weapons" },
    { id: 8, kind: "rest",     label: "Rest",
      groups: [{ formation: "single", enemies: { health_drop_walker: 1 } }],
      ends: { type: "timer", seconds: 8 }, time_limit: false, teaches: "Heal" },
    { id: 9, kind: "boss",     label: "Boss",
      groups: [{ formation: "single", enemies: { boss: 1 } }],
      repeat: { every: 15, formation: "circle", enemies: { walker: 6 } },
      ends: { type: "key_dead", role: "boss" }, time_limit: false, teaches: "Use everything" },
  ],

  // time of day: visuals only. Waves 1-3 morning, 4-6 afternoon, 7-9 evening, 10-12 night, then morning again. The wave counter keeps
  // counting through the replays of the list. blend_seconds = how long the change INTO that phase takes.
  day: {
    enabled: true, waves_per_phase: 3, order: ["morning", "afternoon", "evening", "night"],
    blend_seconds: { morning: 10, afternoon: 12, evening: 12, night: 10 },
  },

  // spec section 7, harder nights. Used from step 5. n = night - 1.
  nights: {
    count_per_night: 0.20,       // walker count multiplier = 1 + 0.20 * n
    health_per_night: 0.15,      // health multiplier       = 1 + 0.15 * n
    speed_per_night: 0.03,       // speed multiplier        = min(1 + 0.03 * n, speed_max)
    speed_max: 1.20,
    special_drop_base: 0.05,     // special drop enemy chance = min(0.05 + 0.03 * n, special_drop_max)
    special_drop_per_night: 0.03,
    special_drop_max: 0.30,
    currency_per_night: 0.25,    // currency multiplier     = 1 + 0.25 * n
  },
};
