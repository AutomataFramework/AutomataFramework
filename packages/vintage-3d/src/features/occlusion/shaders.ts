export const occlusionGLSL = `
uniform highp sampler2D environmentMap;
vec4 recordAt(int index){
  int width=textureSize(environmentMap,0).x;
  return texelFetch(environmentMap,ivec2(index%width,index/width),0);
}
bool sheltered(vec3 world){
  if(lights[103].z==0.){return false;}
  vec4 header=recordAt(1);
  for(int i=0;i<int(header.z);i++){
    int index=int(header.y)+2*i;
    vec4 box=recordAt(index);
    if(world.x>=box.x&&world.z>=box.y&&world.x<=box.z&&world.z<=box.w&&world.y<recordAt(index+1).x){return true;}
  }
  return false;
}
bool hitsDoor(vec3 origin,vec3 ray,vec3 low,vec3 high){
  float nearHit=0.0001;
  float farHit=0.9999;
  for(int axis=0;axis<3;axis++){
    if(abs(ray[axis])<0.000001){
      if(origin[axis]<low[axis]||origin[axis]>high[axis]){return false;}
    }else{
      float a=(low[axis]-origin[axis])/ray[axis];
      float b=(high[axis]-origin[axis])/ray[axis];
      nearHit=max(nearHit,min(a,b));
      farHit=min(farHit,max(a,b));
    }
  }
  return nearHit<=farHit;
}
float wedge(vec2 a,vec2 b){return a.x*b.y-a.y*b.x;}
bool blocked(vec3 origin,vec3 endPoint){
  if(lights[103].z==0.){return false;}
  vec3 ray=endPoint-origin;
  vec4 header=recordAt(1);
  for(int i=0;i<int(header.w);i++){
    int index=int(header.y+2.*header.z)+i*2;
    if(hitsDoor(origin,ray,recordAt(index).xyz,recordAt(index+1).xyz)){return true;}
  }
  vec4 grid=recordAt(0);
  vec2 limit=vec2(grid.w,header.x)-1.;
  ivec2 low=ivec2(clamp((min(origin.xz,endPoint.xz)-grid.xy)*grid.z,vec2(0.),limit));
  ivec2 high=ivec2(clamp((max(origin.xz,endPoint.xz)-grid.xy)*grid.z,vec2(0.),limit));
  for(int y=low.y;y<=high.y;y++){
    for(int x=low.x;x<=high.x;x++){
      vec4 cell=recordAt(2+y*int(grid.w)+x);
      for(int i=0;i<int(cell.y);i++){
        int index=int(recordAt(int(cell.x)+i/4)[i%4]);
        vec4 wall=recordAt(index);
        vec2 span=wall.zw-wall.xy;
        float determinant=wedge(ray.xz,span);
        if(abs(determinant)<0.000001){continue;}
        vec2 delta=wall.xy-origin.xz;
        float t=wedge(delta,span)/determinant;
        float u=wedge(delta,ray.xz)/determinant;
        if(t<=0.0001||t>=0.9999||u<0.||u>1.){continue;}
        vec4 heights=recordAt(index+1);
        float elevation=origin.y+t*ray.y;
        if(elevation>=mix(heights.x,heights.y,u)-0.0001&&elevation<=mix(heights.z,heights.w,u)+0.0001){return true;}
      }
    }
  }
  return false;
}`
export const occlusionWGSL = `
@group(0) @binding(7) var environmentMap:texture_2d<f32>;
fn recordAt(index:i32)->vec4f{
  var width=i32(textureDimensions(environmentMap).x);
  return textureLoad(environmentMap,vec2i(index%width,index/width),0);
}
fn sheltered(world:vec3f)->bool{
  if(lights[103].z==0.){return false;}
  var header=recordAt(1);
  for(var i=0;i<i32(header.z);i++){
    var index=i32(header.y)+2*i;
    var box=recordAt(index);
    if(world.x>=box.x&&world.z>=box.y&&world.x<=box.z&&world.z<=box.w&&world.y<recordAt(index+1).x){return true;}
  }
  return false;
}
fn hitsDoor(origin:vec3f,ray:vec3f,low:vec3f,high:vec3f)->bool{
  var nearHit=0.0001;
  var farHit=0.9999;
  for(var axis=0;axis<3;axis++){
    if(abs(ray[axis])<0.000001){
      if(origin[axis]<low[axis]||origin[axis]>high[axis]){return false;}
    }else{
      var a=(low[axis]-origin[axis])/ray[axis];
      var b=(high[axis]-origin[axis])/ray[axis];
      nearHit=max(nearHit,min(a,b));
      farHit=min(farHit,max(a,b));
    }
  }
  return nearHit<=farHit;
}
fn wedge(a:vec2f,b:vec2f)->f32{return a.x*b.y-a.y*b.x;}
fn blocked(origin:vec3f,endPoint:vec3f)->bool{
  if(lights[103].z==0.){return false;}
  var ray=endPoint-origin;
  var header=recordAt(1);
  for(var i=0;i<i32(header.w);i++){
    var index=i32(header.y+2.*header.z)+i*2;
    if(hitsDoor(origin,ray,recordAt(index).xyz,recordAt(index+1).xyz)){return true;}
  }
  var grid=recordAt(0);
  var limit=vec2f(grid.w,header.x)-1.;
  var low=vec2i(clamp((min(origin.xz,endPoint.xz)-grid.xy)*grid.z,vec2f(0.),limit));
  var high=vec2i(clamp((max(origin.xz,endPoint.xz)-grid.xy)*grid.z,vec2f(0.),limit));
  for(var y=low.y;y<=high.y;y++){
    for(var x=low.x;x<=high.x;x++){
      var cell=recordAt(2+y*i32(grid.w)+x);
      for(var i=0;i<i32(cell.y);i++){
        var index=i32(recordAt(i32(cell.x)+i/4)[i%4]);
        var wall=recordAt(index);
        var span=wall.zw-wall.xy;
        var determinant=wedge(ray.xz,span);
        if(abs(determinant)<0.000001){continue;}
        var delta=wall.xy-origin.xz;
        var t=wedge(delta,span)/determinant;
        var u=wedge(delta,ray.xz)/determinant;
        if(t<=0.0001||t>=0.9999||u<0.||u>1.){continue;}
        var heights=recordAt(index+1);
        var elevation=origin.y+t*ray.y;
        if(elevation>=mix(heights.x,heights.y,u)-0.0001&&elevation<=mix(heights.z,heights.w,u)+0.0001){return true;}
      }
    }
  }
  return false;
}`
