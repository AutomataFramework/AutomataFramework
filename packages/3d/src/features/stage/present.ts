import { screen3D, type ProgramSource3D } from '../backend/backend.ts'
export const present3D: ProgramSource3D = {
  pass: 'present',
  vertex: screen3D.vertex,
  fragment: `uniform highp sampler2D colourTarget;
 out vec4 result;
 void main(){
 uvec4 colour=uvec4(round(texelFetch(colourTarget,ivec2(gl_FragCoord.xy),0)*255.));
 result=vec4((colour.rgb*colour.a+127u)/255u,255u)/255.;
 }`,
  wgsl:
    screen3D.wgsl +
    `
 @group(0) @binding(0) var colourTarget:texture_2d<f32>;
 @fragment fn fragment(@builtin(position) point:vec4f)->@location(0) vec4f{
 let colour=vec4u(round(textureLoad(colourTarget,vec2i(point.xy),0)*255.));
 return vec4f(vec3f((colour.rgb*colour.a+127u)/255u)/255.,1.);
 }`,
}
