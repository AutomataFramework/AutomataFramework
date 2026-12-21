export function fxaa3D(gl = false) {
  const code = `
 ${gl ? 'vec3 smoothEdge(vec2 uv)' : 'fn smoothEdge(uv:vec2f)->vec3f'}{
 vec2 step=1./vec2(${gl ? 'textureSize(image,0)' : 'textureDimensions(image)'});
 vec3 weights=vec3(.299,.587,.114);
 vec3 centre=sampleAt(uv);
 float luma=dot(centre,weights);
 float nw=dot(sampleAt(uv-step),weights);
 float ne=dot(sampleAt(uv+step*vec2(1.,-1.)),weights);
 float sw=dot(sampleAt(uv+step*vec2(-1.,1.)),weights);
 float se=dot(sampleAt(uv+step),weights);
 float lo=min(luma,min(min(nw,ne),min(sw,se)));
 float hi=max(luma,max(max(nw,ne),max(sw,se)));
 if(hi-lo<max(.04,.12*hi)){return centre;}
 vec2 axis=vec2(sw+se-nw-ne,nw+sw-ne-se);
 float scale=min(abs(axis.x),abs(axis.y))+max(.008,(nw+ne+sw+se)*.03);
 vec2 span=step*clamp(axis/scale,vec2(-8.),vec2(8.));
 vec3 inner=.5*(sampleAt(uv-span/6.)+sampleAt(uv+span/6.));
 vec3 outer=.5*inner+.25*(sampleAt(uv-.5*span)+sampleAt(uv+.5*span));
 float y=dot(outer,weights);
 if(y<lo||y>hi){return mix(centre,inner,.5);}
 return mix(centre,outer,.5);
 }`
  return gl
    ? 'vec3 sampleAt(vec2 p){return textureLod(image,p,0.).rgb;}' + code
    : 'fn sampleAt(p:vec2f)->vec3f{return textureSampleLevel(image,linear,p,0.).rgb;}' +
        code
          .replaceAll(/(float|vec[23]) (\w+)=/g, 'let $2=')
          .replaceAll('vec2(', 'vec2f(')
          .replaceAll('vec3(', 'vec3f(')
}
