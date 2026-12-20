export const modernGLSL = `
uniform int mode;
uniform vec4 lamps[12];
vec3 unitVector(vec3 v){return v/sqrt(max(dot(v,v),1e-30));}
vec4 modernLit(vec3 n,vec3 world,vec3 colour){
 vec3 light=vec3(data[9].w)+data[14].rgb*data[7].x*max(dot(n,data[9].xyz),0.);
 vec3 view=unitVector(data[15].xyz-world);
 for(int i=0;i<12;i+=3){
  vec4 place=lamps[i],source=lamps[i+1],forward=lamps[i+2];
  if(source.w==0.)continue;
  vec3 delta=place.xyz-world,toLamp=unitVector(delta);
  float reach=max(1.-dot(delta,delta)/(place.w*place.w),0.);
  float cone=clamp((dot(-toLamp,forward.xyz)-forward.w)*10.,0.,1.);
  float h=max(dot(n,unitVector(view+toLamp)),0.);
  h*=h;h*=h;h*=h;
  light+=source.rgb*source.w*reach*reach*cone*(max(dot(n,toLamp),0.)+data[15].w*h);
 }
 float most=max(light.r,max(light.g,light.b));
 if(most>0.)colour*=sqrt(light/most);
 return vec4(colour,max(min(sqrt(most),1.),data[7].y));
}`
export const modernWGSL = `
struct Draw{transform:mat4x4f,normals:mat4x4f,colour:vec4f,light:vec4f,world:mat4x4f,sunlight:vec3f,mode:u32,eye:vec4f,lamps:array<vec4f,12>}
@group(0) @binding(0) var<uniform> data:Draw;
fn unitVector(v:vec3f)->vec3f{return v/sqrt(max(dot(v,v),1e-30));}
fn modernLit(n:vec3f,world:vec3f,colour:vec3f)->vec4f{
 var light=vec3f(data.light.w)+data.sunlight*data.normals[3].x*max(dot(n,data.light.xyz),0.);
 let view=unitVector(data.eye.xyz-world);
 for(var i=0;i<12;i+=3){
  let place=data.lamps[i];
  let source=data.lamps[i+1];
  let forward=data.lamps[i+2];
  if(source.w==0.){continue;}
  let delta=place.xyz-world;
  let toLamp=unitVector(delta);
  let reach=max(1.-dot(delta,delta)/(place.w*place.w),0.);
  let cone=clamp((dot(-toLamp,forward.xyz)-forward.w)*10.,0.,1.);
  var h=max(dot(n,unitVector(view+toLamp)),0.);
  h*=h;h*=h;h*=h;
  light+=source.rgb*source.w*reach*reach*cone*(max(dot(n,toLamp),0.)+data.eye.w*h);
 }
 let most=max(light.r,max(light.g,light.b));
 var result=colour;
 if(most>0.){result*=sqrt(light/most);}
 return vec4f(result,max(min(sqrt(most),1.),data.normals[3].y));
}`
