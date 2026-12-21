// Incident light for the camera meter, and gains relative to a fully lit lantern.
export const lightingMoods3D = {
  day: { outdoorLux: 181000, bounce: 0.23, lux: 100000, exterior: 0.08, interior: 0.45, emission: 0.42, bloom: 0.12 },
  dusk: { outdoorLux: 74000, bounce: 0.08, lux: 74000, exterior: 0.95, interior: 0.95, emission: 1, bloom: 0.23 },
  night: { outdoorLux: 30000, bounce: 0.226, lux: 30000, exterior: 1.38, interior: 1.15, emission: 1, bloom: 0.25 },
  rain: { outdoorLux: 52000, bounce: 0.1, lux: 52000, exterior: 0.65, interior: 0.65, emission: 0.82, bloom: 0.19 },
  fog: { outdoorLux: 84000, bounce: 0.06, lux: 84000, exterior: 0.5, interior: 0.5, emission: 0.74, bloom: 0.18 },
}
