export const plainScene3D = {
  pass: 'mesh' as const,
  vertex: `layout(location=0) in vec3 position; layout(location=1) in vec3 normal;
 uniform vec4 data[10];out vec4 axis;
 void main(){axis=vec4(normal,dot(normal,data[5].xyz-position));gl_Position=mat4(data[0],data[1],data[2],data[3])*vec4(position,1.);}`,
  fragment: `uniform vec4 data[10];in vec4 axis;
 layout(location=0) out vec4 colour;layout(location=1) out uint owner;
 void main(){
 const int bayer[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
 ivec2 cell=ivec2(gl_FragCoord.xy)&3;
 if(data[4].w*16.<float(bayer[cell.x+4*cell.y])+.5)discard;
 if(data[5].w>0.&&axis.w<0.)discard;
 vec3 n=normalize(axis.xyz);
 float light=.45+.14*n.y+.41*max(0.,dot(n,normalize(vec3(-.5,.8,.6))));
 colour=vec4(data[4].rgb*light,1.);owner=uint(data[8].w);}`,
  wgsl: `@group(0) @binding(0) var<uniform> data:array<vec4f,10>;
 struct Vertex{@builtin(position) clip:vec4f,@location(0) axis:vec4f}
 @vertex fn vertex(@location(0) p:vec3f,@location(1) n:vec3f)->Vertex{
 return Vertex(mat4x4f(data[0],data[1],data[2],data[3])*vec4f(p,1.),vec4f(n,dot(n,data[5].xyz-p)));}
 struct Result{@location(0) colour:vec4f,@location(1) owner:u32}
 @fragment fn fragment(i:Vertex)->Result{
 let bayer=array<i32,16>(0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
 let cell=vec2i(i.clip.xy)&vec2i(3);
 if(data[4].w*16.<f32(bayer[cell.x+4*cell.y])+.5){discard;}
 if(data[5].w>0.&&i.axis.w<0.){discard;}
 let n=normalize(i.axis.xyz);
 let light=.45+.14*n.y+.41*max(0.,dot(n,normalize(vec3f(-.5,.8,.6))));
 return Result(vec4f(data[4].rgb*light,1.),u32(data[8].w));}`,
}
