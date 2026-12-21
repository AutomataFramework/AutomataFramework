import { environmentWGSL, environmentGLSL } from '../image-light/shader.ts'
import { filterGLSL, filterWGSL } from '../shadow-filter/filter.ts'
import { cellWGSL } from '../light-clusters/grid.ts'
import { contactShader, contactVectors } from '../ambient-occlusion/contact.ts'
export const lightingWGSL = (limit: number, occlusion = false) => `
@group(1) @binding(0) var<uniform> lights:array<vec4f,${21 + limit * 2 + contactVectors}>;
${limit > 4 ? '@group(1) @binding(1) var<storage,read> grid:array<u32>;' : ''}
@group(1) @binding(4) var skyMap:texture_cube<f32>;
@group(1) @binding(5) var skySampler:sampler;
${filterWGSL}
${cellWGSL}${contactShader(21 + limit * 2)}
fn radiance(sampled:vec3f)->vec3f{return sampled*sampled*4.;}
fn illuminate(base:vec3f,m:f32,r:f32,n:vec3f,p:vec3f,ambient:vec3f,power:f32,sky:f32,ao:f32,bent:vec3f,visibility:f32)->vec3f{
 let hemi=film[15].x*mix(vec3f(.74,.67,.61),vec3f(.88,1.,1.18),.5+.5*n.y);
 let v=normalize(d[9].xyz-p);
 let f0=mix(vec3f(.04),base,m);
 var result=ambient*base*lights[20].w*smoothstep(.19,.54,lights[20].w);
 if(power==4.){return shade(base,m,r,n,p,ambient,1.)*lights[20].w;}
 if(power>=0.){
${environmentWGSL(occlusion)}
 }else{
 result+=base*(hemi+.12*(1.-lights[20].w)*radiance(textureSampleLevel(skyMap,skySampler,n,lights[1].w).rgb));
 result+=base*sky*(1.+.8*n.y)*lights[20].w;
 result+=d[10].rgb*(.024+smoothstep(.08,.82,1.-abs(dot(n,v))));
 result+=lights[1].rgb*sunlight(p,n)*max(dot(n,lights[0].xyz),0.)*base*.45;
 }
 let cell=vec3i(floor((p-lights[20].xyz)*.5))+8;
 for(var i=0u;i<u32(lights[0].w);i++){
 ${limit > 4 ? `if(all(cell>=vec3i(0))&&all(cell<vec3i(16))&&(grid[cellIndex(cell)*${Math.ceil(limit / 32)}u+i/32u]&(1u<<(i%32u)))==0u){continue;}` : ''}
 let point=lights[21u+2u*i];let colour=lights[22u+2u*i];
 let ray=point.xyz-p;
 let radius=length(ray);
 if(radius<point.w){
 let falloff=1.-radius*radius/(point.w*point.w);
 let l=ray/max(radius,.001);
 var brdf=base*(.28+.72*max(0.,dot(n,l)));
 if(power>=0.){brdf=mix(base*(1.-m),direct(base,m,r,n,p,l),.72);}
 result+=colour.rgb*brdf*falloff*falloff*(.72+.28*max(0.,l.y))/(.48+radius*radius)*localShadow(-ray,n,i32(colour.w));
 }}
 return result*contact(p,n);
}`
export const lightingGLSL = `
uniform vec4 lights[${29 + contactVectors}];
uniform highp samplerCube skyMap;
${filterGLSL}${contactShader(29, true)}
vec3 radiance(vec3 sampled){return sampled*sampled*4.;}
vec3 illuminate(vec3 base,float m,float r,vec3 n,vec3 p,vec3 ambient,float power,float sky,float ao,vec3 bent,float visibility){
 vec3 hemi=film[15].x*mix(vec3(.74,.67,.61),vec3(.88,1.,1.18),.5+.5*n.y);
 vec3 v=normalize(d[9].xyz-p),f0=mix(vec3(.04),base,m),result=ambient*base*lights[20].w*smoothstep(.19,.54,lights[20].w);
 if(power==4.){return shade(base,m,r,n,p,ambient,1.)*lights[20].w;}
 if(power>=0.){
${environmentGLSL}
 }else{
 result+=base*(hemi+.12*(1.-lights[20].w)*radiance(textureLod(skyMap,n,lights[1].w).rgb));
 result+=base*sky*(1.+.8*n.y)*lights[20].w;
 result+=d[10].rgb*(.024+smoothstep(.08,.82,1.-abs(dot(n,v))));
 result+=lights[1].rgb*sunlight(p,n)*max(dot(n,lights[0].xyz),0.)*base*.45;
 }
 for(int i=0;i<int(lights[0].w);i++){
 vec4 point=lights[21+2*i];
 vec3 ray=point.xyz-p;
 float radius=length(ray);
 if(radius<point.w){
 float falloff=1.-radius*radius/(point.w*point.w);
 vec3 l=ray/max(radius,.001);
 vec3 brdf=power>=0.?mix(base*(1.-m),direct(base,m,r,n,p,l),.72):base*(.28+.72*max(0.,dot(n,l)));
 result+=lights[22+2*i].rgb*brdf*falloff*falloff*(.72+.28*max(0.,l.y))/(.48+radius*radius);
 }}
 return result*contact(p,n);
}`
