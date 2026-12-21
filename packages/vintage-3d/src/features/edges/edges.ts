// Native alpha is residual background transmittance. Opaque meshes and
// splats mark figures with zero, which glass preserves. Owners keep all 16 bits.
export const edgesGLSL = `
uint labelAt(ivec2 p){
  return texelFetch(owners,clamp(p,ivec2(0),textureSize(owners,0)-1),0).r;
}
uniform highp sampler2D depthMap;
float depthAt(ivec2 p){
  return texelFetch(depthMap,clamp(p,ivec2(0),textureSize(owners,0)-1),0).r;
}
bool outline(ivec2 p,uint id,float alpha){
  if(s[0].y<=0.||id==0u){return false;}
  float here=depthAt(p);
  float limit=here+max(.0002,.12*(1.-here));
  if(alpha>0.){
    return depthAt(p+ivec2(1,0))>limit||depthAt(p-ivec2(1,0))>limit||
           depthAt(p+ivec2(0,1))>limit||depthAt(p-ivec2(0,1))>limit;
  }
  return (labelAt(p+ivec2(1,0))!=id||labelAt(p-ivec2(1,0))!=id||
          labelAt(p+ivec2(0,1))!=id||labelAt(p-ivec2(0,1))!=id);
}`
export const edgesWGSL = `
fn labelAt(p:vec2i)->u32{
  return textureLoad(owners,clamp(p,vec2i(0),vec2i(textureDimensions(owners))-1),0).r;
}
@group(0) @binding(5) var depthMap:texture_depth_2d;
fn depthAt(p:vec2i)->f32{
  return textureLoad(depthMap,clamp(p,vec2i(0),vec2i(textureDimensions(owners))-1),0);
}
fn outline(p:vec2i,id:u32,alpha:f32)->bool{
  if(s[0].y<=0.||id==0u){return false;}
  let here=depthAt(p);
  let limit=here+max(.0002,.12*(1.-here));
  if(alpha>0.){
    return depthAt(p+vec2i(1,0))>limit||depthAt(p-vec2i(1,0))>limit||
           depthAt(p+vec2i(0,1))>limit||depthAt(p-vec2i(0,1))>limit;
  }
  return (labelAt(p+vec2i(1,0))!=id||labelAt(p-vec2i(1,0))!=id||
          labelAt(p+vec2i(0,1))!=id||labelAt(p-vec2i(0,1))!=id);
}`
