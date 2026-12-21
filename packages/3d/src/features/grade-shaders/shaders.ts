export type GradeSlot3D = { uniform: string; group: number; binding: number }
export function toneWGSL3D({ uniform, group, binding }: GradeSlot3D) {
  return `@group(${group}) @binding(${binding}) var<uniform> ${uniform}:array<vec4f,16>;` + tone(uniform, false)
}
export function toneGLSL3D(uniform: string) {
  return `uniform highp vec4 ${uniform}[16];` + tone(uniform, true)
}
function tone(uniform: string, gl: boolean) {
  const code = `
${gl ? 'vec3 tone(vec3 rgb,vec2 uv)' : 'fn tone(rgb:vec3f,uv:vec2f)->vec3f'}{
 vec3 x=max(vec3(0.),rgb*film[0].x);
 x*=vec3(1.+.36*film[1].w,1.-.28*film[2].x,1.-.36*film[1].w);
 float y=dot(x,vec3(.2126,.7152,.0722));
 float mid=y/(y+.18);
 float detail=film[0].y*(.68-mid)*1.8;
 x*=exp2(detail+mix(film[1].x,film[0].w,mid)+film[1].y*mid*mid+film[1].z*(1.-mid)*(1.-mid));
 x=pow(max(vec3(0.),x+film[2].w),vec3(film[3].x))*film[3].y;
 if(film[4].x>.5){
  vec3 inset=mat3(.842,.042,.042,.078,.879,.078,.079,.079,.88)*x;
  vec3 t=clamp((log2(max(inset,vec3(.00002)))+12.47)/16.5,vec3(0.),vec3(1.));
  vec3 t2=t*t;
  vec3 curve=15.5*t2*t2*t2-40.14*t2*t2*t+31.96*t2*t2-6.868*t2*t+.4298*t2+.1191*t-.00232;
  x=mat3(1.197,-.052,-.052,-.098,1.151,-.098,-.099,-.099,1.15)*curve;
 }else if(film[4].x>=0.){
  x=sqrt(clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),vec3(0.),vec3(1.)));
 }
 x=(x-.5)*(1.+film[0].z)+.5;
 float luma=dot(x,vec3(.2126,.7152,.0722));
 float chroma=max(max(x.r,x.g),x.b)-min(min(x.r,x.g),x.b);
 x=mix(vec3(luma),x,(1.+film[2].z)*(1.+film[2].y*(1.-min(1.,chroma))));
 vec2 edge=uv-.5;
 float noise=fract(sin(dot(uv,vec2(1931.7,537.8))+film[4].y)*32768.)-.5;
 return clamp(x*(1.-film[3].z*dot(edge,edge)*1.8)+noise*film[3].w*.12,vec3(0.),vec3(1.));
 }`.replaceAll('film', uniform)
  return gl
    ? code
    : code
        .replaceAll(/(float|vec[23]) (\w+)=/g, 'var $2=')
        .replaceAll('vec3(', 'vec3f(')
        .replaceAll('vec2(', 'vec2f(')
        .replaceAll('mat3(', 'mat3x3f(')
}
export function sharpenWGSL3D({ uniform }: GradeSlot3D, image: string) {
  return `
fn sharpen(uv:vec2f)->vec3f{
 let step=1./vec2f(textureDimensions(image));
 let centre=textureSampleLevel(image,linear,uv,0.).rgb;
 let left=textureSampleLevel(image,linear,uv-vec2f(step.x,0),0.).rgb;
 let right=textureSampleLevel(image,linear,uv+vec2f(step.x,0),0.).rgb;
 let top=textureSampleLevel(image,linear,uv-vec2f(0,step.y),0.).rgb;
 let bottom=textureSampleLevel(image,linear,uv+vec2f(0,step.y),0.).rgb;
 let lo=min(centre,min(min(left,right),min(top,bottom)));
 let hi=max(centre,max(max(left,right),max(top,bottom)));
 let weight=-.18*film[4].z*sqrt(lo/max(hi,vec3f(.0001)));
 return max(vec3f(0),(centre+weight*(left+right+top+bottom))/(1.+4.*weight));
}`
    .replaceAll('film', uniform)
    .replaceAll('image', image)
}
export function sharpenGLSL3D(uniform: string, image: string) {
  return `
vec3 sharpen(vec2 uv){
 vec2 delta=1./vec2(textureSize(${image},0));
 vec3 centre=textureLod(${image},uv,0.).rgb;
 vec3 left=textureLod(${image},uv-vec2(delta.x,0.),0.).rgb;
 vec3 right=textureLod(${image},uv+vec2(delta.x,0.),0.).rgb;
 vec3 top=textureLod(${image},uv-vec2(0.,delta.y),0.).rgb;
 vec3 bottom=textureLod(${image},uv+vec2(0.,delta.y),0.).rgb;
 vec3 lo=min(centre,min(min(left,right),min(top,bottom)));
 vec3 hi=max(centre,max(max(left,right),max(top,bottom)));
 vec3 weight=-.18*${uniform}[4].z*sqrt(lo/max(hi,vec3(.0001)));
 return max(vec3(0.),(centre+weight*(left+right+top+bottom))/(1.+4.*weight));
}`
}
