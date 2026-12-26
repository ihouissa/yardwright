// The first areas of the yard. A person can change or delete every one of them in the Areas tab.
// Corners are metres from the north-west corner (x east, z south).
const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

export const USES = [
  ['berth', 'Work berths', '#2f7fd6'], ['small', 'Small boat berths', '#5cc3e8'], ['hard', 'Hardstand', '#f08c2e'], ['shed', 'Shed or workshop', '#c4373c'],
  ['lift', 'Lift or slipway', '#12a594'], ['park', 'Boat storage', '#8e5bd0'], ['office', 'Offices', '#f2c230'], ['fuel', 'Fuel', '#e0559b'], ['clear', 'Keep clear', '#5c6b73'],
].map(([id, name, color]) => ({id, name, color}));

// Small places come first: a block belongs to the first area that covers it.
export const AREAS = [
  ['A', 'Shed 1', 'shed', box(232, 16, 306, 60), 'One boat at a time'],
  ['B', 'Shed 2', 'shed', box(318, 16, 372, 50), 'One boat at a time'],
  ['C', 'Workshop', 'shed', box(62, 14, 98, 40), 'Engineers and fabricators'],
  ['D', 'Offices', 'office', box(12, 11, 50, 25), ''],
  ['E', 'Slipway', 'lift', box(28, 128, 44, 192), ''],
  ['F', 'Big lift dock', 'lift', box(110, 170, 137, 225), 'The lift stands on the two piers'],
  ['G', 'Way of the big lift', 'clear', box(110, 45, 137, 170), 'Never park here'],
  ['H', 'Hardstand', 'hard', box(145, 20, 218, 112), 'Boats up to 24 m'],
  ['I', 'Hardstand for big boats', 'hard', box(145, 113, 218, 142), ''],
  ['J', 'Boat racks', 'park', box(355, 195, 410, 272), 'Small boats, three levels'],
  ['K', 'Fuel dock', 'fuel', box(224, 317, 243, 331), ''],
  ['L', 'Docks', 'berth', box(184, 184, 284, 317), ''],
  ['M', 'Berth for big boats', 'berth', box(328, 215, 345, 285), ''],
].map(([code, name, use, corners, who]) => ({code, name, use, corners, who, known: true}));

// First areas that were in this list before and are gone now: {code, name}.
export const GONE = [];
