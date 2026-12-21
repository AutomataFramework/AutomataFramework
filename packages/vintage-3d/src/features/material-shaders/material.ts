import type { BuiltMesh3D } from '@automataframework/3d'

function finish(id: number, colour: number[], roughness: number, bump: number, glow = 0, transparent = false) {
  return { id, colour, roughness, bump, glow, transparent }
}
export const vintageMaterials3D = {
  brick: finish(0, [0.65, 0.335, 0.225], 0.89, 0.42),
  plaster: finish(1, [0.84, 0.76, 0.62], 0.91, 0.12),
  cobble: finish(2, [0.51, 0.49, 0.46], 0.76, 0.58),
  wood: finish(3, [0.44, 0.26, 0.145], 0.72, 0.25),
  iron: finish(4, [0.23, 0.24, 0.25], 0.39, 0.21),
  brass: finish(5, [0.85, 0.61, 0.285], 0.25, 0.12),
  glass: finish(6, [0.29, 0.61, 0.76], 0.1, 0.02, 0, true),
  slate: finish(7, [0.26, 0.31, 0.38], 0.62, 0.28),
  stone: finish(8, [0.63, 0.6, 0.535], 0.85, 0.36),
  glow: finish(9, [1, 0.54, 0.19], 0.4, 0, 0.88),
}
export function vintageMaterial3D(name?: string, condition: BuiltMesh3D['condition'] = 'weathered') {
  const key = name && Object.hasOwn(vintageMaterials3D, name) ? (name as keyof typeof vintageMaterials3D) : 'stone'
  return { ...vintageMaterials3D[key], wear: { pristine: 0, weathered: 1, worn: 2 }[condition] }
}

// Use the same integer lattice on both devices. Filter out detail below a pixel.
export const materialGLSL = `
float hashCell(vec2 cell) {
  uvec2 p=uvec2(ivec2(cell));
  uint h=p.x*1597334677u+p.y*3812015801u;
  h=(h^(h>>16))*2246822519u;
  return float((h^(h>>13))&65535u)/65535.;
}
float noiseAt(vec2 p) {
  vec2 i=floor(p),f=smoothstep(vec2(0),vec2(1),fract(p));
  return mix(mix(hashCell(i),hashCell(i+vec2(1,0)),f.x),
             mix(hashCell(i+vec2(0,1)),hashCell(i+vec2(1)),f.x),f.y);
}
vec3 surface(vec2 uv,vec3 base,vec4 info,vec4 finishData,vec3 light) {
  float id=info.x, wear=info.y;
  float footprint=length(fwidth(uv));
  if(finishData.w>0.)return base*(light+finishData.z);
  float grime=noiseAt(uv*1.65)*0.65+noiseAt(uv*6.)*0.35;
  float grain=(noiseAt(uv*62.)-0.5)*(1.-smoothstep(0.008,0.035,footprint));
  bool brick=id==0., wood=id==3.;
  vec2 size=brick?vec2(0.32,0.13):wood?vec2(0.19,1.9):id==2.?vec2(0.27,0.21):vec2(0.65,0.34);
  vec2 cell=(uv+vec2(grime*0.014,grain*0.004))/size;
  cell.x+=fract(floor(cell.y)*0.5)*0.5;
  vec2 border=(0.5-abs(fract(cell)-0.5))*size;
  float seam=min(border.x,border.y);
  float joint=1.-smoothstep(0.002,0.009+footprint*0.55,seam);
  float block=hashCell(floor(cell))-0.5;
  float relief=grain*0.25;
  if(brick||wood||id==2.||id==7.||id==8.) {
    base*=1.+block*0.26;
    relief+=0.55*(smoothstep(0.,0.023,seam)-0.82);
    base=mix(base,brick?vec3(0.64,0.56,0.45):base*0.62,joint*0.76);
  }
  if(wood) base*=0.75+0.42*noiseAt(vec2(uv.x*73.+grime*4.,uv.y*3.));
  float dirt=wear*(0.52-grime)*0.47;
  vec3 worn=base*(1.+grain*0.16+relief*finishData.y-dirt)-vec3(0.03,0.01,0.)*wear;
  float shine=(1.-finishData.x)*smoothstep(0.6,1.,grime)*0.16;
  return (worn+shine)*light+base*finishData.z;
}`

export const materialWGSL = `
fn hashCell(cell:vec2f)->f32 {
  let p=vec2u(vec2i(cell));
  var h=p.x*1597334677u+p.y*3812015801u;
  h=(h^(h>>16u))*2246822519u;
  return f32((h^(h>>13u))&65535u)/65535.;
}
fn noiseAt(p:vec2f)->f32 {
  let i=floor(p); let f=smoothstep(vec2f(0),vec2f(1),fract(p));
  return mix(mix(hashCell(i),hashCell(i+vec2f(1,0)),f.x),
             mix(hashCell(i+vec2f(0,1)),hashCell(i+vec2f(1)),f.x),f.y);
}
fn surface(uv:vec2f,pigment:vec3f,info:vec4f,finishData:vec4f,light:vec3f)->vec3f {
  var base=pigment;
  let id=info.x; let wear=info.y;
  let footprint=length(fwidth(uv));
  if(finishData.w>0.){return base*(light+finishData.z);}
  let grime=noiseAt(uv*1.65)*0.65+noiseAt(uv*6.)*0.35;
  let grain=(noiseAt(uv*62.)-0.5)*(1.-smoothstep(0.008,0.035,footprint));
  let brick=id==0.; let wood=id==3.;
  var size=vec2f(0.65,0.34);
  if(brick){size=vec2f(0.32,0.13);}else if(wood){size=vec2f(0.19,1.9);}else if(id==2.){size=vec2f(0.27,0.21);}
  var cell=(uv+vec2f(grime*0.014,grain*0.004))/size;
  cell.x+=fract(floor(cell.y)*0.5)*0.5;
  let border=(0.5-abs(fract(cell)-0.5))*size;
  let seam=min(border.x,border.y);
  let joint=1.-smoothstep(0.002,0.009+footprint*0.55,seam);
  let block=hashCell(floor(cell))-0.5;
  var relief=grain*0.25;
  if(brick||wood||id==2.||id==7.||id==8.) {
    base*=1.+block*0.26;
    relief+=0.55*(smoothstep(0.,0.023,seam)-0.82);
    base=mix(base,select(base*0.62,vec3f(0.64,0.56,0.45),brick),joint*0.76);
  }
  if(wood){base*=0.75+0.42*noiseAt(vec2f(uv.x*73.+grime*4.,uv.y*3.));}
  let dirt=wear*(0.52-grime)*0.47;
  let worn=base*(1.+grain*0.16+relief*finishData.y-dirt)-vec3f(0.03,0.01,0.)*wear;
  let shine=(1.-finishData.x)*smoothstep(0.6,1.,grime)*0.16;
  return (worn+shine)*light+base*finishData.z;
}`
