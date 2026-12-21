export const velocityWGSL = `
fn velocity(world:vec3f,prior:vec3f)->vec2f{
 let now=projection()*vec4f(world,1);
 let prev=mat4x4f(d[216],d[217],d[218],d[219])*vec4f(prior,1);
 return (now.xy/now.w-prev.xy/max(prev.w,.0001))*vec2f(.5,-.5);
}`
