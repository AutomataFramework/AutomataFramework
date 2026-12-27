# A-33b final names

Gate A item 11 covers these retained data names. The three public package folders and their package names now use `base-figures`, `characters` and `world-builder`. Public subpaths stay the same.

## Data names

The package search reads the following file and line exceptions. Each line has to match its recorded bytes, including spaces. The third licence is the documentation copy of the same content. The last entry is a historical Playwright title, not a package import.

| File | Line | SHA-256 of line without newline | Reason |
| --- | --- | --- | --- |
| `packages/base-figures/templates/automata-boy.json` | 42 | `7a5592946a53f86a1fc596ae1cb894ac9551ebf1cdcf94814b1447a4ae0b7981` | Original model licence in the template |
| `packages/base-figures/templates/automata-girl.json` | 42 | `7a5592946a53f86a1fc596ae1cb894ac9551ebf1cdcf94814b1447a4ae0b7981` | Original model licence in the template |
| `docs/examples/baseFigureTemplate3D.json` | 42 | `7a5592946a53f86a1fc596ae1cb894ac9551ebf1cdcf94814b1447a4ae0b7981` | Canonical example of the licensed template |
| `packages/base-figures/SOURCE.md` | 7 | `667cbdc9105a5136aecf06fc580c9fe9ab7025aebf98160f56a02429949580f8` | Original licence confirmation from 2026-12-20 |
| `tests/characterization/journeys.snap` | 245 | `bb6c1507e736badb1c08ade5728a8434665c7467d12354b1ec26ba43f6c966a2` | A-01 journey identity before the folder move |

### Content, state and bake keys

These spellings remain data even where an exported symbol gets a shorter name. The groups include paired names used by the same files. No content migration runs.

| Use | Retained spellings |
| --- | --- |
| Kinds, resources and manifest entries | `animation3D`, `appearance3D`, `atmosphere3D`, `baseFigureTemplate3D`, `blueprint3D`, `cameras3D`, `clip3D`, `effects3D`, `environment3D`, `figure3D`, `hair3D`, `look3D`, `material3D`, `model3D`, `outfit3D`, `path3D`, `physics3D`, `pose3D`, `prefab3D`, `prop3D`, `scene3D`, `sectors3D` |
| Scene components, references and links | `aimTarget3D`, `area3D`, `body3D`, `camera3D`, `cameraRig3D`, `interact3D`, `lamp3D`, `light3D`, `lightArea3D`, `navigation3D`, `navigationLink3D`, `navigationObstacle3D`, `region3D`, `sprite3D`, `start3D` |
| Traits, actions, shared state and renderer keys | `attachTo3D`, `cast3D`, `change3D`, `clipMarker3D`, `clips3D`, `commands3D`, `editor3D`, `heldSocket3D`, `listener3D`, `motion3D`, `movement3D`, `render3D`, `rig3D`, `sceneChanges3D`, `sound3D` |
| Vector fields, transforms, motion and bake inputs | `aim3D`, `axis3D`, `centre3D`, `direction3D`, `facing3D`, `forward3D`, `from3D`, `gravity3D`, `grip3D`, `high3D`, `joint3D`, `lookAt3D`, `low3D`, `max3D`, `min3D`, `normal3D`, `object3D`, `orientation3D`, `origin3D`, `pivot3D`, `plant3D`, `point3D`, `points3D`, `position3D`, `positions3D`, `previous3D`, `probePivot3D`, `root3D`, `rotation3D`, `scale3D`, `size3D`, `slopeNormal3D`, `sunDirection3D`, `target3D`, `to3D`, `travel3D`, `up3D`, `vector3D`, `velocity3D` |
| Bake provenance | `lightHash3D` |

## Exports

The table lists each distinct original spelling once across all 70 public entries. Of 624 names, 515 change and 109 stay. There are 93 pairs, 15 other export collisions and one TypeScript DOM global. The pre-existing `core` export `event` and `shell` export `Screen` also have DOM homonyms. Neither was a rename candidate.

Reproduce the table from the A-33a inventory with the frozen install.

```sh
git show ff7bad4b2b65553a6d623a7b7d4ac86f0aa9ec4c:tests/characterization/api.snap | node scripts/final-names.ts
```

| Original | Final | Reason for keeping the suffix |
| --- | --- | --- |
| `ActorScript3D` | `ActorScript` |  |
| `AimTarget3D` | `AimTarget` |  |
| `AnimationFile3D` | `AnimationFile3D` | Paired with `AnimationFile2D` |
| `Appearance3D` | `Appearance` |  |
| `AppearanceFile3D` | `AppearanceFile` |  |
| `Area3D` | `Area` |  |
| `Atmosphere3D` | `Atmosphere` |  |
| `AuthorRecord3D` | `AuthorRecord` |  |
| `AuthoredFigure3D` | `AuthoredFigure` |  |
| `BakeOptions3D` | `BakeOptions` |  |
| `Base3D` | `Base` |  |
| `BaseFigureTemplate3D` | `BaseFigureTemplate` |  |
| `Batch3D` | `Batch` |  |
| `BlendSpace3D` | `BlendSpace` |  |
| `Blueprint3D` | `Blueprint` |  |
| `BlueprintFile3D` | `BlueprintFile` |  |
| `BlueprintNode3D` | `BlueprintNode` |  |
| `BodyDescription3D` | `BodyDescription3D` | Paired with `BodyDescription2D` |
| `BoneMap3D` | `BoneMap` |  |
| `BoneNames3D` | `BoneNames` |  |
| `BoneRows3D` | `BoneRows` |  |
| `BoneSocket3D` | `BoneSocket` |  |
| `BoundingBox3D` | `BoundingBox` |  |
| `BuiltMesh3D` | `BuiltMesh` |  |
| `BuiltScene3D` | `BuiltScene` |  |
| `BuiltWorld3D` | `BuiltWorld` |  |
| `CameraDirector3D` | `CameraDirector3D` | Paired with `CameraDirector2D` |
| `CameraMatrices3D` | `CameraMatrices` |  |
| `CameraMode3D` | `CameraMode` |  |
| `CameraPose3D` | `CameraPose` |  |
| `CameraPreset3D` | `CameraPreset` |  |
| `CameraRail3D` | `CameraRail` |  |
| `CameraRequest3D` | `CameraRequest3D` | Paired with `CameraRequest2D` |
| `CameraRig3D` | `CameraRig` |  |
| `CameraSettings3D` | `CameraSettings` |  |
| `CameraShot3D` | `CameraShot` |  |
| `CameraStart3D` | `CameraStart` |  |
| `CameraTarget3D` | `CameraTarget` |  |
| `CameraView3D` | `CameraView` |  |
| `CharacterController3D` | `CharacterController3D` | Paired with `CharacterController2D` |
| `CharacterInput3D` | `CharacterInput3D` | Paired with `CharacterInput2D` |
| `Clip3D` | `Clip3D` | Paired with `Clip2D` |
| `ClipFile3D` | `ClipFile` |  |
| `ClipLayer3D` | `ClipLayer` |  |
| `ClipTrack3D` | `ClipTrack` |  |
| `ClothBinding3D` | `ClothBinding` |  |
| `Colour3D` | `Colour` |  |
| `CompiledSectors3D` | `CompiledSectors` |  |
| `ContactPool3D` | `ContactPool` |  |
| `CraftedPiece3D` | `CraftedPiece` |  |
| `DrawLight3D` | `DrawLight` |  |
| `DrawList3D` | `DrawList` |  |
| `EffectFile3D` | `EffectFile` |  |
| `EffectSettings3D` | `EffectSettings` |  |
| `Effector3D` | `Effector3D` | Paired with `Effector2D` |
| `EffectorShape3D` | `EffectorShape3D` | Paired with `EffectorShape2D` |
| `Environment3D` | `Environment` |  |
| `ExposureArea3D` | `ExposureArea` |  |
| `FaceIntent3D` | `FaceIntent` |  |
| `FaceLandmarks3D` | `FaceLandmarks` |  |
| `FadedFrame3D` | `FadedFrame` |  |
| `Figure3D` | `Figure` |  |
| `FigureBatch3D` | `FigureBatch` |  |
| `FigureCloth3D` | `FigureCloth` |  |
| `FigureCloud3D` | `FigureCloud` |  |
| `FigureDraw3D` | `FigureDraw` |  |
| `FigureFile3D` | `FigureFile` |  |
| `FigureMesh3D` | `FigureMesh` |  |
| `FigureOptions3D` | `FigureOptions` |  |
| `FigurePart3D` | `FigurePart` |  |
| `FigurePlacement3D` | `FigurePlacement` |  |
| `FigurePoints3D` | `FigurePoints` |  |
| `FigurePose3D` | `FigurePose` |  |
| `FigureUpdate3D` | `FigureUpdate` |  |
| `Figures3D` | `Figures` |  |
| `Film3D` | `Film` |  |
| `Finger3D` | `Finger` |  |
| `FloatingCapsule3D` | `FloatingCapsule3D` | Paired with `FloatingCapsule2D` |
| `FloatingSettings3D` | `FloatingSettings3D` | Paired with `FloatingSettings2D` |
| `FrameDraws3D` | `FrameDraws` |  |
| `FrameHooks3D` | `FrameHooks` |  |
| `FrameTargets3D` | `FrameTargets` |  |
| `FrameView3D` | `FrameView3D` | Export `FrameView` in @automataframework/core |
| `Geometry3D` | `Geometry` |  |
| `GeometryDescription3D` | `GeometryDescription` |  |
| `Gizmos3D` | `Gizmos` |  |
| `GradeOptions3D` | `GradeOptions3D` | Export `GradeOptions` in @automataframework/core |
| `GroundQuery3D` | `GroundQuery` |  |
| `HandIntent3D` | `HandIntent` |  |
| `HeightFog3D` | `HeightFog` |  |
| `HumanBone3D` | `HumanBone` |  |
| `Inspection3D` | `Inspection` |  |
| `InstanceUniforms3D` | `InstanceUniforms` |  |
| `Interact3D` | `Interact3D` | Paired with `Interact2D` |
| `LandingFeel3D` | `LandingFeel` |  |
| `LayerLeak3D` | `LayerLeak` |  |
| `Lifetime3D` | `Lifetime` |  |
| `Light3D` | `Light` |  |
| `LightArea3D` | `LightArea` |  |
| `LightField3D` | `LightField` |  |
| `LightInput3D` | `LightInput` |  |
| `LightOptions3D` | `LightOptions` |  |
| `Lighting3D` | `Lighting` |  |
| `LinearColour3D` | `LinearColour` |  |
| `Listener3D` | `Listener3D` | Paired with `Listener2D` |
| `LivePair3D` | `LivePair` |  |
| `LocalPose3D` | `LocalPose` |  |
| `LookChanges3D` | `LookChanges` |  |
| `LookDefinition3D` | `LookDefinition` |  |
| `LookInput3D` | `LookInput` |  |
| `LookPreset3D` | `LookPreset` |  |
| `LookSettings3D` | `LookSettings` |  |
| `LoweredPass3D` | `LoweredPass` |  |
| `Material3D` | `Material` |  |
| `MaterialBinding3D` | `MaterialBinding` |  |
| `Mesh3D` | `Mesh` |  |
| `Model3D` | `Model` |  |
| `ModernControls3D` | `ModernControls` |  |
| `ModernLookOptions3D` | `ModernLookOptions` |  |
| `ModernSettings3D` | `ModernSettings` |  |
| `ModernTier3D` | `ModernTier` |  |
| `ModifierTarget3D` | `ModifierTarget` |  |
| `ModuleOptions3D` | `ModuleOptions3D` | Paired with `ModuleOptions2D` |
| `MotionAction3D` | `MotionAction` |  |
| `MotionFeet3D` | `MotionFeet` |  |
| `MotionIntent3D` | `MotionIntent` |  |
| `MouthShape3D` | `MouthShape` |  |
| `MovementSettings3D` | `MovementSettings3D` | Paired with `MovementSettings2D` |
| `NavigationMeshFile3D` | `NavigationMeshFile` |  |
| `NextPlace3D` | `NextPlace` |  |
| `NodeContext3D` | `NodeContext` |  |
| `NodeTrace3D` | `NodeTrace` |  |
| `Occlusion3D` | `Occlusion` |  |
| `Opening3D` | `Opening` |  |
| `OrbitCamera3D` | `OrbitCamera` |  |
| `OrbitSettings3D` | `OrbitSettings` |  |
| `Palette3D` | `Palette3D` | Export `Palette` in @automataframework/core |
| `PassSettings3D` | `PassSettings` |  |
| `PathFile3D` | `PathFile3D` | Paired with `PathFile2D` |
| `PathMap3D` | `PathMap3D` | Export `PathMap` in @automataframework/extensions/paths |
| `PhysicalMaterial3D` | `PhysicalMaterial` |  |
| `PhysicsEngine3D` | `PhysicsEngine3D` | Paired with `PhysicsEngine2D` |
| `PhysicsSettings3D` | `PhysicsSettings3D` | Paired with `PhysicsSettings2D` |
| `PhysicsTouch3D` | `PhysicsTouch3D` | Paired with `PhysicsTouch2D` |
| `Placement3D` | `Placement` |  |
| `PointLight3D` | `PointLight` |  |
| `PoseFile3D` | `PoseFile` |  |
| `PoseIntent3D` | `PoseIntent` |  |
| `PoseLayer3D` | `PoseLayer` |  |
| `PoseSolverSettings3D` | `PoseSolverSettings` |  |
| `PoseSolverState3D` | `PoseSolverState` |  |
| `Prefab3D` | `Prefab` |  |
| `PreparedFigure3D` | `PreparedFigure` |  |
| `Primitive3D` | `Primitive` |  |
| `Projected3D` | `Projected` |  |
| `PropFile3D` | `PropFile` |  |
| `QualityTier3D` | `QualityTier` |  |
| `Quaternion3D` | `Quaternion` |  |
| `RawClip3D` | `RawClip` |  |
| `Ray3D` | `Ray` |  |
| `RayCollision3D` | `RayCollision` |  |
| `Render3D` | `Render` |  |
| `RenderGraph3D` | `RenderGraph` |  |
| `RenderLook3D` | `RenderLook` |  |
| `RenderNode3D` | `RenderNode` |  |
| `ResolvedScene3D` | `ResolvedScene` |  |
| `RetroLight3D` | `RetroLight` |  |
| `RetroMaterial3D` | `RetroMaterial` |  |
| `Rig3D` | `Rig` |  |
| `RigJoint3D` | `RigJoint` |  |
| `RigNames3D` | `RigNames` |  |
| `SavedPhysics3D` | `SavedPhysics3D` | Paired with `SavedPhysics2D` |
| `Scene3D` | `Scene3D` | Paired with `Scene2D` |
| `SceneChange3D` | `SceneChange3D` | Paired with `SceneChange2D` |
| `SceneLighting3D` | `SceneLighting` |  |
| `SceneObject3D` | `SceneObject` |  |
| `ScenePass3D` | `ScenePass` |  |
| `SceneState3D` | `SceneState3D` | Export `SceneState` in @automataframework/core |
| `SecondaryNode3D` | `SecondaryNode` |  |
| `Sector3D` | `Sector` |  |
| `SectorsPlan3D` | `SectorsPlan` |  |
| `ShapeDescription3D` | `ShapeDescription3D` | Paired with `ShapeDescription2D` |
| `Shot3D` | `Shot` |  |
| `ShoulderCamera3D` | `ShoulderCamera` |  |
| `Sides3D` | `Sides` |  |
| `SkeletonModifier3D` | `SkeletonModifier` |  |
| `Skin3D` | `Skin` |  |
| `SkinModel3D` | `SkinModel` |  |
| `SkinPaintProfile3D` | `SkinPaintProfile` |  |
| `SpeechCue3D` | `SpeechCue` |  |
| `Splats3D` | `Splats` |  |
| `SpringArm3D` | `SpringArm` |  |
| `Sprite3D` | `Sprite` |  |
| `Stage3D` | `Stage3D` | Paired with `Stage2D` |
| `StencilState3D` | `StencilState` |  |
| `Sun3D` | `Sun` |  |
| `Surface3D` | `Surface` |  |
| `Targets3D` | `Targets` |  |
| `Texture3D` | `Texture` |  |
| `TextureSource3D` | `TextureSource` |  |
| `TriangleMesh3D` | `TriangleMesh` |  |
| `Troupe3D` | `Troupe` |  |
| `Vector3D` | `Vector3D` | Paired with `Vector2D` |
| `VintageControls3D` | `VintageControls` |  |
| `VintageSettings3D` | `VintageSettings` |  |
| `Walker3D` | `Walker3D` | Export `Walker` in @automataframework/extensions/sequences |
| `WallFades3D` | `WallFades` |  |
| `Water3D` | `Water` |  |
| `WorldAsk3D` | `WorldAsk3D` | Paired with `WorldAsk2D` |
| `WorldHit3D` | `WorldHit3D` | Paired with `WorldHit2D` |
| `WorldPlay3D` | `WorldPlay` |  |
| `WorldQuery3D` | `WorldQuery3D` | Paired with `WorldQuery2D` |
| `add3D` | `add3D` | Paired with `add2D` |
| `addBody3D` | `addBody3D` | Paired with `addBody2D` |
| `addEffectorEffect3D` | `addEffectorEffect3D` | Paired with `addEffectorEffect2D` |
| `addFloatingCapsule3D` | `addFloatingCapsule3D` | Paired with `addFloatingCapsule2D` |
| `addImpostor3D` | `addImpostor` |  |
| `addModel3D` | `addModel` |  |
| `addSceneBodies3D` | `addSceneBodies3D` | Paired with `addSceneBodies2D` |
| `advanceMotion3D` | `advanceMotion` |  |
| `aimTargets3D` | `aimTargets` |  |
| `angleBetween3D` | `angleBetween` |  |
| `animation3D` | `animation3D` | Paired with `animation2D` |
| `appearAt3D` | `appearAt` |  |
| `appearance3D` | `appearance` |  |
| `appearanceKinds3D` | `appearanceKinds` |  |
| `appearanceKindsFor3D` | `appearanceKindsFor` |  |
| `appearanceSchema3D` | `appearanceSchema` |  |
| `areaAt3D` | `areaAt` |  |
| `atmosphere3D` | `atmosphere` |  |
| `atmospherePresets3D` | `atmospherePresets` |  |
| `attachTo3D` | `attachTo` |  |
| `auditAnatomy3D` | `auditAnatomy` |  |
| `authorFigure3D` | `authorFigure` |  |
| `authorRecord3D` | `authorRecord` |  |
| `automataBase3D` | `automataBase` |  |
| `bakeDigest3D` | `bakeDigest` |  |
| `bakeLight3D` | `bakeLight` |  |
| `bakeModel3D` | `bakeModel` |  |
| `bakeProblems3D` | `bakeProblems` |  |
| `baseFigureTemplate3D` | `baseFigureTemplate` |  |
| `basin3D` | `basin` |  |
| `beautify3D` | `beautify` |  |
| `bindClip3D` | `bindClip` |  |
| `bindCloth3D` | `bindCloth` |  |
| `blendAtmosphere3D` | `blendAtmosphere` |  |
| `blendWeights3D` | `blendWeights` |  |
| `blueprint3D` | `blueprint` |  |
| `blueprintSchema3D` | `blueprintSchema` |  |
| `bodyPosition3D` | `bodyPosition3D` | Paired with `bodyPosition2D` |
| `bodyRotation3D` | `bodyRotation3D` | Paired with `bodyRotation2D` |
| `bodySchema3D` | `bodySchema3D` | Paired with `bodySchema2D` |
| `bodyVelocity3D` | `bodyVelocity3D` | Paired with `bodyVelocity2D` |
| `boneNames3D` | `boneNames` |  |
| `boneRows3D` | `boneRows` |  |
| `bounds3D` | `bounds` |  |
| `boxEdges3D` | `boxEdges` |  |
| `boxesTouch3D` | `boxesTouch` |  |
| `buildAtlas3D` | `buildAtlas` |  |
| `buildColliders3D` | `buildColliders` |  |
| `buildEnvironment3D` | `buildEnvironment` |  |
| `buildHair3D` | `buildHair` |  |
| `buildOutfit3D` | `buildOutfit` |  |
| `buildSurfaces3D` | `buildSurfaces` |  |
| `buildWorld3D` | `buildWorld` |  |
| `builtScene3D` | `builtScene` |  |
| `calibrationBox3D` | `calibrationBox` |  |
| `calibrationRows3D` | `calibrationRows` |  |
| `calibrationSphere3D` | `calibrationSphere` |  |
| `camera3D` | `camera` |  |
| `cameraCheck3D` | `cameraCheck` |  |
| `cameraCommand3D` | `cameraCommand` |  |
| `cameraComponents3D` | `cameraComponents` |  |
| `cameraFades3D` | `cameraFades` |  |
| `cameraMatrices3D` | `cameraMatrices` |  |
| `cameraPresets3D` | `cameraPresets` |  |
| `cameraRay3D` | `cameraRay` |  |
| `cameraRig3D` | `cameraRig3D` | Paired with `cameraRig2D` |
| `cameraStepParams3D` | `cameraStepParams` |  |
| `cameraSweep3D` | `cameraSweep` |  |
| `cameras3D` | `cameras3D` | Paired with `cameras2D` |
| `camerasKind3D` | `camerasKind` |  |
| `capsuleFeet3D` | `capsuleFeet` |  |
| `capsuleRotation3D` | `capsuleRotation` |  |
| `cell3D` | `cell` |  |
| `changeObject3D` | `changeObject3D` | Paired with `changeObject2D` |
| `checkAssets3D` | `checkAssets` |  |
| `checkAuthored3D` | `checkAuthored` |  |
| `checkBuiltEnvironment3D` | `checkBuiltEnvironment` |  |
| `checkModels3D` | `checkModels` |  |
| `checkSectors3D` | `checkSectors` |  |
| `checkTemplates3D` | `checkTemplates` |  |
| `clear3D` | `clear3D` | Paired with `clear2D` |
| `clipLayer3D` | `clipLayer` |  |
| `clipMarker3D` | `clipMarker3D` | Paired with `clipMarker2D` |
| `clips3D` | `clips` |  |
| `clothDraw3D` | `clothDraw` |  |
| `coarseBakeProfile3D` | `coarseBakeProfile` |  |
| `commands3D` | `commands` |  |
| `compassTurned3D` | `compassTurned` |  |
| `compileBlueprint3D` | `compileBlueprint` |  |
| `compileEnvironment3D` | `compileEnvironment` |  |
| `compileSectors3D` | `compileSectors` |  |
| `compose3D` | `compose` |  |
| `contactPool3D` | `contactPool` |  |
| `contactTick3D` | `contactTick` |  |
| `controlLimits3D` | `controlLimits` |  |
| `controls3D` | `controls` |  |
| `convertPicture3D` | `convertPicture` |  |
| `corridorLightmap3D` | `corridorLightmap` |  |
| `craftPiece3D` | `craftPiece` |  |
| `createLandingFeel3D` | `createLandingFeel` |  |
| `createMeshBox3D` | `createMeshBox` |  |
| `createMeshCapsule3D` | `createMeshCapsule` |  |
| `createMeshCylinder3D` | `createMeshCylinder` |  |
| `createMeshHeightmap3D` | `createMeshHeightmap` |  |
| `createMeshPlane3D` | `createMeshPlane` |  |
| `createMeshSphere3D` | `createMeshSphere` |  |
| `createOrbitCamera3D` | `createOrbitCamera` |  |
| `createPathMap3D` | `createPathMap3D` | Export `createPathMap` in @automataframework/extensions/paths |
| `createPoseSolver3D` | `createPoseSolver` |  |
| `createShoulderCamera3D` | `createShoulderCamera` |  |
| `createWalker3D` | `createWalker` |  |
| `createWorldPlay3D` | `createWorldPlay` |  |
| `cross3D` | `cross` |  |
| `crossPortal3D` | `crossPortal` |  |
| `cutsceneCheck3D` | `cutsceneCheck` |  |
| `decalSpans3D` | `decalSpans` |  |
| `defaultAppearance3D` | `defaultAppearance` |  |
| `defaultTemplate3D` | `defaultTemplate` |  |
| `derived3D` | `derived` |  |
| `detach3D` | `detach` |  |
| `detailAssets3D` | `detailAssets` |  |
| `dispose3D` | `dispose` |  |
| `distance3D` | `distance3D` | Paired with `distance2D` |
| `dot3D` | `dot` |  |
| `drapeGarment3D` | `drapeGarment` |  |
| `drawBox3D` | `drawBox` |  |
| `drawCapsule3D` | `drawCapsule` |  |
| `drawContactPool3D` | `drawContactPool` |  |
| `drawFigure3D` | `drawFigure` |  |
| `drawGizmoBox3D` | `drawGizmoBox3D` | Paired with `drawGizmoBox2D` |
| `drawGizmoLine3D` | `drawGizmoLine3D` | Paired with `drawGizmoLine2D` |
| `drawGizmoSphere3D` | `drawGizmoSphere` |  |
| `drawGizmoText3D` | `drawGizmoText3D` | Paired with `drawGizmoText2D` |
| `drawLandingMark3D` | `drawLandingMark` |  |
| `drawModel3D` | `drawModel` |  |
| `drawPlane3D` | `drawPlane` |  |
| `drawPuff3D` | `drawPuff` |  |
| `drawScene3D` | `drawScene` |  |
| `drawSprite3D` | `drawSprite3D` | Paired with `drawSprite2D` |
| `drawnCameraFades3D` | `drawnCameraFades` |  |
| `dynamicResolution3D` | `dynamicResolution` |  |
| `editorCamera3D` | `editorCamera3D` | Paired with `editorCamera2D` |
| `editorModule3D` | `editorModule3D` | Paired with `editorModule2D` |
| `editorRay3D` | `editorRay` |  |
| `effectCheck3D` | `effectCheck` |  |
| `effectComponents3D` | `effectComponents` |  |
| `effectKinds3D` | `effectKinds` |  |
| `effects3D` | `effects` |  |
| `environment3D` | `environment` |  |
| `environmentLoader3D` | `environmentLoader` |  |
| `environmentSchema3D` | `environmentSchema` |  |
| `ev1003D` | `ev100` |  |
| `expression3D` | `expression` |  |
| `fadeSweep3D` | `fadeSweep` |  |
| `fadeable3D` | `fadeable` |  |
| `fairGrow3D` | `fairGrow` |  |
| `figure3D` | `figure` |  |
| `figureCheck3D` | `figureCheck` |  |
| `figureCloth3D` | `figureCloth` |  |
| `figureKinds3D` | `figureKinds` |  |
| `figureModelProblems3D` | `figureModelProblems` |  |
| `figureTextureCache3D` | `figureTextureCache` |  |
| `figureTriangleLimit3D` | `figureTriangleLimit` |  |
| `findLayerLeaks3D` | `findLayerLeaks` |  |
| `fitGarment3D` | `fitGarment` |  |
| `forward3D` | `forward` |  |
| `gameplay3D` | `gameplay3D` | Paired with `gameplay2D` |
| `garmentColour3D` | `garmentColour` |  |
| `giveFigures3D` | `giveFigures` |  |
| `gpuTiming3D` | `gpuTiming` |  |
| `gradeData3D` | `gradeData3D` | Export `gradeData` in @automataframework/core |
| `gradeOf3D` | `gradeOf` |  |
| `hair3D` | `hair` |  |
| `harmonics3D` | `harmonics` |  |
| `hasListener3D` | `hasListener` |  |
| `hears3D` | `hears` |  |
| `humanJoints3D` | `humanJoints` |  |
| `humanoidBoneNames3D` | `humanoidBoneNames` |  |
| `inspection3D` | `inspection` |  |
| `irradianceAt3D` | `irradianceAt` |  |
| `irradianceVolume3D` | `irradianceVolume` |  |
| `isBuiltFresh3D` | `isBuiltFresh` |  |
| `isFigureBatch3D` | `isFigureBatch` |  |
| `jointLimit3D` | `jointLimit` |  |
| `jointWorld3D` | `jointWorld` |  |
| `jumpMotion3D` | `jumpMotion` |  |
| `kitBuilder3D` | `kitBuilder` |  |
| `kitLibrary3D` | `kitLibrary` |  |
| `landingMark3D` | `landingMark` |  |
| `lantern3D` | `lantern` |  |
| `length3D` | `length3D` | Paired with `length2D` |
| `light3D` | `light` |  |
| `lightHash3D` | `lightHash` |  |
| `lightOcclusion3D` | `lightOcclusion` |  |
| `lightSchema3D` | `lightSchema` |  |
| `lightmap3D` | `lightmap` |  |
| `listenFrom3D` | `listenFrom3D` | Paired with `listenFrom2D` |
| `listenFromShot3D` | `listenFromShot` |  |
| `livePair3D` | `livePair` |  |
| `loadCharacter3D` | `loadCharacter` |  |
| `loadEnvironment3D` | `loadEnvironment` |  |
| `loadFigures3D` | `loadFigures` |  |
| `loadMaterialPictures3D` | `loadMaterialPictures` |  |
| `loadPalette3D` | `loadPalette3D` | Export `loadPalette` in @automataframework/art |
| `loadPhysics3D` | `loadPhysics3D` | Paired with `loadPhysics2D` |
| `loadScene3D` | `loadScene` |  |
| `look3D` | `look` |  |
| `lookNotes3D` | `lookNotes` |  |
| `lookPresets3D` | `lookPresets` |  |
| `lookSettings3D` | `lookSettings` |  |
| `lookTurns3D` | `lookTurns` |  |
| `mapPlace3D` | `mapPlace` |  |
| `markerCues3D` | `markerCues` |  |
| `material3D` | `material` |  |
| `materialTextures3D` | `materialTextures` |  |
| `materials3D` | `materials` |  |
| `measureSpan3D` | `measureSpan` |  |
| `missingControls3D` | `missingControls` |  |
| `modeAt3D` | `modeAt` |  |
| `modernLook3D` | `modernLook` |  |
| `modernMaterial3D` | `modernMaterial` |  |
| `modernMaterials3D` | `modernMaterials` |  |
| `modernTier3D` | `modernTier` |  |
| `modernTiers3D` | `modernTiers` |  |
| `module3D` | `module3D` | Paired with `module2D` |
| `motion3D` | `motion` |  |
| `mouthShapes3D` | `mouthShapes` |  |
| `moveBodyTo3D` | `moveBodyTo3D` | Paired with `moveBodyTo2D` |
| `moveCharacter3D` | `moveCharacter3D` | Paired with `moveCharacter2D` |
| `moveDirection3D` | `moveDirection` |  |
| `moveFloatingCapsule3D` | `moveFloatingCapsule3D` | Paired with `moveFloatingCapsule2D` |
| `movement3D` | `movement3D` | Paired with `movement2D` |
| `movementSchema3D` | `movementSchema3D` | Paired with `movementSchema2D` |
| `multiply3D` | `multiply` |  |
| `multiplyQuaternions3D` | `multiplyQuaternions` |  |
| `nativeGrid3D` | `nativeGrid` |  |
| `navigation3D` | `navigation3D` | TypeScript global `navigation` |
| `navigationLink3D` | `navigationLink` |  |
| `navigationObstacle3D` | `navigationObstacle` |  |
| `navigationPath3D` | `navigationPath` |  |
| `nearestColour3D` | `nearestColour` |  |
| `nearestOnPath3D` | `nearestOnPath` |  |
| `nearestPalette3D` | `nearestPalette` |  |
| `nextPlace3D` | `nextPlace` |  |
| `normalize3D` | `normalize3D` | Paired with `normalize2D` |
| `openBuiltWorld3D` | `openBuiltWorld` |  |
| `openScene3D` | `openScene` |  |
| `orbitCamera3D` | `orbitCamera` |  |
| `orbitShot3D` | `orbitShot` |  |
| `orthoLens3D` | `orthoLens` |  |
| `outfit3D` | `outfit` |  |
| `own3D` | `own` |  |
| `packAnatomy3D` | `packAnatomy` |  |
| `packGlb3D` | `packGlb` |  |
| `paintedFace3D` | `paintedFace` |  |
| `palette3D` | `palette3D` | Export `palette` in @automataframework/core |
| `parcelWidth3D` | `parcelWidth` |  |
| `particlesAt3D` | `particlesAt3D` | Paired with `particlesAt2D` |
| `path3D` | `path3D` | Paired with `path2D` |
| `pathLength3D` | `pathLength3D` | Paired with `pathLength2D` |
| `pathPoint3D` | `pathPoint3D` | Paired with `pathPoint2D` |
| `physics3D` | `physics3D` | Paired with `physics2D` |
| `physicsComponents3D` | `physicsComponents3D` | Paired with `physicsComponents2D` |
| `physicsKinds3D` | `physicsKinds3D` | Paired with `physicsKinds2D` |
| `physicsModule3D` | `physicsModule3D` | Paired with `physicsModule2D` |
| `physicsProblems3D` | `physicsProblems` |  |
| `physicsSchema3D` | `physicsSchema3D` | Paired with `physicsSchema2D` |
| `physicsStats3D` | `physicsStats3D` | Paired with `physicsStats2D` |
| `pinMap3D` | `pinMap3D` | Export `pinMap` in @automataframework/extensions/maps |
| `pitch3D` | `pitch` |  |
| `placeBody3D` | `placeBody3D` | Paired with `placeBody2D` |
| `placeFigure3D` | `placeFigure` |  |
| `placeOf3D` | `placeOf3D` | Paired with `placeOf2D` |
| `placeSound3D` | `placeSound3D` | Paired with `placeSound2D` |
| `plainLook3D` | `plainLook` |  |
| `playAnimation3D` | `playAnimation3D` | Paired with `playAnimation2D` |
| `playClip3D` | `playClip3D` | Paired with `playClip2D` |
| `portalAction3D` | `portalAction` |  |
| `pose3D` | `pose` |  |
| `poseCast3D` | `poseCast` |  |
| `poseFigure3D` | `poseFigure` |  |
| `poseSolverLayer3D` | `poseSolverLayer` |  |
| `prefab3D` | `prefab` |  |
| `prefabKind3D` | `prefabKind` |  |
| `prepareAsset3D` | `prepareAsset` |  |
| `prepareSound3D` | `prepareSound` |  |
| `primitive3D` | `primitive` |  |
| `proceduralLayer3D` | `proceduralLayer` |  |
| `project3D` | `project` |  |
| `projectWithDepth3D` | `projectWithDepth` |  |
| `projection3D` | `projection` |  |
| `prop3D` | `prop` |  |
| `qualityPresets3D` | `qualityPresets` |  |
| `rayBox3D` | `rayBox` |  |
| `rayMesh3D` | `rayMesh` |  |
| `raySphere3D` | `raySphere` |  |
| `rayTriangle3D` | `rayTriangle` |  |
| `readBuiltScene3D` | `readBuiltScene` |  |
| `readBuiltWorld3D` | `readBuiltWorld` |  |
| `readClips3D` | `readClips` |  |
| `readEffects3D` | `readEffects` |  |
| `readFigure3D` | `readFigure` |  |
| `readGlb3D` | `readGlb` |  |
| `readLightField3D` | `readLightField` |  |
| `readLook3D` | `readLook` |  |
| `readModel3D` | `readModel` |  |
| `readPalette3D` | `readPalette3D` | Export `readPalette` in @automataframework/art |
| `readRgba3D` | `readRgba` |  |
| `readRig3D` | `readRig` |  |
| `readSkin3D` | `readSkin` |  |
| `readSplats3D` | `readSplats` |  |
| `referenceEV3D` | `referenceEV` |  |
| `regionDepth3D` | `regionDepth` |  |
| `regionLightmaps3D` | `regionLightmaps` |  |
| `registerFigure3D` | `registerFigure` |  |
| `registerWalkAction3D` | `registerWalkAction3D` | Export `registerWalkAction` in @automataframework/extensions/brains |
| `releaseCamera3D` | `releaseCamera3D` | Paired with `releaseCamera2D` |
| `releaseFigure3D` | `releaseFigure` |  |
| `remapJoints3D` | `remapJoints` |  |
| `removeBody3D` | `removeBody3D` | Paired with `removeBody2D` |
| `render3D` | `render` |  |
| `renderGraph3D` | `renderGraph` |  |
| `resolutionFeedback3D` | `resolutionFeedback` |  |
| `resolveScene3D` | `resolveScene` |  |
| `restFeet3D` | `restFeet` |  |
| `restIntent3D` | `restIntent` |  |
| `retroLight3D` | `retroLight` |  |
| `rig3D` | `rig` |  |
| `sampleMaterial3D` | `sampleMaterial` |  |
| `scale3D` | `scale3D` | Paired with `scale2D` |
| `scene3D` | `scene3D` | Paired with `scene2D` |
| `sceneCameras3D` | `sceneCameras` |  |
| `sceneCheck3D` | `sceneCheck` |  |
| `sceneKind3D` | `sceneKind3D` | Paired with `sceneKind2D` |
| `sceneKinds3D` | `sceneKinds` |  |
| `sceneLighting3D` | `sceneLighting3D` | Export `sceneLighting` in @automataframework/core |
| `sectors3D` | `sectors` |  |
| `sectorsKinds3D` | `sectorsKinds` |  |
| `sectorsSchema3D` | `sectorsSchema` |  |
| `sees3D` | `sees` |  |
| `selectDetail3D` | `selectDetail` |  |
| `senseFacts3D` | `senseFacts` |  |
| `setAnimation3D` | `setAnimation3D` | Paired with `setAnimation2D` |
| `setBodyGravityScale3D` | `setBodyGravityScale3D` | Paired with `setBodyGravityScale2D` |
| `setBodyVelocity3D` | `setBodyVelocity3D` | Paired with `setBodyVelocity2D` |
| `setEffector3D` | `setEffector3D` | Paired with `setEffector2D` |
| `setGlobalUniform3D` | `setGlobalUniform` |  |
| `setPortal3D` | `setPortal` |  |
| `setShapeEnabled3D` | `setShapeEnabled3D` | Paired with `setShapeEnabled2D` |
| `settleWalker3D` | `settleWalker` |  |
| `shapeBody3D` | `shapeBody` |  |
| `shapeFace3D` | `shapeFace` |  |
| `shapeSchema3D` | `shapeSchema3D` | Paired with `shapeSchema2D` |
| `shapes3D` | `shapes` |  |
| `shorterTurn3D` | `shorterTurn` |  |
| `shoulderShot3D` | `shoulderShot` |  |
| `simulateCloth3D` | `simulateCloth` |  |
| `skeleton3D` | `skeleton` |  |
| `skyAt3D` | `skyAt` |  |
| `smoothMotion3D` | `smoothMotion` |  |
| `socketPose3D` | `socketPose` |  |
| `spawnFigure3D` | `spawnFigure` |  |
| `speech3D` | `speech` |  |
| `springArm3D` | `springArm` |  |
| `sprite3D` | `sprite3D` | Paired with `sprite2D` |
| `stepFigures3D` | `stepFigures` |  |
| `stepLivePair3D` | `stepLivePair` |  |
| `stepTroupe3D` | `stepTroupe` |  |
| `stitchGarment3D` | `stitchGarment` |  |
| `stride3D` | `stride` |  |
| `strideLayer3D` | `strideLayer` |  |
| `subtract3D` | `subtract3D` | Paired with `subtract2D` |
| `surfaceData3D` | `surfaceData` |  |
| `surfaceMaterial3D` | `surfaceMaterial` |  |
| `surfaceMaterials3D` | `surfaceMaterials` |  |
| `surfaceSpans3D` | `surfaceSpans` |  |
| `takeListener3D` | `takeListener3D` | Paired with `takeListener2D` |
| `textCues3D` | `textCues` |  |
| `touches3D` | `touches3D` | Paired with `touches2D` |
| `transform3D` | `transform` |  |
| `troupe3D` | `troupe` |  |
| `twoBone3D` | `twoBone` |  |
| `unwrapLightmaps3D` | `unwrapLightmaps` |  |
| `updateFigure3D` | `updateFigure` |  |
| `updateFloatingCapsule3D` | `updateFloatingCapsule` |  |
| `updateLandingFeel3D` | `updateLandingFeel` |  |
| `updateMap3D` | `updateMap3D` | Export `updateMap` in @automataframework/extensions/maps |
| `updateOrbitCamera3D` | `updateOrbitCamera` |  |
| `updateShoulderCamera3D` | `updateShoulderCamera` |  |
| `updateWorldPlay3D` | `updateWorldPlay` |  |
| `useCamera3D` | `useCamera3D` | Paired with `useCamera2D` |
| `validateAppearance3D` | `validateAppearance` |  |
| `validatePlacements3D` | `validatePlacements` |  |
| `validateTemplate3D` | `validateTemplate` |  |
| `vintageBox3D` | `vintageBox` |  |
| `vintageDefaults3D` | `vintageDefaults` |  |
| `vintageInspection3D` | `vintageInspection` |  |
| `vintageLook3D` | `vintageLook` |  |
| `vintageMaterial3D` | `vintageMaterial` |  |
| `vintageMaterials3D` | `vintageMaterials` |  |
| `viseme3D` | `viseme` |  |
| `walkerFor3D` | `walkerFor` |  |
| `wallFade3D` | `wallFade` |  |
| `windowedIrradiance3D` | `windowedIrradiance` |  |
| `worldComponents3D` | `worldComponents` |  |
| `worldKinds3D` | `worldKinds` |  |
| `worldLinks3D` | `worldLinks` |  |
| `worldQuery3D` | `worldQuery3D` | Paired with `worldQuery2D` |
| `worldQuestions3D` | `worldQuestions` |  |
| `writeScene3D` | `writeScene` |  |
| `writeStaticSplats3D` | `writeStaticSplats` |  |
| `yaw3D` | `yaw` |  |
