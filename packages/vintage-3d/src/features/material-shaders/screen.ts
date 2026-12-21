// A sparse ring around highlights keeps halation independent of display resolution.
export function screenShaders3D(pack: boolean, bloom: boolean) {
  return {
    vertex: `out vec2 uv;
    void main(){
      uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
      gl_Position=vec4(uv*2.-1.,0.,1.);
    }`,
    fragment: `uniform highp sampler2D image; in vec2 uv; out vec4 pixel;
    void main(){
    ${
      pack
        ? `
      uint z=uint(round(texelFetch(image,ivec2(gl_FragCoord.xy),0).r*16777215.));
      pixel=vec4(uvec3(z,z>>8,z>>16)&255u,255u)/255.;`
        : `
      vec3 base=texture(image,uv).rgb;
      vec3 halo=vec3(0.);
      if(${bloom}){
        vec2 stepSize=1./vec2(textureSize(image,0));
        for(int i=0;i<12;i++){
          float angle=float(i)*2.4;
          vec2 delta=vec2(cos(angle),sin(angle))*(1.+0.4*float(i));
          vec3 c=texture(image,uv+stepSize*delta).rgb;
          halo+=c*smoothstep(0.86,1.,max(c.r,max(c.g,c.b)));
        }
      }
      pixel=vec4(base+halo*0.016,1.);`
    }
    }`,
    wgsl: `
    struct Point{@builtin(position) position:vec4f,@location(0) uv:vec2f}
    @vertex fn vertex(@builtin(vertex_index) index:u32)->Point{
      let uv=vec2f(select(0.,2.,index==1u),select(0.,2.,index==2u));
      return Point(vec4f(uv*2.-1.,0.,1.),vec2f(uv.x,1.-uv.y));
    }
    ${
      pack
        ? `
    @group(0) @binding(0) var image:texture_depth_2d;
    @fragment fn fragment(point:Point)->@location(0) vec4f{
      let z=u32(round(textureLoad(image,vec2i(point.position.xy),0)*16777215.));
      return vec4f(vec3f(vec3u(z,z>>8u,z>>16u)&vec3u(255u))/255.,1.);
    }`
        : `
    @group(0) @binding(0) var image:texture_2d<f32>;
    @group(0) @binding(1) var filtering:sampler;
    @fragment fn fragment(point:Point)->@location(0) vec4f{
      let base=textureSample(image,filtering,point.uv).rgb;
      var halo=vec3f(0.);
      if(${bloom}){
        let stepSize=1./vec2f(textureDimensions(image));
        for(var i=0;i<12;i++){
          let angle=f32(i)*2.4;
          let delta=vec2f(cos(angle),-sin(angle))*(1.+0.4*f32(i));
          let c=textureSample(image,filtering,point.uv+stepSize*delta).rgb;
          halo+=c*smoothstep(0.86,1.,max(c.r,max(c.g,c.b)));
        }
      }
      return vec4f(base+halo*0.016,1.);
    }`
    }`,
  }
}
