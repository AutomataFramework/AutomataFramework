# characters

Generated from the public declarations by `node scripts/api-docs.ts` after `pnpm build`.

## `@automataframework/characters`

### `ActorScript`

```typescript
export type ActorScript = { waypoints: readonly { tick: number; position3D: Vector3D; facing3D?: Vector3D; }[]; actions: readonly { tick: number; duration: number; kind: MotionAction; }[]; speech: readonly SpeechCue[]; };
```

### `Appearance`

```typescript
export type Appearance = z.output<typeof recipeSchema3D>;
```

### `ConvexSupport`

```typescript
export type ConvexSupport = { readonly joints: readonly [string, string]; reach(direction3D: Vector3D, along: number): number; };
```

### `Expression`

```typescript
export type Expression = 'neutral' | 'joy' | 'anger' | 'sorrow' | 'surprise' | 'fear' | 'disgust';
```

### `FaceIntent`

```typescript
export type FaceIntent = { pose?: FacePose; pupil?: number; blinkSeed?: number; jawDrop?: number; round?: number; blink: number; brows: number; mouth: number; gaze: { x: number; y: number; }; lids?: Sides; browLift?: Sides; eyeLead?: number; };
```

### `FacePose`

```typescript
export type FacePose = { brows: number; lids: number; cheeks: number; corners: number; };
```

### `Finger`

```typescript
export type Finger = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';
```

### `Gaze`

```typescript
export type Gaze = { target: ModifierTarget; maxDegrees?: number; };
```

### `GroundQuery`

```typescript
export type GroundQuery = (point: Vector3D) => number | null;
```

### `HandIntent`

```typescript
export type HandIntent = { strength?: number; target3D?: Vector3D; orientation3D?: Quaternion; grip: number; fingers?: Partial<Record<Finger, number>>; spread?: number; };
```

### `LivePair`

```typescript
export type LivePair = { tick: number; actors: MotionIntent[]; grip3D: Vector3D; object3D: Vector3D; };
```

### `MotionAction`

```typescript
export type MotionAction = 'wave' | 'reach' | 'point' | 'guard' | 'recoil' | 'balance' | 'fall' | 'recover';
```

### `MotionFeet`

```typescript
export type MotionFeet = ReturnType<typeof restFeet>;
```

### `MotionIntent`

```typescript
export type MotionIntent = { position3D: Vector3D; facing3D: Vector3D; travel3D: Vector3D; speed: number; phase: number; legLength?: number; jump?: { airborne: boolean; velocityY: number; ticks: number; }; idle: number; breath: number; shift: number; shoulderDrop?: number; lean: number; crouch: number; react: number; lookAt3D?: Vector3D; gaze?: Gaze; left: HandIntent; right: HandIntent; face: FaceIntent; action?: { kind: MotionAction; progress: number; }; };
```

### `MouthShape`

```typescript
export type MouthShape = z.infer<typeof mouthShape>;
```

### `Sides`

```typescript
export type Sides = { left: number; right: number; };
```

### `SpeechCue`

```typescript
export type SpeechCue = { tick: number; mouth: number; jawDrop?: number; round?: number; };
```

### `Troupe`

```typescript
export type Troupe = { tick: number; actors: MotionIntent[]; script: readonly ActorScript[]; };
```

### `advanceMotion`

```typescript
export declare function advanceMotion(intent: MotionIntent, position: Vector3D, legLength?: number): void;
```

### `applySplatFace`

```typescript
export declare function applySplatFace(prepared: ReturnType<typeof prepareSplatFace>, face: Motion): Frame;
```

### `contactTick`

```typescript
contactTick = 120
```

### `expressions`

```typescript
expressions: Readonly<Record<Expression, FacePose>>
```

### `gripPose`

```typescript
export declare function gripPose(hand: 'left' | 'right', prop: ConvexSupport): PoseLayer;
```

### `jumpMotion`

```typescript
export declare function jumpMotion(intent: MotionIntent, grounded: boolean, velocityY: number): void;
```

### `livePair`

```typescript
export declare function livePair(centre: Vector3D): LivePair;
```

### `loadCharacter`

```typescript
export declare function loadCharacter(assets: AssetServer, id: string): Promise<{ figure: import("@automataframework/3d/scene").Figure; appearance: { format: 4; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "appearance3D"; body: { height: number; headTilt: number; frame: number; muscle: number; shoulders: number; hips: number; posture: number; age: number; ankles: number; arms: number; bodyAsymmetry: number; bulk: number; bust: number; calves: number; chest: number; faceForward: number; fat: number; feet: number; forearms: number; hands: number; head: number; hunch: number; legs: number; neck: number; neckLength: number; seat: number; thighs: number; torso: number; waist: number; wrists: number; }; face: { width: number; jaw: number; eyeSize: number; eyeTilt: number; browArch: number; lips: number; asymmetry: number; bridge: number; browWeight: number; brows: number; cheekHeight: number; cheekWidth: number; cheeks: number; chin: number; ears: number; eyeDepth: number; eyeSpacing: number; eyelidCrease: number; eyelidHood: number; forehead: number; mouthWidth: number; nose: number; noseLength: number; }; base: string; seed: number; skin: string; colours: "custom" | "resurrect64" | { palette: string; }; outfit: { id: string; layer?: number | undefined; slot: string; wears?: boolean | undefined; worn: boolean; thickness: number; cut?: "close" | "tailored" | undefined; weave?: "canvas" | "knit" | "leather" | "plain" | "twill" | undefined; trims?: ({ panel: string; id: string; kind: "seam"; from: [number, number]; to: [number, number]; } | { panel: string; at: [number, number]; lift?: number | undefined; id: string; kind: "button"; size: number; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "buckle"; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "pocket"; style: "cargo" | "flap" | "patch" | "welt"; } | { panel: string; id: string; kind: "placket"; edge: "u0" | "u1"; width: number; from: number; to: number; buttons: number; } | { id: string; kind: "cuff"; panels: string[]; height: number; lift: number; tab?: number | undefined; edge?: "v0" | "v1" | undefined; } | { id: string; kind: "collar"; panels: [string, string, string]; stand: number; fall: number; point: number; spread: number; } | { panel: string; id: string; kind: "sole"; height: number; } | { panel: string; id: string; kind: "toe-cap"; length: number; } | { panel: string; id: string; kind: "laces"; rows: number; })[] | undefined; hang?: number | undefined; pattern: "sash" | "solid" | "stripe"; fabric: { shell: string; lining: string; trim: string; }; panels: { id: string; on: "arm-left" | "arm-right" | "band" | "foot-left" | "foot-right" | "hand-left" | "hand-right" | "hat" | "head" | "leg-left" | "leg-right" | "skirt" | "sling-left" | "sling-right" | "torso"; around: [number, number]; nu: number; nv: number; along: { id: string; at: number | "crotch" | "neck_01" | "pelvis" | "spine_01" | "spine_02" | "spine_03" | "spine_04" | "spine_05"; ease: number; drop?: number | undefined; turn?: [number, number] | undefined; }[]; width?: number | undefined; }[]; seams?: { id: string; join: [string, string]; trim?: boolean | undefined; stitched?: boolean | undefined; }[] | undefined; }[]; hair: { id: string; part: number; taper: number; locks: number; guide: [number, number, number][]; pieces?: { id: string; guide: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]; width: number; }[] | undefined; lift?: number | undefined; wave?: number | undefined; flick?: number | undefined; sweep?: number | undefined; shag?: number | undefined; base: string; highlight: string; }; }; outfit: { id: string; layer?: number | undefined; slot: string; wears?: boolean | undefined; worn: boolean; thickness: number; cut?: "close" | "tailored" | undefined; weave?: "canvas" | "knit" | "leather" | "plain" | "twill" | undefined; trims?: ({ panel: string; id: string; kind: "seam"; from: [number, number]; to: [number, number]; } | { panel: string; at: [number, number]; lift?: number | undefined; id: string; kind: "button"; size: number; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "buckle"; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "pocket"; style: "cargo" | "flap" | "patch" | "welt"; } | { panel: string; id: string; kind: "placket"; edge: "u0" | "u1"; width: number; from: number; to: number; buttons: number; } | { id: string; kind: "cuff"; panels: string[]; height: number; lift: number; tab?: number | undefined; edge?: "v0" | "v1" | undefined; } | { id: string; kind: "collar"; panels: [string, string, string]; stand: number; fall: number; point: number; spread: number; } | { panel: string; id: string; kind: "sole"; height: number; } | { panel: string; id: string; kind: "toe-cap"; length: number; } | { panel: string; id: string; kind: "laces"; rows: number; })[] | undefined; hang?: number | undefined; pattern: "sash" | "solid" | "stripe"; fabric: { shell: string; lining: string; trim: string; }; panels: { id: string; on: "arm-left" | "arm-right" | "band" | "foot-left" | "foot-right" | "hand-left" | "hand-right" | "hat" | "head" | "leg-left" | "leg-right" | "skirt" | "sling-left" | "sling-right" | "torso"; around: [number, number]; nu: number; nv: number; along: { id: string; at: number | "crotch" | "neck_01" | "pelvis" | "spine_01" | "spine_02" | "spine_03" | "spine_04" | "spine_05"; ease: number; drop?: number | undefined; turn?: [number, number] | undefined; }[]; width?: number | undefined; }[]; seams?: { id: string; join: [string, string]; trim?: boolean | undefined; stitched?: boolean | undefined; }[] | undefined; }[]; hair: { id: string; part: number; taper: number; locks: number; guide: [number, number, number][]; pieces?: { id: string; guide: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]; width: number; }[] | undefined; lift?: number | undefined; wave?: number | undefined; flick?: number | undefined; sweep?: number | undefined; shag?: number | undefined; base: string; highlight: string; }; clips: ReadonlyMap<string, import("@automataframework/3d/scene").Clip3D>; sockets: { id: string; position3D: { x: number; y: number; z: number; }; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; }[]; models: Record<string, SkinModel>; } & { release: () => void; }>;
```

### `loudnessCues`

```typescript
export declare function loudnessCues(samples: Float32Array, sampleRate: number, startTick: number): readonly SpeechCue[];
```

### `markerCues`

```typescript
export declare function markerCues(markers: readonly Marker[], startTick: number): readonly SpeechCue[];
```

### `mixExpressions`

```typescript
export declare function mixExpressions(weights: Readonly<Partial<Record<Expression, number>>>): FacePose;
```

### `motion`

```typescript
motion: import("@automataframework/core").TraitDefinition<() => { intent: MotionIntent; feet: { tick: number; restPhase: number | null; left: { down: boolean; plant3D: { x: number; y: number; z: number; }; }; right: { down: boolean; plant3D: { x: number; y: number; z: number; }; }; face: { pose?: FacePose; pupil?: number; blink: number; brows: number; mouth: number; gaze: { x: number; y: number; }; jawDrop: number; round: number; eyeGaze: { x: number; y: number; }; lids: { left: number; right: number; }; browLift: { left: number; right: number; }; }; }; }>
```

### `mouthShapes`

```typescript
mouthShapes: Readonly<Record<MouthShape, Omit<SpeechCue, 'tick'>>>
```

### `paintedFace`

```typescript
export declare function paintedFace(skin: Matrix4, face: MotionFeet['face'], { eye, lips, skinColor }: Landmarks): { mouth: boolean; position3D: ReturnType<typeof transform>; scale3D: Vector3D; rotation3D?: Quaternion; color: string; }[];
```

### `parcelWidth`

```typescript
parcelWidth = 0.18
```

### `poseCast`

```typescript
export declare function poseCast(world: World, { actors, tick }: Pick<Troupe, 'actors' | 'tick'>, ground: GroundQuery): void;
```

### `prepareSplatFace`

```typescript
export declare function prepareSplatFace(cloud: FigureCloud, fallback?: { head: number; faceLandmarks: Landmarks; }): { centre3D: { x: number; y: number; z: number; }; span: number; sample(face: Motion): Frame; };
```

### `proceduralLayer`

```typescript
export declare function proceduralLayer(entity: Entity, figure: Figure, ground: GroundQuery, simulation?: Simulation): PoseLayer;
```

### `restFeet`

```typescript
export declare function restFeet(): { tick: number; restPhase: number | null; left: { down: boolean; plant3D: { x: number; y: number; z: number; }; }; right: { down: boolean; plant3D: { x: number; y: number; z: number; }; }; face: { pose?: FacePose; pupil?: number; blink: number; brows: number; mouth: number; gaze: { x: number; y: number; }; jawDrop: number; round: number; eyeGaze: { x: number; y: number; }; lids: { left: number; right: number; }; browLift: { left: number; right: number; }; }; };
```

### `restIntent`

```typescript
export declare function restIntent(): MotionIntent;
```

### `smoothMotion`

```typescript
export declare function smoothMotion(value: number): number;
```

### `speech`

```typescript
export declare function speech(cues: readonly SpeechCue[], tick: number): number;
```

### `stepLivePair`

```typescript
export declare function stepLivePair(pair: LivePair): void;
```

### `stepTroupe`

```typescript
export declare function stepTroupe(cast: Troupe): void;
```

### `stride`

```typescript
export declare function stride(speed: number, legLength: number): { run: number; weight: number; length: number; };
```

### `textCues`

```typescript
export declare function textCues(text: string, startTick: number, ticksPerLetter: number): readonly SpeechCue[];
```

### `troupe`

```typescript
export declare function troupe(script: readonly ActorScript[]): Troupe;
```

### `viseme`

```typescript
export declare function viseme(cues: readonly SpeechCue[], tick: number): { mouth: number; jawDrop: number; round: number; };
```

## `@automataframework/characters/author`

### `Appearance`

```typescript
export type Appearance = z.output<typeof recipeSchema3D>;
```

### `AppearanceFile`

```typescript
export type AppearanceFile = z.output<typeof appearanceFileSchema>;
```

### `AuthorRecord`

```typescript
export type AuthorRecord = z.infer<typeof mark>;
```

### `AuthoredFigure`

```typescript
export type AuthoredFigure = { bytes: Uint8Array; record: AuthorRecord; readonly layerLeaks: readonly LayerLeak[]; };
```

### `Base`

```typescript
export type Base = z.infer<typeof baseSchema3D>;
```

### `BaseFigureTemplate`

```typescript
export type BaseFigureTemplate = z.output<typeof schema>;
```

### `BoneMap`

```typescript
export type BoneMap = Readonly<Partial<Record<HumanBone, string>>>;
```

### `FaceLandmarks`

```typescript
export type FaceLandmarks = z.output<typeof landmarks>;
```

### `FigureFiles`

```typescript
export type FigureFiles = { readonly project: FolderFiles; readonly supplied: FolderFiles; };
```

### `HumanBone`

```typescript
export type HumanBone = keyof typeof humanJoints;
```

### `PreparedFigure`

```typescript
export type PreparedFigure = { id: string; bytes: Uint8Array; template?: BaseFigureTemplate; };
```

### `SkinPaintProfile`

```typescript
export type SkinPaintProfile = z.output<typeof paint>;
```

### `TemplateReport`

```typescript
export type TemplateReport = { readonly ok: boolean; readonly layerLeaks: readonly LayerLeak[]; readonly problems: readonly ContentProblem[]; readonly measured: { heightCentimetres: number; faceLandmarks: FaceLandmarks; triangles: number; }; };
```

### `appearance`

```typescript
export declare function appearance(data: AppearanceInput3D): { format: 4; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "appearance3D"; body: { height: number; headTilt: number; frame: number; muscle: number; shoulders: number; hips: number; posture: number; age: number; ankles: number; arms: number; bodyAsymmetry: number; bulk: number; bust: number; calves: number; chest: number; faceForward: number; fat: number; feet: number; forearms: number; hands: number; head: number; hunch: number; legs: number; neck: number; neckLength: number; seat: number; thighs: number; torso: number; waist: number; wrists: number; }; face: { width: number; jaw: number; eyeSize: number; eyeTilt: number; browArch: number; lips: number; asymmetry: number; bridge: number; browWeight: number; brows: number; cheekHeight: number; cheekWidth: number; cheeks: number; chin: number; ears: number; eyeDepth: number; eyeSpacing: number; eyelidCrease: number; eyelidHood: number; forehead: number; mouthWidth: number; nose: number; noseLength: number; }; base: string; seed: number; skin: string; colours: "custom" | "resurrect64" | { palette: string; }; outfit: { id: string; layer?: number | undefined; slot: string; wears?: boolean | undefined; worn: boolean; thickness: number; cut?: "close" | "tailored" | undefined; weave?: "canvas" | "knit" | "leather" | "plain" | "twill" | undefined; trims?: ({ panel: string; id: string; kind: "seam"; from: [number, number]; to: [number, number]; } | { panel: string; at: [number, number]; lift?: number | undefined; id: string; kind: "button"; size: number; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "buckle"; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "pocket"; style: "cargo" | "flap" | "patch" | "welt"; } | { panel: string; id: string; kind: "placket"; edge: "u0" | "u1"; width: number; from: number; to: number; buttons: number; } | { id: string; kind: "cuff"; panels: string[]; height: number; lift: number; tab?: number | undefined; edge?: "v0" | "v1" | undefined; } | { id: string; kind: "collar"; panels: [string, string, string]; stand: number; fall: number; point: number; spread: number; } | { panel: string; id: string; kind: "sole"; height: number; } | { panel: string; id: string; kind: "toe-cap"; length: number; } | { panel: string; id: string; kind: "laces"; rows: number; })[] | undefined; hang?: number | undefined; pattern: "sash" | "solid" | "stripe"; fabric: { shell: string; lining: string; trim: string; }; panels: { id: string; on: "arm-left" | "arm-right" | "band" | "foot-left" | "foot-right" | "hand-left" | "hand-right" | "hat" | "head" | "leg-left" | "leg-right" | "skirt" | "sling-left" | "sling-right" | "torso"; around: [number, number]; nu: number; nv: number; along: { id: string; at: number | "crotch" | "neck_01" | "pelvis" | "spine_01" | "spine_02" | "spine_03" | "spine_04" | "spine_05"; ease: number; drop?: number | undefined; turn?: [number, number] | undefined; }[]; width?: number | undefined; }[]; seams?: { id: string; join: [string, string]; trim?: boolean | undefined; stitched?: boolean | undefined; }[] | undefined; }[]; hair: { id: string; part: number; taper: number; locks: number; guide: [number, number, number][]; pieces?: { id: string; guide: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]; width: number; }[] | undefined; lift?: number | undefined; wave?: number | undefined; flick?: number | undefined; sweep?: number | undefined; shag?: number | undefined; base: string; highlight: string; }; };
```

### `appearanceKinds`

```typescript
appearanceKinds: { baseFigureTemplate3D: ContentKind<{ format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "baseFigureTemplate3D"; label: string; archetype: "custom" | "female" | "male" | "neutral"; model: string; boneMap?: Readonly<Partial<Record<"chest" | "head" | "hips" | "leftFoot" | "leftHand" | "leftLowerArm" | "leftLowerLeg" | "leftShoulder" | "leftToes" | "leftUpperArm" | "leftUpperLeg" | "neck" | "rightFoot" | "rightHand" | "rightLowerArm" | "rightLowerLeg" | "rightShoulder" | "rightToes" | "rightUpperArm" | "rightUpperLeg" | "spine", string>>> | undefined; defaultHeightCentimetres: number; faceLandmarks?: { centre: number; nose: number; front: number; eye: number; mouth: number; chin: number; } | undefined; skinPaint?: { brow: { height: number; centre: number; curve: number; reach: number; thickness: number; }; browHair: { redness: number; softness: number; }; lid: { opening: number; curve: number; }; lip: { offset: number; strength: number; }; lightSkinCorrection: number; } | undefined; source: { origin: "generated" | "licensed" | "made"; licence: string; note?: string | undefined; }; }>; appearance3D: ContentKind<{ format: 4; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "appearance3D"; body: { height: number; headTilt: number; frame: number; muscle: number; shoulders: number; hips: number; posture: number; age: number; ankles: number; arms: number; bodyAsymmetry: number; bulk: number; bust: number; calves: number; chest: number; faceForward: number; fat: number; feet: number; forearms: number; hands: number; head: number; hunch: number; legs: number; neck: number; neckLength: number; seat: number; thighs: number; torso: number; waist: number; wrists: number; }; face: { width: number; jaw: number; eyeSize: number; eyeTilt: number; browArch: number; lips: number; asymmetry: number; bridge: number; browWeight: number; brows: number; cheekHeight: number; cheekWidth: number; cheeks: number; chin: number; ears: number; eyeDepth: number; eyeSpacing: number; eyelidCrease: number; eyelidHood: number; forehead: number; mouthWidth: number; nose: number; noseLength: number; }; base: string; seed: number; skin: string; colours: "custom" | "resurrect64" | { palette: string; }; outfit: string | { id: string; layer?: number | undefined; slot: string; wears?: boolean | undefined; worn: boolean; thickness: number; cut?: "close" | "tailored" | undefined; weave?: "canvas" | "knit" | "leather" | "plain" | "twill" | undefined; trims?: ({ panel: string; id: string; kind: "seam"; from: [number, number]; to: [number, number]; } | { panel: string; at: [number, number]; lift?: number | undefined; id: string; kind: "button"; size: number; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "buckle"; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "pocket"; style: "cargo" | "flap" | "patch" | "welt"; } | { panel: string; id: string; kind: "placket"; edge: "u0" | "u1"; width: number; from: number; to: number; buttons: number; } | { id: string; kind: "cuff"; panels: string[]; height: number; lift: number; tab?: number | undefined; edge?: "v0" | "v1" | undefined; } | { id: string; kind: "collar"; panels: [string, string, string]; stand: number; fall: number; point: number; spread: number; } | { panel: string; id: string; kind: "sole"; height: number; } | { panel: string; id: string; kind: "toe-cap"; length: number; } | { panel: string; id: string; kind: "laces"; rows: number; })[] | undefined; hang?: number | undefined; pattern: "sash" | "solid" | "stripe"; fabric: { shell: string; lining: string; trim: string; }; panels: { id: string; on: "arm-left" | "arm-right" | "band" | "foot-left" | "foot-right" | "hand-left" | "hand-right" | "hat" | "head" | "leg-left" | "leg-right" | "skirt" | "sling-left" | "sling-right" | "torso"; around: [number, number]; nu: number; nv: number; along: { id: string; at: number | "crotch" | "neck_01" | "pelvis" | "spine_01" | "spine_02" | "spine_03" | "spine_04" | "spine_05"; ease: number; drop?: number | undefined; turn?: [number, number] | undefined; }[]; width?: number | undefined; }[]; seams?: { id: string; join: [string, string]; trim?: boolean | undefined; stitched?: boolean | undefined; }[] | undefined; }[]; hair: string | { id: string; part: number; taper: number; locks: number; guide: [number, number, number][]; pieces?: { id: string; guide: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]; width: number; }[] | undefined; lift?: number | undefined; wave?: number | undefined; flick?: number | undefined; sweep?: number | undefined; shag?: number | undefined; base: string; highlight: string; }; }>; outfit3D: ContentKind<{ format: 3; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "outfit3D"; garments: { id: string; slot: string; wears?: boolean | undefined; worn: boolean; thickness: number; cut?: "close" | "tailored" | undefined; weave?: "canvas" | "knit" | "leather" | "plain" | "twill" | undefined; trims?: ({ panel: string; id: string; kind: "seam"; from: [number, number]; to: [number, number]; } | { panel: string; at: [number, number]; lift?: number | undefined; id: string; kind: "button"; size: number; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "buckle"; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "pocket"; style: "cargo" | "flap" | "patch" | "welt"; } | { panel: string; id: string; kind: "placket"; edge: "u0" | "u1"; width: number; from: number; to: number; buttons: number; } | { id: string; kind: "cuff"; panels: string[]; height: number; lift: number; tab?: number | undefined; edge?: "v0" | "v1" | undefined; } | { id: string; kind: "collar"; panels: [string, string, string]; stand: number; fall: number; point: number; spread: number; } | { panel: string; id: string; kind: "sole"; height: number; } | { panel: string; id: string; kind: "toe-cap"; length: number; } | { panel: string; id: string; kind: "laces"; rows: number; })[] | undefined; hang?: number | undefined; pattern: "sash" | "solid" | "stripe"; fabric: { shell: string; lining: string; trim: string; }; panels: { id: string; on: "arm-left" | "arm-right" | "band" | "foot-left" | "foot-right" | "hand-left" | "hand-right" | "hat" | "head" | "leg-left" | "leg-right" | "skirt" | "sling-left" | "sling-right" | "torso"; around: [number, number]; nu: number; nv: number; along: { id: string; at: number | "crotch" | "neck_01" | "pelvis" | "spine_01" | "spine_02" | "spine_03" | "spine_04" | "spine_05"; ease: number; drop?: number | undefined; turn?: [number, number] | undefined; }[]; width?: number | undefined; }[]; seams?: { id: string; join: [string, string]; trim?: boolean | undefined; stitched?: boolean | undefined; }[] | undefined; layer: number; }[]; }>; hair3D: ContentKind<{ format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "hair3D"; part: number; taper: number; locks: number; guide: [number, number, number][]; pieces?: { id: string; guide: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]; width: number; }[] | undefined; lift?: number | undefined; wave?: number | undefined; flick?: number | undefined; sweep?: number | undefined; shag?: number | undefined; base: string; highlight: string; }>; }
```

### `appearanceKindsFor`

```typescript
export declare function appearanceKindsFor(project: FolderFiles, content: Manifest['content']): Promise<{ baseFigureTemplate3D: ContentKind<{ format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "baseFigureTemplate3D"; label: string; archetype: "custom" | "female" | "male" | "neutral"; model: string; boneMap?: Readonly<Partial<Record<"chest" | "head" | "hips" | "leftFoot" | "leftHand" | "leftLowerArm" | "leftLowerLeg" | "leftShoulder" | "leftToes" | "leftUpperArm" | "leftUpperLeg" | "neck" | "rightFoot" | "rightHand" | "rightLowerArm" | "rightLowerLeg" | "rightShoulder" | "rightToes" | "rightUpperArm" | "rightUpperLeg" | "spine", string>>> | undefined; defaultHeightCentimetres: number; faceLandmarks?: { centre: number; nose: number; front: number; eye: number; mouth: number; chin: number; } | undefined; skinPaint?: { brow: { height: number; centre: number; curve: number; reach: number; thickness: number; }; browHair: { redness: number; softness: number; }; lid: { opening: number; curve: number; }; lip: { offset: number; strength: number; }; lightSkinCorrection: number; } | undefined; source: { origin: "generated" | "licensed" | "made"; licence: string; note?: string | undefined; }; }>; appearance3D: ContentKind<{ format: 4; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "appearance3D"; body: { height: number; headTilt: number; frame: number; muscle: number; shoulders: number; hips: number; posture: number; age: number; ankles: number; arms: number; bodyAsymmetry: number; bulk: number; bust: number; calves: number; chest: number; faceForward: number; fat: number; feet: number; forearms: number; hands: number; head: number; hunch: number; legs: number; neck: number; neckLength: number; seat: number; thighs: number; torso: number; waist: number; wrists: number; }; face: { width: number; jaw: number; eyeSize: number; eyeTilt: number; browArch: number; lips: number; asymmetry: number; bridge: number; browWeight: number; brows: number; cheekHeight: number; cheekWidth: number; cheeks: number; chin: number; ears: number; eyeDepth: number; eyeSpacing: number; eyelidCrease: number; eyelidHood: number; forehead: number; mouthWidth: number; nose: number; noseLength: number; }; base: string; seed: number; skin: string; colours: "custom" | "resurrect64" | { palette: string; }; outfit: string | { id: string; layer?: number | undefined; slot: string; wears?: boolean | undefined; worn: boolean; thickness: number; cut?: "close" | "tailored" | undefined; weave?: "canvas" | "knit" | "leather" | "plain" | "twill" | undefined; trims?: ({ panel: string; id: string; kind: "seam"; from: [number, number]; to: [number, number]; } | { panel: string; at: [number, number]; lift?: number | undefined; id: string; kind: "button"; size: number; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "buckle"; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "pocket"; style: "cargo" | "flap" | "patch" | "welt"; } | { panel: string; id: string; kind: "placket"; edge: "u0" | "u1"; width: number; from: number; to: number; buttons: number; } | { id: string; kind: "cuff"; panels: string[]; height: number; lift: number; tab?: number | undefined; edge?: "v0" | "v1" | undefined; } | { id: string; kind: "collar"; panels: [string, string, string]; stand: number; fall: number; point: number; spread: number; } | { panel: string; id: string; kind: "sole"; height: number; } | { panel: string; id: string; kind: "toe-cap"; length: number; } | { panel: string; id: string; kind: "laces"; rows: number; })[] | undefined; hang?: number | undefined; pattern: "sash" | "solid" | "stripe"; fabric: { shell: string; lining: string; trim: string; }; panels: { id: string; on: "arm-left" | "arm-right" | "band" | "foot-left" | "foot-right" | "hand-left" | "hand-right" | "hat" | "head" | "leg-left" | "leg-right" | "skirt" | "sling-left" | "sling-right" | "torso"; around: [number, number]; nu: number; nv: number; along: { id: string; at: number | "crotch" | "neck_01" | "pelvis" | "spine_01" | "spine_02" | "spine_03" | "spine_04" | "spine_05"; ease: number; drop?: number | undefined; turn?: [number, number] | undefined; }[]; width?: number | undefined; }[]; seams?: { id: string; join: [string, string]; trim?: boolean | undefined; stitched?: boolean | undefined; }[] | undefined; }[]; hair: string | { id: string; part: number; taper: number; locks: number; guide: [number, number, number][]; pieces?: { id: string; guide: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]; width: number; }[] | undefined; lift?: number | undefined; wave?: number | undefined; flick?: number | undefined; sweep?: number | undefined; shag?: number | undefined; base: string; highlight: string; }; }>; outfit3D: ContentKind<{ format: 3; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "outfit3D"; garments: { id: string; slot: string; wears?: boolean | undefined; worn: boolean; thickness: number; cut?: "close" | "tailored" | undefined; weave?: "canvas" | "knit" | "leather" | "plain" | "twill" | undefined; trims?: ({ panel: string; id: string; kind: "seam"; from: [number, number]; to: [number, number]; } | { panel: string; at: [number, number]; lift?: number | undefined; id: string; kind: "button"; size: number; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "buckle"; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "pocket"; style: "cargo" | "flap" | "patch" | "welt"; } | { panel: string; id: string; kind: "placket"; edge: "u0" | "u1"; width: number; from: number; to: number; buttons: number; } | { id: string; kind: "cuff"; panels: string[]; height: number; lift: number; tab?: number | undefined; edge?: "v0" | "v1" | undefined; } | { id: string; kind: "collar"; panels: [string, string, string]; stand: number; fall: number; point: number; spread: number; } | { panel: string; id: string; kind: "sole"; height: number; } | { panel: string; id: string; kind: "toe-cap"; length: number; } | { panel: string; id: string; kind: "laces"; rows: number; })[] | undefined; hang?: number | undefined; pattern: "sash" | "solid" | "stripe"; fabric: { shell: string; lining: string; trim: string; }; panels: { id: string; on: "arm-left" | "arm-right" | "band" | "foot-left" | "foot-right" | "hand-left" | "hand-right" | "hat" | "head" | "leg-left" | "leg-right" | "skirt" | "sling-left" | "sling-right" | "torso"; around: [number, number]; nu: number; nv: number; along: { id: string; at: number | "crotch" | "neck_01" | "pelvis" | "spine_01" | "spine_02" | "spine_03" | "spine_04" | "spine_05"; ease: number; drop?: number | undefined; turn?: [number, number] | undefined; }[]; width?: number | undefined; }[]; seams?: { id: string; join: [string, string]; trim?: boolean | undefined; stitched?: boolean | undefined; }[] | undefined; layer: number; }[]; }>; hair3D: ContentKind<{ format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "hair3D"; part: number; taper: number; locks: number; guide: [number, number, number][]; pieces?: { id: string; guide: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]; width: number; }[] | undefined; lift?: number | undefined; wave?: number | undefined; flick?: number | undefined; sweep?: number | undefined; shag?: number | undefined; base: string; highlight: string; }>; }>;
```

### `appearanceSchema`

```typescript
appearanceSchema: z.ZodType<{ format: 4; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "appearance3D"; body: { height: number; headTilt: number; frame: number; muscle: number; shoulders: number; hips: number; posture: number; age: number; ankles: number; arms: number; bodyAsymmetry: number; bulk: number; bust: number; calves: number; chest: number; faceForward: number; fat: number; feet: number; forearms: number; hands: number; head: number; hunch: number; legs: number; neck: number; neckLength: number; seat: number; thighs: number; torso: number; waist: number; wrists: number; }; face: { width: number; jaw: number; eyeSize: number; eyeTilt: number; browArch: number; lips: number; asymmetry: number; bridge: number; browWeight: number; brows: number; cheekHeight: number; cheekWidth: number; cheeks: number; chin: number; ears: number; eyeDepth: number; eyeSpacing: number; eyelidCrease: number; eyelidHood: number; forehead: number; mouthWidth: number; nose: number; noseLength: number; }; base: string; seed: number; skin: string; colours: "custom" | "resurrect64" | { palette: string; }; outfit: string | { id: string; layer?: number | undefined; slot: string; wears?: boolean | undefined; worn: boolean; thickness: number; cut?: "close" | "tailored" | undefined; weave?: "canvas" | "knit" | "leather" | "plain" | "twill" | undefined; trims?: ({ panel: string; id: string; kind: "seam"; from: [number, number]; to: [number, number]; } | { panel: string; at: [number, number]; lift?: number | undefined; id: string; kind: "button"; size: number; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "buckle"; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "pocket"; style: "cargo" | "flap" | "patch" | "welt"; } | { panel: string; id: string; kind: "placket"; edge: "u0" | "u1"; width: number; from: number; to: number; buttons: number; } | { id: string; kind: "cuff"; panels: string[]; height: number; lift: number; tab?: number | undefined; edge?: "v0" | "v1" | undefined; } | { id: string; kind: "collar"; panels: [string, string, string]; stand: number; fall: number; point: number; spread: number; } | { panel: string; id: string; kind: "sole"; height: number; } | { panel: string; id: string; kind: "toe-cap"; length: number; } | { panel: string; id: string; kind: "laces"; rows: number; })[] | undefined; hang?: number | undefined; pattern: "sash" | "solid" | "stripe"; fabric: { shell: string; lining: string; trim: string; }; panels: { id: string; on: "arm-left" | "arm-right" | "band" | "foot-left" | "foot-right" | "hand-left" | "hand-right" | "hat" | "head" | "leg-left" | "leg-right" | "skirt" | "sling-left" | "sling-right" | "torso"; around: [number, number]; nu: number; nv: number; along: { id: string; at: number | "crotch" | "neck_01" | "pelvis" | "spine_01" | "spine_02" | "spine_03" | "spine_04" | "spine_05"; ease: number; drop?: number | undefined; turn?: [number, number] | undefined; }[]; width?: number | undefined; }[]; seams?: { id: string; join: [string, string]; trim?: boolean | undefined; stitched?: boolean | undefined; }[] | undefined; }[]; hair: string | { id: string; part: number; taper: number; locks: number; guide: [number, number, number][]; pieces?: { id: string; guide: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]; width: number; }[] | undefined; lift?: number | undefined; wave?: number | undefined; flick?: number | undefined; sweep?: number | undefined; shag?: number | undefined; base: string; highlight: string; }; }, unknown, z.core.$ZodTypeInternals<{ format: 4; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "appearance3D"; body: { height: number; headTilt: number; frame: number; muscle: number; shoulders: number; hips: number; posture: number; age: number; ankles: number; arms: number; bodyAsymmetry: number; bulk: number; bust: number; calves: number; chest: number; faceForward: number; fat: number; feet: number; forearms: number; hands: number; head: number; hunch: number; legs: number; neck: number; neckLength: number; seat: number; thighs: number; torso: number; waist: number; wrists: number; }; face: { width: number; jaw: number; eyeSize: number; eyeTilt: number; browArch: number; lips: number; asymmetry: number; bridge: number; browWeight: number; brows: number; cheekHeight: number; cheekWidth: number; cheeks: number; chin: number; ears: number; eyeDepth: number; eyeSpacing: number; eyelidCrease: number; eyelidHood: number; forehead: number; mouthWidth: number; nose: number; noseLength: number; }; base: string; seed: number; skin: string; colours: "custom" | "resurrect64" | { palette: string; }; outfit: string | { id: string; layer?: number | undefined; slot: string; wears?: boolean | undefined; worn: boolean; thickness: number; cut?: "close" | "tailored" | undefined; weave?: "canvas" | "knit" | "leather" | "plain" | "twill" | undefined; trims?: ({ panel: string; id: string; kind: "seam"; from: [number, number]; to: [number, number]; } | { panel: string; at: [number, number]; lift?: number | undefined; id: string; kind: "button"; size: number; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "buckle"; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "pocket"; style: "cargo" | "flap" | "patch" | "welt"; } | { panel: string; id: string; kind: "placket"; edge: "u0" | "u1"; width: number; from: number; to: number; buttons: number; } | { id: string; kind: "cuff"; panels: string[]; height: number; lift: number; tab?: number | undefined; edge?: "v0" | "v1" | undefined; } | { id: string; kind: "collar"; panels: [string, string, string]; stand: number; fall: number; point: number; spread: number; } | { panel: string; id: string; kind: "sole"; height: number; } | { panel: string; id: string; kind: "toe-cap"; length: number; } | { panel: string; id: string; kind: "laces"; rows: number; })[] | undefined; hang?: number | undefined; pattern: "sash" | "solid" | "stripe"; fabric: { shell: string; lining: string; trim: string; }; panels: { id: string; on: "arm-left" | "arm-right" | "band" | "foot-left" | "foot-right" | "hand-left" | "hand-right" | "hat" | "head" | "leg-left" | "leg-right" | "skirt" | "sling-left" | "sling-right" | "torso"; around: [number, number]; nu: number; nv: number; along: { id: string; at: number | "crotch" | "neck_01" | "pelvis" | "spine_01" | "spine_02" | "spine_03" | "spine_04" | "spine_05"; ease: number; drop?: number | undefined; turn?: [number, number] | undefined; }[]; width?: number | undefined; }[]; seams?: { id: string; join: [string, string]; trim?: boolean | undefined; stitched?: boolean | undefined; }[] | undefined; }[]; hair: string | { id: string; part: number; taper: number; locks: number; guide: [number, number, number][]; pieces?: { id: string; guide: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]; width: number; }[] | undefined; lift?: number | undefined; wave?: number | undefined; flick?: number | undefined; sweep?: number | undefined; shag?: number | undefined; base: string; highlight: string; }; }, unknown>>
```

### `authorFigure`

```typescript
export declare function authorFigure(base: Base | PreparedFigure, appearance: AppearanceFile, files: FigureFiles): Promise<Result<AuthoredFigure>>;
```

### `authorRecord`

```typescript
export declare function authorRecord(figure: AuthoredFigure | Uint8Array): AuthorRecord;
```

### `baseFigureTemplate`

```typescript
baseFigureTemplate: import("@automataframework/core").ContentKind<{ format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "baseFigureTemplate3D"; label: string; archetype: "custom" | "female" | "male" | "neutral"; model: string; boneMap?: Readonly<Partial<Record<"chest" | "head" | "hips" | "leftFoot" | "leftHand" | "leftLowerArm" | "leftLowerLeg" | "leftShoulder" | "leftToes" | "leftUpperArm" | "leftUpperLeg" | "neck" | "rightFoot" | "rightHand" | "rightLowerArm" | "rightLowerLeg" | "rightShoulder" | "rightToes" | "rightUpperArm" | "rightUpperLeg" | "spine", string>>> | undefined; defaultHeightCentimetres: number; faceLandmarks?: { centre: number; nose: number; front: number; eye: number; mouth: number; chin: number; } | undefined; skinPaint?: { brow: { height: number; centre: number; curve: number; reach: number; thickness: number; }; browHair: { redness: number; softness: number; }; lid: { opening: number; curve: number; }; lip: { offset: number; strength: number; }; lightSkinCorrection: number; } | undefined; source: { origin: "generated" | "licensed" | "made"; licence: string; note?: string | undefined; }; }>
```

### `bindCloth`

```typescript
export declare function bindCloth(garment: Garment, hair: Surface): { particles: ({ kind: "spring"; panel?: string | undefined; region: "hair" | "hem" | "soft"; parent: number; pinned: boolean; depth?: number | undefined; normal?: [number, number, number] | undefined; cap?: number | undefined; cardCone?: { axis: [number, number, number]; sine: number; travel: number; } | undefined; position: [number, number, number]; joints: [number, number, number, number]; weights: [number, number, number, number]; } | { kind: "flexion"; joint: number; direction: [number, number, number]; gain: number; })[]; garment: { _CLOTH_PARTICLES: Uint8Array<ArrayBuffer>; _CLOTH_WEIGHTS: Float32Array<ArrayBuffer>; }; hair: { _CLOTH_PARTICLES: Uint8Array<ArrayBuffer>; _CLOTH_WEIGHTS: Float32Array<ArrayBuffer>; }; };
```

### `bodyColliders`

```typescript
export declare function bodyColliders(body: ReturnType<typeof shapeFace>, supports?: readonly Segment[]): JointCollider[];
```

### `buildAtlas`

```typescript
export declare function buildAtlas(body: BodyMesh, outfit: { layers: (Pick<Surface, 'indices'> & { patches: Patch3D[]; joints: number[]; extraUVs?: [number, number][]; })[]; }, hair: Surface, recipe: Appearance, palette?: readonly string[], regions?: Uint8Array<ArrayBuffer>): { coordinates: { body: number[]; garment: number[]; hair: number[]; }; png: Uint8Array<ArrayBufferLike>; cards: { uv: number[]; wisp: Uint8Array<ArrayBufferLike>; lash: Uint8Array<ArrayBufferLike>; }; };
```

### `buildHair`

```typescript
export declare function buildHair(body: BodyMesh, hair: Appearance['hair']): ReturnType<typeof surface> & { strandIds: Uint16Array; strandArc: Float32Array; rigid: number[]; layers: { layer: number; afterFinish: boolean; indices: number[]; }[]; };
```

### `buildOutfit`

```typescript
export declare function buildOutfit(body: BodyMesh, outfit: Garment3D[]): { free: number[]; pins: number[]; rigid: number[]; skirts: Set<number>; layers: ({ positions: Float32Array<ArrayBuffer>; normals: Float32Array<ArrayBuffer>; weights: number[]; joints: number[]; extraUVs: [number, number][]; coordinates: number[]; indices: number[]; pins: number[]; free: number[]; patches: import("../garment-detail/patch.ts").Patch3D[]; } & { coverPositions?: Float32Array; })[]; rig: import("@automataframework/3d/scene").Rig; groups: { surface: number[]; bands: number[]; }[]; panels: { id: string; on: "arm-left" | "arm-right" | "band" | "foot-left" | "foot-right" | "hand-left" | "hand-right" | "hat" | "head" | "leg-left" | "leg-right" | "skirt" | "sling-left" | "sling-right" | "torso"; around: [number, number]; nu: number; nv: number; along: { id?: string | undefined; at: number | "crotch" | "neck_01" | "pelvis" | "spine_01" | "spine_02" | "spine_03" | "spine_04" | "spine_05"; ease: number; drop?: number | undefined; turn?: [number, number] | undefined; }[]; width?: number | undefined; }[]; positions: Float32Array<ArrayBuffer>; joints: number[]; weights: number[]; };
```

### `checkAuthored`

```typescript
export declare function checkAuthored(files: FigureFiles, content: Manifest['content']): Promise<Problem[]>;
```

### `checkTemplates`

```typescript
export declare function checkTemplates(files: FigureFiles, content: Manifest['content']): Promise<Problem[]>;
```

### `commands`

```typescript
commands: ({ name: string; tool: string; summary: string; input: z.ZodObject<{ id: z.ZodString; }, z.core.$strip>; run({ id }: { id: string; }, io: Io): Promise<{ ok: false; problems: Problem[]; } | { ok: true; value: null; }>; } | { name: string; tool: string; summary: string; input: z.ZodObject<{ base: z.ZodDefault<z.ZodString>; }, z.core.$strip>; run({ base }: z.infer<typeof limitsInput>, io: Io): Promise<{ ok: true; value: null; problems?: never; } | { ok: false; problems: { file: string; line: number; message: string; fix: string; }[]; value?: never; }>; } | { name: string; tool: string; summary: string; input: z.ZodObject<{ path: z.ZodOptional<z.ZodString>; }, z.core.$strip>; run({ path }: z.infer<typeof checkInput>, io: Io): Promise<Result<string[]>>; } | { name: string; tool: string; summary: string; input: z.ZodObject<{ id: z.ZodOptional<z.ZodString>; }, z.core.$strip>; run({ id }: z.infer<typeof authorInput>, io: Io): Promise<Result<null>>; })[]
```

### `controlLimits`

```typescript
export declare function controlLimits(base: Base | BaseFigureTemplate): { body: Record<"age" | "ankles" | "arms" | "bodyAsymmetry" | "bulk" | "bust" | "calves" | "chest" | "faceForward" | "fat" | "feet" | "forearms" | "frame" | "hands" | "head" | "headTilt" | "height" | "hips" | "hunch" | "legs" | "muscle" | "neck" | "neckLength" | "posture" | "seat" | "shoulders" | "thighs" | "torso" | "waist" | "wrists", { min: number; neutral: number; max: number; }>; face: Record<"asymmetry" | "bridge" | "browArch" | "browWeight" | "brows" | "cheekHeight" | "cheekWidth" | "cheeks" | "chin" | "ears" | "eyeDepth" | "eyeSize" | "eyeSpacing" | "eyeTilt" | "eyelidCrease" | "eyelidHood" | "forehead" | "jaw" | "lips" | "mouthWidth" | "nose" | "noseLength" | "width", { min: number; neutral: number; max: number; }>; };
```

### `defaultAppearance`

```typescript
export declare function defaultAppearance(base: Base | BaseFigureTemplate): Appearance;
```

### `defaultTemplate`

```typescript
export declare function defaultTemplate(name: string): BaseFigureTemplate;
```

### `drapeGarment`

```typescript
export declare function drapeGarment(body: BodyMesh, mesh: ReturnType<typeof stitchGarment>): { thickness: number; ease: number[]; coordinates: number[]; links: (readonly [number, number])[]; indices: number[]; pins: number[]; trim: number[]; remap: number[]; free: Map<string, number[]>; joints: number[]; weights: number[]; positions: Float32Array<ArrayBuffer>; normals: Float32Array<ArrayBuffer>; };
```

### `fitGarment`

```typescript
export declare function fitGarment(body: BodyMesh, garment: Garment3D): { coordinates: number[]; indices: number[]; edges: Map<string, number[]>; links: [number, number][]; pins: number[]; thickness: number; positions: Float32Array<ArrayBuffer>; normals: Float32Array<ArrayBuffer>; joints: number[]; weights: number[]; ease: number[]; };
```

### `garmentColour`

```typescript
export declare function garmentColour({ fabric, pattern }: Garment3D, u: number, v: number, trim?: readonly string[]): string;
```

### `hair`

```typescript
hair: import("@automataframework/core").ContentKind<{ format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "hair3D"; part: number; taper: number; locks: number; guide: [number, number, number][]; pieces?: { id: string; guide: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]; width: number; }[] | undefined; lift?: number | undefined; wave?: number | undefined; flick?: number | undefined; sweep?: number | undefined; shag?: number | undefined; base: string; highlight: string; }>
```

### `loudnessMarkers`

```typescript
export declare function loudnessMarkers(samples: Float32Array, sampleRate: number): readonly Marker[];
```

### `nearestPalette`

```typescript
nearestPalette: (hex: string) => string
```

### `outfit`

```typescript
outfit: import("@automataframework/core").ContentKind<{ format: 3; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "outfit3D"; garments: { id: string; slot: string; wears?: boolean | undefined; worn: boolean; thickness: number; cut?: "close" | "tailored" | undefined; weave?: "canvas" | "knit" | "leather" | "plain" | "twill" | undefined; trims?: ({ panel: string; id: string; kind: "seam"; from: [number, number]; to: [number, number]; } | { panel: string; at: [number, number]; lift?: number | undefined; id: string; kind: "button"; size: number; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "buckle"; } | { panel: string; at: [number, number]; lift?: number | undefined; size: [number, number]; tilt?: number | undefined; id: string; kind: "pocket"; style: "cargo" | "flap" | "patch" | "welt"; } | { panel: string; id: string; kind: "placket"; edge: "u0" | "u1"; width: number; from: number; to: number; buttons: number; } | { id: string; kind: "cuff"; panels: string[]; height: number; lift: number; tab?: number | undefined; edge?: "v0" | "v1" | undefined; } | { id: string; kind: "collar"; panels: [string, string, string]; stand: number; fall: number; point: number; spread: number; } | { panel: string; id: string; kind: "sole"; height: number; } | { panel: string; id: string; kind: "toe-cap"; length: number; } | { panel: string; id: string; kind: "laces"; rows: number; })[] | undefined; hang?: number | undefined; pattern: "sash" | "solid" | "stripe"; fabric: { shell: string; lining: string; trim: string; }; panels: { id: string; on: "arm-left" | "arm-right" | "band" | "foot-left" | "foot-right" | "hand-left" | "hand-right" | "hat" | "head" | "leg-left" | "leg-right" | "skirt" | "sling-left" | "sling-right" | "torso"; around: [number, number]; nu: number; nv: number; along: { id: string; at: number | "crotch" | "neck_01" | "pelvis" | "spine_01" | "spine_02" | "spine_03" | "spine_04" | "spine_05"; ease: number; drop?: number | undefined; turn?: [number, number] | undefined; }[]; width?: number | undefined; }[]; seams?: { id: string; join: [string, string]; trim?: boolean | undefined; stitched?: boolean | undefined; }[] | undefined; layer: number; }[]; }>
```

### `palette3D`

```typescript
palette3D: readonly string[]
```

### `shapeBody`

```typescript
export declare function shapeBody(base: Required<PreparedFigure>, body: Appearance['body']): { base: string; indices: number[]; coordinates: number[]; material: { factor: [number, number, number, number]; texture?: never; } | { factor: [number, number, number, number]; texture: { index: number; mimeType: string; bytes: Uint8Array<ArrayBufferLike>; wrapS: 10497 | 33071 | 33648; wrapT: 10497 | 33071 | 33648; }; }; weights: number[]; joints: number[]; positions: Float32Array<ArrayBuffer>; landmarks: { centre: number; nose: number; front: number; eye: number; mouth: number; chin: number; }; skinPaint: { brow: { height: number; centre: number; curve: number; reach: number; thickness: number; }; browHair: { redness: number; softness: number; }; lid: { opening: number; curve: number; }; lip: { offset: number; strength: number; }; lightSkinCorrection: number; }; rig: import("@automataframework/3d/scene").Rig; normals: Float32Array<ArrayBuffer>; faceFrame: { reference: Float32Array<ArrayBuffer>; turn: { x: number; y: number; z: number; w: number; }; headScale: number; }; baseSha256: string; };
```

### `shapeFace`

```typescript
export declare function shapeFace(mesh: ShapedBody3D, input: Face): ShapedBody3D;
```

### `stitchGarment`

```typescript
export declare function stitchGarment(grid: ReturnType<typeof fitGarment>, seams?: Garment3D['seams']): { thickness: number; positions: Float32Array<ArrayBuffer>; normals: Float32Array<ArrayBuffer>; joints: number[]; weights: number[]; ease: number[]; coordinates: number[]; links: (readonly [number, number])[]; indices: number[]; pins: number[]; trim: number[]; remap: number[]; free: Map<string, number[]>; };
```

### `validateAppearance`

```typescript
export declare function validateAppearance(input: unknown, file?: string, project?: FolderFiles): Promise<{ ok: true; value: import("../recipe/schema.ts").Appearance; } | { ok: false; problems: (import("@automataframework/core").Problem & { path: import("@automataframework/core").Path; })[]; }>;
```

### `validateTemplate`

```typescript
export declare function validateTemplate(template: BaseFigureTemplate, model: Uint8Array): Promise<TemplateReport>;
```

## `@automataframework/characters/draw`

### `Appearance`

```typescript
export type Appearance = z.output<typeof recipeSchema3D>;
```

### `SecondaryNode`

```typescript
export type SecondaryNode = FigureCloth['particles'][number];
```

### `clothDraw`

```typescript
export declare function clothDraw(tick: () => number, wind?: (tick: number) => number): { cloth: ({ geometry, joints, uniforms }: DrawList['solid']['draws'][number]) => { attributes: Float32Array<ArrayBufferLike>; offsets: Float32Array<ArrayBuffer>; revision: number; } | undefined; reset(): void; };
```

### `simulateCloth`

```typescript
export declare function simulateCloth({ particles, order, rig }: Pick<FigureCloth, 'particles' | 'order' | 'rig'>): { step: (rows: BoneRows, tick: number, wind?: number) => Float32Array<ArrayBuffer>; offsets: Float32Array<ArrayBuffer>; reset(): void; };
```
