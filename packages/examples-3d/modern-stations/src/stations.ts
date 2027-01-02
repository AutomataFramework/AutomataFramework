export async function openStation(preview: URLSearchParams, start: (preview: URLSearchParams) => Promise<void>) {
  const station = preview.get('station')
  if (station === 'geometry') return (await import('./geometry-station.ts')).geometryStation(preview)
  if (station === 'reflections') return (await import('./reflections-station.ts')).reflectionsStation(preview)
  return start(preview)
}
