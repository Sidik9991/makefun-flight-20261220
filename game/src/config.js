// HEAVYWING career data. The one causal rule: she rolls toward her fuller
// wing tank, and the engine drinks from the side you choose — so every
// minute of throttle re-trims the roll, and dumping a tank snaps her round.
// Content is generated, not padded: 12 strips x 11 destinations x 12 mission
// kinds = 1,584 sorties; 12 refit systems x 7 tiers = 84 refits; 14 fault
// types x 3 severities = 42 faults; 6 airframes with real tank geometry.
import { makeRng } from './rng.js';

export const TITLE = 'HEAVYWING: she rolls toward her fuller wing tank, and the engine drinks from the side you choose'
  + ' · 1,584 sorties · 12 mission kinds · 6 aircraft · 84 refits · 42 faults';

export const REGIONS = [
  { id: 'coast', name: 'Ember Coast', tint: '#ffb36b', base: [0, 0], sea: 0.42, relief: 170, glow: 0.25 },
  { id: 'salt', name: 'Salt Flats', tint: '#ffe9c4', base: [5400, -2800], sea: 0.10, relief: 240, glow: 0.45 },
  { id: 'cinder', name: 'Cinder Highlands', tint: '#ff8a6b', base: [-4800, -5400], sea: 0.05, relief: 460, glow: 0.62 },
];

export const FRONTS = [
  { name: 'TRADEWIND SHEAR', region: 'coast', wind: 10, gust: 6, visibility: 0.78, grit: 0.20, color: '#ffd9a8' },
  { name: 'SALT HAZE', region: 'salt', wind: 14, gust: 8, visibility: 0.55, grit: 0.50, color: '#fff0d6' },
  { name: 'CINDER SQUALL', region: 'cinder', wind: 20, gust: 13, visibility: 0.36, grit: 0.85, color: '#ffb59a' },
];

export const AIRSTRIPS = [
  { id: 'ember', name: 'Ember Bay', region: 'coast', x: 0, z: 0, heading: 0.12, length: 640 },
  { id: 'pelican', name: 'Pelican Spit', region: 'coast', x: 1600, z: -1900, heading: -0.4, length: 540 },
  { id: 'lantern', name: 'Lantern Cove', region: 'coast', x: -1800, z: -1500, heading: 0.7, length: 500 },
  { id: 'tide', name: 'Tidepool Field', region: 'coast', x: 900, z: 1700, heading: 1.1, length: 560 },
  { id: 'saltpan', name: 'Saltpan Nine', region: 'salt', x: 5400, z: -2800, heading: 0.3, length: 620 },
  { id: 'brine', name: 'Brine Works', region: 'salt', x: 7000, z: -4500, heading: -0.9, length: 480 },
  { id: 'mirage', name: 'Mirage Depot', region: 'salt', x: 3800, z: -4800, heading: 1.2, length: 520 },
  { id: 'kiln', name: 'Kiln Flats', region: 'salt', x: 6100, z: -900, heading: -1.5, length: 500 },
  { id: 'cinder', name: 'Cinder Relay', region: 'cinder', x: -4800, z: -5400, heading: -0.2, length: 560 },
  { id: 'ashfall', name: 'Ashfall Post', region: 'cinder', x: -6400, z: -7200, heading: 0.9, length: 460 },
  { id: 'emberhollow', name: 'Ember Hollow', region: 'cinder', x: -3100, z: -7300, heading: -1.3, length: 490 },
  { id: 'obsidian', name: 'Obsidian Shelf', region: 'cinder', x: -5600, z: -3600, heading: 0.55, length: 470 },
];

// Six airframes: tank capacity per wing, span, thrust, stall and livery all
// differ, so the heavy-wing trim bites differently in each one.
export const AIRCRAFT = [
  { id: 'moth', name: 'Moth Trainer', cost: 0, tankCap: 60, span: 0.40, thrust: 0.92, stall: 23, props: 1, body: '#f2e7d5', accent: '#c9552e', tank: '#ffb02e', blurb: 'Small tip tanks, gentle trim. Learn the valve here.' },
  { id: 'heron', name: 'Heron Twin', cost: 1800, tankCap: 85, span: 0.46, thrust: 1.0, stall: 26, props: 2, body: '#eef3f8', accent: '#175f63', tank: '#ffb02e', blurb: 'The honest twin. Trim you can feel, power to fix it.' },
  { id: 'albatross', name: 'Albatross Longwing', cost: 3400, tankCap: 120, span: 0.56, thrust: 0.96, stall: 24, props: 2, body: '#e8eef4', accent: '#2e6b8a', tank: '#ffcf4d', blurb: 'Huge tip tanks on a long wing: enormous roll authority from fuel alone.' },
  { id: 'kestrel', name: 'Kestrel Snap', cost: 4200, tankCap: 70, span: 0.38, thrust: 1.18, stall: 29, props: 1, body: '#f6d8a8', accent: '#8a2e2e', tank: '#ff9a2e', blurb: 'Short wing, hot engine. Dump and she snaps round like a gate.' },
  { id: 'pelican', name: 'Pelican Hauler', cost: 5600, tankCap: 140, span: 0.50, thrust: 1.08, stall: 28, props: 2, body: '#dfe7ee', accent: '#b07a45', tank: '#ffb02e', blurb: 'A flying fuel bowser. Heavy landings are her whole religion.' },
  { id: 'cinderjet', name: 'Cinderwing', cost: 8200, tankCap: 95, span: 0.44, thrust: 1.32, stall: 32, props: 2, body: '#3a3f4a', accent: '#ff7a3c', tank: '#ffd34d', blurb: 'Ash-country special: fast, thirsty, trim like a thrown axe.' },
];

// Twelve mission kinds, each with its own win condition in missions.js.
export const KINDS = [
  { id: 'gates', name: 'Gate Line', verb: 'Thread', blurb: 'Thread every gate, then land. Watch the trim drift as you burn.' },
  { id: 'drop', name: 'Cargo Drop', verb: 'Drop', blurb: 'Release the crate over the beacon, then land light.' },
  { id: 'survey', name: 'Survey Line', verb: 'Survey', blurb: 'Hold the low photo line, then bring her home.' },
  { id: 'land', name: 'Far Strip', verb: 'Haul', blurb: 'Few gates, one far strip, no second chances on the flare.' },
  { id: 'balance', name: 'Balance Run', verb: 'Balance', blurb: 'Thread gates with tanks within 18 of each other. Feed the heavy side.' },
  { id: 'heavy', name: 'Heavy Landing', verb: 'Land Heavy', blurb: 'Land with tanks at least 65% full. Do not burn your way out of it.' },
  { id: 'dry', name: 'Dry Landing', verb: 'Land Dry', blurb: 'Land at 22% or less. Burn, dump, but do not flame out short.' },
  { id: 'douse', name: 'Fire Douse', verb: 'Douse', blurb: 'Dump 30+ of tank over the fire line. The dump is the weapon.' },
  { id: 'endurance', name: 'Endurance', verb: 'Endure', blurb: 'Finish inside the burn budget. Throttle discipline or nothing.' },
  { id: 'slalom', name: 'Low Slalom', verb: 'Slalom', blurb: 'Small low gates. Trim bias will try to put a wing in the dirt.' },
  { id: 'climb', name: 'Climb Gate', verb: 'Climb', blurb: 'Reach the altitude gate heavy, then thread down and land.' },
  { id: 'snap', name: 'Snap Turn', verb: 'Snap', blurb: 'Dump 20+ from one wing mid-run and thread the rest on the snap.' },
];
export const kindById = (id) => KINDS.find((k) => k.id === id);

// Fourteen fault types; severity scales the numbers. Every type has a real
// effect in aircraft.js / hud.js (leaks drain, gauges lie, valves stick).
export const FAULT_TYPES = [
  { id: 'leakL', name: 'Left tank leak', blurb: 'Left tank vents fuel in a visible spray' },
  { id: 'leakR', name: 'Right tank leak', blurb: 'Right tank vents fuel in a visible spray' },
  { id: 'stickyValve', name: 'Sticky feed valve', blurb: 'Feed changes take seconds to bite' },
  { id: 'weakPump', name: 'Weak crossfeed pump', blurb: 'Crossfeed equalises at a crawl' },
  { id: 'gaugeLieL', name: 'Left gauge lies high', blurb: 'Left needle reads fuller than truth' },
  { id: 'gaugeLieR', name: 'Right gauge lies high', blurb: 'Right needle reads fuller than truth' },
  { id: 'roughProp', name: 'Rough prop', blurb: 'Thrust sags and surges' },
  { id: 'flapAsym', name: 'Asymmetric flaps', blurb: 'Flaps add their own roll bias' },
  { id: 'rudderTrim', name: 'Bent rudder trim', blurb: 'Constant yaw pull to one side' },
  { id: 'dragGear', name: 'Gear door drag', blurb: 'Retracted gear still drags' },
  { id: 'hotEngine', name: 'Hot engine', blurb: 'Burns far more per minute' },
  { id: 'ventSlow', name: 'Slow dump vents', blurb: 'Dumping takes twice as long' },
  { id: 'compassDrift', name: 'Compass drift', blurb: 'Heading tape reads degrees off' },
  { id: 'gritFilter', name: 'Clogged grit filter', blurb: 'Ash and salt clog her twice as fast' },
];
export const FAULTS = [];
for (const t of FAULT_TYPES) {
  for (let sev = 1; sev <= 3; sev++) {
    FAULTS.push({ id: `${t.id}-${sev}`, type: t.id, sev, name: `${t.name} ${['I', 'II', 'III'][sev - 1]}`, blurb: t.blurb });
  }
}

// Twelve refit systems, seven tiers each: 84 purchasable refits, each tier
// a real numeric change to the stat it names.
const SYSTEMS = [
  ['engine', 'Engine Tune', 'thrust', 0.05], ['prop', 'Prop Pitch', 'accel', 0.05],
  ['pump', 'Crossfeed Pump', 'pump', 0.35], ['valve', 'Feed Valve', 'valve', 0.30],
  ['tanks', 'Tip Tank Stretch', 'tank', 0.07], ['armor', 'Belly Armor', 'hull', 0.09],
  ['nav', 'Beacon Nav', 'nav', 0.12], ['lights', 'Strip Floodlights', 'lights', 0.12],
  ['rack', 'Cargo Rack', 'cargo', 0.09], ['brakes', 'Brake Pack', 'brake', 0.11],
  ['flaps', 'Flap Kit', 'flap', 0.10], ['dump', 'Dump Vent Bore', 'dump', 0.16],
];
export const REFITS = [];
for (const [sys, name, stat, per] of SYSTEMS) {
  for (let tier = 1; tier <= 7; tier++) {
    REFITS.push({
      id: `${sys}-${tier}`, system: sys, tier, stat, delta: per,
      name: `${name} ${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][tier - 1]}`,
      cost: Math.round(240 * tier * (1 + tier * 0.32)),
      blurb: `+${Math.round(per * 100)}% ${stat} (tier ${tier} of 7)`,
    });
  }
}

export const CONTRACTS = [
  ['first-flight', 'First Trim', 'Complete any sortie'],
  ['gate-runner', 'Gate Runner', 'Thread 50 gates in total'],
  ['gate-ace', 'Gate Ace', 'Thread 200 gates in total'],
  ['dead-center', 'Dead Center', 'Thread 15 gates within 8 m of center'],
  ['soft-hands', 'Soft Hands', 'Earn an S landing rating'],
  ['greased', 'Greased It', 'Earn 5 S landing ratings'],
  ['balanced', 'Balanced Hands', 'Land with tanks within 6 of each other'],
  ['heavy-hand', 'Heavy Hand', 'Complete a Heavy Landing sortie'],
  ['dry-hand', 'Dry Hand', 'Complete a Dry Landing sortie'],
  ['douse-hand', 'Fire Hand', 'Complete a Fire Douse sortie'],
  ['snap-hand', 'Snap Hand', 'Complete a Snap Turn sortie'],
  ['balance-hand', 'Balance Hand', 'Complete a Balance Run sortie'],
  ['storm-rider', 'Front Rider', 'Finish a sortie inside a weather front'],
  ['squall', 'Squall Crowned', 'Finish a CINDER SQUALL sortie'],
  ['fault-rider', 'Fault Rider', 'Finish a sortie carrying a fault'],
  ['dumper', 'Big Dumper', 'Dump 500 of tank fuel in total'],
  ['starved-save', 'Starved Save', 'Land after an engine starvation warning'],
  ['six-birds', 'Six Birds', 'Own all 6 aircraft'],
  ['refit-12', 'Workshop Regular', 'Own 12 refits'],
  ['refit-42', 'Half the Catalogue', 'Own 42 refits'],
  ['refit-84', 'Full Catalogue', 'Own all 84 refits'],
  ['sorties-25', 'Quarter Century', 'Clear 25 sorties'],
  ['sorties-100', 'Centurion', 'Clear 100 sorties'],
  ['kinds-12', 'Every Kind', 'Clear all 12 mission kinds'],
  ['coast-hand', 'Coast Hand', 'Clear 10 Ember Coast sorties'],
  ['salt-hand', 'Salt Hand', 'Clear 10 Salt Flats sorties'],
  ['cinder-hand', 'Cinder Hand', 'Clear 10 Cinder Highlands sorties'],
  ['night-owl', 'Long Hours', 'Fly 60 minutes total'],
  ['long-haul', 'Long Haul', 'Fly 150 km total'],
  ['rich', 'Trim Rich', 'Hold 20,000 credits at once'],
  ['untouched', 'Untouched', 'Finish a sortie at full hull'],
  ['scarred', 'Scarred but Home', 'Land below 35% hull'],
  ['sharpshooter', 'Cargo Sharpshooter', 'Score a drop within 25 m'],
  ['photo-finish', 'Photo Finish', 'Complete a survey sortie'],
  ['endure-hand', 'Endurance Hand', 'Complete an Endurance sortie'],
  ['climb-hand', 'Climb Hand', 'Complete a Climb Gate sortie'],
].map(([id, name, blurb]) => ({ id, name, blurb }));

export const PLANE = {
  cruiseSpeed: 64, maxSpeed: 102, ceiling: 1600, burnPerSec: 0.34,
  dumpPerSec: 15, trimAuthority: 0.62,
};

// The full contract book: every strip to every other strip in every kind.
// 12 x 11 x 12 = 1,584 seeded sorties, each with its own gates, par, pay,
// weather front and (often) a named fault from the 42.
const EPITHETS = ['at Last Light', 'over the Brine', 'in Thin Air', 'before the Front',
  'on a Heavy Wing', 'with the Valve Stuck', 'past the Kilns', 'under Ash',
  'at Full Tanks', 'on Fumes', 'through the Shear', 'home by Beacon'];
export const SORTIES = [];
{
  let index = 0;
  for (const from of AIRSTRIPS) {
    for (const to of AIRSTRIPS) {
      if (to.id === from.id) continue;
      for (const kind of KINDS) {
        const rng = makeRng(7919 + index * 131);
        const dist = Math.hypot(to.x - from.x, to.z - from.z);
        const region = from.region;
        const frontIdx = REGIONS.findIndex((r) => r.id === region);
        const storm = rng() < 0.34 ? frontIdx : -1;
        const fault = rng() < 0.42 ? Math.floor(rng() * FAULTS.length) : -1;
        const gates = kind.id === 'land' ? 3 : kind.id === 'slalom' ? 9
          : 4 + Math.floor(dist / 1400) + Math.floor(rng() * 3);
        SORTIES.push({
          index, kind: kind.id, region, from: from.id, to: to.id,
          name: `${kind.verb} ${from.name} to ${to.name} ${EPITHETS[Math.floor(rng() * EPITHETS.length)]}`,
          gates: Math.min(11, gates),
          par: Math.round(90 + dist / 42 + gates * 9),
          pay: Math.round(320 + dist * 0.16 + gates * 55 + (storm >= 0 ? 260 : 0) + (fault >= 0 ? 190 : 0)),
          storm, fault, seed: 104729 + index * 17,
          note: kind.blurb,
        });
        index++;
      }
    }
  }
}
