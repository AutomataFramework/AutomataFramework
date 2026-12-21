export const velocityWGSL = `
fn velocity(world:vec3f,prior:vec3f)->vec2f{
 let now=projection()*vec4f(world,1);
 let prev=mat4x4f(d[216],d[217],d[218],d[219])*vec4f(prior,1);
 let delta=now.xy/now.w-film[14].xy-prev.xy/max(prev.w,.0001);
 // Jittered matrix products can round a stationary projection by a few ulps.
 return select(delta*vec2f(.5,-.5),vec2f(0),abs(delta)<vec2f(.000001));
}`
