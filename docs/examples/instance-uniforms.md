# Tint a row of boxes with one material

Save this shader file as `content/paint.json` and register the `ink` shader source with `module3D`. In its build function, read `input('tint')` as a `vec3`. The renderer supplies that input from the instance buffer.

```json
{
  "format": 1,
  "kind": "shader",
  "id": "paint",
  "use": "material",
  "source": "ink",
  "fields": [
    { "id": "tint", "label": "Tint", "type": "colour", "per": "instance", "start": "#ff0000" }
  ]
}
```

Set `"shader": "paint"` on a material named `boxes`. Draw both boxes in `onPrepare`. The first uses the red starting colour. The second supplies blue.

```ts
drawBox3D(renderer, { material: 'boxes', position3D: { x: -1, y: 0, z: 0 } })
drawBox3D(renderer, {
  material: 'boxes',
  position3D: { x: 1, y: 0, z: 0 },
  instanceUniforms: { tint: [0, 0, 1] },
})
```

Scene objects can set the same `instanceUniforms` on their `material3D` component. Each instance has room for 16 numbers. A tint uses three. Keep images on the material.
