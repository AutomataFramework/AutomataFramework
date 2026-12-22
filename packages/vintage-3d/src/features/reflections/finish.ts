export const finishGLSL = `
vec3 perturbNormalTan(vec3 normal,vec3 tangent,vec2 uv,float footprint){
  vec3 axis=tangent-normal*dot(tangent,normal);
  float gain=d[5].y*bandLimit(footprint,.18);
  if(gain==0.||d[5].z>0.||d[5].w>0.||length(axis)<.001){return normal;}
  vec3 along=normalize(axis);
  float stepSize=max(.008,.65*footprint);
  vec2 stepU=vec2(stepSize,0.);
  float slopeU=noiseAt(11.*(uv+stepU))-noiseAt(11.*(uv-stepU));
  float slopeV=noiseAt(11.*(uv+stepU.yx))-noiseAt(11.*(uv-stepU.yx));
  return normalize(normal-.38*gain*(along*slopeU+cross(normal,along)*slopeV));
}
float wetPuddleMask(vec2 p,float footprint){
  float broad=noiseAt(p*.42+vec2(3.1,-1.7));
  vec2 rotated=vec2(.8*p.x-.6*p.y,.6*p.x+.8*p.y);
  float mediumLayer=noiseAt(rotated*.95+vec2(11.3,5.9))*bandLimit(footprint,1.1);
  float fine=noiseAt(vec2(rotated.y,-rotated.x)*2.1+vec2(-7.4,13.2))*bandLimit(footprint,.5);
  return smoothstep(.49,.555,.58*broad+.28*mediumLayer+.14*fine);
}
vec3 skyReflection(vec3 ray){
  return mix(d[19].rgb,d[8].rgb,smoothstep(-.09,.32,ray.y));
}
vec4 finishSurface(vec3 lit,vec3 position,vec3 normal,vec2 uv,float id,float footprint){
  vec3 view=normalize(d[18].xyz-position);
  vec3 ray=reflect(-view,normal);
  float grazing=1.-min(1.,abs(dot(normal,view)));
  float opacity=d[4].a;
  vec3 result=lit;
  if(id==6.){
    float fresnel=.48+.47*pow(grazing,4.);
    vec2 pane=(uv-d[7].xy)*d[7].zw;
    float vignette=1.-.2*smoothstep(.82,1.,max(abs(pane.x),abs(pane.y)));
    vec3 glint=lights[101].rgb*0.;
    if(!sheltered(position)){
      glint=lights[101].rgb*lights[100].w*visibility(position,max(0.,dot(normal,lights[100].xyz)))
        *pow(max(0.,dot(ray,lights[100].xyz)),96.)*2.;
    }
    for(int i=0;i<96;i+=3){
      vec4 lamp=lights[i];
      if(lamp.w<=0.){break;}
      vec3 delta=lamp.xyz-position;
      float distanceToLight=length(delta);
      if(distanceToLight>=lamp.w||blocked(position,lamp.xyz)){continue;}
      float falloff=1.-distanceToLight/lamp.w;
      glint+=lights[i+1].rgb*lights[i+1].w*3.*falloff*falloff*pow(max(0.,dot(ray,delta/max(distanceToLight,.0001))),80.);
    }
    result=(mix(lit,mix(d[19].rgb,d[8].rgb*.85,smoothstep(-.17,.08,ray.y+.12*pane.y)),fresnel)+glint)*vignette;
    result+=.25*d[19].rgb*(1.-smoothstep(.02,.18,abs(pane.x*sign(dot(normal,view))-.57*pane.y+.6*ray.x-.15)));
    result*=vec3(.74,.93,1.);
    opacity=min(1.,opacity*(1.+2.4*(fresnel-.48)));
  }else if(d[6].w>0.&&normal.y>.7&&!sheltered(position)){
    float puddle=wetPuddleMask(position.xz,footprint);
    float sheen=puddle*(.36+.45*pow(grazing,3.));
    result=lit*(.65+.35*smoothstep(1.,2.,lights[101].w)-.18*puddle)+skyReflection(ray)*sheen;
  }
  return vec4(result,opacity);
}`
export const finishWGSL = `
fn perturbNormalTan(normal:vec3f,tangent:vec3f,uv:vec2f,footprint:f32)->vec3f{
  var axis=tangent-normal*dot(tangent,normal);
  var gain=d[5].y*bandLimit(footprint,.18);
  if(gain==0.||d[5].z>0.||d[5].w>0.||length(axis)<.001){return normal;}
  var along=normalize(axis);
  var stepSize=max(.008,.65*footprint);
  var stepU=vec2f(stepSize,0.);
  var slopeU=noiseAt(11.*(uv+stepU))-noiseAt(11.*(uv-stepU));
  var slopeV=noiseAt(11.*(uv+stepU.yx))-noiseAt(11.*(uv-stepU.yx));
  return normalize(normal-.38*gain*(along*slopeU+cross(normal,along)*slopeV));
}
fn wetPuddleMask(p:vec2f,footprint:f32)->f32{
  var broad=noiseAt(p*.42+vec2f(3.1,-1.7));
  var rotated=vec2f(.8*p.x-.6*p.y,.6*p.x+.8*p.y);
  var mediumLayer=noiseAt(rotated*.95+vec2f(11.3,5.9))*bandLimit(footprint,1.1);
  var fine=noiseAt(vec2f(rotated.y,-rotated.x)*2.1+vec2f(-7.4,13.2))*bandLimit(footprint,.5);
  return smoothstep(.49,.555,.58*broad+.28*mediumLayer+.14*fine);
}
fn skyReflection(ray:vec3f)->vec3f{
  return mix(d[19].rgb,d[8].rgb,smoothstep(-.09,.32,ray.y));
}
fn finishSurface(lit:vec3f,position:vec3f,normal:vec3f,uv:vec2f,id:f32,footprint:f32)->vec4f{
  var view=normalize(d[18].xyz-position);
  var ray=reflect(-view,normal);
  var grazing=1.-min(1.,abs(dot(normal,view)));
  var opacity=d[4].a;
  var result=lit;
  if(id==6.){
    var fresnel=.48+.47*pow(grazing,4.);
    var pane=(uv-d[7].xy)*d[7].zw;
    var vignette=1.-.2*smoothstep(.82,1.,max(abs(pane.x),abs(pane.y)));
    var glint=lights[101].rgb*0.;
    if(!sheltered(position)){
      glint=lights[101].rgb*lights[100].w*visibility(position,max(0.,dot(normal,lights[100].xyz)))
        *pow(max(0.,dot(ray,lights[100].xyz)),96.)*2.;
    }
    for(var i=0;i<96;i+=3){
      var lamp=lights[i];
      if(lamp.w<=0.){break;}
      var delta=lamp.xyz-position;
      var distanceToLight=length(delta);
      if(distanceToLight>=lamp.w||blocked(position,lamp.xyz)){continue;}
      var falloff=1.-distanceToLight/lamp.w;
      glint+=lights[i+1].rgb*lights[i+1].w*3.*falloff*falloff*pow(max(0.,dot(ray,delta/max(distanceToLight,.0001))),80.);
    }
    result=(mix(lit,mix(d[19].rgb,d[8].rgb*.85,smoothstep(-.17,.08,ray.y+.12*pane.y)),fresnel)+glint)*vignette;
    result+=.25*d[19].rgb*(1.-smoothstep(.02,.18,abs(pane.x*sign(dot(normal,view))-.57*pane.y+.6*ray.x-.15)));
    result*=vec3f(.74,.93,1.);
    opacity=min(1.,opacity*(1.+2.4*(fresnel-.48)));
  }else if(d[6].w>0.&&normal.y>.7&&!sheltered(position)){
    var puddle=wetPuddleMask(position.xz,footprint);
    var sheen=puddle*(.36+.45*pow(grazing,3.));
    result=lit*(.65+.35*smoothstep(1.,2.,lights[101].w)-.18*puddle)+skyReflection(ray)*sheen;
  }
  return vec4f(result,opacity);
}`
