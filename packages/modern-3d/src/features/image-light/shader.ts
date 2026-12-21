export const environmentWGSL = (occlusion: boolean) => `
 let index=clamp(dot(n,v),0.,1.)*19.;
 let e=mix(energy(i32(index)),energy(min(19,i32(index)+1)),fract(index));
 let loss=1.-e.x;
 let reflectance=f0*e.x+(1.-f0)*e.y+f0*f0*loss/(1.-(1.-f0)*loss);
 let reflection=radiance(textureSampleLevel(skyMap,skySampler,reflect(-v,n),r*lights[1].w).rgb)${occlusion ? '*visibilityAt(p,index/19.,r)' : ''};
 let irradiance=radiance(textureSampleLevel(skyMap,skySampler,bent,lights[1].w).rgb);
 result=(ambient+sky*irradiance)*(1.-reflectance)*base*(1.-m)+reflection*reflectance*sky*clamp(ao+r,0.,1.);
 if(power==0.||power==3.){
 let bounce=ambient+max(vec3f(0.),.12-.5*ambient);
 result=(bounce*lights[20].w+hemi)*(1.-reflectance)*base*(1.-m)+reflection*reflectance*m*.65;}
 if(power==2.){result=base*(.24+.6*max(0.,dot(n,normalize(vec3f(-.5,.8,.6)))))*lights[20].w+reflection*reflectance*.4;}
 else{result+=visibility*lights[1].rgb*sunlight(p,n)*direct(base,m,r,n,p,lights[0].xyz);}`
export const environmentGLSL = `
 float index=clamp(dot(n,v),0.,1.)*19.;
 vec2 e=mix(energy(int(index)),energy(min(19,int(index)+1)),fract(index));
 float loss=1.-e.x;
 vec3 reflectance=f0*e.x+(1.-f0)*e.y+f0*f0*loss/(1.-(1.-f0)*loss);
 vec3 reflection=radiance(textureLod(skyMap,reflect(-v,n),r*lights[1].w).rgb);
 vec3 irradiance=radiance(textureLod(skyMap,bent,lights[1].w).rgb);
 result=(ambient+sky*irradiance)*(1.-reflectance)*base*(1.-m)+reflection*reflectance*sky*clamp(ao+r,0.,1.);
 if(power==0.||power==3.){
 vec3 bounce=ambient+max(vec3(0.),.12-.5*ambient);
 result=(bounce*lights[20].w+hemi)*(1.-reflectance)*base*(1.-m)+reflection*reflectance*m*.65;}
 if(power==2.){result=base*(.24+.6*max(0.,dot(n,normalize(vec3(-.5,.8,.6)))))*lights[20].w+reflection*reflectance*.4;}
 else{result+=visibility*lights[1].rgb*sunlight(p,n)*direct(base,m,r,n,p,lights[0].xyz);}`
