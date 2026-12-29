export function imageURI(source: string) {
  return source.startsWith('stage/') ? source : 'data:image/png;base64,' + source
}

export function modelURI(source: string) {
  return source.startsWith('stage/') ? source : 'data:model/gltf-binary;base64,' + source
}

export function embedded(source: string) {
  const codec = Uint8Array as typeof Uint8Array & {
    fromBase64?: (s: string) => Uint8Array<ArrayBuffer>
  }
  if (codec.fromBase64) return codec.fromBase64(source)
  const raw = atob(source)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

export async function binary(source: string) {
  if (!source.startsWith('stage/') && !source.startsWith('Pit-Razor.glb?v='))
    return embedded(source)
  const response = await fetch(source)
  if (!response.ok) throw new Error('Failed to load ' + source)
  return new Uint8Array(await response.arrayBuffer())
}
