// Lantern Tide — the lake's ledger of living things.
// Every species has a home water, a favourite hour, a temper on the line,
// and a price the dockside buyer will pay. Rarity is earned by reading
// the water, not by luck alone: the right bait in the right place at
// the right hour is what brings the strange ones up.

export const SPOTS = [
  {
    id: 'dock',
    name: 'Lantern Dock',
    blurb: 'Warm planks, minnows in the shallows, easy first casts.',
    depth: 'shallow',
    castMin: 0.18,
    sky: ['#ffd9a0', '#ffb27d', '#7ec8c0'],
    water: ['#2e8f86', '#17635f', '#0b3d42'],
    hill: '#2f6b5e',
    reeds: 0.25,
  },
  {
    id: 'reeds',
    name: 'Reed Hollow',
    blurb: 'Still green water. Perch patrol the stems; pike wait below.',
    depth: 'mid',
    castMin: 0.34,
    sky: ['#cfe8b8', '#9fd0a8', '#5fae9b'],
    water: ['#3a9a7c', '#1d6b57', '#0d4038'],
    hill: '#35684c',
    reeds: 1,
  },
  {
    id: 'deep',
    name: 'The Deep Bell',
    blurb: 'Cold blue drop-off where the drowned bell tolls. Big shadows.',
    depth: 'deep',
    castMin: 0.52,
    sky: ['#b8c8f0', '#7d94d8', '#4a5fa8'],
    water: ['#2c5f9e', '#173f73', '#0a2547'],
    hill: '#33456e',
    reeds: 0.1,
  },
];

export const BAITS = [
  { id: 'crumb', name: 'Bread Crumb', cost: 0, note: 'Free. Small mouths only.', power: 1 },
  { id: 'worm', name: 'Garden Worm', cost: 3, note: 'Honest bait for honest fish.', power: 2 },
  { id: 'spinner', name: 'Brass Spinner', cost: 9, note: 'Flash that predators cannot ignore.', power: 3 },
  { id: 'glow', name: 'Glow Moth', cost: 16, note: 'Lantern-lit lure for dusk rarities.', power: 4 },
];

// temper: how hard it runs on the hook. hour: 0 dawn, 1 day, 2 dusk, 3 night.
export const SPECIES = [
  { id: 'minnow', name: 'Silver Minnow', spot: 'dock', bait: 1, hour: [0, 1, 2], rarity: 1, kg: [0.05, 0.3], price: 4, temper: 0.5, hue: '#cfe6ef', belly: '#f4fbff', fin: '#8fc3d8', shape: 'slim' },
  { id: 'sunfish', name: 'Amber Sunfish', spot: 'dock', bait: 1, hour: [0, 1], rarity: 1, kg: [0.2, 0.8], price: 9, temper: 0.8, hue: '#f2a541', belly: '#ffe3ae', fin: '#d96f32', shape: 'round' },
  { id: 'dockcat', name: 'Dock Catfish', spot: 'dock', bait: 2, hour: [2, 3], rarity: 2, kg: [1.2, 4.5], price: 26, temper: 1.4, hue: '#6b7f8e', belly: '#d8e2e8', fin: '#46586a', shape: 'cat' },
  { id: 'perch', name: 'Reed Perch', spot: 'reeds', bait: 2, hour: [0, 1, 2], rarity: 1, kg: [0.3, 1.4], price: 14, temper: 1.0, hue: '#7fb069', belly: '#f2e8b5', fin: '#e07a3f', shape: 'perch' },
  { id: 'tench', name: 'Velvet Tench', spot: 'reeds', bait: 2, hour: [0, 2], rarity: 2, kg: [0.8, 3.0], price: 30, temper: 1.2, hue: '#4e7a4a', belly: '#cfe0a8', fin: '#33512f', shape: 'round' },
  { id: 'pike', name: 'Hollow Pike', spot: 'reeds', bait: 3, hour: [1, 2], rarity: 3, kg: [2.0, 7.5], price: 58, temper: 2.1, hue: '#5d8a5a', belly: '#e8efc8', fin: '#3c5c3a', shape: 'pike' },
  { id: 'trout', name: 'Bell Trout', spot: 'deep', bait: 3, hour: [0, 1], rarity: 2, kg: [0.6, 2.8], price: 38, temper: 1.7, hue: '#7aa5c4', belly: '#f6d9d4', fin: '#4a7396', shape: 'slim' },
  { id: 'sturgeon', name: 'Old Sturgeon', spot: 'deep', bait: 3, hour: [2, 3], rarity: 3, kg: [6, 18], price: 95, temper: 2.4, hue: '#8a8f98', belly: '#e6e8ea', fin: '#5c6168', shape: 'cat' },
  { id: 'koi', name: 'Lantern Koi', spot: 'dock', bait: 4, hour: [2, 3], rarity: 4, kg: [0.8, 2.5], price: 120, temper: 1.6, hue: '#f6f0e6', belly: '#fffaf0', fin: '#e4572e', shape: 'koi', spots: '#e4572e' },
  { id: 'moonperch', name: 'Moon Perch', spot: 'reeds', bait: 4, hour: [3], rarity: 4, kg: [0.5, 1.8], price: 110, temper: 1.8, hue: '#b9c6e8', belly: '#eef1ff', fin: '#7d94d8', shape: 'perch', glow: true },
  { id: 'bellfish', name: 'Drowned Bellfish', spot: 'deep', bait: 4, hour: [3, 2], rarity: 5, kg: [3, 9], price: 220, temper: 2.8, hue: '#c9a86a', belly: '#f3e5c3', fin: '#8a6d3b', shape: 'round', glow: true },
  { id: 'glass', name: 'Glass Eel', spot: 'deep', bait: 2, hour: [3], rarity: 3, kg: [0.4, 1.6], price: 70, temper: 2.0, hue: '#a8d8d0', belly: '#e8fffa', fin: '#6aa89e', shape: 'eel', glow: true },
];

export const UPGRADES = [
  { id: 'rod', name: 'Split-Cane Rod', levels: ['Twig Rod', 'Split-Cane Rod', 'Carbon Lantern Rod'], costs: [60, 160], note: 'Longer casts, calmer tension.' },
  { id: 'line', name: 'Braided Line', levels: ['Twine', 'Braided Line', 'Bell-Wire Line'], costs: [45, 130], note: 'The red zone forgives more.' },
  { id: 'basket', name: 'Wicker Basket', levels: ['Bucket', 'Wicker Basket', 'Ice Chest'], costs: [40, 110], note: 'Hold more fish before selling.' },
  { id: 'lantern', name: 'Brighter Lantern', levels: ['Candle Jar', 'Oil Lantern', 'Storm Lantern'], costs: [50, 140], note: 'Rare fish notice you sooner.' },
];

export const ORDERS = [
  { who: 'Mara the cook', want: 'sunfish', n: 2, pay: 55, line: 'Two amber sunfish for tonight’s soup.' },
  { who: 'Old Fen', want: 'perch', n: 3, pay: 80, line: 'Perch, three of them, reeds are full.' },
  { who: 'The bell keeper', want: 'trout', n: 1, pay: 90, line: 'One bell trout. The deep owes me.' },
  { who: 'Mara the cook', want: 'pike', n: 1, pay: 140, line: 'A pike with some fight left in it.' },
  { who: 'A quiet collector', want: 'koi', n: 1, pay: 300, line: 'Lantern koi. Name your evening.' },
  { who: 'Old Fen', want: 'dockcat', n: 2, pay: 110, line: 'Catfish fry on Friday. Two, please.' },
];

export const HOURS = ['Dawn', 'Day', 'Dusk', 'Night'];

export const RARITY_NAMES = ['', 'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
