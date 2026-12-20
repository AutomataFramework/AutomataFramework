export const cameras = {
  format: 1,
  id: 'cameras',
  kind: 'cameras3D',
  look: { stickSpeed: { x: 180, y: 120 }, flipVertical: false },
  shoulder: { fieldOfView: 60, tiers: { far: 6, middle: 3.5, near: 1.5 } },
  orbit: { distance: 5, pitch: -20, yaw: 0, playerTurns: true, turnSpeed: 2, fieldOfView: 75 },
  blend: { seconds: 0.6, cutDistance: 12 },
  aimHelp: { range: 40, slow: 0.6, leanSpeed: 30 },
  photo: { radius: 6, speed: 3 },
}
