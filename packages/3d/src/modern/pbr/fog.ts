export type HeightFog3D = { density: number; falloff: number; colour: readonly [number, number, number] }
// Integrate density along the ray. The horizontal limit avoids subtractive cancellation.
export const fogWGSL = `
fn fog(rgb:vec3f,eye:vec3f,p:vec3f)->vec3f{
 let h=clamp((p.y-eye.y)*film[6].x,-40.,40.);
 let integral=select((1.-exp(-h))/h,1.-.5*h,abs(h)<.001);
 let optical=film[5].w*distance(p,eye)*exp(clamp(-eye.y*film[6].x,-40.,40.))*integral;
 return mix(film[5].rgb,rgb,exp(-optical));
}`
export const fogGLSL = `
vec3 fog(vec3 rgb,vec3 eye,vec3 p){
 float h=clamp((p.y-eye.y)*film[6].x,-40.,40.);
 float integral=abs(h)<.001?1.-.5*h:(1.-exp(-h))/h;
 float optical=film[5].w*distance(p,eye)*exp(clamp(-eye.y*film[6].x,-40.,40.))*integral;
 return mix(film[5].rgb,rgb,exp(-optical));
}`
