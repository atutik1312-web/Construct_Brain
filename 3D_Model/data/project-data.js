// data/project-data.js
export default {
  name: "Семейный",
  mode: "drawing",
  area: 80,
  floors: 1,
  floorHeights: [2.8],
  wallColor: "#e8dcc8",
  roofColor: "#5a4a44",
  outer: { w: 10.0, d: 8.0 },
  wallH: 2.8,
  roofH: 2.6,
  foundationH: 0.4,

  foundation: {
    type: "pile-grillage",
    pileDiameter: 0.25,
    pileDepth: 1.8,
    grillageHeight: 0.4,
    grillageWidth: 0.3,
    pileSpacing: 2.0,
    showPilesInHouseView: false,
    showPilesInPlanView: true
  },

  // Координаты комнат подогнаны под стены (x/y - центры, w/d - размеры)
  rooms: [
    { "floor": 0, "x":  1.16, "z":  1.50, "w": 5.68, "d": 5.00, "name": "Кухня-гостиная", "area": 28, "color": "#ffe9c9" },
    { "floor": 0, "x": -3.09, "z": -2.66, "w": 2.82, "d": 2.68, "name": "Спальня", "area": 8,  "color": "#d9ecff" },
    { "floor": 0, "x": -1.34, "z": -2.50, "w": 0.68, "d": 3.00, "name": "Гардероб", "area": 2,  "color": "#efe0ff" },
    { "floor": 0, "x": -0.20, "z": -2.50, "w": 1.60, "d": 3.00, "name": "Детская", "area": 5,  "color": "#d9f5e3" },
    { "floor": 0, "x":  2.25, "z": -2.50, "w": 3.30, "d": 3.00, "name": "Санузел", "area": 10, "color": "#dff5ff" },
    { "floor": 0, "x":  4.45, "z": -2.90, "w": 1.10, "d": 2.20, "name": "Котельная", "area": 3,  "color": "#ffe0e0" },
    { "floor": 0, "x":  4.45, "z": -1.40, "w": 1.10, "d": 0.80, "name": "Кладовая", "area": 1,  "color": "#efe7d6" },
    { "floor": 0, "x": -3.34, "z":  3.00, "w": 3.32, "d": 2.00, "name": "Тамбур", "area": 7,  "color": "#e8e8e8" },
    { "floor": 0, "x": -3.34, "z":  0.34, "w": 3.32, "d": 3.32, "name": "Прихожая", "area": 11, "color": "#f2f2f2" }
  ],

  // Перегородки и двери (двери теперь не выходят за длину стен)
  partitions: [
    // Спальня / Гардероб / Детская
    { "x1": -1.68, "z1": -4.0, "x2": -1.68, "z2": -1.0, "thickness": 0.18, "doors": [ { "offset": 1.0, "w": 0.9, "h": 2.0 }, { "offset": 2.0, "w": 0.8, "h": 2.0 } ] },
    // Спальня / Прихожая
    { "x1": -5.0, "z1": -1.32, "x2": -1.68, "z2": -1.32, "thickness": 0.18, "doors": [ { "offset": 2.2, "w": 0.8, "h": 2.0 } ] },
    // Кухня / Детская / Санузел / Котельная
    { "x1": -1.68, "z1": -1.0, "x2": 5.0, "z2": -1.0, "thickness": 0.18, "doors": [ { "offset": 1.2, "w": 0.9, "h": 2.0 }, { "offset": 3.2, "w": 0.9, "h": 2.0 }, { "offset": 5.5, "w": 0.8, "h": 2.0 } ] },
    // Детская / Гардероб
    { "x1": -1.0, "z1": -4.0, "x2": -1.0, "z2": -1.0, "thickness": 0.18, "doors": [] },
    // Детская / Санузел
    { "x1": 0.6, "z1": -4.0, "x2": 0.6, "z2": -1.0, "thickness": 0.18, "doors": [] },
    // Санузел / Котельная
    { "x1": 3.9, "z1": -4.0, "x2": 3.9, "z2": -1.0, "thickness": 0.18, "doors": [] },
    // Котельная / Кладовая
    { "x1": 3.9, "z1": -1.8, "x2": 5.0, "z2": -1.8, "thickness": 0.18, "doors": [ { "offset": 0.3, "w": 0.7, "h": 2.0 } ] },
    // Прихожая / Кухня (новая стена)
    { "x1": -1.68, "z1": -1.0, "x2": -1.68, "z2": 4.0, "thickness": 0.18, "doors": [ { "offset": 1.0, "w": 0.9, "h": 2.0 } ] },
    // Тамбур / Прихожая (новая стена)
    { "x1": -5.0, "z1": 2.0, "x2": -1.68, "z2": 2.0, "thickness": 0.18, "doors": [ { "offset": 1.5, "w": 0.8, "h": 2.0 } ] }
  ],

  entrance: { wall: "south", offset: -0.6, w: 0.95, h: 2.1, type: "entry" },
  
  windows: {
    south: [ { x: -3.0, w: 1.8, y: 1.0, h: 1.4 }, { x: 1.2, w: 1.6, y: 1.0, h: 1.4 }, { x: 3.4, w: 1.2, y: 1.0, h: 1.4 } ],
    north: [ { x: -3.0, w: 1.4, y: 1.0, h: 1.4 }, { x: 1.4, w: 1.4, y: 1.0, h: 1.4 }, { x: 4.2, w: 0.8, y: 1.4, h: 0.7 } ],
    west:  [ { x: -1.0, w: 1.4, y: 1.0, h: 1.4 } ],
    east:  [ { x:  0.0, w: 1.2, y: 1.0, h: 1.4 } ]
  },

  terrace: {
    present: true, x: -1.0, z: 4.0, w: 6.5, d: 2.0,
    canopy: { type: "shed", attachTo: "south", covered: true, inheritRoofSlope: false, angle: 0.15 },
    railing: { sides: ["east", "west", "south"] }
  },
  stairs: null,
  palettes: { wall: [], roof: [] }
};