// Native alpha is residual background transmittance. Opaque meshes and
// splats mark figures with zero, which glass preserves. Owners keep all 16 bits.
export const edgesGLSL = `
uint labelAt(ivec2 p){
  return texelFetch(owners,clamp(p,ivec2(0),textureSize(owners,0)-1),0).r;
}
bool silhouette(ivec2 p,uint id,float alpha){
  return s[0].y>0. && alpha==0. && id!=0u &&
    (labelAt(p+ivec2(1,0))!=id||labelAt(p-ivec2(1,0))!=id||
     labelAt(p+ivec2(0,1))!=id||labelAt(p-ivec2(0,1))!=id);
}`
export const edgesWGSL = `
fn labelAt(p:vec2i)->u32{
  return textureLoad(owners,clamp(p,vec2i(0),vec2i(textureDimensions(owners))-1),0).r;
}
fn silhouette(p:vec2i,id:u32,alpha:f32)->bool{
  return s[0].y>0. && alpha==0. && id!=0u &&
    (labelAt(p+vec2i(1,0))!=id||labelAt(p-vec2i(1,0))!=id||
     labelAt(p+vec2i(0,1))!=id||labelAt(p-vec2i(0,1))!=id);
}`
