export const retroGLSL = `
float retroLit(vec3 n,vec4 light,vec2 surface){
 return max(surface.y,light.w+(1.-light.w)*surface.x*max(dot(n,light.xyz),0.));
}`
export const retroWGSL = `
fn retroLit(n:vec3f,light:vec4f,surface:vec2f)->f32{
 return max(surface.y,light.w+(1.-light.w)*surface.x*max(dot(n,light.xyz),0.));
}`
