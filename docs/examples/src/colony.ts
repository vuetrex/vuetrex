export const side = 33
export const index = (x: number, z: number) => (x + side) % side + ((z + side) % side) * side

// #region rule
export function nextGeneration(phases: number[]) {
  return phases.map((phase, i) => {
    if (phase === 1) return 2
    if (phase === 2) return 0
    const x = i % side, z = Math.floor(i / side)
    let firing = 0
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (phases[index(x + dx, z + dz)] === 1) firing++
      }
    }
    return firing === 2 ? 1 : 0
  })
}
// #endregion rule
