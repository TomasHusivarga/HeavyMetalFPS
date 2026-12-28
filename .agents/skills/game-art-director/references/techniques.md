# Technique index

Use the vocabulary to identify choices. Check the actual renderer, version, device and art direction before promising any feature. A named algorithm can have multiple implementations.

## Light transport and visibility

| Need | Common terms and selection criteria |
|---|---|
| Stable bounce | Global illumination (GI) includes indirect light. Bake static receivers into lightmaps. For moving actors interpolate light probes or irradiance volumes. Spherical harmonics (SH) compactly represent broad directional variation. Inspect both sides of walls for leaks. |
| Changing indirect light | Screen-space GI (SSGI) loses hidden contributors. Dynamic diffuse GI (DDGI) updates probes and can lag. Voxel and surfel caches trade spatial precision for reuse. Check a moving emissive source and an abrupt light change before paying the cost. |
| Sky and local pools | Image-based lighting (IBL) uses environment radiance, often from HDR imagery. Match sky direction and exposure. Cookies or gobos shape a beam, IES profiles describe directional intensity. Emission may need separate lighting to illuminate neighbors. |
| Many active lamps | Forward+ and clustered lighting restrict light lists by region or depth. Deferred shading trades material buffer bandwidth for lighting flexibility. Profile overlapping shadows and transparent surfaces independently. |
| Soft shadows | Percentage closer filtering (PCF) smooths depth comparisons. PCSS estimates blocker distance for widening penumbrae. Cascades distribute directional shadow resolution. Compare bias and slope bias before adding contact shadows. Cloud shadows should follow the sky's motion. |
| Grounding | SSAO samples screen depth. HBAO+ and GTAO estimate occlusion with horizon information. RTAO traces scene geometry. Distance fields approximate blockers in volume. Capsule shadows simplify moving bodies. Baked AO suits fixed joints. Check for double darkening from stacked sources. |
| Crevice glare | Specular occlusion attenuates implausible environment reflections in cavities. Bent normals describe less occluded directions. Micro-shadowing approximates small-scale blocking. Keep highlights on exposed edges. |
| Reflected landmarks | Hierarchical depth (Hi-Z) speeds SSR traversal but cannot reveal hidden geometry. Box-projected cubemaps approximate parallax inside a volume. Planar passes suit a dominant flat reflector. Fresnel controls how reflection strength changes with angle. Check grazing views. |
| Ray budgets | A BVH accelerates scene queries. BLAS stores geometry, TLAS arranges instances. Dynamic updates can dominate. Separate noisy sampling from temporal denoiser trails. Path tracing can provide an offline lighting reference when supported. |

## Surface and image

- **Texture response.** Base color carries pigment. Metallic separates conductors and dielectrics in a metalness workflow. Roughness broadens highlights. Check whether a tool stores smoothness instead, and inspect packed channels and linear data imports. Normal maps perturb shading. Parallax occlusion mapping offsets surface samples. Displacement can change the silhouette with enough geometry.
- **Surface layering.** Triplanar projection helps steep terrain but adds samples. Vertex masks and height blending break hard transitions. Anisotropy stretches brushed highlights, clear coat adds a second reflective layer, sheen suggests fibers, subsurface scattering softens light transport through a volume. Choose from observed material behavior.
- **Atmosphere.** Height fog follows elevation. Aerial perspective reduces contrast with distance. Volumetric scattering can reveal shafts when something blocks the light. Check froxel grid resolution and temporal reprojection for trails. A painted depth gradient may carry the same depth cue in a fixed view.
- **Output.** Exposure changes overall signal, tone mapping compresses range, grading shifts relationships, bloom spreads bright energy. Lock exposure for comparisons. Check UI compositing separately. Depth of field, vignette and motion blur can compromise play cues at screen edges.
- **Stability.** MSAA addresses polygon coverage. FXAA and SMAA operate on image edges. TAA accumulates history and needs reliable motion information. Mipmaps and anisotropic filtering help textures at distance and oblique angles. Specular anti-aliasing addresses highlight sparkle. Inspect thin geometry, disocclusion and moving transparent objects.

## Motion, space and cost

- **Rigging.** Forward kinematics follows the parent chain. Inverse kinematics targets a hand or foot. Check root motion against actual travel before pinning contacts. Blend trees mix locomotion, additive layers carry accents, and masks confine layers. Match loop phases and verify retargeted proportions.
- **Effects.** Use a flipbook for designed silhouettes, a trail for an object's path, a ribbon for a continuous strip, decals for surface traces and depth fading for soft intersections. Inspect sorting, pooled restarts, bounds, spawn bursts and transparent overdraw.
- **Audio space.** Attenuation conveys distance. Obstruction can soften direct sound, reverb sends describe the space, and spatialization or HRTF can aid localization. Check the listener position in overhead games. Use voice limits for crowds, sidechain ducking for masking, vertical music layers for intensity and horizontal transitions for new sections. Verify transitions at phrase boundaries.
- **Scene scale.** Frustum culling removes out-of-view objects, occlusion culling skips hidden ones, LOD and impostors simplify distant forms. Instancing shares geometry across draws. Streaming controls residency. Inspect popping, shader compilation stalls and resource upload spikes separately from steady draw cost.
