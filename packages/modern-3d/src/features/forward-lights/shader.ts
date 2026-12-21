import { filterGLSL, filterWGSL } from '../shadow-filter/filter.ts'
import { cellWGSL } from '../light-clusters/grid.ts'
import { contactShader, contactVectors } from '../ambient-occlusion/contact.ts'
export const lightingWGSL = (limit: number) => `
@group(1) @binding(0) var<uniform> lights:array<vec4f,${21 + limit * 2 + contactVectors}>;
${limit > 4 ? '@group(1) @binding(1) var<storage,read> grid:array<u32>;' : ''}
@group(1) @binding(4) var skyMap:texture_cube<f32>;
@group(1) @binding(5) var skySampler:sampler;
${filterWGSL}
${cellWGSL}${contactShader(21 + limit * 2)}
fn radiance(sampled:vec3f)->vec3f{return sampled*sampled*4.;}
fn illuminate(base:vec3f,m:f32,r:f32,n:vec3f,p:vec3f,ambient:vec3f,power:f32,sky:f32,ao:f32,bent:vec3f)->vec3f{
 if(power==2.){return shade(base,m,r,n,p,ambient,1.)*lights[20].w;}
 let v=normalize(d[9].xyz-p);
 let f0=mix(vec3f(.04),base,m);
 var result=ambient*base*lights[20].w*smoothstep(.19,.54,lights[20].w);
 if(power>=0.){
 let index=clamp(dot(n,v),0.,1.)*19.;
 let e=mix(energy(i32(index)),energy(min(19,i32(index)+1)),fract(index));
 let loss=1.-e.x;
 let reflectance=f0*e.x+(1.-f0)*e.y+f0*f0*loss/(1.-(1.-f0)*loss);
 let reflection=radiance(textureSampleLevel(skyMap,skySampler,reflect(-v,n),r*lights[1].w).rgb);
 let irradiance=radiance(textureSampleLevel(skyMap,skySampler,bent,lights[1].w).rgb);
 result=(ambient+sky*irradiance)*(1.-reflectance)*base*(1.-m)+reflection*reflectance*sky*clamp(ao+r,0.,1.);
 if(power==0.||power==3.){
 let bounce=ambient+max(vec3f(0.),.12-.5*ambient);
 result=(bounce*lights[20].w+film[15].x*max(0.,n.y)*vec3f(.68,.94,1.35))*(1.-reflectance)*base*(1.-m)+reflection*reflectance*m*.65;}
 result+=lights[1].rgb*sunlight(p,n)*direct(base,m,r,n,p,lights[0].xyz);
 }else if(power<0.){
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
vec3 illuminate(vec3 base,float m,float r,vec3 n,vec3 p,vec3 ambient,float power,float sky,float ao,vec3 bent){
 if(power==2.)return shade(base,m,r,n,p,ambient,1.)*lights[20].w;
 vec3 v=normalize(d[9].xyz-p),f0=mix(vec3(.04),base,m),result=ambient*base*lights[20].w*smoothstep(.19,.54,lights[20].w);
 if(power>=0.){
 float index=clamp(dot(n,v),0.,1.)*19.;
 vec2 e=mix(energy(int(index)),energy(min(19,int(index)+1)),fract(index));
 float loss=1.-e.x;
 vec3 reflectance=f0*e.x+(1.-f0)*e.y+f0*f0*loss/(1.-(1.-f0)*loss);
 vec3 reflection=radiance(textureLod(skyMap,reflect(-v,n),r*lights[1].w).rgb);
 vec3 irradiance=radiance(textureLod(skyMap,bent,lights[1].w).rgb);
 result=(ambient+sky*irradiance)*(1.-reflectance)*base*(1.-m)+reflection*reflectance*sky*clamp(ao+r,0.,1.);
 if(power==0.||power==3.){
 vec3 bounce=ambient+max(vec3(0.),.12-.5*ambient);
 result=(bounce*lights[20].w+film[15].x*max(0.,n.y)*vec3(.68,.94,1.35))*(1.-reflectance)*base*(1.-m)+reflection*reflectance*m*.65;}
 result+=lights[1].rgb*sunlight(p,n)*direct(base,m,r,n,p,lights[0].xyz);
 }else if(power<0.){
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
