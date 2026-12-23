// Solve the two clip-plane equations at the pixel, then intersect the depth plane.
export const worldWGSL = `
fn position(uv:vec2f,z:f32)->vec3f{
 let rows=transpose(mat4x4f(film[8],film[9],film[10],film[11]));
 let x=rows[0]-rows[3]*(2.*uv.x-1.);
 let y=rows[1]-rows[3]*(1.-2.*uv.y);
 let depth=rows[2]-rows[3]*z;
 let ray=cross(x.xyz,y.xyz);
 return -(x.w*cross(y.xyz,depth.xyz)+y.w*cross(depth.xyz,x.xyz)+depth.w*ray)/dot(ray,depth.xyz);
}`
