/**
 * Master registry. Add a vehicle or track here (+ a model builder for new vehicle
 * shapes in vehicleModels.js) and the menu, physics and HUD pick it up automatically.
 *
 * kind: 'bike' | 'hover' | 'car'   (lean < 0 makes the body roll OUTWARD like a car)
 * cam:  [camera height, camera distance]
 */
export const GAME_CONFIG = {
  physics: { gravity: -24.0, fixedTimeStep: 1 / 120 },
  vehicles: {
    street_sport: {
      id: 'street_sport', name: 'Apex RR-1000', category: 'Superbike', kind: 'bike', model: 'superbike',
      mass: 210, maxSpeed: 52, acc: 26, brake: 38, turn: 2.7, lean: 0.48, k: 26000, off: 0.55, grip: 9,
      wheelBase: 1.42, wheelR: 0.34, cam: [2.4, 5.8]
    },
    enduro_dirt: {
      id: 'enduro_dirt', name: 'Terra 450X', category: 'Off-Road Enduro', kind: 'bike', model: 'enduro',
      mass: 165, maxSpeed: 44, acc: 30, brake: 32, turn: 3.6, lean: 0.58, k: 17500, off: 1.0, grip: 9,
      wheelBase: 1.5, wheelR: 0.39, cam: [2.6, 6.2]
    },
    cyber_hover: {
      id: 'cyber_hover', name: 'Valkyrie Zero-G', category: 'Prototype Hover', kind: 'hover', model: 'hover',
      mass: 190, maxSpeed: 60, acc: 22, brake: 25, turn: 2.3, lean: 0.62, k: 14000, off: 1.0, grip: 7.5,
      wheelBase: 2.2, wheelR: 0.35, cam: [2.5, 6.2]
    },
    falcon_gt: {
      id: 'falcon_gt', name: 'Falcon GT', category: 'Sports Car', kind: 'car', model: 'gt',
      mass: 1350, maxSpeed: 58, acc: 24, brake: 42, turn: 2.5, lean: -0.05, k: 170000, off: 0.5, grip: 13,
      wheelBase: 2.55, wheelR: 0.34, cam: [2.7, 8.2]
    },
    vortex_rally: {
      id: 'vortex_rally', name: 'Vortex WRX', category: 'Rally Car', kind: 'car', model: 'rally',
      mass: 1250, maxSpeed: 50, acc: 27, brake: 40, turn: 3.1, lean: -0.07, k: 140000, off: 0.95, grip: 12,
      wheelBase: 2.55, wheelR: 0.37, cam: [2.9, 8.2]
    },
    bruiser_4x4: {
      id: 'bruiser_4x4', name: 'Bruiser 4x4', category: 'Pickup Truck', kind: 'car', model: 'pickup',
      mass: 2100, maxSpeed: 46, acc: 22, brake: 34, turn: 2.2, lean: -0.09, k: 210000, off: 0.9, grip: 10.5,
      wheelBase: 3.1, wheelR: 0.44, cam: [3.6, 9.8]
    },
    regera_x: {
      id: 'regera_x', name: 'Jesko-Inspired Aether', category: 'Koenigsegg-Style Hypercar', kind: 'car', model: 'hypercar',
      mass: 1390, maxSpeed: 68, acc: 31, brake: 48, turn: 3.0, lean: -0.055, k: 185000, off: 0.42, grip: 15,
      wheelBase: 2.72, wheelR: 0.35, cam: [2.8, 9.0]
    },
    range_rover: {
      id: 'range_rover', name: 'Range Rover SV', category: 'Luxury SUV', kind: 'car', model: 'lux_suv',
      mass: 2450, maxSpeed: 49, acc: 23, brake: 39, turn: 2.15, lean: -0.085, k: 235000, off: 0.92, grip: 11,
      wheelBase: 2.95, wheelR: 0.46, cam: [3.8, 10.5]
    }
  },
  tracks: {
    neon_city: {
      id: 'neon_city', name: 'Neon Metropolis', kind: 'circuit', diff: 'Medium', night: true,
      sky: 0x07070c, fog: 0x0d0d1a, fd: 0.012, fr: 1.0, laps: 3, ground: 0x0b0b14, road: 0x23252e, edge: 0x22d3ee, w: 16, decor: 'city',
      shape: (t) => { const r = 1 + 0.25 * Math.cos(2 * t) + 0.12 * Math.sin(3 * t); return [130 * r * Math.cos(t), 90 * r * Math.sin(t)]; }
    },
    alpine_ridge: {
      id: 'alpine_ridge', name: 'Alpine Switchbacks', kind: 'circuit', diff: 'Hard',
      sky: 0x38bdf8, fog: 0xbae6fd, fd: 0.006, fr: 0.88, laps: 2, ground: 0xdbeafe, road: 0x3a3f4b, edge: 0xf59e0b, w: 13, decor: 'alpine',
      shape: (t) => { const r = 1 + 0.3 * Math.cos(3 * t) + 0.12 * Math.sin(5 * t); return [120 * r * Math.cos(t), 110 * r * Math.sin(t)]; }
    },
    stunt_arena: {
      id: 'stunt_arena', name: 'Proving Grounds', kind: 'free', diff: 'Free Roam',
      sky: 0xf59e0b, fog: 0xfef3c7, fd: 0.004, fr: 0.95, laps: 0, ground: 0xc08a4a, decor: 'arena',
      ramps: [
        { x: 0, z: 40, w: 12, l: 24, h: 7, ry: 0 },
        { x: -60, z: 0, w: 14, l: 30, h: 10, ry: Math.PI / 2 },
        { x: 55, z: -40, w: 10, l: 20, h: 5, ry: Math.PI },
        { x: 0, z: -100, w: 20, l: 30, h: 12, ry: 0 },
        { x: 70, z: 60, w: 16, l: 22, h: 8, ry: -Math.PI / 2, curve: true },
        { x: -50, z: -70, w: 16, l: 22, h: 6, ry: Math.PI * 0.75, curve: true }
      ],
      pads: [{ x: 0, z: 15 }, { x: -30, z: 0 }, { x: 30, z: -40 }, { x: 0, z: -65 }, { x: 45, z: 60 }]
    },
    outrun_highway: {
      id: 'outrun_highway', name: 'Outrun Highway', kind: 'highway', diff: 'Endless', night: true, sunColor: 0xff9a6b,
      sky: 0x2b1450, fog: 0x5a2766, fd: 0.0075, fr: 1.0, laps: 0, ground: 0x1a1226, w: 13
    }
  }
};
