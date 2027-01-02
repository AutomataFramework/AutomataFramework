# Changelog

## Unreleased

### Choose screen filter resolution and history

- Set `space: 'upscale'` to enlarge the scene before display filters. Set `filter` to `'nearest'` or `'linear'` to control how the next pass samples the result.
- Set `historySource: 'input'` to compare consecutive inputs. The default `'self'` retains the previous output. Filter uniforms receive `nativeWidth`, `nativeHeight` and `historyReset`. On reset frames, `previous` samples the current input.

<!-- Public API: 75082593ab05d8fcd0cb9da3fcaaad8e1bfba7ff989c6cc86f2792fe070f24a7 -->

### Customize figure shaders, grid steps and outlines

- Use `extendLook` to derive a mesh or splat shader. Set `splatFootprint` to `disk` for circular splats and `outline` to adjust ink colour and depth thresholds.
- Set `lineDistance.step` to choose the grid increment and `maxRate` to limit changes per 25 ms. Zero switches immediately.

<!-- Public API: 445c0695234c17e7a805115550299ed30823cfaabe31041b33a5b1dec245ccc3 -->

### Per-view upscaling

- Set `upscale` to `spatial` at any tier or `temporal` on High and Ultra. The new `UpscaleMode` type covers both choices and the default `off`. Temporal history resets on resize.
- Open [Station 7](/modern/?station=camera) to compare focus, lens filters and reconstruction on the garden lamps.

<!-- Public API: 9a98356d00a9b2d4da333046d36281fb54fa53be2d58d655d6586efa4522f8c9 -->

### Derive a 3D look

- Use `extendLook` with a `LookExtension` to add render nodes, adjust passes or wrap material bindings for the main camera and second views. The base look keeps its own nodes.

<!-- Public API: e1d931d2cf9699cc18654f61f781c2c6a5a94cf8db915e18ecf19e096af2b7a8 -->

### Reflections in the Modern gallery

- Open `/modern/?station=reflections` to compare screen reflections, probe lighting and filtered lightmaps. Press **Mood** to change the sky without a new bake. Press **Splat** to switch the effects off and on.

<!-- Public API: 2bab9bdef40d7c54c4577f1eb545908bbd28a04d3e61d638db67e0b52b325001 -->

### Screen light shafts

- Set `lightShafts` to `screen` at Medium or above. Every preset defaults to `off`. Froxel fog already scatters sunlight and skips this pass.
- Open `/modern/?station=lighting` to see the hall with window portals, a masked spot, a panel light, shadows and flat reflections. Append `&shafts=off` to compare.

<!-- Public API: 2bab9bdef40d7c54c4577f1eb545908bbd28a04d3e61d638db67e0b52b325001 -->

### Runtime surface marks

- Set `decals` on a look to reserve a fixed number of marks. Place and clear them with `addDecal3D` and `clearDecals3D`. Every preset leaves marks off. Try `/modern/?station=materials` for the material gallery.

<!-- Public API: 2bab9bdef40d7c54c4577f1eb545908bbd28a04d3e61d638db67e0b52b325001 -->

### Skin, eyes and the world station

- Use the skin and eyes presets on mesh or splat figures. Try both in `/modern/?station=world` and press Walk to break the gate.
- Call `syncRagdollFigure` from `@automataframework/worlds/play` each tick to follow a procedural ragdoll. Its initial pose and impulse apply once. The offset places the figure relative to the first body.

<!-- Public API: 97b6125d3a7ed7529a869e7989d88a3d64a34157ec5617951acccedb676f5ca3 -->

### Weather and snow

- Set `atmosphere3D.snow` to cover exposed surfaces. Set `wetness` to control puddles independently of rain. Existing atmospheres keep their rain response.
- Use `createLook` with `weatherLayers` to isolate rain, wetness, snow buildup, crystals, spindrift and falling sheets. Try the controls at `/modern/?station=weather`.

<!-- Public API: 2b38ca143a2fab60c2eda1a1a63bb8fb672e8607793df8a9ab12e65609ae3a7c -->

### Offline light baking

- Use `keepBake` from `@automataframework/world-builder` to retain a replayable light job. An alternate `LightBaker` can supply a version and settings to `lightHash` and receive the resulting hash on `LightBakeJob`. TypeScript remains the default.
- Pass the result of `createRustBaker()` from `@automataframework/rust-baker` to trace lightmaps and probes with multiple workers and optional material colour bounce.

<!-- Public API: ac18c4fa3aa7538afc56b83fc0e40a6ba150a808d29608557830f89f035de17c -->

### Depth of field

- Set `depthOfField` to `photo` from Medium quality for photos and cutscenes, or `always` on Ultra for gameplay. All presets default to `off`.
- Set the focus distance in metres and the strength from zero to one. A wider aperture blurs more of the foreground and background.

<!-- Public API: 6d7f35e5b90d8e94fd42dd149d94c020916dc3d31cc82edf21c2337057f6afec -->

### Rectangle lights and sky portals

- Set `width` and `height` on an `area` light and enable `areaLights` at High or Ultra for rectangular reflections. Existing looks keep the pass off. Vintage uses a point at the centre.
- Add `lightPortal3D` with a `size2D` to guide baked sky rays through an opening. Scenes without portals keep their baked bytes.

<!-- Public API: a163d2d650bceead0e4279fe3c918a223c48194384a6035a54b56ce0a7a28f55 -->

### Material layers, weathering and physical finishes

- Add up to three `layers` to a scene material. Give each layer an `id`. Each layer blends the named material's colour, roughness and metallic share using vertex paint, world height, slope or the red channel of a mask map. Vintage skips layers that use mask maps.
- Set `weather` to control wear, dirt and growth. Omitted channels use the sector condition. Try the courtyard with `?paving=layers`, `?paving=weather` or `?paving=lobes`.
- Enable `materialLobes` at High or Ultra in Modern for coat, sheen, anisotropy, iridescence, subsurface scattering and transmission on meshes and splats. All presets leave it off. Vintage and Plain report the omissions in the frame trace.

<!-- Public API: 7381ab2a2634001232ffed4e523fc434154c227ff111294050b87c19ed1e8904 -->

### Camera motion blur

- Set `motionBlur` to `photo` on High or Ultra for photo mode and cutscene shots, or to `always` on Ultra for gameplay too. A longer camera shutter increases blur. All presets default to `off`, and less motion disables the pass.

<!-- Public API: 628cc235a21d75c8ccccd9c8deff94ee4e3ee257be32b44e24e2faa6ad2dc996 -->

### Baked reflection probes

- Place a `reflectionProbe3D` in a room and rebuild its environment to capture local reflections. Choose `probes` from Medium quality or `screen` from High to keep local reflections on ray misses.
- Without float render targets, screen reflections now fall back to probes. Scenes without probes keep their original light files.

<!-- Public API: c8bb9b73235a1fb3dcf7e54a2eefc2ecb23a8589585a43e1a09105411acc83aa -->

### Flat mirrors and still water

- Add `mirror3D` to a scene object and choose `reflections: "planar"` with a positive `views` budget. High reflects the largest visible rectangle. Ultra reflects up to two. Rotate a mirror flat and add a water material for a still pool.

<!-- Public API: 94e48d554bd2ecc0e145da99173d7a1d306b45f129c6628badbe44df07ae225d -->

### Spot lights

- Physical lighting now uses the inner and outer cone angles. At Medium and above, set `lightCookies` to project a grayscale `cookie` or apply an angular `profile` in any lit look. All presets leave pictures off. The trace names spots that exceed the sixteen-picture limit.

<!-- Public API: 1c30b3d8eaaa61548ac4a0cf06f96c62a74333180232dc037a9356ef99d70185 -->

### Surface detail on 3D materials

- Give a `material3D` a height map and `parallax` to shift the texture with the view. Add fine grain with `maps.detail` and set its width in metres with `detailSize`.
- Choose `projection: "triplanar"` for steep or curved surfaces and `tiling: "broken"` for large areas. Physical, retro and painted lighting keep the original UVs and plain tiling by default.

<!-- Public API: ae3f34caa66d859ad31af92264a3bc7ad5fd13a64a53d3b42112871500a9cbb8 -->

### Lens filters and edge smoothing

- Register `chromaticAberrationFilter()` or `lensFlareFilter()` and raise strength above zero to enable the effect. Less motion disables chromatic aberration.
- Choose off, light or strong debanding in a 3D grade. Existing boolean settings keep their appearance. Edge anti-aliasing works with both screen and film presentation. All preset defaults stay the same.

<!-- Public API: 6566159dd5604ee6d3303667da787ebd35bf12e6cbafc6813811e9cf7260f259 -->

### Static, soft and capsule sun shadows

- Enable `staticSunShadow` to reuse static depth and inspect `staticCasters` on each cascade. Set `softShadows` from High to soften distant shadows or `capsuleShadows` from Medium to ground posed figures. All three are off in every preset.

<!-- Public API: 3f22cd126c862ecd6c036a2060e8ef2a5c97399ec0efe77383060162fe7a0511 -->

### Camera atmospheres and exposure

- Set `atmosphere` on a camera rig or second view to give it its own sky and fog. Add `atmosphereVolume3D` to a scene object to blend selected groups as the camera enters it. The baker still uses the scene atmosphere.
- Set `physical` on a rig with aperture (f-number), shutter (seconds) and sensitivity (ISO) to replace automatic exposure. Omit it to keep the current meter.

<!-- Public API: f6d09c56fb552cf6d5222ef04d81af477addfdcff2072a2e312dc830a04c52a0 -->

### Five 3D material recipes

- Try `outline-hull`, `outline-through-wall`, `hit-flash`, `rim-highlight` and `x-ray` at `/looks/?station=material-recipes`. Set `recipe` to choose one.
- A mesh material can now draw a flat `overlay` with optional additive blending, a Fresnel rim and an instance strength slot. Hit flashes read slot 0 and rim highlights read slot 1. Existing materials keep their shading.

<!-- Public API: 240fe64d1215f1d7ca8ab8b84d82951a27f8a3f531a49410c204afe82d833c26 -->

### Global light

- Set `globalLight` to `probes` on High or Ultra to sample the baked light field per pixel. Ultra also offers `screen` for colour bleed from nearby surfaces. It falls back to probes unless WebGPU can render to `rg11b10ufloat`. All presets keep `baked` by default.

<!-- Public API: 1a71216a3832d4c754621bbb573256265145caa2f23f7cc556458a0509f0ef32 -->

### Grass and foliage

- Set `grassBlades` on a quality tier and add `foliage3D` to a sector to scatter windblown grass or model instances. All presets leave grass off. Less motion keeps plants still.

<!-- Public API: 1a71216a3832d4c754621bbb573256265145caa2f23f7cc556458a0509f0ef32 -->

### Indirect mesh draws

- Set `gpuCulling` to `true` at Medium or higher to cull rigid meshes on WebGPU. A stable view can skip instances hidden behind opaque surfaces. All presets leave it off. WebGL2 keeps CPU frustum and sector culling with direct draws.

<!-- Public API: d17cf7ebc6a3a88e6d830c6a0636ca1c8f02b7acbbbd8c2acc022a3b4e4ce67a -->

### GPU particle effects

- Add `trail`, `collide`, `bounce`, `pulls` or `child` inside an emitter's `gpu` block to draw ribbons, bounce off visible or baked surfaces, attract or repel particles and start bursts where sparks die. The [sparks example](docs/examples/emitters.md) shows the settings. CPU sampling stays unchanged.

<!-- Public API: d17cf7ebc6a3a88e6d830c6a0636ca1c8f02b7acbbbd8c2acc022a3b4e4ce67a -->

### Instanced particles

- Set `gpu.count` on a 3D emitter and `gpuParticles` on a quality tier to draw larger feedback bursts with compute. All presets start at zero. The CPU path draws each burst in one instanced batch. Game code still reads the same particles.

<!-- Public API: d17cf7ebc6a3a88e6d830c6a0636ca1c8f02b7acbbbd8c2acc022a3b4e4ce67a -->

### Volumes of light

- Add `lightVolume3D` to a scene object for a beam or cone along local -Y or a camera-facing halo. Set `door` to hide it when a door or partition closes. Sector presentation updates closed boxes automatically. Custom renderers can call `setClosedBoxes3D`.
- Use `light3D` to illuminate surfaces. The content check warns when a light volume overlaps fog without a lamp.

<!-- Public API: d17cf7ebc6a3a88e6d830c6a0636ca1c8f02b7acbbbd8c2acc022a3b4e4ce67a -->

### Screen reflections on smooth surfaces

- Set `passes.high.reflections` or `passes.ultra.reflections` to `screen` to reflect visible objects in polished surfaces. Misses keep environment lighting. All presets default to `off`. The `probes` and `planar` choices reserve their passes and report the fallback in the trace.

<!-- Public API: 7d41582e70d8e43af0a4eaee6c7b68f9a0799149660d04b2c8ea565b418341c3 -->

### U2f unified 3D engine gate

- Try lighting, post, atmosphere, shadows and pixel controls on either preset at the One engine station in `/modern/` or `/looks/`. Look notes now report the same pass requirements for retro, physical and painted shading.

<!-- Public API: 7d41582e70d8e43af0a4eaee6c7b68f9a0799149660d04b2c8ea565b418341c3 -->

### Linked 3D materials

- Set `materialPasses` on a quality tier to draw up to three additional materials with `nextPass`. The default is zero. Use `grow` and `faces` for an outline or a `farther` depth test for an occluded silhouette. Linked draws share the same instance values.
- Content checks report file names and lines for missing materials, cycles and chains longer than three links.

<!-- Public API: 7d41582e70d8e43af0a4eaee6c7b68f9a0799149660d04b2c8ea565b418341c3 -->

### Specular anti-aliasing and baked reflection visibility

- Set `specularAntiAliasing` from Medium quality to soften shimmering highlights on distant surfaces. Enable `specularOcclusion` alongside it to shade reflections with existing baked sky samples. All presets leave specular anti-aliasing off.

<!-- Public API: 51905432e53d1f38458101c3570363aa0035197cde4db339981d0aaadb548aad -->

### Baked sky light

- Modern and Vintage now light baked rooms with the current atmosphere. Blending skies changes the colour of exposed surfaces without rebuilding the lightmaps.

### Lightmap filtering

- Set `lightmapFilter` to `bicubic` at Medium or above to smooth baked shadows in physical, retro and painted lighting. All presets default to `bilinear`. Both filters read the same baked files.

<!-- Public API: 51905432e53d1f38458101c3570363aa0035197cde4db339981d0aaadb548aad -->

### Mesh detail levels

- Prepare up to three reduced meshes with `asset prepare --levels 3`. Enable `detailLevels` on a quality tier to select by screen error and blend changes over eight frames. Existing models and looks keep their defaults.

<!-- Public API: 51905432e53d1f38458101c3570363aa0035197cde4db339981d0aaadb548aad -->

### Image-based lighting from float panoramas

- Set `atmosphere3D.environment.map` to an HDR or EXR panorama. Use `strength` to adjust the light and `turn` to rotate it about the vertical axis in degrees. Physical, retro and painted lighting share the map. The visible sky and baked lighting stay unchanged.

<!-- Public API: 51905432e53d1f38458101c3570363aa0035197cde4db339981d0aaadb548aad -->

### Local fog in 3D scenes

- Add a `fogVolume3D` box, sphere or downward cone to a scene or prefab and raise the `fogVolumes` pass budget. Add coloured mist or clear a room with `blend: "replace"` and zero density. Existing presets keep local fog off. Analytic fog draws the nearest four at most.

<!-- Public API: c93c3b7c01bc3820e6758d48d0eec9d9f5465166178e0c65f6c06199a54df44e -->

### Sky, fog and clouds across shading modes

- Choose a scattering sky, distance or height fog, and layer or volume clouds with retro, painted or physical lighting. With height fog, set `volumetricFog` to `froxel` for light shafts on WebGPU. WebGL2 uses analytic height fog and a cloud layer. Every preset still starts with a gradient sky.

<!-- Public API: eac95bdc72b6b0b029fea760bd561042650a60d97da89943d479c33c769e2b2e -->

### Shadows and water across shading modes

- Choose a fitted sun map, cascades or no sun shadows with `sunShadow`. Retro and painted lighting now accept shadow-casting lamps and refractive water. Pass a basin to `createLook` and switch on `refraction` for screen or film.

<!-- Public API: eac95bdc72b6b0b029fea760bd561042650a60d97da89943d479c33c769e2b2e -->

### Grid and palette controls for 3D looks

- Set `vertexSnap` to a virtual height in scanlines and `affineWarp` to a share from zero to one. Each setting overrides its pixel filter control. Retro, painted and physical looks can combine them with `gridLines`, the pixel and palette filters, and `ditherFades` for ordered coverage.

<!-- Public API: eac95bdc72b6b0b029fea760bd561042650a60d97da89943d479c33c769e2b2e -->

### Replay a light bake

- Run `automata environment light yard --keep` to save the inputs, raw lighting and report under `public/built/yard/bake/`. Replay the job with `typescriptBaker.bake(job)` from `@automataframework/world-builder`. The package exports `LightBakeJob`, `LightBakeReport` and `LightBaker` for callers.

<!-- Public API: 959cd34495d7176a642e76f253a90bc191ec5a3f52b900280a9661805cdb34e3 -->

### Post-processing across shading modes

- Set each quality tier's `post` to `screen` for keyed bloom and grading or `film` for exposure, bloom and tone mapping. Retro and painted looks default to screen. Physical looks default to film. Film falls back to screen when a required floating-point target is unavailable.

<!-- Public API: 37f162cc6774bd284c3e98f65e90b8c96076bc9a25c0be7720e88b10ad3bfc99 -->

### Coplanar faces

- Set `bake.coplanarCull` to `true` on a sector plan and rebuild. A lower-ID shell span or static model can cover a shell face on the same plane facing the same way. Opposite walls stay intact. The builder removes fully covered triangles and recesses only the covered parts of other triangles by one millimetre. The exposed wall edges still meet the floor, ceiling and side walls. Collision and navigation geometry stay unchanged. Leave the setting out or use `false` to keep the previous rendering.

<!-- Public API: 37f162cc6774bd284c3e98f65e90b8c96076bc9a25c0be7720e88b10ad3bfc99 -->

### Painted lighting and pass defaults

- Switch shading with `stage.setLook3D({ lighting: 'painted' })`. Set `painted.base`, `shadow`, `lampGain`, `lampFalloff` and `vertexLamps` to tune the light. Retro and painted looks inherit missing passes from Vintage. Physical looks inherit the quality presets.
- Replace `vertexLight` in code with the lighting switch or use `painted: { vertexLamps: true }` for vertex lamps under retro lighting. Format 1 files upgrade on load. Imported vertex light now works in all three engine modes.

<!-- Public API: 2a6df00f09035bf93514f47456759f865f60eb5a22d5ce39fc4fc8fb1073878c -->

### Tinted baked shadows

- Set `bake.tintedShadows` to `true` on a sector plan and rebuild. Sunlight and lamps shine through glass using the material colour and the fraction of light that passes through (`1 - opacity`). Supply material files through the game manifest or pass `materials` to `bakeLight`. Plans that omit the setting keep their existing baked files.

<!-- Public API: 64107507c7dc1e96e933538a9808dbf7025f73d52cbafc526a3411e8dfb198f3 -->

### Baked corner light

- Set `bake.cornerOcclusion` to `true` in a sector plan and rebuild the environment. Modern and Vintage use one byte per vertex to darken ambient light near adjoining surfaces. Plans without the setting keep their original baked files.

<!-- Public API: 8373642572d52891abf3037574be197cd9a851a63b8b834513a182b23302b504 -->

### One 3D look entry

- Import `createLook` and presets from `@automataframework/3d/look`. Use `createLook(vintage)` for retro lighting or `createLook()` for Modern. Both old entry points have been removed.
- From the framework checkout, run `node scripts/migrate-look-entry.ts path/to/game/src`. Review custom settings and sun definitions. Use `lamps` for local lights, `time` for the clock and `sun.shadow` to disable retro sun shadows. Await `controls.update(changes)` before the next frame.
- Use `PhysicalMaterial`, `physicalMaterial`, `tierFor`, `tierBudgets` and `graphOutline` for physical surfaces and quality settings.

<!-- Public API: f9dcda8f77f021fecc671f28b38c14ee148c020c548ad4beb548332039103a2d -->

### Breakable scene pieces

- Add `fracture3D` to a convex scene object or a sector asset and rebuild the environment to bake its shards. Existing environments without the component keep their original files.
- Call `breakPiece3D` to remove the body and open its partition. The renderer draws loose shards and turns the overflow into debris. Saves retain the opening and omit the flying pieces.

<!-- Public API: fc95e07bf04c7d5be257e9ff43bd1d8888160c345adae3315be050e968303c5b -->

### Sector sound occlusion

- Pass the engine as the third argument to `BuiltWorld.prepareOcclusion` to muffle positioned sounds through walls. Active loops follow doors and partitions on the next frame, including after a restore.
- Use `sectorSoundOcclusion(index)` with `setSoundOcclusion` for a fixed layout. Each wall halves the volume down to 6% and lowers the low-pass cutoff.

<!-- Public API: 9c7e5915a1afba0808c7bd28e951ab8c293ab274790c92a6f15a94514ec624d3 -->

### Sound through walls

- Pass a `SoundOcclusion` callback to `setSoundOcclusion` to quiet and muffle positioned sounds between the listener and the source. Return 0 for silence or 1 for clear sound. Pass `null` to remove the effect from active voices.
- A muffled sound includes the 'wall' factor in `HeardSound.why`. Simulation hearing stays unchanged.

<!-- Public API: dd8a911640c518541516bd8c97d140f23da73d3f3ecc20b583d1d68897949f76 -->

### Sector occlusion

- Pass a built world's original `sceneFile` to `createSectorOcclusionIndex`. The returned `SectorOcclusionIndex` checks sight lines, counts walls and finds connected sectors. Open yards have no ceiling.
- Use `BuiltWorld.prepareOcclusion` to apply door and partition changes before each frame, including the first frame after a restore. Get the world from `readBuiltWorld` or the `world` field of the result from `loadEnvironment`.

<!-- Public API: a0e4fc8cddf8f4d77f71b046264ba5667ca429cd08bf167fafcff05da6192df4 -->

### Detachable figure regions

- Mark a figure region as gone with `detachPart3D`. Affected sockets raise `unavailable` and held items raise `lostContact` once.
- Use a mesh with `capFor` to close the opening. Saves keep the missing region. The falling piece and its particle burst last only in the current presentation.

<!-- Public API: 0748be02b85d3826a127938c3390dbf540a6a9cc06728f69f2b1966d630454c9 -->

### 3D joints and ragdolls

- Connect bodies with ball, fixed or hinge joints. Hinge limits use degrees.
- Use `physicalBone` with `syncCapsuleFigure` to start a ragdoll from the current clip. Saves preserve its bone order and joint handles. Set its blend to zero to return to animation over six ticks, even if the renderer attached after the first pose.

<!-- Public API: b89f164b8a186c65c5f3303e08f2f435307c4c00f17d2d457250f2c41e52ac79 -->

### Map fog

- Pass geometry as the fifth argument to `updateMap` to reveal nearby cells or whole rooms. Saved games and replays keep explored areas. Four-argument calls still perform discovery alone.
- Both map views hide unexplored terrain, pictures and place markers. The player, cone, route, waypoint and objective indicator stay visible.

<!-- Public API: dab366137c47913c55972099c35899fda99046cd07ce2a38956dd87befcdc939 -->

### Map waypoints

- Choose **Set waypoint** on the Map to follow a saved destination. **Clear waypoint** returns to the tracked goal. Both views trace the route, and the minimap points to targets beyond its edge.
- Use `setWaypoint`, `mapWaypoint` and `clearWaypoint` from `@automataframework/extensions/maps` or send the player commands `map.waypoint` and `map.unwaypoint`.

<!-- Public API: 608f3bf7f50a8ac094318fa15e7e4647c7fe83c6cb64e64efefaa30471034e66 -->

### Minimap radar

- The radar follows the player and uses the shared `parts.facing` heading. Without an explicit heading, it infers direction after one unit of movement, even across several ticks.
- Set `Settings.minimapHeading` to follow the game default (0), keep north up (1) or keep the player facing up (2). Read the active HUD from `Host.hud`.

<!-- Public API: ea3e0523e83197ddc64a5d3147c9e87eb1137e4fcc5f99c75a20ac4f3b4ee130 -->

### Headless playtest probes

- Games can export a typed `PlaytestProbe` from `src/playtest.ts` to describe progress, health, rewards and threats without adding test code to the game bundle.

<!-- Public API: 31cacf69ef80730be6cb5363429f18458c9723dacdc89b76aba250195cd9f4f3 -->

### Map markers

- Both map views label rooms and show doors, checkpoints and signs from the level. Set `markers.rooms` or `markers.places` to `false` to hide either layer. Discovered places can use any of the 18 legend glyphs.
- Call `marker` with `kind: 'waypoint'` or `kind: 'entity'` to show a destination or a moving object. Markers accept an optional `id` and `glyph`. The limit stays at 16 per tick.

<!-- Public API: 4fc43c45c8fdb57ef043553957b698eab178e0b6ee6d1e4c6b07bbba07f221d8 -->

### Asset acquisition

- Use `asset adapters`, `asset fetch` and `asset generate` with a brief and a registered provider. Tests can supply `Io.outside` to run offline with a fixed clock.

<!-- Public API: 4fc43c45c8fdb57ef043553957b698eab178e0b6ee6d1e4c6b07bbba07f221d8 -->

### Shell theme tokens

- Format 1 theme files accept `style` and `tokens`. Choose `base`, `modern` or `retro` and override individual paint values such as `--map-floor`. The shell defaults to `base`, including for pixel art. Existing screens keep their current layout and colours.

<!-- Public API: 1ec75c390618c012fc569be9167547dfeb7280b78b2963d05a273b997fdddab5 -->

### Vector maps

- The minimap and Map screen now draw the same floor from tilemaps, scenes, paths, sectors or baked geometry. A map picture uses the same world bounds as its markers and pins.
- Omit `map` on a minimap to use the current level’s map or an unambiguous drawing source.

<!-- Public API: 3659f94700f318dfafd40c83b0fcf9d7dbdaf65f254905665fc3e2a898f08706 -->

### Map format 3 and automatic drawing sources

- Use `resolveMap(content, item, level)` to select a picture or geometry for a level. A `mapGeometry` file can store a baked plan. Legend entries can name a built-in glyph instead of an image.
- Read older maps with `contentValue(mapKind, file)`. The upgrade moves `paths` to both `source` and `routes` and converts `size` to `bounds2D` at the origin. For a picture without a source or size, supply the world bounds.

<!-- Public API: 3659f94700f318dfafd40c83b0fcf9d7dbdaf65f254905665fc3e2a898f08706 -->

### Game team

- Choose one agent or a team the first time you run `npm create automata` in a terminal. Pass `--no-team` to skip setup for this run.
- Run `npm run team` in either new starter, or use `automata team` or `show_team`, to see who plays each role. Without a personal team file, one agent plays every role.
- Keep `team.json` in the `automata` folder under `$XDG_CONFIG_HOME` or `$HOME/.config`. The command displays any configured arguments without running them.

<!-- Public API: 536d1509e29830df85076b60b5ea9a0dbc58db8f49a862853630618ba4133fe5 -->

### Asset adapters

- Register an asset provider with `defineAssetAdapter` and list it in `ToolModule.adapters`. Each adapter needs a unique name.
- Keep shared preferences in `automata.adapters.json`. The `automata check` command rejects private connection settings and credentials in this file.

<!-- Public API: 536d1509e29830df85076b60b5ea9a0dbc58db8f49a862853630618ba4133fe5 -->

### Camera limits, stick keys and sound effects

- Pass a logical viewport such as `{ width: 320, height: 180 }` to `cameraRig2D` to keep visible edges inside level limits. Without a viewport, limits still constrain the follow centre.
- Repeat left, right, up and down in a stick's `keys` to share one stick between WASD and the arrow keys. Single-axis sticks take repeated pairs.
- Add up to four entries to `voice.layers`. Each needs a unique `id`, chooses a wave and can override the sweep, envelope and noise seed. Use `delay` in seconds and `gain` to mix each layer. Set `gainSpread` on a sound to vary the level of each effect, for example `0.04` for up to 4% either way.
- Native music and effect loops now respect the sound's loop start and end in seconds.

<!-- Public API: 9db56bea009de4755841bd839c5db2fb7283e14b54bf9d57d27bf289a4bf3f81 -->

### Multi-storey map geometry

- Use `geometryOfSectors` to map rooms and openings or `geometryOfNavigation` to map the perimeter of a baked navigation mesh. `sliceFloors` groups overlapping height spans and `floorAt` selects the floor at the player’s height.

<!-- Public API: adc5f7f427826392822269f295f8949bdd6f1c2445a463a1f30a9bd338396b8c -->

### Hearing, route closures and body movement

- Pass `{ skip: [listener, source] }` as the fifth argument to `hears` to ignore those body ids while checking for obstacles.
- Pass `closedLinks` to `findPath` or a mesh walker's `moveTo` to block individual crossings. Use zero-based indices into the original `readNavigation` links. Request a new route when a door opens or closes.
- Pass `{ reportGrounded: true }` as the fourth argument to `moveCharacter2D` to get `{ status, grounded }`. Three arguments still return `'free'` or `'crushed'`.
- Use `applyBodyImpulse2D` for an impulse in newton seconds at the centre of mass. Use `setBodyAngularVelocity` to set a 3D body's spin in radians per second.

<!-- Public API: ada153e72cfd928bd56a0ca88c2b8dbfd3d07ee49bb7639bb85766b45cf03659 -->

### Map geometry

- Use `geometryOfTilemap`, `geometryOfPaths` and `geometryOfScene` from `@automataframework/extensions/maps` to read map polygons and routes without a renderer. `simplifyMapGeometry` removes redundant vertices and zero-length segments.

<!-- Public API: 6ab566f73766577394a85c51a470a8c95430a852f45406cc3f3768eb83a3ed1c -->

### Time of day

- Use `sunDirection(time, clock)` for the direction toward the sun at a local solar hour. A clock on an atmosphere steers its live sun while the baked light keys stay in place. Try `/modern/?time=day` to watch sunrise through sunset in one minute.
- `blendAtmosphere` now blends scattering, fog, clouds, snow, wetness and clock settings. North follows the shorter arc. Wetness follows rain when omitted.

<!-- Public API: 83df499b2d9f547c879e88166d59c94964609e61cfa1007d6a764f3953b9f0b6 -->

### Volumetric fog in Modern

- Set `volumetricFog` to `froxel` at Medium or above to scatter sunlight and lamps in Modern fog. WebGL2 uses analytic height fog. All presets keep the setting off.
- Set `fog.height` to the elevation where fog has its specified density. Use `scatter`, `forward` and `reach` to tune the light and distance of the WebGPU grid.

<!-- Public API: fe9ea89677aa3b188d082748f900543ab29c335d09d6360f08df55b69d9fcb1e -->

### The Gauntlet loop in new games

- New 2D and 3D games come with the [run-the-gauntlet](skills/run-the-gauntlet/SKILL.md) skill. An agent compares the first playable version and each important piece with a bar, fixes the biggest gap and shows a person after three rounds at most.
- `npm run check` reports the skill as missing in games made before this release. Run `npm run check -- --fix` to add it.

<!-- Public API: 422b91cd8965fd1372f7a338d29cb0a078c50f8c20d1e20ee584e01444b9f282 -->

### Painted light in Vintage

- Set `vertexLight` to `painted` to replace daylight with vertex RGB and add local lights per pixel. Use `both` to add those lights at vertices or `lamps` to keep daylight with vertex lamps. Existing looks start with this setting off.
- Add scene strokes through `sceneKind3D().ops` and pass the scene's `paintedLight` to `bakeLight`. The [courtyard](packages/3d/vintage.md#painted-light) shows the same stream format.
- Choose `vertexColour: "tint"` for imported colour or `"light"` for Vintage illumination. Modern and Plain report omitted light in the frame trace.

<!-- Public API: 422b91cd8965fd1372f7a338d29cb0a078c50f8c20d1e20ee584e01444b9f282 -->

### Clouds and sun shadows

- Set `passes.medium.clouds` to `layer` for clouds in Modern's sky cube. High and Ultra also support `volume` on WebGPU. WebGL2 draws the layer instead. All presets keep clouds off.
- Tune `atmosphere3D.clouds.shadow` to shade direct sunlight in Modern and Vintage. Try `/modern/?look=modern&sky=scattering&clouds=volume` at High.

<!-- Public API: deff913b268fcfb1225598745d63619834db55df8fd66a17a4d743e7496f053a -->

### Scattering skies in Modern

- Set `passes.medium.sky`, `passes.high.sky` or `passes.ultra.sky` to `scattering` to light the sky cube from the atmosphere. Every preset still uses `gradient`, as do devices without float render targets.
- Tune Rayleigh and Mie scattering, ozone and ground colour in `atmosphere3D.scattering`. The optional clock, cloud, snow, and wetness settings are stored for later rendering passes.

<!-- Public API: deff913b268fcfb1225598745d63619834db55df8fd66a17a4d743e7496f053a -->

### Vintage pixel grids

- Apply `vintageLowPixel` or `vintageHighPixel` from `@automataframework/3d/vintage` to a Vintage look. Low draws 240 lines with snapped vertices. High draws 480 lines without vertex snapping. Both fill the screen with point filtering and use the stock `automata56` palette.
- The `pixel` scene filter now runs where you list it. Set `fit` to `nearest` for fullscreen point filtering, `whole` for centred integer scaling with black margins or `sharp` for sharp bilinear scaling. At 240 lines, `whole` now fits a 3x scale at 1280 by 720. Remove imports of `reservedFilterNames` from core.

<!-- Public API: a81a3872bedeca9bb3b77fcf3f7126b3315298a77c2fd593a41fc1cfb5bd8a0d -->

### Live cameras on 3D surfaces

- Set `passes.high.views` to 1 or 2 to draw extra cameras at High. All tiers default to zero. Low and Medium allow one view each, and Ultra allows four. Editor panes use no game slots.
- Create a texture with `createRenderTexture`, request a `SecondView` with `renderView` during frame preparation or a node update, and display it with `drawSprite3D`. Cameras see each other's previous pictures. Call `releaseView` when the monitor closes.

<!-- Public API: e466cad0b0282dd41a1294ca74c9e1a4495eb8e20fa9c9061193af134d4fcb92 -->

### Steer walkers around each other

- Use `steer` to choose velocities for a group of walkers and avoid round obstacles. On level mesh paths, collect each walker's `wish` and pass its result from `steer` to `tick`. Existing walks keep their usual movement when you omit the velocity.

<!-- Public API: d5600c6ba5ebaf86ed5d08046f3ec9d292ddba0df504838ea4bcebe0a1b9feb8 -->

### Audio bus effects and moving 3D sounds

- Add up to four effects to a bus in signal order. Use `equaliser` for low, mid and high gains (-24 to 24 dB), `lowPass` for a cutoff (20 to 20000 Hz), or `reverb` with a loaded impulse and a wet share from 0 to 1. A sector may name its own `reverb` impulse.
- [Duck music under speech](docs/examples/audio-effects.json) with `duck`. Set `by` to the trigger bus, `amount` from 0 to 1 and attack and release from 0 to 10 seconds.
- Pass `{ head: true }` as the fifth argument of `listenFrom3D` for headphones. Supply `velocity3D` in metres per second relative to the listener or update a loop's position. Doppler keeps moving sounds between half and double speed.

<!-- Public API: d50843b9a275c9e26cd493137038855ba9924114820735128583665c58cb5c49 -->

### Walk across baked navigation meshes

- Load the existing mesh and scene links with `readNavigation`. Use `findPath` to request a route or pass the mesh routes to `walkerFor` to follow it. A walker can refuse a move such as a ladder.
- `automata check` names the sector when a link misses the baked mesh by more than half a metre.

<!-- Public API: 0c96d72708db2a90167ed998e24aef9df37cbfe2e920c97faab1ccb131591db8 -->

### First-person views and 3D camera transitions

- Give a camera target the same `subjectName` as a scene object with `characterController3D`. The rig follows the capsule's feet, dips on landing and keeps the figure's eye height.
- Use `addCameraTargetSource` to supply subject motion. The rig follows bind-pose eye height, keeps turns through Photo Mode and eases into wider zones. Without an eye socket or joint, the loader measures `Figure.bindEyeHeight` from eye regions or head landmarks.
- First-person views lean forward to see the feet, limit landing dip above high collars and hide nearby head geometry while preserving shadows. The first view uses the subject's heading unless you set a starting yaw. In `/camera/?rig=firstPerson`, turn and hold Walk to move in the direction you face.
- Set `setHeadBob` and `setPlayerFieldOfView` on the host to adjust the drawn view without changing aim or saves. Reduced motion halves shake and removes roll, landing dip and lens widening.

<!-- Public API: 002bdaf5885c8a3f0e86cbb532a02a0ec44a510bb0d91baee094a900f8559c6e -->

### Figure cloth and directional wind

- Replace `clothDraw` and `simulateCloth` with the `@automataframework/cloth` extension. Remove the `cloth` option from `vintageLook` and `modernLook`. Both looks read the same figure offsets. Use `ClothParticle` from `@automataframework/3d` in place of `SecondaryNode`.
- Rebuild fitted meshes and splats for head, neck, hat and collar contacts. Hair guides limit the movement of folded cards. Hats and raised collars follow the skeleton, and skirts leave more room for walking.
- Attach, replace or clear cloth on registered figures with `setFigureCloth`. Use `clothParticleSchema` to validate springs and flexion nodes. Existing figures still load.
- Rebuild fitted figures and splats to blend neighbouring hair guides and garment springs. Covered guides mark their first two nodes with a zero displacement cap.
- Pass a drawing-space velocity in metres per second to the cloth wind callback. A number still means speed along positive X.
- Removing a deformer twice now leaves a later registration intact. Bake tools can hash a typed array slice with `digestValues`.

<!-- Public API: 5acc890ff006637651d27a075d9b18a114f894bc9126b476aa6d3ea51d5af942 -->

### Capsule cameras and figures

- In the capsule course, steer relative to the orbit camera with WASD or the left stick. A half-tilt gives half speed.
- Pass `capsuleCameraTarget(simulation, capsule)` to a follow camera for feet position, support, landing speed and stride phase. The 3D sample now follows the keeper's feet and dips on impact.
- Call `syncCapsuleFigure` from `@automataframework/worlds/play` to blend the walk clip by speed and plant the feet. The pose stores the solver and optional reach and gaze targets. Pass a figure as the third argument to `stepFigures` to advance only that figure.

<!-- Public API: 5acd955c5659f0b467c1b4cfe46817350f8d8980d88cbbca5c49756c52717e70 -->

### Turntable camera

- Use `createTurntableCamera`, `stepTurntableCamera` and `turntableShot` to circle a subject. Set yaw and pitch limits in degrees and use `offsetAcross` to frame the subject off centre.
- The harbour example now follows the walker with the 3D camera rig in orbit mode.

<!-- Public API: 4f186cbdb47ff0ac77a95a9432e251c43933ba86a35dcb83bbe69e89326b02cc -->

### Follow-look cameras

- Store the result of `stepOrbitCamera` or `stepShoulderCamera` each tick. Both keep yaw and pitch in degrees. The existing update functions still change the camera in place. Load older camera saves with `upgradeFollowLookCamera`.
- Use `createFirstPersonCamera`, `stepFirstPersonCamera` and `firstPersonShot` to follow a jump at eye height. Older saves keep their turn and stick speed when loaded.
- Orbit and shoulder views now ease into turns, track ground height and recover after a wall clears. Format 4 keeps the subject inside a screen-space soft zone. Reduced motion removes landing dip and field of view changes. Level 1 halves shake and kick and removes roll. Level 2 disables shake and kick.

<!-- Public API: cbc3adc89b0023edbdbb35e2f575eb084f42478a3c31060abfd1edda9093316a -->

### Walking and running turns

- Characters take a shorter step when they reverse direction so the trailing foot no longer pulls the hips into a deep lunge.

<!-- Public API: fd8d55ef216fa9561c07abb0bc7ab4626225c12c102d295db035182a3a06b25a -->

### Landing and footstep feedback

- Capsules count fractional steps in `stepPhase`. Walks use shorter steps than runs. Physics converts saved `distanceSinceStep` values on load. Use `capsule.stepPhase` in place of `LandingFeel.distance` for progress in steps.
- `updateLandingFeel` emits `land` and `step` and keeps the surface sounds. Pass `{ stride: 0.8 }` to keep the previous fixed spacing. Add `createFeel` for hard-landing shake, kick and vibration.
- `registerFeelDefaults` applies rows such as `landingFeelEntries` only when the game's table omits the event. Set `haptics.minimumStrength` to scale vibration above a threshold.

<!-- Public API: fd8d55ef216fa9561c07abb0bc7ab4626225c12c102d295db035182a3a06b25a -->

### Camera shake across stages

- The 2D and 3D stages apply camera shake and directional kicks at draw time. The shell covers the canvas edges on stages that use its fallback.
- Set `Shot.shakeMode` to `'rotate'` to keep the eye fixed. Use `shakeShare` to reduce the effect and `shakeRoom` to match the camera sweep radius in metres.

<!-- Public API: c8083a3fed9ee180a84ee8df73a99e1ef08aca166ca2f9163c8fb1e3a14ab30a -->

### V-02 - 2D camera follow

- The 2D camera now uses a damped response and stops following when the target returns inside 90% of the still area. Existing saves resume without a content upgrade.
- Stateful cameras created with `createCameraRigState` expose the same state through `rig` and `state`.

<!-- Public API: 3cedddf367f7cb2c5acd0c47dd6e138fe52607e3a97fdf872bba620406b8653a -->

### M4A.1n - Fit hair to collars and hats

- Bend locks over worn collars and necklines across the check poses. A fitted hat tucks hair inside the crown and lets the locks fall below the brim. Rebuild authored figures and splats to pick up the fit.

<!-- Public API: 3db5759a98697eff640aee6a01953be7005a01c1cce668cee52af4818cdccf93 -->

### Cloth body colliders

- Rebuild authored figures and their splats to let hair and cloth collide with the torso, shoulders, arms and legs. Use `bodyColliders` from `@automataframework/characters/author` to fit the same capsules to a shaped base figure.

<!-- Public API: 3db5759a98697eff640aee6a01953be7005a01c1cce668cee52af4818cdccf93 -->

### Floating capsule movement

- Format 2 uses second-order steering and turning in 3D. A flick finishes after release. Braking switches to air values on the first unsupported tick. In 2D, set `dynamics` to `'secondOrder'` to opt in. The default jump still clears two 16-pixel tiles.
- Read `supported` for contact this tick and `grounded` for sustained support. Landings fire on contact. Use `resetFloatingCapsule2D` or `resetFloatingCapsule3D` to clear motion at a checkpoint.
- Existing format-1 files upgrade automatically. For the same tuning in code, use `movement3D({ format: 1 })` or `movement2D({ format: 1 })`. Both select linear steering, `airSteer: 0.35`, world gravity, six airborne ticks, no landing cooldown or step-up rule, no support grace or jump lockout, and a fixed step length. In 3D this also selects five rays, `jumpSpeed: 6.5` and `apexSpeed: 1`. Set `fallGravity: null` to keep world gravity in 3D.
- `appearAt` accepts a `FloatingCapsule3D`. Teleports and respawns clear support history and jump lockout. Idle characters keep their assigned facing.
- Old saves load. Replays recorded before the support and hover changes can follow different paths.

<!-- Public API: 13cd0475ec3df13ec758829d2a85116129d1029405389590850fe8a14755c513 -->

### Camera settings and character movement

- Use `cameras3D` format 4 to tune look, follow, ground anchoring and field of view. Orbit, shoulder and first person each have their own pointer smoothing and landing dip. Older files keep box framing, move the stick dead zone to `look.stickDeadZone` and move `shoulder.dipMost` and `shoulder.dipFrom` into `shoulder.dip`.
- Foot plants, arm reach and grip, and head turns now ease at different rates. Walkers turn gradually along a route and reach each waypoint on the same tick. Older pose and walker saves still load.

<!-- Public API: 44bd8bb054d58dfa4d5ae0330a7d35a3e63f82b2e9d43f480c7b675e5eaa77ec -->

### V-01 and V-03 - Shared camera rig state

- Register a camera with `createCameraRigState` in core. Each simulation keeps its own priority stack, target handles and blend timing.
- The 3D rig now saves the start tick of each blend. Loading an older save converts the elapsed ticks so the camera finishes on the same tick.

<!-- Public API: 653e17e6c16cb5d83c17896baac651a8cf6dfa034b8d6ccafe35c78fcb5a27f5 -->

### Core dynamics and camera feedback

- Follow scalar, vector and angle targets with `stepSecondOrder` and its variants. Use `secondOrderCeiling` to find the highest frequency that preserves the response at your step length. In array loops, pass the result of `secondOrderValue` and the target velocity to `secondOrderVelocity`.
- Normalize rotations, build yaw rotations and blend along the shorter arc with `slerpQuaternions`.
- Sample decaying camera shake and directional kick with `cameraShake(renderer)`. Set each player's gain with `setShakeStrength`. Empty kicks leave the decay timer unchanged. Reduced motion halves translation and removes roll.
- Repeated squash hits add to each target's current displacement and preserve its return velocity. Squashes shorter than ten ticks use the frequency ceiling. Rewinding clears squash and camera motion.

<!-- Public API: 12f62e16285e6383101bc070515af04e0791f6ab103a38e5cb62d6a3dc443bb6 -->

### Shared validation and PNG helpers

- Use `slugId`, `positiveNumber`, `unitShare` and `angleDegrees` from core to validate content fields. Supply domain wording to `describeZodIssue` by issue code.
- Read and write PNG chunks, calculate checksums, join bytes and undo PNG filters with core. The 3D bake entry still exports `joinBytes`. Its `packGlb` result now specifies an ArrayBuffer.
- Stock textures and baked RGBM lightmaps load all IDAT chunks, including images split across multiple chunks.

<!-- Public API: 629073af44d10fb8d9351112a40d47f0ef3ab24fe976a7917131a602b2868651 -->

### M4A.1j–l - Garment supports, prop grips and figure controls

- Fit panels against convex body sections sampled over the check poses. Use `skirt`, `hat` and `band` as panel locations. Rebuild affected outfits and splats. Layer reports remain advisory.
- Subdivide cloth where a triangle passes through a bent limb. Fit outer panels to the cloth beneath them and tuck trouser cuffs inside boot shafts. Layer reports distinguish a passing limb from a penetration and account for the depth of foreground splats.
- Pass `extraUVs` for each refined layer from `buildOutfit` to `buildAtlas` to interpolate its new texture coordinates.
- Reuse verified figure builds and posed body measurements. Support sections resolve joint aliases and explicit bone maps.
- Apply `gripPose(hand, prop)` to an open hand. Provide the prop's radial distances in metres through `ConvexSupport`.
- Adjust eight additional body controls and five face controls. Omit the new controls or set them to 0.5 to keep existing proportions.

<!-- Public API: e40bda388be8f3ea6eae89aabe1ee0b842543bbbb6692ec39e960ec9d0004ea3 -->

### M4A.1ac - Draw cloth sheets

- Add [`clothSheet`](packages/cloth/README.md#cloth-sheets) to move a named grid of garment springs. WebGPU computes the offsets before drawing. Low quality, WebGL2 and the fifth sheet use spring chains and report the panel in `lowered()`.
- Figure motion providers can now read the drawn entity and attach storage rows for vertex sampling.

<!-- Public API: 65dc8488189da5679221d4969cafd26636d0f1171de57749d9a6d54048fb8953 -->

### M4A.1ab - Draw spring chains with the cloth extension

- Enable `@automataframework/cloth` to move hair, hems and animation joints while drawing. The Figure, Pose and Troupe examples now install the extension. Existing games can keep their look callback until they opt in.
- Use `setSecondaryMotion` from `@automataframework/3d` to supply a drawing provider. Pass collision shapes per copy or attach a `clothCollider` to a socket. The [extension guide](docs/guides/writing-an-extension.md#move-hair-and-cloth-during-drawing) describes the frame and export behavior.

<!-- Public API: 9589c4a070248daa3c46687c21d246ae222357a19c6187d4a7f7edc5be7f37bc -->

### M4A.0q2 - Record 3D look combinations

- The fixed seed selects 45 stills covering all 393 pairs of settings. The capture tests also prepare 12 motion strips for comparing Plain, Vintage and Modern across four quality levels.
- The [look guide](skills/choose-a-look/SKILL.md) explains how to read adjustments and skipped passes. The [frame index](docs/superpowers/audits/m4a-0-frames/README.md) lists provisional pictures awaiting review.

<!-- Public API: e20d02f5f4eb1eb38a2a8d986fe3b22052fc7da24cee087f3dbbdce1cee6c68f -->

### M4A.1aa - Surface overlays and garment tears

- Use `setFigureOverlay` to stack up to four atlas pictures on a figure. Use `paintFigureOverlay` to update a rectangle in overlay texels. Clouds without atlas coordinates use the region settings alone.
- Mark a garment with `wears: true` to keep the splats directly underneath. Pass `wearGarment` a layer from 1 to 30 and a mask with one byte per texel. Clear it with `null` to restore the garment.

<!-- Public API: e20d02f5f4eb1eb38a2a8d986fe3b22052fc7da24cee087f3dbbdce1cee6c68f -->

### M4A.1m - Hair and lash cards

- Mesh figures keep their scalp and main locks solid. Wisps and lashes blend over the outline and fade when viewed edge-on. Set `FigureMesh.afterFinish` to use the same pass for custom cards. Their `layer` sets the order within each owner.
- `buildAtlas` returns `cards.wisp` and `cards.lash` as separate PNGs with shared `cards.uv` coordinates. Their mipmaps keep skin and solid hair colours out of the soft edges.

<!-- Public API: 7ac8ac5908dd3a4cc79236aa52671ecb6ab4573ff42d1311e19d86fbd7e35570 -->

### RL-5 - Light stage cards under Vintage and Modern

- Mount `lightModule2D()` alongside both stage modules to cast radial and ground shadows. Vintage keeps point lights and spots. Modern reports skipped spots through `lightReport2D`.
- Native lamps take priority. At low quality the four available places are shared. Use `reach: 'scene'` to light other planes while keeping the radial shadow on its own plane.
- A grounded sprite casts only its ground shadow. A ground shadow may still overlap the sun shadow of another plane.
- `automata check` explains ignored ambient lights, bands and non-smooth falloff. `tilemapNotes2D` accepts an optional flag for these notes.
- Custom stage renderers can read the optional radial data on `CardFrame2D`, mark ground shadow targets on `StageImage2D` and sample the strip with `radialShadow` from `@automataframework/core/render`. The standalone pass uses `sampledRadialShadow` only with a positive sample count.

<!-- Public API: 16a79d9040c01371888852def5dc707aad6ca1b0d74d434f457880cb29ff947b -->

### M4A.1z - Figure deformation

- Register `addFigureDeformer` callbacks before or after skinning. Use `FigureMesh.morphs` or glTF position targets and pass up to eight active weights to `drawFigure`. Joint flexion runs with morphs or registered deformers. Pass `flexion: true` to apply it on its own without a cloth callback. Extensions declare their ids in `offers.deformers`.

<!-- Public API: a287d3671079734a967b0fc9e3be346dae8b3435b8245b5b673d4328367c0976 -->

### M4A.1y - Live figure parts

- Pass `replace`, `mask` or `posed` to `updateFigure` to resize a part, hide regions or points, or draw model-space positions. An empty mask restores visibility.

<!-- Public API: 304f75fb169d822554d89c95697e1f7c58586d37ad89c6f81785d4095b40c573 -->

### M4A.1q - External skinned clouds

- Use `readSkinnedCloud` from `@automataframework/3d/scene` to map binary glTF splats to a rig. Open `/seams/?dust=1` to see the Three.js GLTFExporter fixture follow the wings.

<!-- Public API: 44b0f2631fe99c368cae0e3c81baff34010949e7275410a2ad989bbcf4137277 -->

### M4A.4d - Photo filters and exposure

- Use `colourMatrixFilter` from `@automataframework/core/render` or name `colourMatrix` in a filter list. Each of the three rows holds RGB weights and a bias. Exposure ranges from −2 to 2 stops and defaults to zero. The field unit is `stop`.
- The winning photo camera now applies `none`, `mono`, `sepia`, `warm`, `cool` or `vivid` after scene filters and before display effects. The same colours appear in captures. Depth of field is deferred to M4B.6.

<!-- Public API: 3b9d491bbcbabaa3cc590388ca7a05bb30ac4d1c861df7153d43617dd1baa614 -->

### M4A.0o - Cards after the finish

- Set `afterFinish: true` on a material to blend hair or lashes over silhouette ink. The cards test scene depth, leave picking and depth unchanged, and cast no shadows. Set `sortingLayer` and `order` on a placement or sprite to keep each owner's cards together as the camera turns.
- Use `draws: 'late'` for the card pass in a custom graph. The built-in looks report `no late draw` when the list is empty.

<!-- Public API: d7201372fbcae12f237e0ec463a5cef46f0f11a3e5f524dc0756b0f6f8b6fb7c -->

### M4A.0g - Puddles and glass

- Rain grows puddles over 90 seconds. Dry weather drains them over 240 seconds. Use `stage.setWeather(id, strength, grown)` to set the coverage for a capture. Omit `grown` for settled weather. Reduced motion freezes the rings and wind drift.
- Give a built surface an `opacity` below one to draw both faces as glass in Vintage and Modern. The frame darkens near the edges of its metre UV region. Camera fades still use their own coverage.

<!-- Public API: e90737d7c339a8ad65bf03bc66e5fd5d00fb3b03fb82837809b37d43dcab4cc6 -->

### M4A.0f2 - Shared stock materials

- Remove the `physical` block from material files. Both looks read the shared colour, roughness, metallic, normal strength and emission. Omitted mesh conditions now mean `weathered` under both lights.
- Replace `modernMaterials` texture lookups with `loadStockTextures` and the material map keys. Supply baked light through the scene's `bakedMeshes`.

<!-- Public API: 90204056144f358dd7e83002d59346a63eed2579a8108d7fa2c29b2b1686578c -->

### M4A.1f–i - Bake garments by layer and inspect exposed surfaces

- Authored figures now keep atlas coordinates on their splats. The baker samples visible layers and gives more points to cloth that stretches in a check pose.
- Supply an empty outfit or any subset of garments. RGBA templates can leave skin transparent where the recipe should apply dye.
- Use `buildOutfit().groups` for surfaces and bands in layer order. This replaces the two slot-specific vertex lists.
- Pass a layer report and its picture size to `leakProblems` from `@automataframework/3d/bake` for repair instructions. The advisory threshold is `leakLimit` pixels at 256 by 512, scaled by area.

<!-- Public API: 0cbbc0a1408f1091c3a388e7901a9c8d68c2638ec4c57bbaa7afd0645d1b00e7 -->

### M4A.0j - Filtered splat levels

- Figures and clouds prepare two smaller levels for each region when they load. The renderer blends between levels over eight frames, or changes immediately with reduced motion. Existing splat files work without rebaking.
- Set `nearPixels` and `farPixels` under `splatLod` in Vintage and Modern. Remove `farStride` and `nearScale` from existing settings.

<!-- Public API: 3969a5a8bf0950731468da2de946c69e6cb3faa5280f1f49d2c737d68be66c9f -->

### M4A.1x - Walk and run with the base figures

- Choose seven 60 Hz Neutral gaits for either base figure from `@automataframework/base-figures/clips/*`. The [100STYLE credit](packages/base-figures/clips/NOTICE.md) travels with each fitted clip.
- The 3D starter blends walk and run by speed. Open `/figure/?motion=route` to see both rigs accelerate and slow down together.

<!-- Public API: 3969a5a8bf0950731468da2de946c69e6cb3faa5280f1f49d2c737d68be66c9f -->

### M4A.1o - Animated splat faces

- Call `prepareSplatFace` once per cloud and pass `applySplatFace` output to `updateFigure` for expressions, gaze and speech. The figure gallery opens on dressed splats. Choose `?pair=bare&surface=mesh` for the base meshes.

<!-- Public API: 388184d08fe9b420d42924140cf6ff460ae5f2ed9ec1cdd1e86bdedc65a89f5c -->

### M4A.1p - Mouth shapes from loudness

- Use `loudnessCues` for mono samples or run `automata sound mouth <id>` to replace a sound's mouth markers from its WAV file. The characters authoring entry exposes `loudnessMarkers` and the world builder exposes `readWav`.

<!-- Public API: 2b6cbe3f146ba821420ad310763aec8cf9258c247924ba57e4cd9122761a0041 -->

### M4A.1o - Expressions and gaze

- Use `expressions` or `mixExpressions` for `intent.face.pose`. Set `intent.gaze` to turn the eyes before the head. Pass the running simulation to `proceduralLayer` for subject targets.
- Existing angle controls and neutral faces still work.

<!-- Public API: 8f57e03de041f21b89a18aaaa369fb663d73d7f123c20796a3fbd02d1e70c5d1 -->

### M4A.0n - Outlines and bloom keys

- Turn on `edges` to draw one render line on the near side of silhouettes in Plain, Automata, Vintage and Modern. Automata keeps edges on by default. Add `outlineSeams: false` when constructing a complete `PassSettings` object. Set it to true for lighter lines at creases and figure region boundaries.
- Set `bloomKeys.brightness` and `bloomKeys.warmth` to pairs of thresholds for the largest colour channel and red minus blue. Equal thresholds make a hard step. Use `[-1, -1]` for warmth to let every colour glow. Omit `bloomKeys` for the lighting defaults.

<!-- Public API: 81318f26412b9a76e5d03c3380db5bf122539eb15fd159b68e69490726cf7e53 -->

### M4A.0f1 - Vintage stock materials

- Remove `retro` from material files. Vintage reads the shared colour, roughness, metallic and normal strength. The 15 textured stock materials use the pictures shipped with the package. Modern keeps its physical overrides.
- Use `surfaceMaterials` for vertex identifiers and `surfaceMaterial(name, condition)` for the identifier and wear level. The Vintage aliases return the same data.

<!-- Public API: 02b8128d833f5988b978bd752476fa133cc6ca627ffc1f3adc32557d95b19f78 -->

### M4A.1e - Inspect clothing at joint limits

- Use `checkPoses` and `bendLimits` from `@automataframework/3d/bake` to inspect rest and both ends of each local bend. Pass a `boneMap` to `findLayerLeaks` for custom joint names. The ten old pose filters remain aliases for one release.
- Authoring, baking and template validation use the same automatic picture size. Leaks remain advisory.

<!-- Public API: d09538a0b71e60fd60a0951ce493a2dc8075f1dcef44bdafbaffbae46848e6b1 -->

### RL-7 - 2D lighting quality and budgets

- Use `setLightQuality2D` to choose a level and `lightReport2D` to inspect the last frame. Low quality keeps pixel art sharp and halves the lighting resolution in smooth mode. Dropped tile blocks now include their index.
- Run `automata check` to find scenes over the low limits. Measure both rooms at medium quality on the preview’s `/budget/` page.

<!-- Public API: fcf8b217762edec8e2073022988dc036cd82f74115317b8de5417e2486dbf0ca -->

### M4A.0l - Palette tables and ordered dithering

- Set `dither` from 0 to 1 on `paletteSnap` to blend nearby swatches in a fixed four-by-four pattern. Both 2D and 3D keep the exact search by default.
- Set `paletteTable` to 64 on a 3D quality level to trade 1 MiB per active palette for a single texture lookup. A live change to the palette rebuilds its table.
- Copy `automata56.json` or `resurrect64.json` from `@automataframework/core/presets/palettes/` and list it in the game manifest. Custom screen filters can select shader features through `features(settings, access)`.

<!-- Public API: fcf8b217762edec8e2073022988dc036cd82f74115317b8de5417e2486dbf0ca -->

### M4A.0k - Camera distance and render lines

- Set `lineScale` per quality level and use `lineDistance` to change the grid between two camera distances. Read the current count from `FrameView3D.lines`. Custom frame producers supply zero for a look without a grid.
- Vintage sharpening ignores unused pixels outside the active grid. Custom shaders can pass a `clampUV` function to `sharpen` to limit each sample.
- Rename custom filters called `pixel`. The name is reserved and entries with that name draw nothing.

<!-- Public API: 168356eb5cca77a81a742306a7cdfb16064e36389722baf06a0dee0d6f1c170f -->

### M4A.1d - Author characters in a browser

- Read the bundled template data from `automataTemplates` in `@automataframework/base-figures`.
- Pass `{ project, supplied }` as `FigureFiles` to `authorFigure`, `checkTemplates` and `checkAuthored`. Await their results. The folders hold public game files and supplied base figures respectively.
- Await `validateAppearance(input, file, project)` and `appearanceKindsFor(project, content)` to resolve shared resources. Pass a prepared model with its template to `shapeBody`. The six command names and their output stay the same.

<!-- Public API: 8713f706238d6618a125c92582eecf14013ed7d2cf88604a553ff7f06ceefaec -->

### M4A.1w - Keep clip credits with exported games

- Web and itch exports include the licence notices for the clips they ship. The credits screen shows the authors after the game's own credits. `automata check` reports incomplete CC-BY-4.0 credits.

<!-- Public API: be156643609b3692ff07b82a37b4392c421bf9e396b61abf06c7e1cff66ae7f8 -->

### RL-4 - Grounded sprite shadows

- Add `groundShadow2D` to a sprite, clip or group to pin its shadow to the floor. For hand drawing, call `drawGroundShadow2D` after the floor and before the figure. Overlapping shadows in one plane and order keep the stronger shade.
- Use `groundShadowShader2D` from `@automataframework/2d/shaders` for the cutout and contact ellipse.

<!-- Public API: 01eec85bbe4939923038a099f6494d519575c66c886c486cc1cc68cf8aaa4298 -->

### M4A.0i - Solid and translucent splats

- Set `passes.translucentSplats` to limit the number of splats sorted per frame. A zero budget uses ordered coverage. Read `splatSorts` and `splatOrderBytes` on the first 3D trace row to check how often a view updates its order.

<!-- Public API: fbddc2104333fb0cd4d3a976a107b9c9f284370b0e998f3327697e6898176ff3 -->

### M4A.1v - Fit a BVH capture to a figure

- Use `automata clip import` or `clip_import` to cut a credited animation for a listed figure. The game loads motion-only GLBs alongside the figure model.

<!-- Public API: 8b8c1ce5523beabaa9a480d27aa61a37478f4132301735a408edb4900223ff8c -->

### M4A.0b - Keep example fixtures out of the public API

- Use a scene `light3D` or a `PointLight` value in place of `lantern` from either look. The examples share their own helpers for lamps, `vintageBox` and `vintageInspection`.
- The Modern gallery owns `basin` and no longer shows the calibration rows. `calibrationBox`, `calibrationRows`, `calibrationSphere` and `corridorLightmap` are test fixtures.
- World Builder keeps `coarseBakeProfile`, `auditAnatomy` and the `Inspection` type internal. For a quick bake, pass `{ seed: 7, samples: 2, spacing: 8 }` to `buildEnvironment`.

<!-- Public API: 79fbd54b38deb23828ea81bffde16b64691613c9e79ee94c84a73d0e493a9d9b -->

### RL-6 - Walls of a tilemap

- Add `tilemapOccluder2D` to cast shadows from solid tiles and the slants of ramps. One-way platforms let light through. Use `layers` to select walls and `litInside` to keep their tops lit.
- Run `automata check` or call `tilemapNotes2D` from `@automataframework/2d/light` to find lights inside solid tiles. Move the light one pixel in front of the wall to light just one room.

<!-- Public API: 65046b69107cbbaf5f64d6436845457e61e228b6348affb953febf96a6340e86 -->

### M4A.1b - Bake 3D models in a browser

- Import `@automataframework/3d/bake` in a browser to decode PNGs and bake models. `packGlb` now takes and returns a `Uint8Array`. Use `joinBytes` to combine byte ranges.

<!-- Public API: aa20301a54b15b56a10fba4a71307ca055206d8e9ef533329b9a35b0ffdcc053 -->

### M4A.1a - Project folders in core

- Use `FolderFiles`, `FolderEntry`, `checkPath` and `memoryFolder` from `@automataframework/core` to work with project files in memory. Existing imports from `@automataframework/tools/sync` still work.

<!-- Public API: 9eb2b4c1a7855509e2ee2965beb76a0279f45ffb2d642af5c7eb2a3e2ccfa3ac -->

### M4A.0m - Ambient occlusion and contact shadows

- Both lighting modes now shade corners at high and ultra. Retro applies 60% of ambient occlusion before the screen pass and reports why it omits contact shadows.
- Set `passes.high.contactShadows` to 0, 4, 8 or 16 to control the physical sun’s contact shadow. The defaults are 0 at low and medium, 8 at high and 16 at ultra. Add the field when constructing a complete `PassSettings` object.

<!-- Public API: 67a95518143c24eea5bd63f944f73f9cef92246adcd35b592b1e29b986312661 -->

### RL-3 - Flashlights and soft shadows

- Aim a `spot` with its object. Equal inner and outer angles give a hard beam. Set `softness` on a point or spot for shadows that widen behind a blocker.
- Animate `light2D` from a sequence or add seeded flicker. Less motion halves the flicker and less flashing holds the component steady.
- Use `radialBlocker` from `@automataframework/core/render` to measure the distance to a shadow edge in output pixels.

<!-- Public API: 153ddf28bc44d0a0bd1e993f529477c9cc631efd5f41740e5747afb6704aaa41 -->

### M4A.0e - Shared surface pictures

- Supply built scenes with `surfaces.materials` and `surfaces.pictures` to use colour, normal and roughness maps under both lights. Load the map IDs with `loadStockTextures(read, names)`, where `read` opens files in `presets/textures`. For example, `brick-colour` reads `brick.colour.png`.
- Set `tintMask: true` to keep mortar or grout at its original colour where the colour map has zero alpha. Omit it to tint the whole picture. Existing stock materials still use their generators.

<!-- Public API: f3793420a77f855026171be01431f376544e3e50000c6941e650355ffa95cd54 -->

### M4A.4c - Photo camera

- Run `photo.open` and `photo.close` from rules to hold the rig and pause running scenes. Higher-priority shots still take control. Closing resumes only the scenes paused by the photo.
- Supply an open camera through `module3D({ photoCamera })`. Use `openPhotoCamera`, `flyPhotoCamera` and `setPhotoCamera` from `@automataframework/3d/scene` to move and frame the shot without changing replay state. Walls block flight even when the game camera fades them. Focus, filter and exposure settings are stored for later rendering.

<!-- Public API: 940be8fb74573161f781eab0dea7b3856b213412ac3c296e47ac76987cd85c2b -->

### M4A.1c - Picture tools for web pages

- Import `@automataframework/world-builder/pictures` to read palette data, convert colours, paint UV gutters and write PNGs in a page. Use `loadPalette3D` from the package root to read a local file in Node.

<!-- Public API: a3c39e8134a8993c32fef5945fcadd60419c7c666bf218e502c61238dd9c3b9e -->

### M4A.0p - Smaller baked assets

- The world builder compresses PNG rows and simplifies meshes with meshoptimizer. Both lightmap readers preserve the original RGBM pixels across all five PNG row filters.

<!-- Public API: 75ea9dff647700d42a9f202a64442b2db60f57a08b943d9ec0265eeddb8d2459 -->

### M4A.4b - Headless compass

- Use `compassPlaces`, `flatPlace` and `pinPlace` from `@automataframework/extensions/goals` to place goals, map pins and cardinal directions from a view's heading. Nearby marks share a place and `more` counts the others.
- Enable `compass` with `goals` to validate compass HUD items. `automata check` points to the line of a missing map.

<!-- Public API: 75ea9dff647700d42a9f202a64442b2db60f57a08b943d9ec0265eeddb8d2459 -->

### M4A.1t - Transfer motion between rigs

- Call `alignRigs` once for a pair of skeletons and pass the result to `fitPose` for each frame. Both are available from `@automataframework/3d/scene`.
- Set `retarget.from` to a figure or model ID to follow the first other posed figure that matches. Its latest pose influences mapped joints and hip travel according to `weight`. The result enters saves and replay hashes.

<!-- Public API: a95533d9c63e6df40f0b42d55a1b6dfa2e610d1d3e65037df5da7fd104221edf -->

### M4A.0d - One lamp for both looks

- For a sun, set `lux` to the old `retro.strength` times 100000. For a local light use `lumens` equal to the old strength times 1000 and `range` equal to the old radius. The light schema rejects `retro`.
- Create look-owned lights with `lantern` from either look. Both accept the same `PointLight`, with separate `power.retro` and `power.physical`. Both rank by distance before limiting the count and report cuts through `lowered()`. Physical lighting now follows flicker and draws up to 240 lamps.
- Size a shader array from a numeric program parameter with `ShaderInput.length`. The length is `base + each * min(value, most)`.

<!-- Public API: 4793dbd8db94939cfc90ae0333f63a855712135cce9fa48ba1ab05c17b8f24fe -->

### M4A.0h - Splat visibility at camera edges

- Splats fade as they cross the near plane. Their projected size stays bounded at the edges of the view.

### M4A.4a - Camera facing without a renderer

- Read the resolved ground position and heading with `cameraFacing3D` or `cameraFacing2D`. The 2D rig faces north. In 3D, north is negative z and east is positive x.
- Supply a view's `Facing` with `faceFrom`. The 3D stage does this from the rig. Read it once with `takeFacing` or the shell's `host.facing()`. Saves and replay hashes stay unchanged.

<!-- Public API: 06d4854ba1d21201e5cd8d3768ec0f28c231b7ee78399bd803e7b6379d20343d -->

### M4A.1s - Pose modifiers

- Use `lookAt` and `aim` to follow a target up to `maxDegrees`. Use `boneConstraint` to copy a joint’s model-space position, rotation or scale.
- Reach a target with `fabrikIK` or follow a path with `splineIK`. These five modifiers now affect saved poses and replay hashes.
- Apply the same modifiers to procedural poses with `modifierLayer` from `@automataframework/3d/scene`.

<!-- Public API: 87ec7f1537557d896b8e12eb5cee65bfea1236e38448dda96405f4e49aa4e764 -->

### M4A.0a - Trait schemas and read-only resource IDs

- `Trait` now defaults to the full component schema. Use `Trait<{ health: number }>` when a component has a known field.
- A `ResourceUID` read from nested content keeps its brand and can be passed directly to a function that takes a string.

<!-- Public API: 2dff9da45c0927f9efb3875b4a91842ffeb694882dc0835bfa12aa57f82a3188 -->

### M4A.0c - Vintage display scaling

- Remove `hybridScreen` from `LookSettings` and `VintageSettings`. Old look files still load. The project check reports the removed field once and saving the look drops it.
- Vintage scales the native picture with bilinear filtering. Edges and bloom remain available. The courtyard no longer offers the CRT switch.

<!-- Public API: e7c05d9beb6bf906333646963230373eaab0ae47023b0702c70e65a3ef6ebfd8 -->

### RL-2b - Lighting across 2D planes

- Use `reach: 'scene'` to light other planes while keeping shadows on the lamp’s plane. Set `bands` for flat steps in the light.
- Mix lit sprites, groups and water with `unlit` and `raw` cards. At half opacity a card takes over the pixel. Below half it shares the light of the card underneath.
- Draw lights and blockers for one frame with `drawLight2D` and `drawOccluder2D`. Use `lightReceiverShader2D` to draw the receiver texture. Custom callers of `lightShader2D` now supply the receiver texture and the bands, plane and reach in `radial`.

<!-- Public API: c5ebff3bc14a2eecd52ffc785e70f047742121c5bb4daef5cef11a85dab75e29 -->

### RL-2a - Radial shadows and point lights

- Use `radialShadowShader2D` to record the nearest occluder in each direction and `lightShader2D` to apply point lights and crisp shadows to an opaque lit plane.
- Use `radialVisibility` from the core renderer to read the shadow map. It returns a float node with 1 for light and 0 for shadow.

<!-- Public API: ff766350deff4c251efe2a2642baad03077252efbaded2f827c5ced8c67039e9 -->

### RL-1 - Opt-in 2D light data

- Add `lightModule2D()` from `@automataframework/2d/light` alongside `module2D()` to load scenes with `light2D`, `groundShadow2D` and `tilemapOccluder2D`.
- Set `litInside` on a polygon occluder and use `lightReport2D` to inspect the frame's light and shadow limits. This entry collects lighting data. Visible lighting and ground shadows follow in later units.

<!-- Public API: dc743dbf38d42a850676f1d4e8833137d24abd7677f5eb45e96e8018051d450a -->

### A-33b - Final package and export names

- Under `@automataframework`, replace `base-3d` with `base-figures`, `characters-3d` with `characters` and `build-3d` with `world-builder`. Keep existing subpaths.
- Update imports using the [complete export table](docs/superpowers/audits/a-33b/README.md#exports). For example, use `Material` and `drawBox`. Paired exports such as `module3D` keep their suffix.
- Leave content, saves and bake inputs unchanged. The kind `material3D` keeps its spelling.

<!-- Public API: 415333e0c8fee7586d445da6a54253e27aa455ac7ed7ab4825dab70cc191dda2 -->

### A-32b - Inspector buttons and live monitors

- Declare `inspectorActions` and `monitors` in an extension manifest. Tools can list both without running the extension.
- Use `automata press <key> <path> <action>` or the MCP tool `press_action` to run a command or make one reversible edit.
- Check button targets, commands and monitor calls with `automata check`. Read channels from `plan.order` and subscribe to `develop.monitors` for values.

<!-- Public API: 346d053c56119f5eb64fe478658242a192aa50483d6d7845297da67db93664f4 -->

### A-32a - Extension manifests and player preferences

- Add a local extension with `extensions/<id>/extension.json`. Import `extensions` from the generated index in your game. Installed packages require an explicit entry in `automata.json`.
- Declare stores, kinds, tools and presentation flags in the manifest. The checker compares them with registrations. Extension build steps run in dependency order before project steps.
- Export targets receive the full source hash in `project.contentHash`. Return it in the build even when the target strips extensions.
- Set `extensionTargets` by target and extension id to strip or refuse an extension. Exports report references that would break.
- Use `presentationFlagOn` in prepare and draw systems. Player settings affect filters and rendering independently of saves and replays.

<!-- Public API: 49ae0b8b066052e9d918d456dcbbd97f150d0abc626ec3414b9bd6175748c0c7 -->

### A-31c - Skin panels and buttons

- The shell exports `NineSlice`. Set `theme.skins.panel` and `theme.skins.button` for the shell or choose a named `skin` on a screen, panel or button.
- Main buttons use the theme's `primary` skin or the drawn primary colour unless the button names a skin. Raised contrast and colour-blind palettes use drawn controls.
- Use `automata check` to catch unknown skins, overlapping edges and button pictures of different sizes. In development, `screens.check` measures text contrast over the skin.
- The shell kit's `classes.range` now includes `automata-range`. The shell stylesheet supplies the thumb and track styles for sliders using that class.

<!-- Public API: 45abf042bf81a74a0f2d20cf3f55765feae9116b3a67ed6f7f899ab2e8ce733a -->

### A-32 - Keep asset settings and check target budgets

- Keep author choices in `content/assets/<id>.meta.json` across re-imports and moves. The asset and its settings share a uid.
- Check standalone pixel art and embedded GLB pictures. Use `glbPictures` from `@automataframework/art/pixels` to inspect and replace textures in a browser. Run `automata asset prepare` on a listed picture to clean it and create its first settings.
- Compare triangle, splat, texture, GPU and file sizes with the strictest applicable limits. Use `automata check --target itch` to check one host before exporting.

<!-- Public API: 3a0ace9bdc5671c6c1858668a0e787ae56e930e9a7f34f2ba455396251b49e90 -->

### A-31b - Export a static site or itch.io archive

- Run `automata export web` or `automata export itch` in either starter. The CLI, MCP tool `export_game` and `exportGame.run` report the source hash, packaged files, sizes, limits and digests.
- Register targets through `ToolModule.targets`. The `export` kind stores target settings and game tags in `config/export.json`. Exports apply those tags after the target tags and keep author files out of the build.
- Use `packZip` from `@automataframework/tools/sync` to pack an existing folder in a browser.

<!-- Public API: 6a261d2b620ee7937dd470930fb1d2c8a83684648f4c58dc22eb792542bb50b0 -->

### A-30c - Try changes in a running development game

- Use `feel.preview`, `animation.preview` and `access.preview` to try an impact, pose or player settings for this connection.
- Audition a sound or transition with `sound.preview`, inspect gain factors with `sound.heard` and move the listener with `sound.moveEar`. Disconnecting clears the previews.
- Use `screens.check` to measure screens by language and size. Core exports `SoundPreviewRequest`, `SoundPreviewResult`, `HeardSound` and `ScreenProblem`.

<!-- Public API: a2db0c8129b26a487ca3cf450bf72bee02b3fde2178988eddf6572eab05c5342 -->

### A-31 - Configure tools and edit content

- List tool modules in `automata.config.ts`. Both starters include the build and character packs. Existing games without a config keep their installed commands.
- Use `automata create` and `automata delete` for registered content. Both return the edits and their undo. Use `automata new` for a system, shader or module.
- Build steps run before `check` and at the start of `dev`. The development server rebuilds watched inputs. MCP clients receive changes to the tool list.
- Use `projectView(files, referenceGraph(files, kinds))` to construct a project view with the files and references needed for content edits.

<!-- Public API: e46ecd9b4ffeba9056a2b9237a19eb9f780e0dfd4b3fcf7143ea79e2eb2b57dd -->

### A-30b - Inspect a running development game

- Connect to a game through the development socket, a frame or paired memory ports. Use `callForBytes` for captured pictures.
- Declare monitor channels with `developModule` and subscribe to `develop.monitors`. Placement, triggers and sequence starts are recorded as input. Plays with these commands require a development build.
- Remote content edits require `--allow-writes`. Closing the connection discards uncommitted previews.

<!-- Public API: 036b9d8e51ee3c456280c7620bb191d550f95f03d6f3ad5716bd1db3756a24de -->

### A-26b · Opt in to camera drawing

- Name a body, aim or extension in a format 3 [camera rig](packages/3d/README.md#draw-a-camera-rig) to use damped following, a rail, zoom or confinement. Saved poses and movement still use the simulation’s numbers.
- Pass `cameraQuery3D` to `module3D` for collision and wall fades on the drawn pose. Use `drawnCameraFades3D(renderer)` for custom materials. Read the last camera impulse with `feelShake(renderer)`. Reduced motion suppresses the impulse and noise.

<!-- Public API: fc748037e3b691b452afbe8929fcd5205d81ea9d8f639e1fb13c2d5e4295d32c -->

### A-29 - Pick a visible object or editor handle

- Use `renderer.shared(picking).at(x, y)` in canvas CSS pixels. Pass a pane id for a pane-local pick. Shell controls and gizmos take priority over objects and ground.
- The [cheatsheet](docs/cheatsheet.md) shows the mesh, image, ray and one-frame gizmo helpers. Editor rays use indirect mesh trees. Game rays and bakes keep their existing paths.

<!-- Public API: b6eb668bd24e7be47e04ae14f0797222b878f03c3d6555f401ec2dc41a3a04b4 -->

### A-28b - Walking links, obstacles and navigation meshes

- Add a `navigationLink3D` to a sector for a jump, climb, ladder or portal. Give the two ends different positions within 0.5 metres of walkable ground. The builder writes `navigationLinks3D` beside the paths in `world.json`.
- Give a moving scene object a `navigationObstacle3D` with a positive radius in metres. It can move without a new bake. `automata check` reports that agents will use links and obstacles in M4A and M4B.7.
- Set `navigationMesh` to `true` in a [sector plan](docs/examples/navigation3D.json) to build `navigation-mesh.json`. Ship the baked file. In `@automataframework/build-3d`, pass the parsed file and two positions to `navigationPath3D`. Its status is `complete`, `partial` or `failed`.

<!-- Public API: 1c3d5b7b211f4098db8f39d8664f3280fc4db6468a1130adea6f637f0619ad28 -->

### A-28a - Blend spaces, pose corrections and property tracks

- Use [blend spaces](docs/examples/animation3D.json) to mix 3D clips along one or two parameters. Set `sync` to keep clips at the same phase. Read point shares with `blendWeights3D`.
- List modifiers in execution order. Only `twoBoneIK` moves joints today. The checker names the milestone for each other solver and shows which modifiers share a joint.
- Animate numeric trait or scene object fields in [sprite clips](docs/examples/clip2D.json) or [joint clips](docs/examples/clip3D.json). An easing curve or `step` applies from its key to the next key.

<!-- Public API: 410670398a3bfe6b9528a149871dfcde51b3077b7dd5bc41594b8a2111b7f4f9 -->

### A-27d · Synchronize sound layers and change music on a beat

- Start [synchronized stems](docs/examples/sound-stems.json) together. A numeric quality can scale the gain of each stem between its silent and full levels.
- Pass a clip to `playSound` for an [interactive sound](docs/examples/sound-interactive.json), or add tempo and transitions to a [music file](docs/examples/music-tempo.json). A change can start immediately, at the next beat or bar, or when the clip ends. Use `fadeBeats` for the crossfade and `stinger` for a sound that plays once.

<!-- Public API: 5c6ffbd24ea8988e0efa2c5135f19b92bb9d88ff84d6ad5af8b3f82fc38be470 -->

### A-27c · Route sound and vary repeated effects

- List an [audio bus layout](docs/examples/audioBusLayout.json) at `config/audio.json`. Each bus follows its output through to `master`. Map `setting` to an existing volume slider. Games without this file keep their four buses.
- Renaming a file with a fixed path changes its ID in place. Reference nodes for these files carry `fixedPath: true`.
- Give a sound a `randomizer` source to vary footsteps by weight, pitch and gain. A `playlist` can play in sequence or shuffle, crossfade and loop. Pool and playlist entries name sound definitions, including other sources.

<!-- Public API: 32443d380112e4c4cec59e45ef24612e974b06ac104903b0bb7d01f1fec65ace -->

### A-27b · Pace a game and change its music

- Set `pacing` on the director to raise a quality on events and let it fall over time. Use `stayTicks` to hold a band and `restTicks` to ignore raises after a peak.
- Pass a [music file](docs/examples/music.json) as `music` to `directorModule`. A phase can override the state requested by a sequence or `playMusic`. Set `resume: true` to return to the last playback position.
- Set `fadeSeconds` on a call, an incoming state or the file, in that order of priority. Zero cuts immediately. The default is 1.5 seconds.

<!-- Public API: 06a2253ea7b345769c2c6e30afd02c563e80afb2e1363fd0ed857cd631ee5089 -->

### A-28 · Animation and scene interactions

- Start [sprite states](docs/examples/animation2D.json) with `playAnimation2D` on a stage or world sprite. Start [joint states](docs/examples/animation3D.json) with `playAnimation3D` on a figure. Set parameters in code or with the `animation` action. Both fire clip markers on game ticks. Filter markers by `target` to follow one actor. An `afterEnd` transition fires the remaining markers before the new clip starts.
- Give a scene object an effector or interaction options. Rules can check `inside` and listen for `effectorEntered`, `effectorLeft` and `interacted`. The physics action `collider` accepts a shape index or `all`.
- Use `textCues3D` and `markerCues3D` from `@automataframework/characters-3d` to turn subtitles or a sound's `mouth` list into speech cues.

<!-- Public API: 90eacee2ae9ee16c2dd343ce30a203b4f7567f3eb4bd530d9d8442fdae41e895 -->

### A-30a · Inspect a play and start from a test state

- Add `developModule()` in development to seek, step and inspect a game. In Node, open a recording with `createTimeTravel`. Call `listenToRules` before reading `ruleTraces` outside the tool.
- Open a [test state](docs/examples/testState.json) with `automata play --state first-turn`. The check command loads saved states through game version steps and checks their expectations.
- Run two local clients with `previewRoom` from `@automataframework/shell/live`. Use the same seed to repeat network delays and packet loss.

<!-- Public API: 5aeb7fbcfbdeb648012e6702c3096a86212df0bfa56abc7014c2f2e19bcc4023 -->

### A-27a · Direct a game

- Use `directorModule` from `@automataframework/extensions/director` to run [story phases](docs/examples/director.json) and [mission beats](docs/examples/mission.json). A rule or sequence can request a phase. Saves keep pending requests and remember which conditions already held.
- Define [named ranges](docs/examples/worldState.json) for numeric qualities and share a [schedule](docs/examples/schedule.json) across brains. Inline schedules still work.
- Filter a rule by actor, target or effector. Combine conditions with `any` and `all`, run `else` on failure and inspect every result with `ruleTraces`.

<!-- Public API: f14b46e2c8375262e12e9a822bc0bc5d175f86078f5c25c4d71c04a836df73ad -->

### A-27 · Direct a scene

- Use [sequence format 3](docs/examples/sequence.json) to run lanes together, branch, play another sequence and protect a choice from skipping. Saves resume by step id. Old sequences upgrade their camera calls and simultaneous steps on read.
- Register an action with `action` to share it between rules and scenes. Inspect the current step paths and pending conditions with `running`. Camera steps return control when the scene ends.
- Game actions can read the current rule event through `call.rule`. Only actions registered with `{ player: true }` accept player commands. Skipping applies objective changes and leaves sounds and bursts silent.
- No recorded play ends inside a running sequence. No recorded play hashes changed.

<!-- Public API: 95a77bfd2792d383149edd33daf7fcb6c6afeac7c6f9be641ad38d10654d2486 -->

### A-25i · Groups, reflections and unseen shadow casters

- Fade a whole figure with `drawGroup2D` or place its children under a `group2D` object.
- Use `copyBackBuffer2D` or `backBuffer2D` to freeze the view for a later shader. Import `waterShader2D` from `@automataframework/2d/shaders` for a reflection below a quad's top edge.
- Place an `occluder2D` polygon on a plane to cast a shadow without drawing a sprite. Without a look, `automata check` explains how to enable the shadow.

<!-- Public API: 11f6af6273eb2b84e877f4337e63b4f1f03d08a5f553ef5f54de37d54277a540 -->

### A-25l - Floating characters in 2D and 3D

- [Walk and jump in 2D](packages/physics/README.md#walk-and-jump-in-2d) or switch to top-down movement. Both dimensions share jump timing on the gameplay clock.
- Pass either a scene literal or a loaded scene to `addSceneBodies2D`.
- Add `characterController2D` or `characterController3D` to a scene object. Physics saves its jump and stride progress and triggers jump, landing and footstep events.
- Set a positive `stepDistance` to change stride length. Existing 3D saves without scene characters keep their layout.

<!-- Public API: f8834a43e600b0ce7285347ff5ab5e6cc74a059c46df54f0ff7d8b06eab59866 -->

### A-25g · Edit 2D objects in Automata Studio

- Add parents, planes, visibility, tags and inline prefabs to `scene2D`. Use paths such as `step-0/bulb` to find and move a copy in [Lantern Bay](examples/lit2d/src/main.ts).
- Place a sprite, shape, label, clip, area or light on an object. Use `sceneKind2D` to check registered components. Modules can offer `components2D` schemas, including `body2D` from 2D physics. Unknown components fail content checks. Core shares the sprite, light and override schemas through `sceneFields`.
- Select an object with an outline mark and pass `move` to `editorModule2D` to receive drag positions. The editor draws outside the captured picture.

<!-- Public API: 408aef6b8757594c794b7ccd84f4ab8bde3d403aee56477986a910f26212f001 -->

### A-31a - Start games with a platform host

- Supply a [host](docs/examples/host.md) to `startGame` to control storage, file delivery, screen changes, lifecycle and haptics. Existing calls use `browserHost()` and keep the same save keys. The returned promise still exposes events and live content changes immediately.
- Games can read `Start.owned` without querying a store. Recorded plays preserve the starting inventory in an optional format 1 field.
- On device loss the shell replaces the renderer and keeps the current run. Manual saves report success after storage confirms the write.

<!-- Public API: f191af9e2f260580cd19d6830145a2cdd41aec85fdbedec703d7412e72aaa176 -->

### A-25a - Give gameplay events a shared feel table

- Add [a feel table](docs/examples/feel.md) in 2D or 3D. Use `gameTick(simulation)` for gameplay timers and emitter sampling. Input ticks continue during hitstop. Presses and commands wait for the next active tick.
- Multiple shakes on one tick now use the largest strength. Slow motion affects local playback only.
- Upgrade rooms and clients together to protocol 3. Late joiners receive the presses and commands waiting in a frozen frame.

<!-- Public API: d909ed9c39fc919b7792d2a05cbf2f0203f5ce9f3e41e500e1312bb5b8cf0780 -->

### A-26 · Camera rigs and orthographic views

- Use `cameraRig3D`, `useCamera3D` and `releaseCamera3D` from `@automataframework/3d/scene` for saved shots, turns and rides along a `path3D`.
- Negative pitch looks down in every mode. Scene camera settings inherit omitted fields from the rig.
- Camera files upgrade to format 3. Existing fields of view stay perspective. Choose an orthographic height to keep sizes constant. The checker notes any inactive `body`, `aim` or `extensions`.
- Pass the result of `cameraMatrices3D` to `projectWithDepth3D` so parallel views report distance in metres. Editor plans can cut away the roof with `cutAt`.
- Modern lights the 2D stage. Open [Lantern Bay](examples/lit2d/src/main.ts) with `?look=modern` and tap to toggle the lamp.

<!-- Public API: 066caeec54b19d329b98624bcf91a134933a13cb661d135b43e37e5b1f95a920 -->

### A-26a · Bone sockets

- Add [a grip](docs/examples/figure3D.json) to a figure’s `sockets`. Use the joint name after rig mapping. `automata check` suggests the closest joint for a typo.
- Import `attachTo3D`, `socketPose3D` and `detach3D` from `@automataframework/3d/scene`. Replace the old relation call with `attachTo3D(simulation, sword, guard, 'grip')`. The item’s `pose3D.root` follows the hand each tick and survives saves and rollback.
- Read the world matrix with `socketPose3D(simulation, guard, 'grip')`. Call `detach3D(simulation, sword)` to leave the sword in place.

<!-- Public API: afcd985e1017b04f1befaefe6ae308bb45b39534f689bc330c7c78a6f8c9a81b -->

### A-25d · Opt-in 2D physics and shared body types

- [Drop a crate in 2D](packages/physics/README.md#drop-a-crate-in-2d) with `@automataframework/physics/2d`. Query surfaces and sensors, merge solid tiles and restore a running world from a save.
- Use `static`, `rigidbody` and `kinematic` in both dimensions. Existing 3D scenes still load. In code, replace `fixed` with `static` and `dynamic` with `rigidbody`.
- Move a platform to its next position with `moveBodyTo2D` or `moveBodyTo3D`. Set linear and angular damping independently on a 2D body.

<!-- Public API: fb887ae86ef1c4e949f3331c48df2d3e5b6d26fc05d21ce2689f31659f061628 -->

### A-25c · Light on the 2D stage

- A stage beside a look now defaults to `unlit`. Its pictures take the look's fog and tone. Use `module2D({ shading: 'raw' })` for the previous display colours.
- Set `shading: 'lit'` for Vintage lights and cutout shadows. A scene can supply `light3D` components, an atmosphere and a filter list. Modern reports the fallback to `unlit` until A-26.
- Register `paletteSnapFilter` from `@automataframework/core/render` and name a palette in an enabled `paletteSnap` step to match colours in Oklab.
- Stage cards carry the plane in `StageCard2D.layer` and keep the sprite’s explicit order. Adjacent blended sprites with matching settings can share a draw.
- Tap the lighthouse in [Lantern Bay](examples/lit2d/src/main.ts) or press space. Press B to switch its custom light-bounce filter. Open `/lit2d/?quality=low` to try the low preset.

<!-- Public API: 90c23036232e791a50ee4918db1ce50dc19a58202299db7e3263055684234b02 -->

### A-25k · Sprites in the world

- Place a picture in metres with `drawSprite3D`, or add `sprite3D` to an object and play a core `clip2D` on an entity.
- Choose a fixed plane or face the camera. Light a cutout, keep the picture unlit or preserve its display bytes with `raw`. Order blended sprites with the scene's optional `sortingLayers`.
- Explore both looks in the [HD-2D night library](packages/3d/examples/hd2d/src/room.ts). Drag to move and tap to switch looks.

<!-- Public API: 6e3c3aef6c22502d273740f4f66dae64fb92efea508fa1a71aaf175c7908090f -->

### A-25h · 2D terrains and paths

- [Paint a meadow](packages/2d/README.md#paint-a-meadow) with side or corner rules. A stroke updates adjoining tiles across blocks.
- [Follow a patrol](packages/2d/README.md#follow-a-patrol) along straight or smooth segments. Read a position or the distance travelled at any point.
- Use `curveComponent` in core to sample one coordinate of the same smooth curve.

<!-- Public API: 6c6028f517a80ef898966944b5f0ad94610505083dc4bc370f935ecc96b27ede -->

### A-25f · Repeat a particle burst at any tick

- Move each `effects3D.particles` entry to its own [emitter file](docs/examples/sparks.json). Supply all fields except the optional repeat interval and file UID. Rename `colors` to `colours` and write `direction` as three numbers.
- Use `particlesAt2D` or `particlesAt3D` with the start tick, `state.tick` and renderer progress. Each returns the live particles at that instant, including overlapping bursts. Set `material` to an image id in 2D or a `material3D` id in 3D.

<!-- Public API: b4672b4a0c28f038024fc0f6436bd1fce400e7d746f91ea66939a397ee6500f0 -->

### A-25b · 2D cameras, planes and tilemaps

- [Follow a runner](packages/2d/README.md#follow-a-runner-through-a-valley) with a saved camera, blend to a shot and hand control back.
- Set plane order, parallax and haze in a scene. Edit a tile to rebuild its 32 by 32 block.
- Set `pixelsPerUnit` on `module2D` and convert positions with `stageToWorld` and `worldToStage`. Inspect depth in a separate `layers` pane.

<!-- Public API: ad02e0ea2b602cb364f8e5929efbce154c88f2346c83d260abc856cfa0298a4c -->

### A-25j · Shared sprite quads and clips

- Set a pivot, flip either axis, tint, choose a filter or cutout, change scale with `pixelsPerUnit`, and order [2D sprites](packages/2d/README.md#draw-a-sprite-at-its-feet). Supply a material shader and its parameters for custom colour.
- Add `spriteStyle2D` beside `sprite2D` to save the new options. Existing sprites keep their six fields.
- Play a `clip2D` with `playClip2D` and read its current picture with `clipPicture2D` from core or 2d.

<!-- Public API: 7bd4735496f83fc0fe65c9a89101e3f1897445effeff2a30bb86c16212d8c4dc -->

### Journal glyphs and theme fonts

- Use a text glyph such as `◇` for a journal find without listing an image asset.
- Use a generic family such as `monospace` in theme fonts. Custom fonts still need a listed font asset.

<!-- Public API: 0e215f15c8ee32b4e27a5260841b35fc0fed2f3ed6e43f668994dd63e46fba95 -->

### 3D rendering during sustained play

- Release obsolete draw objects when figures, surfaces or looks change. Vintage and Modern now store only depth for shadows.
- Use `owner.target([], depth)` or set `colour: null` on a prepared scene pass to draw depth alone.

<!-- Public API: 09d1f04fe87441e7f5d638e9ed0c89f15caf28d7111f6b249440e76a398d5605 -->

### A-24e · Choose how a 3D draw takes light

- Set `shading` on a material, scene component, placement or figure. A draw overrides its material. The default is `lit`.
- Use `unlit` for colours that keep fog and tone without receiving light or shadow. Use `raw` for display bytes that respect scene depth and screen filters.

<!-- Public API: 57214b2abd7afbcb1545360d92bf4ba5337b625fb237ce3ba5c2c652e65116a7 -->

### A-24c · Stencil masks, shader values and debanding

- Set `stencil` on a material or render node to draw through a mask. Only graphs that use it request a stencil attachment.
- Declare `globalUniforms` in `module3D` and call `setGlobalUniform3D` once in `onPrepare` to share values across shaders.
- Use [instance values](docs/examples/instance-uniforms.md) to tint many boxes with a single draw.
- Set `deband: true` in the grade to dither the final colour without changing the pattern between captures.

<!-- Public API: aac5a9cf1f9d0d0d383d18008fc22a8ecde9af6b05a272a39cc0fe480a61dd5a -->

### A-24b · Change each 3D pass independently

- Implement `fit(gpu, passes)` on custom looks. Read device adjustments, lighting fallbacks and omitted nodes with `render.lowered()`. The original settings remain available from `look()`.
- Inspect unread settings and missing inputs in the trace. The checker prints notes for authored cells.
- Use `qualityPresets3D` for drawing settings. `modernTiers3D` contains only budgets. Remove the unused `effectQuality3D` table.

<!-- Public API: 2eaaef774503e63999db5a03f53a36f6c259c76cc3c8dfb184ab3bf8002a3eae -->

### A-25 · Screen filters and editor views

- Apply a grade to a 2D stage or register CRT and LCD display filters in either renderer. The existing 3D passes still apply the grade.
- Add an editor module to draw marks and up to three views with separate histories. Captures keep the game picture.
- Capture a 390 × 844 phone at 3× or a 1920 × 1080 desktop with `automata shot --size phone-390` or `--size computer-1920`.

<!-- Public API: fc26a54cc2881c84670e631f34d88d89c2f88cf292499d18e3c6d95bec7c020b -->

### A-24d · Move 3D rendering onto three

- Supply a `LookDefinition3D` with a starting look, render nodes and a material binding. Add passes with `module3D({ nodes })`. The former GPU and frame pipeline interfaces have been removed.
- Plain, Vintage and Modern now share a render owner. Their new picture records are provisional pending visual approval.

<!-- Public API: fd6864cb1801c84edf70ba1c2bf103bb1e3ac3d11e7ecd88994906c8a1942551 -->

### A-24f · Live device preview

- Run `automata dev --lan` and scan the code on a phone. For HTTPS, install cloudflared and use `--tunnel`. Keep the printed links private. Press `t` to switch the tunnel on or off and invalidate earlier links.
- Read device errors, renderer and frame times in the terminal. Shared previews require `--allow-writes` for content edits.

<!-- Public API: 44e8621f12efd090b8acc0793b1c718d8d07d6722e6c4c643dc70637add95c40 -->

### A-13b · Game state in Nano Stores

- Register `sharedAtom`, `sharedMap` or `sharedDeepMap` in a game. Each simulation owns its stores. Read through `get()` and write through `set` or `setKey`. Existing saves and plain shared games still work.
- Derive a live value with `sharedComputed`. HUDs can use `gameStore` to listen by name. Listeners hear the latest value after drawing, including after a load or rollback.
- Draw a stored player as before. The renderer follows its path across writes, and `placeSubject` updates the same store.

<!-- Public API: 44e8621f12efd090b8acc0793b1c718d8d07d6722e6c4c643dc70637add95c40 -->

### A-25e · Sounds without files

- Give a format 1 sound a `voice` instead of a `file` to play a wave or seeded noise with `playSound`. Set the start and end frequencies in hertz and the attack, hold and release in seconds.
- Use `SoundVoice` from `@automataframework/core` and `playVoice` from `@automataframework/core/browser` to play one voice through a Web Audio node.

<!-- Public API: e7ca7599fa351a1c6740d8cf27d3f4b8bed059dc5e65316850282fe46cf8f5aa -->

### A-20 · Authoritative project sync

- Use `@automataframework/rooms/sync` to share a project log in memory or bind it to Durable Object SQLite and R2. Transactions and individual files each have a 1 MB JSON limit.
- Reopen a disconnected client to rebase pending edits. Compaction keeps transaction IDs and returns a full snapshot to older clients.
- Core now exports `assetHashes` and `reconcile` so storage adapters share the same Git import rules.

<!-- Public API: 4c356a8c1ccec5c0b19c8c95018ae25327be3a80f9445d3917872b0a095aaedc -->

### A-19 · Local editing and Git reconciliation

- Use `SyncPort` to submit edits, upload assets and read history. The starters now open a local log during development.
- Open a project with `liveContent` in Node or use `folderSync` from `@automataframework/tools/sync` in a browser. Reopening finishes interrupted saves and preserves outside edits.
- Use `syncHash` to mark an export. Send each unresolved file's older value in `openBaseFiles` so unrelated Git edits can land while the conflict stays open.

<!-- Public API: 9e08547e6de29d7cec6536c8c2ebf5d0cfc7898afa68c39e24668f9faae165d9 -->

### A-18a · Load a file by its lasting name

- Pass a manifest id or its `uid://` name to `assets.load` to share one handle. During development, the game can follow a moved file and tell you how to repair the manifest.

<!-- Public API: f05bb3ec86a80f5ada8b99a0436f8fd8f61c9fc4490db84ee5789a33c61535f4 -->

### A-24a · Looks and atmosphere as files

- Choose a `look3D` file by id. Replace `mood` with an `atmosphere3D` id such as `day` or `vintage-day`. The upgrade chooses the id for the lighting set. If no renderer supports the requested lighting, the first look draws the file.
- Set individual `passes` cells by quality level. An omitted `pixelRatio` keeps the shell cap. Put `bark` on a placement or figure and use `day-outdoors` for the old exterior film.
- Use `GradeSettings` and `GradeControl` from `@automataframework/core/render`. A grade filter overrides the atmosphere one control at a time. Turn the filter off to disable grading.

<!-- Public API: 2957832348e61b28d46867205f12324b5c81606627d3fdd6620d04795c99773e -->

### A-18 · Asset loading and room protocol 2

- Use `context.assets` in a module's `load` hook. Destroying the engine plan releases its assets.
- Load a scene, environment or character as a group. A failed file leaves the current group in place.
- Cross a portal at a confirmed tick. Protocol 2 rooms wait up to a minute for everyone to load. Older clients can still play together.
- Run `automata check --write` to record asset sizes and SHA-256 digests. A unique match repairs a moved file, and the edit can be undone.

<!-- Public API: 1bce645b9cc6971e741972a56698fed48e123e38b187ecab11fa8716fe3b74c9 -->

### A-17d · Garment layers and leak reports

- Set a garment's `layer` in `outfit3D` format 3. Upgrading preserves the previous order. Inline recipes still work.
- Use `findLayerLeaks3D` from `@automataframework/3d/bake` to check a mesh and optional splats on the CPU. Figure authoring, splat bakes and `validate-template` report leaks without rejecting the figure.

<!-- Public API: 526c5a75833347175aa1dbc6047f265f80d742c69091767dc3228d792b59868e -->

### A-24 · Materials, lights and studio shaders

- Describe both looks in a `material3D` file. Set the colour of a sun in kelvin or give any light exact RGB values. Run `automata check --write` to update rounded colour previews.
- Import `shader`, `shaderKind` and `ShaderFile` from `@automataframework/core`. Offer TSL modules in `module3D({ looks, shaders })` and name one in a `shader` file. The checker suggests nearby names for an unknown module. Games still draw through their existing pipelines.
- `Light3D` now describes point, spot, area and sun lights. The existing `light3D` command still takes a direction and ambient light. Use `ExposureArea3D` for Modern metering, `loadMaterialPictures3D` for environment pictures and `simulateCloth3D` for cloth motion.

<!-- Public API: 90aa8b19f44d1ac05180d3b987d1e291d3ca93451c18fce127b5cf777234e677 -->

### A-17b · Prefabs, per-field overrides and environment links

- Share a `prefab3D` file across scenes. Override one field, see which fields still follow the prefab and undo an edit across both files.
- Link a portal to an environment, sector and portal. `automata check` reports a broken destination on the line that names it. Crossing environments is still unavailable.

<!-- Public API: f3b16450b898e8e14581c78549565ccdac096f0aeeed9ea4f7b22bb50a79f23e -->

### A-17c · Base figure templates

- Set `appearance3D.base` to a `baseFigureTemplate3D` id. A template supplies the model, height, source and optional bone map, face landmarks and skin paint. Renaming it updates the recipe.
- Run `automata validate-template <id>` to measure the model, check its rig and fit test clothing and hair. The `validate_template` MCP tool prints the same report once. On success, the command handler returns `{ ok: true, value: null }`.
- The 3D starter copies supplied figures under `public/base-figures/` even when only the template is listed.

<!-- Public API: 5ded5ff83fdd893f7c6b18b136d8aa0d6c16f4b51e646ccb8280e721d888cdd4 -->

### A-17a · Props, sounds and blueprint3D kits

- Describe a model, material slots, a collider and sockets in a `prop3D` file. A `sound` file links a recording to gain, pitch spread, distance, bus and loop settings.
- All 21 kits now use `blueprint3D` format 1. Run `automata check --write` to upgrade listed kits. Existing blueprint objects still compile.

<!-- Public API: 0c92e17c0de1d7ccc6db38801146e55d0ed7b47f2d6d00ed759068f400c0c98a -->

### A-23 · Executable render graph on RenderOwner

- Build a 3D render graph with named scene, compute and screen passes. Inspect each pass’s draw counts and timings or draw a view into a supplied texture. Games still use their existing pipelines.
- Figure textures now respect clamp and repeat settings. Empty figure records keep a valid texture size.

<!-- Public API: 54268c0ca393548214391f40fd4763173595852fc8d936774338ba0974ae4d5d -->

### A-17 · Character kinds and translation checks

- Reuse clothes and hair by listing `outfit3D` and `hair3D` files and naming their ids in `appearance3D`. Inline recipes still work. Store joint transforms in `pose3D` and clip events in `clip3D`. Joint curves stay in the GLB.
- Use a `palette` file in a brief or a pixel-art mark. The checker, asset preparation and offline cleanup read its colours beside the input file.
- `automata check` compares texts and placeholders across all listed languages. For a text marked with `plurals`, it names missing and invalid plural categories.

<!-- Public API: 8d76ea7d66f75f946465d964dc43043b05727bd2cacd32098d595088356302e5 -->

### A-21a — Prepare 2D pipelines during loading

- The 2D stage prepares its sprite pipelines while the loading bar advances. Existing games need no edits.
- Run `automata shot --pipelines` after building to save the pipelines in `public/config/pipelines.json` and list them in `public/automata.json`. Rebuild to include the file. A missing file or old shader name does not prevent play.
- A renderer can register shaders with `add`, prepare a `PipelineManifest` with `warmPipelines` and record the results with `seen`. A shader that fails to build still reports its choice, backend, targets and geometry.

<!-- Public API: c2d409829cb33a1493ae23dcbd124e6cc474a67997899a6778e6131e0b4b2725 -->

### A-22a · Share figure drawing across 3D looks

- Custom shaders now receive each object's own uniform arrays when several objects share a material. This keeps each figure's bone rows separate.
- Vintage and Modern share their splat detail settings and cloth bindings. Existing games keep their current draw path and settings.

<!-- Public API: be34efc01fe458374c0f47c159ca94e77140f54e7d0f86b96f977f93987a52fd -->

### A-16 · Find references and rename content safely

- `automata check --graph` lists references, missing targets and code mentions. Use `automata rename screen menu home` to rename the starter menu and update the flow together. Review any code mentions before passing `--code-reviewed`. Older games can add `"rename": "automata rename"` to their scripts.
- Listed files can move outside their default folders. `automata check --write` repairs moves, hand-edited ids, copies and missing or changed uids. The MCP tools `check_game` and `rename_content` return undo ops for these edits.
- Use `referenceGraph`, `checkProject`, `uidIndex`, `renameOps` and `repairOps` in a browser or in Node. The game and the checker read references from field metadata. Content kinds can supply `moreReferences` and `check`. The loader can call `inspect` after the files pass their schemas.

<!-- Public API: 7753e3667eafb80df5a6cf99d444957613fa83490b7946888a7ced66d0ea3fce -->

### A-22 — Draw 2D games on the shared render owner

- Keep using `module2D()` and the same drawing calls. The stage now uses the canvas’s render owner on WebGPU and WebGL2. It draws consecutive sprites from the same atlas together, preserving the order of sprites, shapes and words.
- For custom shaders, `GeometryKind` now includes `sprite2D`. Choose `blend: 'premultiplied'` for pictures whose colour channels already include opacity. The stage blends in display values.
- A new run keeps the loaded pictures and releases cached labels. The 2D starter includes one graphics library.

<!-- Public API: 2b8ae03a5bdda63f1eb5891d5fe01d06196f08af2dabe28289a8eae06126d485 -->

### A-15 · Edit content with small steps that can be undone, held and replayed

- Run `automata edit --ops '<JSON>'` to change a few fields of a game's files by naming them. The MCP tool is `edit_content`. All ops are made, or none, and the files get the same bytes as an edit by hand and `automata check --write`. With `--hold` the edit waits in `.automata/held/` until `--accept <name>` makes it or `--revert <name>` forgets it. For an older game, add `.automata/` to its `.gitignore`, and `"edit": "automata edit"` to its scripts to use `npm run edit`.
- In code, `applyTransaction(files, transaction, kinds)` makes an edit, `invertTransaction` undoes it, `rebase` puts it on top of the edits of others, and `revertGroup` undoes a whole group. `diffFiles` gives the ops between two sets of files, `commitTransaction` keeps a log, and `projectKinds` gives the kinds to check with. An edit of a value that somebody else changed comes back as a conflict.
- `swapContent` before the first tick of a run now starts that run again from the new content, with the same seed. Anything put in the simulation by hand before that tick is gone. In the shell, a file changed before the first tick also starts the game again, and `reload` systems do not run for it.
- `swapPaused(renderer, simulation, next)` draws new content while a game is paused. The simulation stays as it is and gets the content with its next tick. `stopSimulation(simulation)` goes back to tick 0 of the last run with the content as it is now.
- `recordPlay` gives an `edit(transaction)` beside `push`. A play keeps its edits in `edits`, and `replayPlay` makes them at the same ticks. Plays without edits have the same form and hash as before.

<!-- Public API: 6401b84dbcc674b3902e3c71dc8fb7c9b5c67f81f0ec16771c1ac9651d2ff0bd -->

### A-21 · Add the renderer that 2D and 3D will share

- Nothing in a game changes. No game draws through the new renderer yet, so every picture, save and replay is as it was. There is no edit to make.
- `core`, `2d` and `3d` now depend on `three`, at exactly 0.188.0. If your project uses `three` too, name the same version, because two copies in one page do not know each other's objects. `THIRD_PARTY_NOTICES.md` holds its licence.
- `@automataframework/core/render` is a new entry for code that runs in a browser. `openRenderOwner(canvas)` opens the one renderer of a canvas, on WebGPU, or on WebGL2 where the browser has no WebGPU. It makes pictures, buffers and targets, reads pictures back, and says how many bytes they take. The main entry of `core` still loads nothing of `three`, so a game's tick runs in Node as before.
- Call `shutdown()` on the owner at the end of a run and `destroy()` when the canvas is thrown away. A canvas that was destroyed cannot be opened again, so make a new one.
- Write a shader as a `ShaderSource` in the shader language of `three` (TSL). Get its handle with `owner.programs.program(source, choice, state)`. If a draw fails to build the shader, the renderer logs one error with its name and skips that program in later frames. WebGPU may lose the first affected frame. An explicit `await owner.programs.build(entry)` throws the reason.
- On WebGL2, `three` asks the browser for twelve extensions. The framework itself asks for `WEBGL_lose_context` alone, when an owner is destroyed.

<!-- Public API: a9843448aa971ffcae1021ff99b7ffce4cce4e191747710b53a09a40246770bd -->

### A-14c · Change settings by tag, and help translators

- Replace settings of `automata.json` while a tag holds with `overrides`, such as `{ "touch": { "size": [320, 180] }, "debug": { "start": "play" } }`. `startGame` applies `touch` on a device whose first way of input is touch, and then `debug` on the development server. The tags `web`, `itch`, `ruken`, `wavedash`, `desktop` and `mobile` are checked, and nothing applies them yet. `automata check` now fails on any other tag.
- In code, `applyOverrides(manifest, tags)` gives the manifest with the settings of those tags, and `builtInTags` lists the eight. A tag never changes a play or its hash.
- Set `"direction": { "ar": "rtl" }` for a language that is written from right to left. The page has `dir="rtl"` while that language is on, and no `dir` otherwise. The shell's own screens are not yet laid out for it.
- Tell translators more with `messages/notes.json`, or `messages/<area>/notes.json`. It is a file of the new kind `messageNotes`, where each text may have a `context` and the name of the value that it counts in `plurals`. `automata check` names a mistake in it and a note for a text that no language has, and `automata check --write` saves it in the standard form with its `uid`. A game that used `notes` as the name of a language must rename it.
- `pluralCategories(language)` lists the plural forms that a language needs, the same on every runtime.
- `automata check` names the last line of a file that only lacks its last line end. It named line 1.

<!-- Public API: 249b5d94a85156114c0bda6462324c02e611220a304be9305f4966d52ff085e8 -->

### A-14b · Give every content file one standard form

- Run `automata check --write` once in each game and commit the result. `automata check` now fails on a content file that is not in the standard form, and names the first line that differs. The form is JSON with an indent of two spaces, fields in the order of the schema, the keys of a record sorted, lists in their own order, a list of numbers on one line, and a block of 32 by 32 tiles as 32 lines. A field that equals its default is left out, except inside `overrides`. A field the schema does not know is kept. Line ends that Git changed for Windows are no mistake.
- A baked 3D room remembers the exact bytes of its plan. If `--write` changes a `sectors3D` file, run `automata environment build` again. The baked files keep the same content.
- In code, `writeContent(kind, value)` gives the text of a file, and `canonicalFiles(texts, kinds)` the files of a whole game whose text changes. `canonicalize(kind, value)` gives the value without its defaults, and `contentHash(kind, value)` a hash that the layout of a file never changes. Every command that saves a content file writes this form.
- An object read from a `scene3D` file now always has `position3D`, `rotation3D`, `scale3D`, `visible` and `tags`, and the scene has `prefabs`. `writeScene3D` leaves them out again when they are the defaults. Pass it your own scene kind as the second value if the scene has components.
- `coreKinds.manifest` no longer fills in `orientations` and `fullscreen`, because writing one of them asks for the Home Screen files. `loadGame` still gives both values.
- A kind's `upgrades` keys must be plain whole numbers, so `"01"` is refused. The first-visit language screen is now in the newest format too.

<!-- Public API: b350c2e67932e7c36b613d8e10f83501092b64768b8b0b6f983ab0b8988d4b3f -->

### A-14a · Give every record an id and every file a lasting name

- Run `automata check --write` to save a game's older files in the newest formats. It gives each file a `uid`, its lasting name, in the file and in its row of `automata.json`. Files in `messages/` have none, and files under `public/built/` stay as the bake wrote them. Commit the result. A second run changes nothing, and two machines write the same bytes. Files you leave alone keep loading.
- `automata.json` may use `"format": 2`. `kinds` is then a map such as `{ "level": "content/kinds/level.json" }`. In code, `manifest.kinds` is always that map. Three settings are new: `overrides` replaces settings under a tag, `direction` names the languages written from right to left, and `extensionTargets` says what to do with an extension for one export target. They are checked, and nothing acts on them yet.
- `rules`, `controls`, `screen`, `hud`, `credits`, `brain`, `map`, `paths`, `dialogue`, `sequence`, `shop`, `recipes`, `scene3D`, `figure3D` and `environment3D` files may use `"format": 2`, and `appearance3D` files `"format": 4`. The new format needs an `id` on every record in a list, such as the lines of a talk, the steps of a sequence and the actions of a rule. An id is used once in its list. Format 1 files still load, and each record gets a name made of its place, such as `line-3`.
- Files written in code may leave these ids out if they keep `format: 1`. The types `RuleAction`, `RuleCondition`, `Rule` and `RulesFile` now have the ids. Use `WrittenRule` and `WrittenCondition` for values without them.
- Schemas such as `rulesSchema`, `controlsSchema`, `screenSchema`, `hudSchema`, `mapSchema`, `pathsSchema`, `dialogueSchema` and `sequenceSchema` read only the newest format. To read an older file yourself, use `contentValue(kind, data)` with `coreKinds.rules`, `mapKind`, `pathsKind`, `dialogueKind`, `sequenceKind` and the like. `coreKinds` and some entries of `shellKinds` and `extension.kinds` are now content kinds and no longer Zod schemas.
- Every field of the framework's own kinds now has a label, and every number says its unit. `automata content` prints both. `manifest` and `messages` are kinds like the others, in `coreKinds`.
- For kinds of your own, start a schema with `envelope(kind, format, id)`, give records `recordId`, check them with `uniqueIds`, and write a step with `changeFields`, `changeEach` and `withIds`. `firstUid` and `newUid` make a `uid`, and `upgradeFiles(files, kinds)` upgrades a whole game in memory.

<!-- Public API: b4007b5582272cc87df10ddae8fe07a1cf26b01ac7cb196c4c15dc409c40b77e -->

### A-14 · Describe fields for tools, and read older content formats forward

- Say how a tool should show a field with `field(schema, { label, unit, step, min, max, group, control, actions })`. The note is kept under `x-automata` in the JSON Schema, so your own files in `content/kinds/` can hold it too. Call `field` last, because a later `.optional()` or `.default()` makes a schema without the note.
- Put buttons beside a field with `actions`. A button is data with a `label` and either `tool`, the name of a command, or `set`, a list of values to write. A button with both or neither is a mistake with its file and line.
- Give a kind an `upgrades` step from each older format to the next and an `explain` for its own wording. An older file is read forward in memory and stays as it is on disk. A file with a newer `format` is refused with "Update the Framework to open it."
- Read data with a kind through `readContent(kind, data)`, which returns problems with a path, or `contentValue(kind, data)`, which throws the first one. A game's own kind in `content/kinds/` may now use `default`.
- `cameras3D` files may use `"format": 2`, where `orbit.turnSpeed` is in degrees per second. `physics3D` files may use `"format": 2`, where `layers` lists every layer, `world` included. `appearance3D` files may use `"format": 3`, which has only `resurrect64` for that palette. Files in the older formats keep working. Values in code with no `format` line, such as `cameras3D({ orbit: { turnSpeed: 2 } })`, are still read as format 1.
- `sceneKinds3D`, `effectKinds3D`, `figureKinds3D`, `worldKinds3D`, `appearanceKinds3D`, `physicsKinds3D.physics3D`, `camerasKind3D` and the result of `sceneKind3D()` are now content kinds and no longer Zod schemas. Replace `kind.parse(data)` with `contentValue(kind, data)`, or reach the schema with `kind.schema`. `loadGame` takes both forms.
- An extension's `hudItems` and `tabs` need a literal `type` in each schema, as every built-in one has. Their fields now show in the JSON Schema that `automata content` prints.

<!-- Public API: 3790c2acd90250f1f96c79b265264ed1c333019aa7e4db228d8044fd8c8f8031 -->

### A-06 · Take out the old state store and the old ways to share things

- Remove `state.store` and the `GameStore` type. Write `state.game.coins = 3` where you wrote `state.store.setKey('coins', 3)`, and read `state.game` where you read `state.store.get()`. `@automataframework/core` no longer needs `nanostores`. Old saves still load.
- Remove `registerPart` and the `GamePart` type. Give a game something live to share with `sharedObject(name, { create, save, load, stop })`, and list it in `shared` on the game or its module.
- Remove `startPhysics3D`. Add `physicsModule3D(engine, settings)` to `modules` in `defineGame`, and add the bodies in `start`. Saves keep the same shape. A save with a damaged physics world is still refused, and the run then has no physics until a good save loads.
- Call `recordChanges(host, keep, fold)` where you passed a tick function and then the host. A running simulation still works in the first place, and `fold` is now the third argument. `takeEffects(simulation, key)` also takes the read-only simulation that `onPrepare` gets, so a drawing system can act on an effect.
- Remove `actions` from `defineGame`. Nothing read them. List actions in `config/controls.json`.
- In a new 3D game, `src/look.ts` holds the Style button and `src/main.ts` only starts the game. Each screen keeps its own look, and the HUD names it as `plain`, `vintage` or `modern`. Games you already made keep working.

<!-- Public API: dcd050c6df319bd28db8d5b3c81446e9de3e291de937379c20b1513aaf362863 -->

### A-13a · Read starters from one scene file, and find 2D things by name

- List the things of a 2D place in a content file with `"kind": "scene2D"`, as `objects` with an `id` and a `position2D`. Read the file with `simulation.content(scene2D, 'yard')` and a place in it with `placeOf2D(scene, 'coin')`. An unknown name throws and lists the closest ones.
- Pass `module2D({ scene: 'yard' })` to let `findSubject` and `placeSubject` use the names in that file. `changeObject2D(simulation, 'coin', { position2D })` changes a thing in this run only. The change is saved with the game, and the file stays as it is.
- Import `scene3D`, `placeOf3D(scene, 'coin')` and `changeObject3D(simulation, 'coin', change)` from `@automataframework/3d` for the scene that `module3D({ scene })` names. The plain-data functions of the same names in `@automataframework/3d/scene` stay as they are.
- `Events.contentReloaded` now also fires when a content file is edited while the game runs, with the ids of the changed files. Use `observe(Events.contentReloaded, …)` to put things where the file now says. `module3D({ scene })` draws the edited scene file at once. If you call `runReload` yourself, pass those ids last: `runReload(game, state, ['yard'])`.
- Measure between two places with `distance3D`. Turn a plain JSON Schema into a content kind's `schema` with `schemaFromJson`, and end an error about an unknown name with `closestNames(name, known)`.
- New games keep their things in `content/yard.json` and their state at `game.yard`, and their `.gitignore` lists `.automata/`. Games you already made keep working. Add `.automata/` to their `.gitignore` yourself.

<!-- Public API: bed866161a894b5f5ac98074b0ba46af805d75a5409277cbeffe490acb59030d -->

### A-13 · Run scenes, tweens and timelines, and start again without leaks

- List scenes in `scenes` in `defineGame` as `{ name, start, update, stop }`. Call `startScene(simulation, name, { id, data })`, `pauseScene(simulation, id, paused)` and `stopScene(simulation, id)`. Scenes run side by side in the order they started, and `state.scenes` lists them. A change that a system asks for happens at the end of the tick. An entity made in a scene is removed when it stops. `Events.sceneStarted` and `Events.sceneStopped` now fire. The trait name `runningScene` is taken, so rename a trait of yours that shares it.
- Move a number over time with `startTween(simulation, { target, from, to, ticks, ease, repeat })`, and several by one clock with `startTimeline(simulation, { tracks, markers })`. A target is `{ game: ['door', 'y'] }` or `{ entity, trait, field }`. Stop either with `stopTween(simulation, id)`. `Events.tweenFinished` and `Events.timelineMarker` now fire. Starting a second tween of a number that already moves throws and names the first.
- Start a run again in the same world with `restartSimulation(simulation, start)`. `simulation.shutdown()` ends a run and keeps the world, and `simulation.destroy()` gives the world back. Both may be called twice. Any other use after `destroy()` throws and names the simulation. If several shared things fail to stop, you get one `AggregateError`. The parts of a game now stop newest first.
- Call `renderer.shutdown()` between runs to forget what the last one showed. Give a `rendererShared` thing a `shutdown(value)` function if it keeps something of a run. Simulations and renderers have `[Symbol.dispose]`, so `using` works in tests and Node scripts. Browser code should use `try` and `finally`, because older versions of Safari cannot read `using`.
- A development build warns when 12 worlds are open, and at 16 the next one throws. Both name who holds each world. Name a host of your own with `createSimulationHost('minimap')`. The world that `createSaves` reads previews into now goes when the host you pass is destroyed.

<!-- Public API: c9de1ac9cf52a4cbafe6f05922906721c1b6d77f7c31261d1343cee11be8ceaf -->

### A-12 · Hear events, find things by name and require traits

- Use `observe(Events.hit, (simulation, payload, target) => {})` in `observers` on the game or a module, and `simulation.trigger(Events.hit, impact)` to fire it. `Events` gains `entityAdded`, `entityRemoved`, `sceneStarted`, `sceneStopped`, `tweenFinished`, `timelineMarker`, `outcomeSet`, `jump`, `land`, `step`, `dash`, `hit`, `parry`, `hurt`, `defeat` and `pickup`. Make your own with `event<Impact>('door-slam')`. Observers run inside `trigger`. The game's run first, then each module's in order. A load or a rollback does not repeat them. The names of the built-in events are taken, so rename an event of yours that shares one.
- To fire rules from events, call `rules.registerTrigger(slam)` with the event for each of your own and add `...rules.observers((simulation) => simulation.game.memory)` to `observers`. Rules may name a built-in event without registering it. An outside extension lists the triggers its content files fire in `check.triggers(file)`.
- Find a thing by name with `findSubject(simulation, 'yard.guard')` and move it with `placeSubject(simulation, name, place)`. Give an entity the trait `subjectName({ name: 'guard' })` to find it as `guard`. The word `player` means the one shared thing with a `player` object, or else the entity called `player`. Otherwise set `player: 'yard.hero'` or `player: (simulation, player) => entity` in `defineGame`. A module adds names of its own with `engine.subjects(finder)`. `module3D({ scene })` finds the things of its scene file.
- Declare what a trait needs with `trait('health', { points: 3 }, { requires: [position2D] })`. A new entity gets each missing one, and a load keeps the entity exactly as saved. List every trait and relation in `traits`, or the tick that first uses it throws. `position2D`, `subjectName`, `inScene` and, with `module3D`, `attachTo3D` are listed for you. Rename a trait of yours that shares one of these names.
- `automata check` now reports a rule trigger that nothing fires, a `player` path that leads nowhere, and a trait that starts to require another without a `world` step in `versions`. Run `automata check --fix` once to write `required-traits.json` if your traits use `requires`, and commit that file. Code outside the shell can read what a game registers with `planFor(game)`.
- The `save` function of a shared thing may return `undefined` to keep nothing.

<!-- Public API: 1f8ddce30e941e2ead22b6a302a2087b5d6f99150bb409367e1260202009b99b -->

### A-11 · Give every simulation its own state

- Remove `context`, `createContext`, `partOf`, `provide`, `release`, `reset` and the `Context` type. Create a host with `createSimulationHost()` and pass it to the calls below. Read the host of a running game with `hostOf(state)` and of a renderer with `rendererHost(renderer)`. Call `host.destroy()` when you finish, because at most 16 worlds can be open at once.
- List every trait a game uses in `traits` on the game or its module. Saving or hashing a world that holds an unlisted trait now throws and names the trait. Two games on one page can use the same trait name.
- Replace `addUpgrade(kind, from, step)` with `upgrades: { [from]: step }` in the content kind's definition. Replace `addVersionStep(gameId, part, from, step)` with `versions: [{ part, from, step }]` on the game definition.
- Pass a host last to `newState`, `recordPlay`, `replayPlay`, `seekRound`, `restoreState` and `createSaves`, or as `host` in the options of `openRenderer`, to share one game's state. Each makes its own host if you leave it out. To load a save into the running game, call `saves.read(slot, host)`. Without a host the read leaves the game as it is. `loadEpisode`, `episodeLoaded`, `replaceContent`, `takeReloaded`, `contentSet`, `setMotion`, `takeListener2D`, `takeListener3D`, `firedRules`, `clearFiredRules`, `timeSystems` and `withRunCommands` now require it.
- Pass the host first to `content(host, kind, id)` and `registerPart(host, part)`. Inside a system, call `simulation.content(kind, id)`. Pass the simulation to `playersJoined`, `playersLeft` and `timed`. Pass the renderer to `listenFrom2D(renderer, position2D, width)` and a renderer or host to `motionLevel`.
- Pass the simulation or host first to every 3D physics call that reads or changes the world, such as `addBody3D`, `bodyPosition3D`, `worldQuery3D`, `touches3D` and the floating capsule functions. Do the same for `openBuiltWorld3D` and `setPortal3D`. `startPhysics3D` takes a host first and `appearAt3D` takes the simulation first.
- Pass the renderer or host first to `registerFigure3D`, `updateFigure3D`, `releaseFigure3D`, `addModel3D` and `addImpostor3D`. Pass the world first to `playClip3D(world, entity, clip)` and the host last to `giveFigures3D(figures, host)`.
- If you open a renderer without the shell, pass `now` in its options to time frames. In browser setup code, read files with `readAsset(path)` from `@automataframework/shell` and pass the reader to your loaders.

<!-- Public API: 76e44001c57485a5082cd52c6f77e7f38445bf2b32de1d2b743634213e89d91c -->

### A-10a · Smooth motion between ticks

- The shell blends moving things on fast screens. Pass a point or entity to 2D draws and keep a stable placement or owner for 3D draws. Give each copy of a figure its own entity or a distinct `owner`. For a jump such as a portal, call `simulation.trigger(Events.teleported, undefined)` to draw the new places immediately.
- Custom hosts can pass `mode` to `startLoop` and report a waiting or frozen tick from `step`. Call `renderer.beforeTick(simulation)` before stepping and pass the draw callback's share to `drawFrame`. Omit it for a capture of the newest tick.
- In `onPrepare`, use `renderer.previous(source, copy, identity, sampling)` to read the previous transform. Use a stable copy function. The default `'live'` reads the source before each tick. Pass `'frame'` for values created during drawing so catch-up ticks discard stale transforms. `renderer.development` enables diagnostics for ambiguous figure draws.

<!-- Public API: 485393faa9c07fb114b9b9a039568eaabd2df1a42c7e645d7f9dc2f4ba93f48c -->

### A-10 · Start 3D games with a renderer module

- Replace `openStage3D`, `run3D` and `startGame(game, { stage })` with `modules: [module3D({ looks: [plainLook3D()] })]` on the game definition and `startGame(game)`. Remove the gallery's `studioShell`, `bothLooks` and their manifest extension entries. The module registers the 3D content kinds. To override asset loading, pass `startGame(game, { read })` with an async path-to-Blob reader.
- Call `plainLook3D()`, `vintageLook3D()` or `modernLook3D()` and list the results in `looks`. The latter two come from `/3d/vintage` and `/3d/modern`. Use a scene ID for `scene` and a preset name or content ID for `look`. Move preset overrides into the manifest's `look3D` or call `renderer.shared(render3D).setLook(changes)`.
- Remove `FramePipeline3D`, `framePipeline3D`, `pipelineSwitch3D`, `vintageCorePipeline3D` and `modernPhase1aPipeline3D`. The factories return opaque `LookDefinition3D` values. Replace frame wrappers with `beforeDraw3D(draws, renderer)` and use `FigureDraw3D.setColours` to recolour regions. Submit moving shadows with `drawContactPool3D(renderer, pool)` each frame. Use the factory's `ready` callback for live look controls. Pass `inspection3D().look` directly in `looks` and await `vintageInspection3D`.
- Move `Stage3D.draw` and game draw callbacks to `onPrepare(simulation, renderer)` or `onDraw(renderer)`. Pass `renderer` first to `clear3D`, `camera3D`, `light3D`, `beautify3D`, `drawBox3D`, `drawPlane3D`, `drawCapsule3D`, `drawModel3D`, `drawScene3D`, `drawLandingMark3D`, `drawPuff3D`, `drawFigure3D`, `listenFromShot3D` and core's `listenFrom3D`. To check the same listener, pass the renderer to `hasListener3D`. For figures, pass an entity or pose, change `color: 0xffeedd` to `colour: '#ffeedd'` and use an object for `tag`.
- For low-level renderers, import `openBackend3D`, `meshSurface3D`, `splatSurface3D`, `resources3D`, `uniformPool3D`, `boneRowsGLSL`, `boneRowsWGSL`, `boneRowPool3D` and `BoneRowPool3D` from `@automataframework/3d/gpu` inside renderer setup. Game definitions can now load in plain Node.

<!-- Public API: 721c38f96faaf22982127b237fd144309be3e9ef1fbdb7b00a65604de4a20773 -->

### A-09 · 3D lighting imports

- Remove `@automataframework/vintage-3d` and `@automataframework/modern-3d` from your dependencies.
  Install `@automataframework/3d` and change the two import paths to
  `@automataframework/3d/vintage` and `@automataframework/3d/modern`, respectively.
  Keep the same exported names. Import only the looks your game uses.

<!-- Public API: 121d469f793717c0b823e2ff5c2eac50bbd05fd0b6cf926943cb27f96991f767 -->

### A-08 · Breaking changes to 2D games and stage quality

- Replace `openStage2D` and the bare 2D `run` loop with `defineGame({ modules: [module2D()] })`.
  Import `defineGame` from `@automataframework/core` and `module2D` from `@automataframework/2d`.
  Start the game with `startGame(game)` from `@automataframework/shell`. Pass `pixelArt` or
  `canvas` to `module2D` if needed. Read the stage with `renderer.shared(stage2D)`.
  If you call `openRenderer` directly and the manifest lists images, supply `options.read`.
- Move drawing into `systems.onPrepare` callbacks that receive `(simulation, renderer)`.
  Pass the renderer first, as in `drawRect2D(renderer, x, y, width, height, color)` and
  `view2D(renderer)`. You can pass an entity or a point in place of the two coordinates.
  The module draws entities automatically. Remove manual registrations of `drawSet2D`.
- Replace `stage.quality(2)` with `stage.looks?.setQuality('medium')`. Custom stages expose
  supported names through `stage.looks.qualities()`. The names are `low`, `medium`, `high`
  and `ultra`. Saved levels 1, 2 and 3 still load as low, medium and high.
- Call `orderProblemDetails(game)` to check system order across the game and its modules.
  It returns problems by schedule. The two-argument form still checks a single group.

<!-- Public API: 8b256d8852c55f2e53ab6a458de1ee1dbb73335ab2cd3f1706c59a4f2d6b3056 -->

### Palette selection

- Replace `toPalette(picture)` with `toPalette(picture, palette)`. Pass a list of hex colours
  or import the `resurrect64` preset from `@automataframework/art`.
