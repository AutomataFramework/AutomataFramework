export const cameras = {
  format: 1,
  id: 'cameras',
  kind: 'cameras3D',
  look: { stickSpeed: { x: 180, y: 120 }, flipVertical: false },
  shoulder: { fieldOfView: 52, tiers: { far: 1.85, middle: 1.35, near: 0.95 } },
  orbit: { distance: 5, pitch: -20, yaw: 0, playerTurns: true, turnSpeed: 2, fieldOfView: 56 },
  blend: { seconds: 0.6, cutDistance: 12 },
  aimHelp: { range: 40, slow: 0.6, leanSpeed: 30 },
  photo: { radius: 6, speed: 3 },
}
