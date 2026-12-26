// Everything in the 3D pages that belongs to one yard. The model files, the areas (guesses.js) and this file make a yard; the other scripts work for any yard.
// x = east, z = south, y = up, in metres. This yard is made up: see blender/harbour.py.
export const AXIS = [1, 0]; // direction of the sheds and quays: joints in the concrete follow it
export const ANGLE = 0;     // the same direction in degrees, for the blocks of the area editor
export const HOME = {target: [212, 0, 182], from: [-215, 300, 372], top: 640};
export const PLACES = [['Big lift', [123, 7, 192], [-52, 32, 62]], ['Hardstand', [180, 3, 80], [-62, 52, 78]], ['Docks', [233, 0, 250], [-70, 62, 98]], ['Racks', [382, 6, 232], [-62, 30, 52]]];
// The app's map: where a boat stands in a shed, and which boats in the model mark the place in the big lift and the place for a big boat on land.
export const SPOT = {'Shed 1': {x: 270, z: 38, turn: 0}, 'Shed 2': {x: 345, z: 33, turn: Math.PI / 2}};
export const LIFT_BOAT = 'B01', BIG_BOAT = 'B62';
export const HIDE = null; // parts that the app's map never shows
export const CREDIT = 'A made-up yard. All boats and people are examples.';
export const ABOUT = ['Harbour Yard is made up. It is not a copy of a real place. All shapes come from the scripts in the folder "blender".'];
export const LINK = ['app.html', 'Open the yard plan'];
