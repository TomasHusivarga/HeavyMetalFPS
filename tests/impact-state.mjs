export function impactState(scene, name) {
  const active = []
  for (const mesh of scene.meshes) {
    if (mesh.name !== name || !mesh.isVisible) continue
    // Babylon caches the first thinInstanceGetWorldMatrices() snapshot across direct uploads.
    const data = mesh._thinInstanceDataStorage.matrixData
    for (let i = 0; i < mesh.thinInstanceCount * 16; i += 16) {
      active.push({
        x: data[i + 12],
        y: data[i + 13],
        z: data[i + 14],
        width: Math.hypot(data[i], data[i + 1], data[i + 2]),
        bank: Math.atan2(data[i + 1], data[i]),
      })
    }
  }
  return active
}
