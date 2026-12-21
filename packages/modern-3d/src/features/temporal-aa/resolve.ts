export function halton3D(index: number, base: number) {
  let value = 0,
    weight = 1
  while (index > 0) {
    weight /= base
    value += (index % base) * weight
    index = Math.floor(index / base)
  }
  return value
}
export function jitter3D(matrix: Float32Array, width: number, height: number, frame: number, film: Float32Array) {
  const projection = matrix.slice()
  const index = 1 + (frame % 16)
  film[56] = (2 * halton3D(index, 2) - 1) / width
  film[57] = (2 * halton3D(index, 3) - 1) / height
  for (let column = 0; column < 16; column += 4) {
    const w = matrix[column + 3]!
    projection[column] = matrix[column]! + film[56]! * w
    projection[column + 1] = matrix[column + 1]! + film[57]! * w
  }
  return projection
}
export const resolveWGSL = `
let centre=textureLoad(image,pixel,0);
let motion=textureLoad(velocity,pixel,0).xy;
let prior=uv-motion;
if(film[6].y==0.||any(prior<vec2f(0))||any(prior>vec2f(1))){return centre;}
var sum=vec3f(0);
var squares=vec3f(0);
for(var y=-1;y<=1;y++){
 for(var x=-1;x<=1;x++){
 let coord=clamp(pixel+vec2i(x,y),vec2i(0),vec2i(textureDimensions(image))-1);
 let rgb=textureLoad(image,coord,0).rgb;
 sum+=rgb;squares+=rgb*rgb;
 }}
let mean=sum/9.;
let spread=1.25*sqrt(max(vec3f(0),squares/9.-mean*mean));
let last=textureSampleLevel(history,linear,prior,0.).rgb;
let colour=clamp(last,min(centre.rgb,mean-spread),max(centre.rgb,mean+spread));
return vec4f(mix(centre.rgb,colour,.87*exp(-12.*length(motion))),1.);`
