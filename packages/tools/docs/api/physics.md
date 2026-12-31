# physics

Generated from the public declarations by `node scripts/api-docs.ts` after `pnpm build`.

## `@automataframework/physics`

### `BodyDescription3D`

```typescript
export type BodyDescription3D = z.input<typeof bodySchema3D>;
```

### `BodyType`

```typescript
export type BodyType = z.infer<typeof bodyType>;
```

### `CharacterController3D`

```typescript
export type CharacterController3D = z.input<typeof physicsComponents3D.characterController3D>;
```

### `CharacterInput3D`

```typescript
export type CharacterInput3D = { direction3D: Vector3D; jumpHeld: boolean; jumpPressed: boolean; sprint: boolean; };
```

### `FloatingCapsule3D`

```typescript
export type FloatingCapsule3D = { id: string; floating: z.output<typeof floatingSchema3D>; stepPhase: number; supported?: boolean; lastSupportTick?: number; ignoreSupportUntil?: number; grounded: boolean; steadyFrames: number; slopeNormal3D: Vector3D; hits: number; ground: string | null; facing3D: Vector3D; landed: { tick: number; drop: number; speed: number; ground: string; position3D: Vector3D; } | null; };
```

### `FloatingSettings3D`

```typescript
export type FloatingSettings3D = z.input<typeof floatingSchema3D>;
```

### `JointDescription3D`

```typescript
export type JointDescription3D = z.input<typeof jointSchema3D>;
```

### `JointHandle3D`

```typescript
export type JointHandle3D = number;
```

### `MovementSettings3D`

```typescript
export type MovementSettings3D = z.input<typeof movement>;
```

### `PhysicsEngine3D`

```typescript
export type PhysicsEngine3D = { [count]: number; };
```

### `PhysicsSettings3D`

```typescript
export type PhysicsSettings3D = Omit<z.input<typeof physicsSchema3D>, 'format'> & { format?: 1 | 2; };
```

### `PhysicsSource`

```typescript
export type PhysicsSource = Simulation | SimulationView | SimulationHost;
```

### `PhysicsTouch3D`

```typescript
export type PhysicsTouch = { area: string; body: string; phase: 'enter' | 'stay' | 'leave'; };
```

### `RagdollBone3D`

```typescript
export type RagdollBone3D = { readonly bone: string; readonly parent?: string; readonly shape: ShapeDescription3D; readonly mass: number; readonly joint?: RagdollJoint3D; };
```

### `RagdollJoint3D`

```typescript
export type RagdollJoint3D = { readonly type: 'ball'; } | { readonly type: 'hinge'; readonly axis3D: Vector3D; readonly limits?: { readonly min: number; readonly max: number; }; } | { readonly type: 'fixed'; };
```

### `SavedPhysics3D`

```typescript
export type SavedPhysics3D = WorldSnapshot & TouchState & { format: 1; ragdolls?: [string, Ragdoll][]; characters?: Record<string, Character3D>; movementFiles?: Record<string, string>; };
```

### `ShapeDescription3D`

```typescript
export type ShapeDescription3D = z.input<typeof shapeSchema3D>;
```

### `addBody3D`

```typescript
export declare function addBody3D(source: PhysicsSource, id: string, description: BodyDescription3D, position3D: Vector3D, rotation3D?: Quaternion, models?: Models, meshScale?: number): void;
```

### `addFloatingCapsule3D`

```typescript
export declare function addFloatingCapsule3D(source: PhysicsSource, id: string, position3D: Vector3D, settings?: FloatingSettings3D, movement?: MovementSettings3D): FloatingCapsule3D;
```

### `addJoint3D`

```typescript
export declare function addJoint3D(world: LiveWorld, joint: JointDescription3D): JointHandle3D;
```

### `addSceneBodies3D`

```typescript
addSceneBodies3D: (source: import("./shared/snapshot.ts").PhysicsSource, resolved: import("@automataframework/3d/scene").ResolvedScene, options?: { models?: Record<string, import("@automataframework/3d/scene").Model>; grow?(object: { model?: string | undefined; surface?: "mesh" | "splat" | undefined; id: string; parent?: string | undefined; position3D?: { x: number; y: number; z: number; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x: number; y: number; z: number; } | undefined; region?: { shape: "box"; size3D: { x: number; y: number; z: number; }; } | { shape: "sphere"; radius: number; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; prefab?: string | undefined; overrides?: Record<string, { model?: string | undefined; surface?: "mesh" | "splat" | undefined; position3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; rotation3D?: { x: number; y: number; z: number; w: number; } | undefined; scale3D?: { x?: number | undefined; y?: number | undefined; z?: number | undefined; } | undefined; visible?: boolean | undefined; tags?: string[] | undefined; components?: Record<string, unknown> | undefined; }> | undefined; components?: Record<string, unknown> | undefined; } & { fields: Record<string, "inherited" | "overridden">; world: import("@automataframework/3d/scene").Matrix4; visible: boolean; tags: string[]; position3D: NonNullable<import("@automataframework/3d/scene").SceneObject['position3D']>; rotation3D: NonNullable<import("@automataframework/3d/scene").SceneObject['rotation3D']>; scale3D: NonNullable<import("@automataframework/3d/scene").SceneObject['scale3D']>; }): number; }) => void
```

### `bodyPosition3D`

```typescript
bodyPosition3D: (source: PhysicsSource, id: string, into?: Vector3D) => Vector3D
```

### `bodyRotation3D`

```typescript
bodyRotation3D: (source: PhysicsSource, id: string, into?: Quaternion) => Quaternion
```

### `bodySchema3D`

```typescript
bodySchema3D: z.ZodObject<{ type: z.ZodEnum<{ kinematic: "kinematic"; rigidbody: "rigidbody"; static: "static"; }>; movedBy: z.ZodOptional<z.ZodEnum<{ position: "position"; velocity: "velocity"; }>>; lockRotation: z.ZodOptional<z.ZodBoolean>; gravityScale: z.ZodOptional<z.ZodNumber>; shapes: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"box">; size3D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"sphere">; radius: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"capsule">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"cylinder">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"mesh">; model: z.ZodString; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"hull">; points3D: z.ZodArray<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>], "shape">>; velocity3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>
```

### `bodyVelocity3D`

```typescript
bodyVelocity3D: (source: PhysicsSource, id: string, into?: Vector3D) => Vector3D
```

### `capsuleCameraTarget`

```typescript
export declare function capsuleCameraTarget(simulation: Simulation | SimulationView, capsule: FloatingCapsule3D): CameraTarget;
```

### `capsuleFeet`

```typescript
export declare function capsuleFeet(source: PhysicsSource, capsule: FloatingCapsule3D, into?: Vector3D): Vector3D;
```

### `capsuleRotation`

```typescript
export declare function capsuleRotation(capsule: Capsule, into?: Quaternion): Quaternion;
```

### `footsteps`

```typescript
export declare function footsteps(simulation: Simulation, capsule: { stepPhase: number; }, walked: number, { speed, walkShare, walkStepDistance, stepDistance }: Gait, impact: Impact, stride?: number): number;
```

### `jointSchema3D`

```typescript
jointSchema3D: z.ZodDiscriminatedUnion<[z.ZodObject<{ from: z.ZodString; to: z.ZodString; anchorFrom3D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>; anchorTo3D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>; type: z.ZodLiteral<"ball">; }, z.core.$strict>, z.ZodObject<{ from: z.ZodString; to: z.ZodString; anchorFrom3D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>; anchorTo3D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>; type: z.ZodLiteral<"hinge">; axis3D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>; limits: z.ZodOptional<z.ZodObject<{ min: z.ZodNumber; max: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>, z.ZodObject<{ from: z.ZodString; to: z.ZodString; anchorFrom3D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>; anchorTo3D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>; type: z.ZodLiteral<"fixed">; }, z.core.$strict>], "type">
```

### `landingMark`

```typescript
export declare function landingMark(source: PhysicsSource, capsule: Capsule, query: WorldQuery3D): import("@automataframework/core").WorldHit3D | null;
```

### `loadPhysics3D`

```typescript
export declare function loadPhysics3D(): Promise<PhysicsEngine3D>;
```

### `moveBodyTo3D`

```typescript
export declare function moveBodyTo3D(source: PhysicsSource, id: string, position3D: Vector3D, rotation3D?: Quaternion): void;
```

### `moveCharacter3D`

```typescript
export declare function moveCharacter3D(simulation: Simulation, name: string, input: CharacterInput3D): void;
```

### `moveFloatingCapsule3D`

```typescript
export declare function moveFloatingCapsule3D(source: PhysicsSource, capsule: Capsule, input: CharacterInput3D, tick: number, settings?: MovementSettings3D): void;
```

### `movement3D`

```typescript
export declare function movement3D(data: unknown): { format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "movement3D"; floating: { hoverFrequency: number; dampingRatio: number; heightTolerance: number; settleSpeed: number; edgeSlop: number; edgeSpeedBonus: number; edgeExtraSpeed: number; maxUpSpeed: number; maxDownSpeed: number; probeRays: 5 | 9; leanRays: number; groundedFrames: number; radius: number; height: number; hoverHeight: number; rayRing: number; reach: number; groundMask: string[]; }; movement: { dynamics: "linear" | "secondOrder"; responseFrequency: number; dampingRatio: number; groundedDampingMultiplier: number; groundedInitialResponse: number; airDampingMultiplier: number; airDeceleration: number; fallGravity: number | null | undefined; jumpIgnoreSupportTicks: number; supportGraceTicks: number; landAirTicks: number; landCooldownTicks: number; landStepUp: number | null; walkStepDistance: number; walkShare: number; stepDistance?: number | undefined; speed: number; acceleration: number; deceleration: number; airSteer: number; groundFriction: number; airFriction: number; slopeLimit: number; sprint: number; turnFrequency: number; turnDampingRatio: number; leanFrequency: number; leanDampingRatio: number; leanSupportTicks: number; turnRate: number; leanShare: number; leanMost: number; markReach: number; jumpSpeed: number; coyoteTicks: number; jumpBufferTicks: number; airJumps: number; landDrop: number; appearTicks: number; hopCut: number; apexSpeed: number; apexGravity: number; cornerNudge: number; }; };
```

### `movementSchema3D`

```typescript
movementSchema3D: z.ZodObject<{ format: z.ZodDefault<z.ZodLiteral<2>>; id: z.ZodDefault<z.ZodString>; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodDefault<z.ZodLiteral<"movement3D">>; floating: z.ZodPrefault<z.ZodObject<{ hoverFrequency: z.ZodDefault<z.ZodNumber>; dampingRatio: z.ZodDefault<z.ZodNumber>; heightTolerance: z.ZodDefault<z.ZodNumber>; settleSpeed: z.ZodDefault<z.ZodNumber>; edgeSlop: z.ZodDefault<z.ZodNumber>; edgeSpeedBonus: z.ZodDefault<z.ZodNumber>; edgeExtraSpeed: z.ZodDefault<z.ZodNumber>; maxUpSpeed: z.ZodDefault<z.ZodNumber>; maxDownSpeed: z.ZodDefault<z.ZodNumber>; probeRays: z.ZodDefault<z.ZodUnion<readonly [z.ZodLiteral<5>, z.ZodLiteral<9>]>>; leanRays: z.ZodDefault<z.ZodInt>; groundedFrames: z.ZodDefault<z.ZodInt>; radius: z.ZodDefault<z.ZodNumber>; height: z.ZodDefault<z.ZodNumber>; hoverHeight: z.ZodDefault<z.ZodNumber>; rayRing: z.ZodDefault<z.ZodNumber>; reach: z.ZodDefault<z.ZodNumber>; groundMask: z.ZodDefault<z.ZodArray<z.ZodString>>; }, z.core.$strict>>; movement: z.ZodPrefault<z.ZodObject<{ dynamics: z.ZodDefault<z.ZodEnum<{ linear: "linear"; secondOrder: "secondOrder"; }>>; responseFrequency: z.ZodDefault<z.ZodNumber>; dampingRatio: z.ZodDefault<z.ZodNumber>; groundedDampingMultiplier: z.ZodDefault<z.ZodNumber>; groundedInitialResponse: z.ZodDefault<z.ZodNumber>; airDampingMultiplier: z.ZodDefault<z.ZodNumber>; airDeceleration: z.ZodDefault<z.ZodNumber>; fallGravity: z.ZodDefault<z.ZodNullable<z.ZodNumber>> | z.ZodOptional<z.ZodNumber>; jumpIgnoreSupportTicks: z.ZodDefault<z.ZodInt>; supportGraceTicks: z.ZodDefault<z.ZodInt>; landAirTicks: z.ZodDefault<z.ZodInt>; landCooldownTicks: z.ZodDefault<z.ZodInt>; landStepUp: z.ZodDefault<z.ZodNullable<z.ZodNumber>>; walkStepDistance: z.ZodDefault<z.ZodNumber>; walkShare: z.ZodDefault<z.ZodNumber>; stepDistance: z.ZodOptional<z.ZodNumber>; speed: z.ZodDefault<z.ZodNumber>; acceleration: z.ZodDefault<z.ZodNumber>; deceleration: z.ZodDefault<z.ZodNumber>; airSteer: z.ZodDefault<z.ZodNumber>; groundFriction: z.ZodDefault<z.ZodNumber>; airFriction: z.ZodDefault<z.ZodNumber>; slopeLimit: z.ZodDefault<z.ZodNumber>; sprint: z.ZodDefault<z.ZodNumber>; turnFrequency: z.ZodDefault<z.ZodNumber>; turnDampingRatio: z.ZodDefault<z.ZodNumber>; leanFrequency: z.ZodDefault<z.ZodNumber>; leanDampingRatio: z.ZodDefault<z.ZodNumber>; leanSupportTicks: z.ZodDefault<z.ZodInt>; turnRate: z.ZodDefault<z.ZodNumber>; leanShare: z.ZodDefault<z.ZodNumber>; leanMost: z.ZodDefault<z.ZodNumber>; markReach: z.ZodDefault<z.ZodNumber>; jumpSpeed: z.ZodDefault<z.ZodNumber>; coyoteTicks: z.ZodDefault<z.ZodInt>; jumpBufferTicks: z.ZodDefault<z.ZodInt>; airJumps: z.ZodDefault<z.ZodInt>; landDrop: z.ZodDefault<z.ZodNumber>; appearTicks: z.ZodDefault<z.ZodInt>; hopCut: z.ZodDefault<z.ZodNumber>; apexSpeed: z.ZodDefault<z.ZodNumber>; apexGravity: z.ZodDefault<z.ZodNumber>; cornerNudge: z.ZodDefault<z.ZodNumber>; }, z.core.$strict>>; }, z.core.$strict>
```

### `physics3D`

```typescript
export declare function physics3D(data: unknown): { format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "physics3D"; gravity3D?: { x: number; y: number; z: number; } | undefined; layers: string[]; };
```

### `physicsComponents3D`

```typescript
physicsComponents3D: Readonly<{ characterController3D: z.ZodObject<{ movement: z.ZodOptional<z.ZodString>; }, z.core.$strict>; body3D: z.ZodObject<{ type: z.ZodEnum<{ kinematic: "kinematic"; rigidbody: "rigidbody"; static: "static"; }>; movedBy: z.ZodOptional<z.ZodEnum<{ position: "position"; velocity: "velocity"; }>>; lockRotation: z.ZodOptional<z.ZodBoolean>; gravityScale: z.ZodOptional<z.ZodNumber>; shapes: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"box">; size3D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"sphere">; radius: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"capsule">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"cylinder">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"mesh">; model: z.ZodString; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"hull">; points3D: z.ZodArray<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>], "shape">>; velocity3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>; region3D: z.ZodObject<{ layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; }, z.core.$strict>; }>
```

### `physicsKinds3D`

```typescript
physicsKinds3D: Readonly<{ physics3D: import("@automataframework/core").ContentKind<{ format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "physics3D"; gravity3D?: { x: number; y: number; z: number; } | undefined; layers: string[]; }>; movement3D: { name: string; fromLegacy?(file: unknown): unknown; upgrades?: Readonly<Record<number, (old: unknown) => unknown>>; format: number; path: string; schema: import("zod").ZodType<{ format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "movement3D"; floating: { hoverFrequency: number; dampingRatio: number; heightTolerance: number; settleSpeed: number; edgeSlop: number; edgeSpeedBonus: number; edgeExtraSpeed: number; maxUpSpeed: number; maxDownSpeed: number; probeRays: 5 | 9; leanRays: number; groundedFrames: number; radius: number; height: number; hoverHeight: number; rayRing: number; reach: number; groundMask: string[]; }; movement: { dynamics: "linear" | "secondOrder"; responseFrequency: number; dampingRatio: number; groundedDampingMultiplier: number; groundedInitialResponse: number; airDampingMultiplier: number; airDeceleration: number; fallGravity: number | null | undefined; jumpIgnoreSupportTicks: number; supportGraceTicks: number; landAirTicks: number; landCooldownTicks: number; landStepUp: number | null; walkStepDistance: number; walkShare: number; stepDistance?: number | undefined; speed: number; acceleration: number; deceleration: number; airSteer: number; groundFriction: number; airFriction: number; slopeLimit: number; sprint: number; turnFrequency: number; turnDampingRatio: number; leanFrequency: number; leanDampingRatio: number; leanSupportTicks: number; turnRate: number; leanShare: number; leanMost: number; markReach: number; jumpSpeed: number; coyoteTicks: number; jumpBufferTicks: number; airJumps: number; landDrop: number; appearTicks: number; hopCut: number; apexSpeed: number; apexGravity: number; cornerNudge: number; }; }, unknown, import("zod/v4/core").$ZodTypeInternals<{ format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "movement3D"; floating: { hoverFrequency: number; dampingRatio: number; heightTolerance: number; settleSpeed: number; edgeSlop: number; edgeSpeedBonus: number; edgeExtraSpeed: number; maxUpSpeed: number; maxDownSpeed: number; probeRays: 5 | 9; leanRays: number; groundedFrames: number; radius: number; height: number; hoverHeight: number; rayRing: number; reach: number; groundMask: string[]; }; movement: { dynamics: "linear" | "secondOrder"; responseFrequency: number; dampingRatio: number; groundedDampingMultiplier: number; groundedInitialResponse: number; airDampingMultiplier: number; airDeceleration: number; fallGravity: number | null | undefined; jumpIgnoreSupportTicks: number; supportGraceTicks: number; landAirTicks: number; landCooldownTicks: number; landStepUp: number | null; walkStepDistance: number; walkShare: number; stepDistance?: number | undefined; speed: number; acceleration: number; deceleration: number; airSteer: number; groundFriction: number; airFriction: number; slopeLimit: number; sprint: number; turnFrequency: number; turnDampingRatio: number; leanFrequency: number; leanDampingRatio: number; leanSupportTicks: number; turnRate: number; leanShare: number; leanMost: number; markReach: number; jumpSpeed: number; coyoteTicks: number; jumpBufferTicks: number; airJumps: number; landDrop: number; appearTicks: number; hopCut: number; apexSpeed: number; apexGravity: number; cornerNudge: number; }; }, unknown>>; validateSet?(files: readonly unknown[], actions: ReadonlyMap<string, { params: import("zod").ZodType; }>): void; moreReferences?(value: { format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "movement3D"; floating: { hoverFrequency: number; dampingRatio: number; heightTolerance: number; settleSpeed: number; edgeSlop: number; edgeSpeedBonus: number; edgeExtraSpeed: number; maxUpSpeed: number; maxDownSpeed: number; probeRays: 5 | 9; leanRays: number; groundedFrames: number; radius: number; height: number; hoverHeight: number; rayRing: number; reach: number; groundMask: string[]; }; movement: { dynamics: "linear" | "secondOrder"; responseFrequency: number; dampingRatio: number; groundedDampingMultiplier: number; groundedInitialResponse: number; airDampingMultiplier: number; airDeceleration: number; fallGravity: number | null | undefined; jumpIgnoreSupportTicks: number; supportGraceTicks: number; landAirTicks: number; landCooldownTicks: number; landStepUp: number | null; walkStepDistance: number; walkShare: number; stepDistance?: number | undefined; speed: number; acceleration: number; deceleration: number; airSteer: number; groundFriction: number; airFriction: number; slopeLimit: number; sprint: number; turnFrequency: number; turnDampingRatio: number; leanFrequency: number; leanDampingRatio: number; leanSupportTicks: number; turnRate: number; leanShare: number; leanMost: number; markReach: number; jumpSpeed: number; coyoteTicks: number; jumpBufferTicks: number; airJumps: number; landDrop: number; appearTicks: number; hopCut: number; apexSpeed: number; apexGravity: number; cornerNudge: number; }; }): readonly import("@automataframework/core").Reference[]; check?(value: { format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "movement3D"; floating: { hoverFrequency: number; dampingRatio: number; heightTolerance: number; settleSpeed: number; edgeSlop: number; edgeSpeedBonus: number; edgeExtraSpeed: number; maxUpSpeed: number; maxDownSpeed: number; probeRays: 5 | 9; leanRays: number; groundedFrames: number; radius: number; height: number; hoverHeight: number; rayRing: number; reach: number; groundMask: string[]; }; movement: { dynamics: "linear" | "secondOrder"; responseFrequency: number; dampingRatio: number; groundedDampingMultiplier: number; groundedInitialResponse: number; airDampingMultiplier: number; airDeceleration: number; fallGravity: number | null | undefined; jumpIgnoreSupportTicks: number; supportGraceTicks: number; landAirTicks: number; landCooldownTicks: number; landStepUp: number | null; walkStepDistance: number; walkShare: number; stepDistance?: number | undefined; speed: number; acceleration: number; deceleration: number; airSteer: number; groundFriction: number; airFriction: number; slopeLimit: number; sprint: number; turnFrequency: number; turnDampingRatio: number; leanFrequency: number; leanDampingRatio: number; leanSupportTicks: number; turnRate: number; leanShare: number; leanMost: number; markReach: number; jumpSpeed: number; coyoteTicks: number; jumpBufferTicks: number; airJumps: number; landDrop: number; appearTicks: number; hopCut: number; apexSpeed: number; apexGravity: number; cornerNudge: number; }; }, project: import("@automataframework/core").ProjectView): readonly import("@automataframework/core").ContentProblem[]; explain?(issue: import("zod/v4/core").$ZodIssue, file: unknown): import("@automataframework/core").Explanation | readonly import("@automataframework/core").Explanation[] | undefined; parse: typeof movement3D; }; }>
```

### `physicsModule3D`

```typescript
export declare function physicsModule3D(engine: PhysicsEngine3D, settings?: (simulation: Simulation) => PhysicsSettings3D): Module;
```

### `physicsSchema3D`

```typescript
physicsSchema3D: z.ZodObject<{ format: z.ZodDefault<z.ZodLiteral<2>>; id: z.ZodDefault<z.ZodString>; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodDefault<z.ZodLiteral<"physics3D">>; gravity3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; layers: z.ZodDefault<z.ZodArray<z.ZodString>>; }, z.core.$strict>
```

### `physicsStats3D`

```typescript
physicsStats3D: (engine: PhysicsEngine3D) => { worlds: number; }
```

### `placeBody3D`

```typescript
export declare function placeBody3D(source: PhysicsSource, id: string, position3D: Vector3D, rotation3D?: Quaternion): void;
```

### `ragdollBones`

```typescript
export declare function ragdollBones(rig: Rig, joints: readonly string[]): RagdollBone3D[];
```

### `readRagdoll3D`

```typescript
export declare function readRagdoll3D(world: LiveWorld, id: string): readonly BonePose3D[];
```

### `removeBody3D`

```typescript
export declare function removeBody3D(source: PhysicsSource, id: string): void;
```

### `removeJoint3D`

```typescript
export declare function removeJoint3D(world: LiveWorld, joint: JointHandle3D): void;
```

### `resetFloatingCapsule3D`

```typescript
export declare function resetFloatingCapsule3D(simulation: Simulation, capsule: FloatingCapsule3D, position3D?: Vector3D): void;
```

### `setBodyAngularVelocity`

```typescript
export declare function setBodyAngularVelocity(source: PhysicsSource, id: string, angularVelocity3D: Vector3D): void;
```

### `setBodyGravityScale3D`

```typescript
export declare function setBodyGravityScale3D(source: PhysicsSource, id: string, scale: number): void;
```

### `setBodyVelocity3D`

```typescript
export declare function setBodyVelocity3D(source: PhysicsSource, id: string, velocity3D: Vector3D): void;
```

### `setShapeEnabled3D`

```typescript
export declare function setShapeEnabled3D(source: PhysicsSource, id: string, shape: number | 'all', enabled: boolean): void;
```

### `shapeSchema3D`

```typescript
shapeSchema3D: z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"box">; size3D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"sphere">; radius: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"capsule">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"cylinder">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"mesh">; model: z.ZodString; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"hull">; points3D: z.ZodArray<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>], "shape">
```

### `startRagdoll3D`

```typescript
export declare function startRagdoll3D(world: LiveWorld, id: string, bones: readonly RagdollBone3D[], pose: readonly BonePose3D[], push3D?: Vector3D): void;
```

### `stopRagdoll3D`

```typescript
export declare function stopRagdoll3D(world: LiveWorld, id: string): void;
```

### `touches3D`

```typescript
export declare function touches3D(source: PhysicsSource): readonly PhysicsTouch3D[];
```

### `updateFloatingCapsule`

```typescript
export declare function updateFloatingCapsule(source: PhysicsSource, capsule: FloatingCapsule3D, settings?: FloatingSettings3D): void;
```

### `worldQuery3D`

```typescript
export declare function worldQuery3D(source: PhysicsSource): WorldQuery3D;
```

## `@automataframework/physics/2d`

### `BodyDescription2D`

```typescript
export type BodyDescription2D = DeepReadonly<z.input<typeof bodySchema2D>>;
```

### `BodyType`

```typescript
export type BodyType = z.infer<typeof bodyType>;
```

### `CharacterController2D`

```typescript
export type CharacterController2D = z.input<typeof characterController2D>;
```

### `CharacterInput2D`

```typescript
export type CharacterInput2D = { direction2D: Vector2D; jumpHeld: boolean; jumpPressed: boolean; dropDown: boolean; };
```

### `FloatingCapsule2D`

```typescript
export type FloatingCapsule2D = { id: string; mode: 'sideView' | 'topDown'; floating: z.output<typeof floating>; jump: JumpTimers; air: { ticks: number; peak: number; fallSpeed: number; takeoff?: number; }; lastLandTick?: number; steering?: { acceleration2D: Vector2D; previousTarget2D: Vector2D; }; crushedTicks: number; supported?: boolean; lastSupportTick?: number; ignoreSupportUntil?: number; grounded: boolean; steadyFrames: number; hits: number; ground: string | null; slopeNormal2D: Vector2D; facing2D: Vector2D; standingOn: string | null; dropUntil: number; landed: { tick: number; drop: number; speed: number; ground: string; position2D: Vector2D; } | null; appeared: number; stepPhase: number; };
```

### `FloatingSettings2D`

```typescript
export type FloatingSettings2D = DeepReadonly<z.input<typeof floating>>;
```

### `Movement2D`

```typescript
export type Movement2D = Pick<z.output<typeof movementSchema2D>, 'id' | 'uid' | 'format' | 'kind'> & { mode?: 'sideView' | 'topDown'; floating?: FloatingSettings2D; movement?: MovementSettings2D; };
```

### `MovementSettings2D`

```typescript
export type MovementSettings2D = z.input<typeof movementRules>;
```

### `PhysicsEngine2D`

```typescript
export type PhysicsEngine2D = { [worlds]: number; };
```

### `PhysicsSettings2D`

```typescript
export type PhysicsSettings2D = z.input<typeof physicsSchema2D>;
```

### `PhysicsSource`

```typescript
export type PhysicsSource = Simulation | SimulationView | SimulationHost;
```

### `PhysicsTouch2D`

```typescript
export type PhysicsTouch = { area: string; body: string; phase: 'enter' | 'stay' | 'leave'; };
```

### `SavedPhysics2D`

```typescript
export type SavedPhysics2D = z.output<typeof base> & { characters?: Record<string, FloatingCapsule2D>; movementFiles?: Record<string, string>; };
```

### `ShapeDescription2D`

```typescript
export type ShapeDescription2D = DeepReadonly<z.input<typeof shapeSchema2D>>;
```

### `addBody2D`

```typescript
export declare function addBody2D(source: PhysicsSource, id: string, description: BodyDescription2D, position2D: Vector2D, rotation?: number): void;
```

### `addFloatingCapsule2D`

```typescript
export declare function addFloatingCapsule2D(source: PhysicsSource, id: string, position2D: Vector2D, settings?: Pick<Movement2D, 'mode' | 'floating' | 'movement'>): FloatingCapsule2D;
```

### `addSceneBodies2D`

```typescript
export declare function addSceneBodies2D(source: PhysicsSource, scene: Readonly<Scene2D>): void; export declare function addSceneBodies2D(source: PhysicsSource, scene: DeepReadonly<Scene2D>): void;
```

### `addTilemapColliders2D`

```typescript
export declare function addTilemapColliders2D(source: PhysicsSource, tilemap: string | DeepReadonly<Tilemap2D>, options?: Options): void;
```

### `applyBodyImpulse2D`

```typescript
export declare function applyBodyImpulse2D(source: PhysicsSource, id: string, impulse2D: Vector2D): void;
```

### `bodyPosition2D`

```typescript
export declare function bodyPosition2D(source: PhysicsSource, id: string, into?: Vector2D): Vector2D;
```

### `bodyRotation2D`

```typescript
export declare function bodyRotation2D(source: PhysicsSource, id: string): number;
```

### `bodySchema2D`

```typescript
bodySchema2D: z.ZodObject<{ type: z.ZodEnum<{ kinematic: "kinematic"; rigidbody: "rigidbody"; static: "static"; }>; movedBy: z.ZodOptional<z.ZodEnum<{ position: "position"; velocity: "velocity"; }>>; lockRotation: z.ZodOptional<z.ZodBoolean>; gravityScale: z.ZodOptional<z.ZodNumber>; shapes: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"box">; size2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"circle">; radius: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"capsule">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"hull">; points2D: z.ZodArray<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>], "shape">>; velocity2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; linearDamping: z.ZodOptional<z.ZodNumber>; angularDamping: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>
```

### `bodyVelocity2D`

```typescript
export declare function bodyVelocity2D(source: PhysicsSource, id: string, into?: Vector2D): Vector2D;
```

### `loadPhysics2D`

```typescript
export declare function loadPhysics2D(): Promise<PhysicsEngine2D>;
```

### `moveBodyTo2D`

```typescript
export declare function moveBodyTo2D(source: PhysicsSource, id: string, position2D: Vector2D, rotation?: number): void;
```

### `moveCharacter2D`

```typescript
export declare function moveCharacter2D(simulation: Simulation, name: string, input: CharacterInput2D, options: { reportGrounded: true; }): { status: 'free' | 'crushed'; grounded: boolean; }; export declare function moveCharacter2D(simulation: Simulation, name: string, input: CharacterInput2D): 'free' | 'crushed';
```

### `moveFloatingCapsule2D`

```typescript
export declare function moveFloatingCapsule2D(source: PhysicsSource, capsule: FloatingCapsule2D, input: CharacterInput2D, tick: number, settings?: MovementSettings2D): 'free' | 'crushed';
```

### `movement2D`

```typescript
export declare function movement2D(data: unknown): { format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "movement2D"; mode: "sideView" | "topDown"; floating: { radius: number; height: number; hoverHeight: number; raySpan: number; reach: number; hoverFrequency: number; crushTicks: number; dampingRatio: number; heightTolerance: number; settleSpeed: number; maxUpSpeed: number; maxDownSpeed: number; groundedFrames: number; groundMask: string[]; }; movement: { dynamics: "linear" | "secondOrder"; responseFrequency: number; dampingRatio: number; groundedDampingMultiplier: number; groundedInitialResponse: number; airDampingMultiplier: number; airDeceleration: number; fallGravity: number | null | undefined; jumpIgnoreSupportTicks: number; supportGraceTicks: number; landAirTicks: number; landCooldownTicks: number; landStepUp: number | null; walkStepDistance: number; walkShare: number; speed: number; acceleration: number; deceleration: number; airSteer: number; groundFriction: number; airFriction: number; slopeLimit: number; jumpSpeed: number; coyoteTicks: number; jumpBufferTicks: number; airJumps: number; hopCut: number; apexSpeed: number; apexGravity: number; cornerNudge: number; dropTicks: number; wallSlideSpeed?: number | undefined; wallJump?: { away: number; up: number; } | undefined; landDrop?: number | undefined; appearTicks: number; stepDistance?: number | undefined; }; };
```

### `movementSchema2D`

```typescript
movementSchema2D: z.ZodObject<{ format: z.ZodDefault<z.ZodLiteral<2>>; id: z.ZodDefault<z.ZodString>; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodDefault<z.ZodLiteral<"movement2D">>; mode: z.ZodDefault<z.ZodEnum<{ sideView: "sideView"; topDown: "topDown"; }>>; floating: z.ZodPrefault<z.ZodObject<{ radius: z.ZodDefault<z.ZodNumber>; height: z.ZodDefault<z.ZodNumber>; hoverHeight: z.ZodDefault<z.ZodNumber>; raySpan: z.ZodDefault<z.ZodNumber>; reach: z.ZodDefault<z.ZodNumber>; hoverFrequency: z.ZodDefault<z.ZodNumber>; crushTicks: z.ZodDefault<z.ZodInt>; dampingRatio: z.ZodDefault<z.ZodNumber>; heightTolerance: z.ZodDefault<z.ZodNumber>; settleSpeed: z.ZodDefault<z.ZodNumber>; maxUpSpeed: z.ZodDefault<z.ZodNumber>; maxDownSpeed: z.ZodDefault<z.ZodNumber>; groundedFrames: z.ZodDefault<z.ZodInt>; groundMask: z.ZodDefault<z.ZodArray<z.ZodString>>; }, z.core.$strict>>; movement: z.ZodPrefault<z.ZodObject<{ dynamics: z.ZodDefault<z.ZodEnum<{ linear: "linear"; secondOrder: "secondOrder"; }>>; responseFrequency: z.ZodDefault<z.ZodNumber>; dampingRatio: z.ZodDefault<z.ZodNumber>; groundedDampingMultiplier: z.ZodDefault<z.ZodNumber>; groundedInitialResponse: z.ZodDefault<z.ZodNumber>; airDampingMultiplier: z.ZodDefault<z.ZodNumber>; airDeceleration: z.ZodDefault<z.ZodNumber>; fallGravity: z.ZodDefault<z.ZodNullable<z.ZodNumber>> | z.ZodOptional<z.ZodNumber>; jumpIgnoreSupportTicks: z.ZodDefault<z.ZodInt>; supportGraceTicks: z.ZodDefault<z.ZodInt>; landAirTicks: z.ZodDefault<z.ZodInt>; landCooldownTicks: z.ZodDefault<z.ZodInt>; landStepUp: z.ZodDefault<z.ZodNullable<z.ZodNumber>>; walkStepDistance: z.ZodDefault<z.ZodNumber>; walkShare: z.ZodDefault<z.ZodNumber>; speed: z.ZodDefault<z.ZodNumber>; acceleration: z.ZodDefault<z.ZodNumber>; deceleration: z.ZodDefault<z.ZodNumber>; airSteer: z.ZodDefault<z.ZodNumber>; groundFriction: z.ZodDefault<z.ZodNumber>; airFriction: z.ZodDefault<z.ZodNumber>; slopeLimit: z.ZodDefault<z.ZodNumber>; jumpSpeed: z.ZodDefault<z.ZodNumber>; coyoteTicks: z.ZodDefault<z.ZodInt>; jumpBufferTicks: z.ZodDefault<z.ZodInt>; airJumps: z.ZodDefault<z.ZodInt>; hopCut: z.ZodDefault<z.ZodNumber>; apexSpeed: z.ZodDefault<z.ZodNumber>; apexGravity: z.ZodDefault<z.ZodNumber>; cornerNudge: z.ZodDefault<z.ZodNumber>; dropTicks: z.ZodDefault<z.ZodInt>; wallSlideSpeed: z.ZodOptional<z.ZodNumber>; wallJump: z.ZodOptional<z.ZodObject<{ away: z.ZodNumber; up: z.ZodNumber; }, z.core.$strict>>; landDrop: z.ZodOptional<z.ZodNumber>; appearTicks: z.ZodDefault<z.ZodInt>; stepDistance: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; }, z.core.$strict>
```

### `physics2D`

```typescript
export declare function physics2D(data: unknown): { format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "physics2D"; pixelsPerMetre: number; layers: string[]; gravity2D: { x: number; y: number; }; };
```

### `physicsComponents2D`

```typescript
physicsComponents2D: Readonly<{ body2D: z.ZodObject<{ type: z.ZodEnum<{ kinematic: "kinematic"; rigidbody: "rigidbody"; static: "static"; }>; movedBy: z.ZodOptional<z.ZodEnum<{ position: "position"; velocity: "velocity"; }>>; lockRotation: z.ZodOptional<z.ZodBoolean>; gravityScale: z.ZodOptional<z.ZodNumber>; shapes: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"box">; size2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"circle">; radius: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"capsule">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"hull">; points2D: z.ZodArray<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>], "shape">>; velocity2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; linearDamping: z.ZodOptional<z.ZodNumber>; angularDamping: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>; characterController2D: z.ZodObject<{ movement: z.ZodOptional<z.ZodString>; }, z.core.$strict>; }>
```

### `physicsKinds2D`

```typescript
physicsKinds2D: Readonly<{ physics2D: ContentKind<{ format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "physics2D"; pixelsPerMetre: number; gravity2D?: { x: number; y: number; } | undefined; layers: string[]; }>; movement2D: ContentKind<{ format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "movement2D"; mode: "sideView" | "topDown"; floating: { radius: number; height: number; hoverHeight: number; raySpan: number; reach: number; hoverFrequency: number; crushTicks: number; dampingRatio: number; heightTolerance: number; settleSpeed: number; maxUpSpeed: number; maxDownSpeed: number; groundedFrames: number; groundMask: string[]; }; movement: { dynamics: "linear" | "secondOrder"; responseFrequency: number; dampingRatio: number; groundedDampingMultiplier: number; groundedInitialResponse: number; airDampingMultiplier: number; airDeceleration: number; fallGravity: number | null | undefined; jumpIgnoreSupportTicks: number; supportGraceTicks: number; landAirTicks: number; landCooldownTicks: number; landStepUp: number | null; walkStepDistance: number; walkShare: number; speed: number; acceleration: number; deceleration: number; airSteer: number; groundFriction: number; airFriction: number; slopeLimit: number; jumpSpeed: number; coyoteTicks: number; jumpBufferTicks: number; airJumps: number; hopCut: number; apexSpeed: number; apexGravity: number; cornerNudge: number; dropTicks: number; wallSlideSpeed?: number | undefined; wallJump?: { away: number; up: number; } | undefined; landDrop?: number | undefined; appearTicks: number; stepDistance?: number | undefined; }; }>; }>
```

### `physicsModule2D`

```typescript
export declare function physicsModule2D(engine: PhysicsEngine2D, settings?: (simulation: Simulation) => PhysicsSettings2D): Module;
```

### `physicsSchema2D`

```typescript
physicsSchema2D: z.ZodObject<{ format: z.ZodDefault<z.ZodLiteral<1>>; id: z.ZodDefault<z.ZodString>; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodDefault<z.ZodLiteral<"physics2D">>; pixelsPerMetre: z.ZodDefault<z.ZodNumber>; gravity2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; layers: z.ZodDefault<z.ZodArray<z.ZodString>>; }, z.core.$strict>
```

### `physicsStats2D`

```typescript
physicsStats2D: (engine: PhysicsEngine2D) => { worlds: number; }
```

### `placeBody2D`

```typescript
export declare function placeBody2D(source: PhysicsSource, id: string, position2D: Vector2D, rotation?: number): void;
```

### `removeBody2D`

```typescript
export declare function removeBody2D(source: PhysicsSource, id: string): void;
```

### `resetFloatingCapsule2D`

```typescript
export declare function resetFloatingCapsule2D(simulation: Simulation, capsule: FloatingCapsule2D, position2D?: Vector2D): void;
```

### `setBodyGravityScale2D`

```typescript
export declare function setBodyGravityScale2D(source: PhysicsSource, id: string, scale: number): void;
```

### `setBodyVelocity2D`

```typescript
export declare function setBodyVelocity2D(source: PhysicsSource, id: string, velocity2D: Vector2D): void;
```

### `setShapeEnabled2D`

```typescript
export declare function setShapeEnabled2D(source: PhysicsSource, id: string, shape: number, enabled: boolean): void;
```

### `shapeSchema2D`

```typescript
shapeSchema2D: z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"box">; size2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"circle">; radius: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"capsule">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"hull">; points2D: z.ZodArray<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>], "shape">
```

### `touches2D`

```typescript
export declare function touches2D(source: PhysicsSource): readonly PhysicsTouch[];
```

### `worldQuery2D`

```typescript
export declare function worldQuery2D(source: PhysicsSource): WorldQuery2D;
```

## `@automataframework/physics/kinds`

### `BodyDescription2D`

```typescript
export type BodyDescription2D = DeepReadonly<z.input<typeof bodySchema2D>>;
```

### `BodyDescription3D`

```typescript
export type BodyDescription3D = z.input<typeof bodySchema3D>;
```

### `BodyType`

```typescript
export type BodyType = z.infer<typeof bodyType>;
```

### `CharacterController2D`

```typescript
export type CharacterController2D = z.input<typeof characterController2D>;
```

### `CharacterController3D`

```typescript
export type CharacterController3D = z.input<typeof physicsComponents3D.characterController3D>;
```

### `CharacterInput2D`

```typescript
export type CharacterInput2D = { direction2D: Vector2D; jumpHeld: boolean; jumpPressed: boolean; dropDown: boolean; };
```

### `FloatingCapsule2D`

```typescript
export type FloatingCapsule2D = { id: string; mode: 'sideView' | 'topDown'; floating: z.output<typeof floating>; jump: JumpTimers; air: { ticks: number; peak: number; fallSpeed: number; takeoff?: number; }; lastLandTick?: number; steering?: { acceleration2D: Vector2D; previousTarget2D: Vector2D; }; crushedTicks: number; supported?: boolean; lastSupportTick?: number; ignoreSupportUntil?: number; grounded: boolean; steadyFrames: number; hits: number; ground: string | null; slopeNormal2D: Vector2D; facing2D: Vector2D; standingOn: string | null; dropUntil: number; landed: { tick: number; drop: number; speed: number; ground: string; position2D: Vector2D; } | null; appeared: number; stepPhase: number; };
```

### `FloatingCapsule3D`

```typescript
export type FloatingCapsule3D = { id: string; floating: z.output<typeof floatingSchema3D>; stepPhase: number; supported?: boolean; lastSupportTick?: number; ignoreSupportUntil?: number; grounded: boolean; steadyFrames: number; slopeNormal3D: Vector3D; hits: number; ground: string | null; facing3D: Vector3D; landed: { tick: number; drop: number; speed: number; ground: string; position3D: Vector3D; } | null; };
```

### `FloatingSettings2D`

```typescript
export type FloatingSettings2D = DeepReadonly<z.input<typeof floating>>;
```

### `FloatingSettings3D`

```typescript
export type FloatingSettings3D = z.input<typeof floatingSchema3D>;
```

### `Movement2D`

```typescript
export type Movement2D = Pick<z.output<typeof movementSchema2D>, 'id' | 'uid' | 'format' | 'kind'> & { mode?: 'sideView' | 'topDown'; floating?: FloatingSettings2D; movement?: MovementSettings2D; };
```

### `MovementSettings2D`

```typescript
export type MovementSettings2D = z.input<typeof movementRules>;
```

### `MovementSettings3D`

```typescript
export type MovementSettings3D = z.input<typeof movement>;
```

### `PhysicsSettings2D`

```typescript
export type PhysicsSettings2D = z.input<typeof physicsSchema2D>;
```

### `PhysicsSettings3D`

```typescript
export type PhysicsSettings3D = Omit<z.input<typeof physicsSchema3D>, 'format'> & { format?: 1 | 2; };
```

### `ShapeDescription2D`

```typescript
export type ShapeDescription2D = DeepReadonly<z.input<typeof shapeSchema2D>>;
```

### `ShapeDescription3D`

```typescript
export type ShapeDescription3D = z.input<typeof shapeSchema3D>;
```

### `bodySchema2D`

```typescript
bodySchema2D: z.ZodObject<{ type: z.ZodEnum<{ kinematic: "kinematic"; rigidbody: "rigidbody"; static: "static"; }>; movedBy: z.ZodOptional<z.ZodEnum<{ position: "position"; velocity: "velocity"; }>>; lockRotation: z.ZodOptional<z.ZodBoolean>; gravityScale: z.ZodOptional<z.ZodNumber>; shapes: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"box">; size2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"circle">; radius: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"capsule">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"hull">; points2D: z.ZodArray<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>], "shape">>; velocity2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; linearDamping: z.ZodOptional<z.ZodNumber>; angularDamping: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>
```

### `bodySchema3D`

```typescript
bodySchema3D: z.ZodObject<{ type: z.ZodEnum<{ kinematic: "kinematic"; rigidbody: "rigidbody"; static: "static"; }>; movedBy: z.ZodOptional<z.ZodEnum<{ position: "position"; velocity: "velocity"; }>>; lockRotation: z.ZodOptional<z.ZodBoolean>; gravityScale: z.ZodOptional<z.ZodNumber>; shapes: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"box">; size3D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"sphere">; radius: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"capsule">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"cylinder">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"mesh">; model: z.ZodString; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"hull">; points3D: z.ZodArray<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>], "shape">>; velocity3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>
```

### `movement2D`

```typescript
export declare function movement2D(data: unknown): { format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "movement2D"; mode: "sideView" | "topDown"; floating: { radius: number; height: number; hoverHeight: number; raySpan: number; reach: number; hoverFrequency: number; crushTicks: number; dampingRatio: number; heightTolerance: number; settleSpeed: number; maxUpSpeed: number; maxDownSpeed: number; groundedFrames: number; groundMask: string[]; }; movement: { dynamics: "linear" | "secondOrder"; responseFrequency: number; dampingRatio: number; groundedDampingMultiplier: number; groundedInitialResponse: number; airDampingMultiplier: number; airDeceleration: number; fallGravity: number | null | undefined; jumpIgnoreSupportTicks: number; supportGraceTicks: number; landAirTicks: number; landCooldownTicks: number; landStepUp: number | null; walkStepDistance: number; walkShare: number; speed: number; acceleration: number; deceleration: number; airSteer: number; groundFriction: number; airFriction: number; slopeLimit: number; jumpSpeed: number; coyoteTicks: number; jumpBufferTicks: number; airJumps: number; hopCut: number; apexSpeed: number; apexGravity: number; cornerNudge: number; dropTicks: number; wallSlideSpeed?: number | undefined; wallJump?: { away: number; up: number; } | undefined; landDrop?: number | undefined; appearTicks: number; stepDistance?: number | undefined; }; };
```

### `movement3D`

```typescript
export declare function movement3D(data: unknown): { format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "movement3D"; floating: { hoverFrequency: number; dampingRatio: number; heightTolerance: number; settleSpeed: number; edgeSlop: number; edgeSpeedBonus: number; edgeExtraSpeed: number; maxUpSpeed: number; maxDownSpeed: number; probeRays: 5 | 9; leanRays: number; groundedFrames: number; radius: number; height: number; hoverHeight: number; rayRing: number; reach: number; groundMask: string[]; }; movement: { dynamics: "linear" | "secondOrder"; responseFrequency: number; dampingRatio: number; groundedDampingMultiplier: number; groundedInitialResponse: number; airDampingMultiplier: number; airDeceleration: number; fallGravity: number | null | undefined; jumpIgnoreSupportTicks: number; supportGraceTicks: number; landAirTicks: number; landCooldownTicks: number; landStepUp: number | null; walkStepDistance: number; walkShare: number; stepDistance?: number | undefined; speed: number; acceleration: number; deceleration: number; airSteer: number; groundFriction: number; airFriction: number; slopeLimit: number; sprint: number; turnFrequency: number; turnDampingRatio: number; leanFrequency: number; leanDampingRatio: number; leanSupportTicks: number; turnRate: number; leanShare: number; leanMost: number; markReach: number; jumpSpeed: number; coyoteTicks: number; jumpBufferTicks: number; airJumps: number; landDrop: number; appearTicks: number; hopCut: number; apexSpeed: number; apexGravity: number; cornerNudge: number; }; };
```

### `movementSchema2D`

```typescript
movementSchema2D: z.ZodObject<{ format: z.ZodDefault<z.ZodLiteral<2>>; id: z.ZodDefault<z.ZodString>; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodDefault<z.ZodLiteral<"movement2D">>; mode: z.ZodDefault<z.ZodEnum<{ sideView: "sideView"; topDown: "topDown"; }>>; floating: z.ZodPrefault<z.ZodObject<{ radius: z.ZodDefault<z.ZodNumber>; height: z.ZodDefault<z.ZodNumber>; hoverHeight: z.ZodDefault<z.ZodNumber>; raySpan: z.ZodDefault<z.ZodNumber>; reach: z.ZodDefault<z.ZodNumber>; hoverFrequency: z.ZodDefault<z.ZodNumber>; crushTicks: z.ZodDefault<z.ZodInt>; dampingRatio: z.ZodDefault<z.ZodNumber>; heightTolerance: z.ZodDefault<z.ZodNumber>; settleSpeed: z.ZodDefault<z.ZodNumber>; maxUpSpeed: z.ZodDefault<z.ZodNumber>; maxDownSpeed: z.ZodDefault<z.ZodNumber>; groundedFrames: z.ZodDefault<z.ZodInt>; groundMask: z.ZodDefault<z.ZodArray<z.ZodString>>; }, z.core.$strict>>; movement: z.ZodPrefault<z.ZodObject<{ dynamics: z.ZodDefault<z.ZodEnum<{ linear: "linear"; secondOrder: "secondOrder"; }>>; responseFrequency: z.ZodDefault<z.ZodNumber>; dampingRatio: z.ZodDefault<z.ZodNumber>; groundedDampingMultiplier: z.ZodDefault<z.ZodNumber>; groundedInitialResponse: z.ZodDefault<z.ZodNumber>; airDampingMultiplier: z.ZodDefault<z.ZodNumber>; airDeceleration: z.ZodDefault<z.ZodNumber>; fallGravity: z.ZodDefault<z.ZodNullable<z.ZodNumber>> | z.ZodOptional<z.ZodNumber>; jumpIgnoreSupportTicks: z.ZodDefault<z.ZodInt>; supportGraceTicks: z.ZodDefault<z.ZodInt>; landAirTicks: z.ZodDefault<z.ZodInt>; landCooldownTicks: z.ZodDefault<z.ZodInt>; landStepUp: z.ZodDefault<z.ZodNullable<z.ZodNumber>>; walkStepDistance: z.ZodDefault<z.ZodNumber>; walkShare: z.ZodDefault<z.ZodNumber>; speed: z.ZodDefault<z.ZodNumber>; acceleration: z.ZodDefault<z.ZodNumber>; deceleration: z.ZodDefault<z.ZodNumber>; airSteer: z.ZodDefault<z.ZodNumber>; groundFriction: z.ZodDefault<z.ZodNumber>; airFriction: z.ZodDefault<z.ZodNumber>; slopeLimit: z.ZodDefault<z.ZodNumber>; jumpSpeed: z.ZodDefault<z.ZodNumber>; coyoteTicks: z.ZodDefault<z.ZodInt>; jumpBufferTicks: z.ZodDefault<z.ZodInt>; airJumps: z.ZodDefault<z.ZodInt>; hopCut: z.ZodDefault<z.ZodNumber>; apexSpeed: z.ZodDefault<z.ZodNumber>; apexGravity: z.ZodDefault<z.ZodNumber>; cornerNudge: z.ZodDefault<z.ZodNumber>; dropTicks: z.ZodDefault<z.ZodInt>; wallSlideSpeed: z.ZodOptional<z.ZodNumber>; wallJump: z.ZodOptional<z.ZodObject<{ away: z.ZodNumber; up: z.ZodNumber; }, z.core.$strict>>; landDrop: z.ZodOptional<z.ZodNumber>; appearTicks: z.ZodDefault<z.ZodInt>; stepDistance: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>>; }, z.core.$strict>
```

### `movementSchema3D`

```typescript
movementSchema3D: z.ZodObject<{ format: z.ZodDefault<z.ZodLiteral<2>>; id: z.ZodDefault<z.ZodString>; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodDefault<z.ZodLiteral<"movement3D">>; floating: z.ZodPrefault<z.ZodObject<{ hoverFrequency: z.ZodDefault<z.ZodNumber>; dampingRatio: z.ZodDefault<z.ZodNumber>; heightTolerance: z.ZodDefault<z.ZodNumber>; settleSpeed: z.ZodDefault<z.ZodNumber>; edgeSlop: z.ZodDefault<z.ZodNumber>; edgeSpeedBonus: z.ZodDefault<z.ZodNumber>; edgeExtraSpeed: z.ZodDefault<z.ZodNumber>; maxUpSpeed: z.ZodDefault<z.ZodNumber>; maxDownSpeed: z.ZodDefault<z.ZodNumber>; probeRays: z.ZodDefault<z.ZodUnion<readonly [z.ZodLiteral<5>, z.ZodLiteral<9>]>>; leanRays: z.ZodDefault<z.ZodInt>; groundedFrames: z.ZodDefault<z.ZodInt>; radius: z.ZodDefault<z.ZodNumber>; height: z.ZodDefault<z.ZodNumber>; hoverHeight: z.ZodDefault<z.ZodNumber>; rayRing: z.ZodDefault<z.ZodNumber>; reach: z.ZodDefault<z.ZodNumber>; groundMask: z.ZodDefault<z.ZodArray<z.ZodString>>; }, z.core.$strict>>; movement: z.ZodPrefault<z.ZodObject<{ dynamics: z.ZodDefault<z.ZodEnum<{ linear: "linear"; secondOrder: "secondOrder"; }>>; responseFrequency: z.ZodDefault<z.ZodNumber>; dampingRatio: z.ZodDefault<z.ZodNumber>; groundedDampingMultiplier: z.ZodDefault<z.ZodNumber>; groundedInitialResponse: z.ZodDefault<z.ZodNumber>; airDampingMultiplier: z.ZodDefault<z.ZodNumber>; airDeceleration: z.ZodDefault<z.ZodNumber>; fallGravity: z.ZodDefault<z.ZodNullable<z.ZodNumber>> | z.ZodOptional<z.ZodNumber>; jumpIgnoreSupportTicks: z.ZodDefault<z.ZodInt>; supportGraceTicks: z.ZodDefault<z.ZodInt>; landAirTicks: z.ZodDefault<z.ZodInt>; landCooldownTicks: z.ZodDefault<z.ZodInt>; landStepUp: z.ZodDefault<z.ZodNullable<z.ZodNumber>>; walkStepDistance: z.ZodDefault<z.ZodNumber>; walkShare: z.ZodDefault<z.ZodNumber>; stepDistance: z.ZodOptional<z.ZodNumber>; speed: z.ZodDefault<z.ZodNumber>; acceleration: z.ZodDefault<z.ZodNumber>; deceleration: z.ZodDefault<z.ZodNumber>; airSteer: z.ZodDefault<z.ZodNumber>; groundFriction: z.ZodDefault<z.ZodNumber>; airFriction: z.ZodDefault<z.ZodNumber>; slopeLimit: z.ZodDefault<z.ZodNumber>; sprint: z.ZodDefault<z.ZodNumber>; turnFrequency: z.ZodDefault<z.ZodNumber>; turnDampingRatio: z.ZodDefault<z.ZodNumber>; leanFrequency: z.ZodDefault<z.ZodNumber>; leanDampingRatio: z.ZodDefault<z.ZodNumber>; leanSupportTicks: z.ZodDefault<z.ZodInt>; turnRate: z.ZodDefault<z.ZodNumber>; leanShare: z.ZodDefault<z.ZodNumber>; leanMost: z.ZodDefault<z.ZodNumber>; markReach: z.ZodDefault<z.ZodNumber>; jumpSpeed: z.ZodDefault<z.ZodNumber>; coyoteTicks: z.ZodDefault<z.ZodInt>; jumpBufferTicks: z.ZodDefault<z.ZodInt>; airJumps: z.ZodDefault<z.ZodInt>; landDrop: z.ZodDefault<z.ZodNumber>; appearTicks: z.ZodDefault<z.ZodInt>; hopCut: z.ZodDefault<z.ZodNumber>; apexSpeed: z.ZodDefault<z.ZodNumber>; apexGravity: z.ZodDefault<z.ZodNumber>; cornerNudge: z.ZodDefault<z.ZodNumber>; }, z.core.$strict>>; }, z.core.$strict>
```

### `physics2D`

```typescript
export declare function physics2D(data: unknown): { format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "physics2D"; pixelsPerMetre: number; layers: string[]; gravity2D: { x: number; y: number; }; };
```

### `physics3D`

```typescript
export declare function physics3D(data: unknown): { format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "physics3D"; gravity3D?: { x: number; y: number; z: number; } | undefined; layers: string[]; };
```

### `physicsComponents2D`

```typescript
physicsComponents2D: Readonly<{ body2D: z.ZodObject<{ type: z.ZodEnum<{ kinematic: "kinematic"; rigidbody: "rigidbody"; static: "static"; }>; movedBy: z.ZodOptional<z.ZodEnum<{ position: "position"; velocity: "velocity"; }>>; lockRotation: z.ZodOptional<z.ZodBoolean>; gravityScale: z.ZodOptional<z.ZodNumber>; shapes: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"box">; size2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"circle">; radius: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"capsule">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"hull">; points2D: z.ZodArray<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>], "shape">>; velocity2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; linearDamping: z.ZodOptional<z.ZodNumber>; angularDamping: z.ZodOptional<z.ZodNumber>; }, z.core.$strict>; characterController2D: z.ZodObject<{ movement: z.ZodOptional<z.ZodString>; }, z.core.$strict>; }>
```

### `physicsComponents3D`

```typescript
physicsComponents3D: Readonly<{ characterController3D: z.ZodObject<{ movement: z.ZodOptional<z.ZodString>; }, z.core.$strict>; body3D: z.ZodObject<{ type: z.ZodEnum<{ kinematic: "kinematic"; rigidbody: "rigidbody"; static: "static"; }>; movedBy: z.ZodOptional<z.ZodEnum<{ position: "position"; velocity: "velocity"; }>>; lockRotation: z.ZodOptional<z.ZodBoolean>; gravityScale: z.ZodOptional<z.ZodNumber>; shapes: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"box">; size3D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"sphere">; radius: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"capsule">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"cylinder">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"mesh">; model: z.ZodString; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"hull">; points3D: z.ZodArray<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>], "shape">>; velocity3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>; region3D: z.ZodObject<{ layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; }, z.core.$strict>; }>
```

### `physicsKinds2D`

```typescript
physicsKinds2D: Readonly<{ physics2D: ContentKind<{ format: 1; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "physics2D"; pixelsPerMetre: number; gravity2D?: { x: number; y: number; } | undefined; layers: string[]; }>; movement2D: ContentKind<{ format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "movement2D"; mode: "sideView" | "topDown"; floating: { radius: number; height: number; hoverHeight: number; raySpan: number; reach: number; hoverFrequency: number; crushTicks: number; dampingRatio: number; heightTolerance: number; settleSpeed: number; maxUpSpeed: number; maxDownSpeed: number; groundedFrames: number; groundMask: string[]; }; movement: { dynamics: "linear" | "secondOrder"; responseFrequency: number; dampingRatio: number; groundedDampingMultiplier: number; groundedInitialResponse: number; airDampingMultiplier: number; airDeceleration: number; fallGravity: number | null | undefined; jumpIgnoreSupportTicks: number; supportGraceTicks: number; landAirTicks: number; landCooldownTicks: number; landStepUp: number | null; walkStepDistance: number; walkShare: number; speed: number; acceleration: number; deceleration: number; airSteer: number; groundFriction: number; airFriction: number; slopeLimit: number; jumpSpeed: number; coyoteTicks: number; jumpBufferTicks: number; airJumps: number; hopCut: number; apexSpeed: number; apexGravity: number; cornerNudge: number; dropTicks: number; wallSlideSpeed?: number | undefined; wallJump?: { away: number; up: number; } | undefined; landDrop?: number | undefined; appearTicks: number; stepDistance?: number | undefined; }; }>; }>
```

### `physicsKinds3D`

```typescript
physicsKinds3D: Readonly<{ physics3D: import("@automataframework/core").ContentKind<{ format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "physics3D"; gravity3D?: { x: number; y: number; z: number; } | undefined; layers: string[]; }>; movement3D: { name: string; fromLegacy?(file: unknown): unknown; upgrades?: Readonly<Record<number, (old: unknown) => unknown>>; format: number; path: string; schema: import("zod").ZodType<{ format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "movement3D"; floating: { hoverFrequency: number; dampingRatio: number; heightTolerance: number; settleSpeed: number; edgeSlop: number; edgeSpeedBonus: number; edgeExtraSpeed: number; maxUpSpeed: number; maxDownSpeed: number; probeRays: 5 | 9; leanRays: number; groundedFrames: number; radius: number; height: number; hoverHeight: number; rayRing: number; reach: number; groundMask: string[]; }; movement: { dynamics: "linear" | "secondOrder"; responseFrequency: number; dampingRatio: number; groundedDampingMultiplier: number; groundedInitialResponse: number; airDampingMultiplier: number; airDeceleration: number; fallGravity: number | null | undefined; jumpIgnoreSupportTicks: number; supportGraceTicks: number; landAirTicks: number; landCooldownTicks: number; landStepUp: number | null; walkStepDistance: number; walkShare: number; stepDistance?: number | undefined; speed: number; acceleration: number; deceleration: number; airSteer: number; groundFriction: number; airFriction: number; slopeLimit: number; sprint: number; turnFrequency: number; turnDampingRatio: number; leanFrequency: number; leanDampingRatio: number; leanSupportTicks: number; turnRate: number; leanShare: number; leanMost: number; markReach: number; jumpSpeed: number; coyoteTicks: number; jumpBufferTicks: number; airJumps: number; landDrop: number; appearTicks: number; hopCut: number; apexSpeed: number; apexGravity: number; cornerNudge: number; }; }, unknown, import("zod/v4/core").$ZodTypeInternals<{ format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "movement3D"; floating: { hoverFrequency: number; dampingRatio: number; heightTolerance: number; settleSpeed: number; edgeSlop: number; edgeSpeedBonus: number; edgeExtraSpeed: number; maxUpSpeed: number; maxDownSpeed: number; probeRays: 5 | 9; leanRays: number; groundedFrames: number; radius: number; height: number; hoverHeight: number; rayRing: number; reach: number; groundMask: string[]; }; movement: { dynamics: "linear" | "secondOrder"; responseFrequency: number; dampingRatio: number; groundedDampingMultiplier: number; groundedInitialResponse: number; airDampingMultiplier: number; airDeceleration: number; fallGravity: number | null | undefined; jumpIgnoreSupportTicks: number; supportGraceTicks: number; landAirTicks: number; landCooldownTicks: number; landStepUp: number | null; walkStepDistance: number; walkShare: number; stepDistance?: number | undefined; speed: number; acceleration: number; deceleration: number; airSteer: number; groundFriction: number; airFriction: number; slopeLimit: number; sprint: number; turnFrequency: number; turnDampingRatio: number; leanFrequency: number; leanDampingRatio: number; leanSupportTicks: number; turnRate: number; leanShare: number; leanMost: number; markReach: number; jumpSpeed: number; coyoteTicks: number; jumpBufferTicks: number; airJumps: number; landDrop: number; appearTicks: number; hopCut: number; apexSpeed: number; apexGravity: number; cornerNudge: number; }; }, unknown>>; validateSet?(files: readonly unknown[], actions: ReadonlyMap<string, { params: import("zod").ZodType; }>): void; moreReferences?(value: { format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "movement3D"; floating: { hoverFrequency: number; dampingRatio: number; heightTolerance: number; settleSpeed: number; edgeSlop: number; edgeSpeedBonus: number; edgeExtraSpeed: number; maxUpSpeed: number; maxDownSpeed: number; probeRays: 5 | 9; leanRays: number; groundedFrames: number; radius: number; height: number; hoverHeight: number; rayRing: number; reach: number; groundMask: string[]; }; movement: { dynamics: "linear" | "secondOrder"; responseFrequency: number; dampingRatio: number; groundedDampingMultiplier: number; groundedInitialResponse: number; airDampingMultiplier: number; airDeceleration: number; fallGravity: number | null | undefined; jumpIgnoreSupportTicks: number; supportGraceTicks: number; landAirTicks: number; landCooldownTicks: number; landStepUp: number | null; walkStepDistance: number; walkShare: number; stepDistance?: number | undefined; speed: number; acceleration: number; deceleration: number; airSteer: number; groundFriction: number; airFriction: number; slopeLimit: number; sprint: number; turnFrequency: number; turnDampingRatio: number; leanFrequency: number; leanDampingRatio: number; leanSupportTicks: number; turnRate: number; leanShare: number; leanMost: number; markReach: number; jumpSpeed: number; coyoteTicks: number; jumpBufferTicks: number; airJumps: number; landDrop: number; appearTicks: number; hopCut: number; apexSpeed: number; apexGravity: number; cornerNudge: number; }; }): readonly import("@automataframework/core").Reference[]; check?(value: { format: 2; id: string; uid?: import("@automataframework/core").ResourceUID | undefined; kind: "movement3D"; floating: { hoverFrequency: number; dampingRatio: number; heightTolerance: number; settleSpeed: number; edgeSlop: number; edgeSpeedBonus: number; edgeExtraSpeed: number; maxUpSpeed: number; maxDownSpeed: number; probeRays: 5 | 9; leanRays: number; groundedFrames: number; radius: number; height: number; hoverHeight: number; rayRing: number; reach: number; groundMask: string[]; }; movement: { dynamics: "linear" | "secondOrder"; responseFrequency: number; dampingRatio: number; groundedDampingMultiplier: number; groundedInitialResponse: number; airDampingMultiplier: number; airDeceleration: number; fallGravity: number | null | undefined; jumpIgnoreSupportTicks: number; supportGraceTicks: number; landAirTicks: number; landCooldownTicks: number; landStepUp: number | null; walkStepDistance: number; walkShare: number; stepDistance?: number | undefined; speed: number; acceleration: number; deceleration: number; airSteer: number; groundFriction: number; airFriction: number; slopeLimit: number; sprint: number; turnFrequency: number; turnDampingRatio: number; leanFrequency: number; leanDampingRatio: number; leanSupportTicks: number; turnRate: number; leanShare: number; leanMost: number; markReach: number; jumpSpeed: number; coyoteTicks: number; jumpBufferTicks: number; airJumps: number; landDrop: number; appearTicks: number; hopCut: number; apexSpeed: number; apexGravity: number; cornerNudge: number; }; }, project: import("@automataframework/core").ProjectView): readonly import("@automataframework/core").ContentProblem[]; explain?(issue: import("zod/v4/core").$ZodIssue, file: unknown): import("@automataframework/core").Explanation | readonly import("@automataframework/core").Explanation[] | undefined; parse: typeof movement3D; }; }>
```

### `physicsProblems`

```typescript
export declare function physicsProblems(scene: Scene3D, resolved: ResolvedScene, layers: string[], file: string, lineOf: (path: Path) => number): Problem[];
```

### `physicsSchema2D`

```typescript
physicsSchema2D: z.ZodObject<{ format: z.ZodDefault<z.ZodLiteral<1>>; id: z.ZodDefault<z.ZodString>; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodDefault<z.ZodLiteral<"physics2D">>; pixelsPerMetre: z.ZodDefault<z.ZodNumber>; gravity2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; layers: z.ZodDefault<z.ZodArray<z.ZodString>>; }, z.core.$strict>
```

### `physicsSchema3D`

```typescript
physicsSchema3D: z.ZodObject<{ format: z.ZodDefault<z.ZodLiteral<2>>; id: z.ZodDefault<z.ZodString>; uid: z.ZodOptional<z.ZodType<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID, z.core.$ZodTypeInternals<import("@automataframework/core").ResourceUID, import("@automataframework/core").ResourceUID>>>; kind: z.ZodDefault<z.ZodLiteral<"physics3D">>; gravity3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; layers: z.ZodDefault<z.ZodArray<z.ZodString>>; }, z.core.$strict>
```

### `shapeSchema2D`

```typescript
shapeSchema2D: z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"box">; size2D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"circle">; radius: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"capsule">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position2D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; rotation: z.ZodOptional<z.ZodNumber>; density: z.ZodOptional<z.ZodNumber>; oneWay: z.ZodOptional<z.ZodBoolean>; shape: z.ZodLiteral<"hull">; points2D: z.ZodArray<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>], "shape">
```

### `shapeSchema3D`

```typescript
shapeSchema3D: z.ZodDiscriminatedUnion<[z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"box">; size3D: z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"sphere">; radius: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"capsule">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"cylinder">; radius: z.ZodNumber; height: z.ZodNumber; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"mesh">; model: z.ZodString; }, z.core.$strict>, z.ZodObject<{ id: z.ZodType<string, string | undefined, z.core.$ZodTypeInternals<string, string | undefined>> & { _zod: { optin: 'optional'; }; }; layer: z.ZodOptional<z.ZodString>; mask: z.ZodOptional<z.ZodArray<z.ZodString>>; sensor: z.ZodOptional<z.ZodBoolean>; friction: z.ZodOptional<z.ZodNumber>; bounce: z.ZodOptional<z.ZodNumber>; ground: z.ZodOptional<z.ZodString>; position3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; rotation3D: z.ZodOptional<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; w: z.ZodNumber; }, z.core.$strict>>; density: z.ZodOptional<z.ZodNumber>; shape: z.ZodLiteral<"hull">; points3D: z.ZodArray<z.ZodObject<{ x: z.ZodNumber; y: z.ZodNumber; z: z.ZodNumber; }, z.core.$strict>>; }, z.core.$strict>], "shape">
```
