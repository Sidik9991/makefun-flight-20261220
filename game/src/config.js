// AURORA FREIGHT career data: three regions, three named storm fronts,
// fifteen hand-tuned sorties, ten numeric refits and twenty-two contracts.

export const REGIONS = [
  { id: 'fjord', name: 'Fjord Coast', tint: '#7fd4c9', base: [0, 0], sea: 0.34, relief: 190, dawn: 0.16 },
  { id: 'glacier', name: 'Glacier Shelf', tint: '#9fc7ff', base: [5200, -2600], sea: 0.16, relief: 310, dawn: 0.32 },
  { id: 'aurora', name: 'Aurora Highlands', tint: '#c39bff', base: [-4600, -5200], sea: 0.08, relief: 430, dawn: 0.48 },
];

export const STORM_FRONTS = [
  { name: 'BOREAS VEIL', region: 'fjord', wind: 9, gust: 5, visibility: 0.72, icing: 0.25, color: '#bfe9ff' },
  { name: 'KATABATIC MAW', region: 'glacier', wind: 15, gust: 9, visibility: 0.52, icing: 0.55, color: '#dceeff' },
  { name: 'WHITEOUT CROWN', region: 'aurora', wind: 21, gust: 14, visibility: 0.34, icing: 0.85, color: '#ffffff' },
];

export const AIRSTRIPS = [
  { id: 'tidepool', name: 'Tidepool Strip', region: 'fjord', x: 0, z: 0, heading: 0.12, length: 620 },
  { id: 'herring', name: 'Herring Bay', region: 'fjord', x: 1500, z: -1900, heading: -0.4, length: 540 },
  { id: 'lantern', name: 'Lantern Cove', region: 'fjord', x: -1700, z: -1500, heading: 0.7, length: 500 },
  { id: 'shelf', name: 'Shelf Nine', region: 'glacier', x: 5200, z: -2600, heading: 0.3, length: 580 },
  { id: 'crevasse', name: 'Crevasse Post', region: 'glacier', x: 6800, z: -4300, heading: -0.9, length: 470 },
  { id: 'moraine', name: 'Moraine Depot', region: 'glacier', x: 3700, z: -4600, heading: 1.2, length: 520 },
  { id: 'crown', name: 'Crown Relay', region: 'aurora', x: -4600, z: -5200, heading: -0.2, length: 560 },
  { id: 'veil', name: 'Veil Observatory', region: 'aurora', x: -6200, z: -7000, heading: 0.9, length: 450 },
  { id: 'ember', name: 'Ember Hollow', region: 'aurora', x: -3000, z: -7100, heading: -1.3, length: 490 },
];

// kind: rings = thread every gate; drop = release cargo over the beacon;
// land = touch down at the far strip; survey = hold the photo line low.
const S = (name, region, kind, from, to, gates, par, pay, note, storm = -1) =>
  ({ name, region, kind, from, to, gates, par, pay, note, storm });

export const SORTIES = [
  S('First Light Mail', 'fjord', 'rings', 'tidepool', 'herring', 5, 150, 420, 'Five gates over the herring fleet, then put her down at the bay.'),
  S('Lantern Oil Run', 'fjord', 'drop', 'tidepool', 'lantern', 4, 140, 480, 'Lamp oil for Lantern Cove. Drop low, drop true.'),
  S('Boreas Veil Crossing', 'fjord', 'rings', 'herring', 'lantern', 7, 190, 760, 'The Veil is up. Thread the fjord mouth in gusting crosswind.', 0),
  S('Herring Fleet Survey', 'fjord', 'survey', 'lantern', 'tidepool', 6, 170, 690, 'Photo line at 120 m over the ice edge. Hold her steady.'),
  S('Tidepool Night Freight', 'fjord', 'land', 'lantern', 'herring', 6, 180, 820, 'Heavy crates, short strip, no second chances on the flare.'),
  S('Shelf Nine Supply', 'glacier', 'rings', 'shelf', 'crevasse', 6, 180, 940, 'Climb onto the shelf and follow the crevasse flags.'),
  S('Crevasse Medicine Drop', 'glacier', 'drop', 'shelf', 'crevasse', 5, 170, 1050, 'Medicine for the post. The beacon sits between two blue cracks.'),
  S('Katabatic Maw Run', 'glacier', 'rings', 'crevasse', 'moraine', 8, 220, 1380, 'Downhill wind off the ice cap. Throttle discipline or nothing.', 1),
  S('Moraine Core Samples', 'glacier', 'survey', 'moraine', 'shelf', 7, 200, 1210, 'Survey the moraine teeth low and slow for the geologists.'),
  S('Glacier Heavy Lift', 'glacier', 'land', 'moraine', 'crevasse', 7, 210, 1490, 'A generator on the rack. Land long, brake late, pray early.'),
  S('Crown Relay Ascent', 'aurora', 'rings', 'crown', 'veil', 7, 210, 1620, 'Climb to the observatory under a burning sky.'),
  S('Veil Star Charts', 'aurora', 'drop', 'veil', 'ember', 6, 190, 1740, 'Star charts for Ember Hollow, dropped through aurora light.'),
  S('Whiteout Crown Passage', 'aurora', 'rings', 'ember', 'crown', 9, 260, 2300, 'The Crown whiteout. Instruments only, gates by beacon glow.', 2),
  S('Aurora Photo Line', 'aurora', 'survey', 'crown', 'ember', 8, 230, 1980, 'The calendar shot: low over the highlands, aurora overhead.'),
  S('The Long Night Freight', 'aurora', 'land', 'veil', 'crown', 10, 290, 2800, 'Every crate, every storm cell, one strip of lit snow. Bring her home.', 2),
];

export const REFITS = [
  { id: 'engine', name: 'Turbocharged Twin', cost: 900, stat: 'thrust', delta: 0.22, blurb: '+22% thrust for heavy climbs' },
  { id: 'prop', name: 'Scimitar Props', cost: 650, stat: 'accel', delta: 0.18, blurb: '+18% acceleration, crisper throttle' },
  { id: 'skis', name: 'Wide Powder Skis', cost: 520, stat: 'ski', delta: 0.45, blurb: 'Softer snow landings, shorter slide' },
  { id: 'deice', name: 'Pneumatic De-Ice Boots', cost: 780, stat: 'deice', delta: 0.6, blurb: 'Sheds storm icing 60% faster' },
  { id: 'tanks', name: 'Long-Range Tanks', cost: 840, stat: 'fuel', delta: 0.45, blurb: '+45% fuel for the long legs' },
  { id: 'armor', name: 'Belly Armor Plate', cost: 700, stat: 'hull', delta: 0.4, blurb: '+40% hull against rock and ice' },
  { id: 'nav', name: 'Beacon Nav Array', cost: 560, stat: 'nav', delta: 0.5, blurb: 'Gates and beacons read 50% farther' },
  { id: 'lights', name: 'Aurora Floodlights', cost: 480, stat: 'lights', delta: 0.5, blurb: 'Brighter strip edge and cargo beacon' },
  { id: 'rack', name: 'Reinforced Cargo Rack', cost: 610, stat: 'cargo', delta: 0.35, blurb: 'Drop window 35% more forgiving' },
  { id: 'tires', name: 'Tundra Tire Conversion', cost: 590, stat: 'brake', delta: 0.4, blurb: '+40% braking on ice and gravel' },
];

export const CONTRACTS = [
  ['first-flight', 'First Freight', 'Complete any sortie'],
  ['gate-runner', 'Gate Runner', 'Thread 25 gates in total'],
  ['gate-ace', 'Gate Ace', 'Thread 75 gates in total'],
  ['dead-center', 'Dead Center', 'Thread 10 gates within 8 m of center'],
  ['soft-hands', 'Soft Hands', 'Earn an S landing rating'],
  ['greased', 'Greased It', 'Earn 5 S landing ratings'],
  ['storm-rider', 'Storm Rider', 'Finish a sortie inside a storm front'],
  ['whiteout', 'Whiteout Crowned', 'Finish a WHITEOUT CROWN sortie'],
  ['fuel-miser', 'Fuel Miser', 'Land with 40% fuel remaining'],
  ['on-fumes', 'On Fumes', 'Land with under 6% fuel remaining'],
  ['untouched', 'Untouched', 'Finish a sortie at 100% hull'],
  ['scarred', 'Scarred but Home', 'Land below 35% hull'],
  ['sharpshooter', 'Cargo Sharpshooter', 'Score a drop within 25 m'],
  ['photo-finish', 'Photo Finish', 'Complete a survey sortie'],
  ['fjord-hand', 'Fjord Hand', 'Clear all 5 Fjord Coast sorties'],
  ['shelf-hand', 'Shelf Hand', 'Clear all 5 Glacier Shelf sorties'],
  ['aurora-hand', 'Aurora Hand', 'Clear all 5 Aurora Highlands sorties'],
  ['full-refit', 'Full Refit', 'Own 5 refits'],
  ['showroom', 'Showroom Bird', 'Own all 10 refits'],
  ['night-owl', 'Night Owl', 'Fly 30 minutes total'],
  ['long-haul', 'Long Haul', 'Fly 60 km total'],
  ['rich', 'Aurora Rich', 'Hold 8,000 credits at once'],
].map(([id, name, blurb]) => ({ id, name, blurb }));

export const PLANE = {
  stallSpeed: 26, cruiseSpeed: 62, maxSpeed: 96, ceiling: 1500,
  baseFuel: 100, baseHull: 100, burnPerSec: 0.16,
};
