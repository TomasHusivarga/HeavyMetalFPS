---
name: game-skybox-and-vistas
description: Build or review skies, skyboxes, horizons, distant landmarks, vistas, parallax and background motion. Skip ordinary room dressing.
---

# Skybox and Vistas

Map visible sky from entrances, windows, high points, drops and the lowest playable ground. Establish compass orientation, horizon, landmark bearings, weather, key light and intended reveal. Check the project's renderer, image-generation rules and rights for every source.

## Separate depth layers

Keep clouds and remote horizons in a rotation-only sky. Use distant meshes or scaled scenery with controlled parallax for features that shift against one another. Keep nearby roofs, branches and silhouettes in world space. Test from the farthest two viewpoints. A tower attached to a nearby bridge must stay attached when strafing.

For a conventional equirectangular panorama use a full 360 by 180 degree view at 2:1. For a cube capture use six square 90-degree views from one center with identical exposure, time and effects. Verify face order, up axes and handedness with labeled directions before final export. Avoid stitching independently composed faces. Preserve an editable source.

Match sun direction, fog color and exposure to the playable area. Check visible background separately from reflection and lighting inputs. Confirm color space, HDR handling and tone mapping. Budget all faces and mip levels in resident memory. Compare compressed output at target resolution. Keep motion slow enough to preserve orientation and inspect the loop boundary.

## Inspect the imported sky

Turn fully, look through both poles and inspect edges and corners at multiple mip levels. Check seams, stretching, mirrored details, banding, false movement and empty ground revealed by elevation. Traverse a doorway while watching the horizon. Record heading, position, quality setting and matched captures. Diagnose source, projection and import separately.

Check vertical orientation from a clear side view and a reverse view at player height. A landmark can hide an inverted panorama. Compare a recognizable ridge and the clouds above it with the source. Correct any vertical flip once, at import or in the UV mapping, then check those bearings again at the far end of the route.

## Budget the distant layer

Estimate resident size by face dimensions, actual pixel format, mip levels and copies. Six 2048-square RGBA8 faces occupy 96 MiB at the base level and about 128 MiB with full mips before extra copies. Compare the shipped format and measured residency. Test a smaller sky independently from a lower world resolution. Keep navigation landmarks recognizable from the return route and check direction after a fast turn across a face seam.
