// 20 vectors of draw data, then the model transform.
// WebGPU also takes the last projection and model for motion vectors.
export const uniforms3D = () => new Float32Array(32 * 4)
