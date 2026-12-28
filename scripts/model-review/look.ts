export const radiansPerPixel = 0.00235
const maxSamplePixels = Math.PI / 4 / radiansPerPixel

export function isLookSpike({ movementX, movementY }: MouseEvent) {
  return movementX ** 2 + movementY ** 2 > maxSamplePixels ** 2
}
