export { surfaceMaterial3D as vintageMaterial3D, surfaceMaterials3D as vintageMaterials3D } from '@automataframework/3d'
// Centre and inverse half-extents in metre UVs, shared by every triangle of a luminous panel.
export function glowRegion3D(uv: Float32Array) {
  let left = Infinity,
    right = -Infinity,
    bottom = Infinity,
    top = -Infinity
  for (let i = 0; i < uv.length; i += 2) {
    left = Math.min(left, uv[i]!)
    right = Math.max(right, uv[i]!)
    bottom = Math.min(bottom, uv[i + 1]!)
    top = Math.max(top, uv[i + 1]!)
  }
  return [(left + right) / 2, (bottom + top) / 2, 2 / (right - left || 1), 2 / (top - bottom || 1)]
}

// Use the same integer lattice on both devices. Filter out detail below a pixel.
export const materialGLSL = `
float bandLimit(float p,float period){
 return smoothstep(0.,1.,clamp(1.6-3.2*p/period,0.,1.));
}
float stripeIntegral(float x,float width){
 return floor(x)*width+min(fract(x),width);
}
float stripePeriodic(float x,float period,float p){
 float width=.012/period;
 float span=max(.0001,p/period);
 float end=x+.5*(width+span);
 return (stripeIntegral(end,width)-stripeIntegral(end-span,width))/span;
}
float hashCell(vec2 cell) {
  uvec2 p=uvec2(ivec2(cell));
  uint h=p.x*1597334677u+p.y*3812015801u;
  h=(h^(h>>16))*2246822519u;
  return float((h^(h>>13))&65535u)/65535.;
}
float noiseAt(vec2 p) {
  vec2 i=floor(p),f=smoothstep(vec2(0),vec2(1),fract(p));
  return mix(mix(hashCell(i),hashCell(i+vec2(1,0)),f.x),
             mix(hashCell(i+vec2(0,1)),hashCell(i+vec2(1)),f.x),f.y);
}

float pattern(float id,vec2 uv,float footprint){
  if(id==10.||id==13.){
    float period=1.4;
    if(id==13.){period=.36;}
    vec2 p=uv/period;
    return 1.-.28*max(stripePeriodic(p.x,period,footprint),stripePeriodic(p.y,period,footprint))*bandLimit(footprint,period);
  }
  if(id==15.){return 1.+.11*cos(uv.y*62.83185)*bandLimit(footprint,.1);}
  if(id==16.||id==17.){return 1.+.09*sin(uv.x*180.)*sin(uv.y*180.)*bandLimit(footprint,.034);}
  if(id==11.||id==12.){return 1.+.22*(noiseAt(uv*11.)-.5)*bandLimit(footprint,.09);}
  return 1.;
}
vec3 surface(vec2 uv,vec3 base,vec4 info,vec4 finishData,vec3 light) {
  float id=info.x, wear=info.y;
  float footprint=length(fwidth(uv));
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  if(finishData.z>0.){
    vec2 local=(uv-d[7].xy)*d[7].zw;
    float core=1.-smoothstep(0.,1.6,dot(local,local));
    vec3 lit=base*(light*finishData.y+finishData.z)*mix(vec3(1.),vec3(1.,1.12,1.18),core);
    return lit/max(1.,max(lit.r,max(lit.g,lit.b)))*mix(0.89,1.,core);
  }
  if(finishData.w>0.)return base*light;
  float grime=noiseAt(uv*1.65)*0.65+noiseAt(uv*6.)*0.35;
  float grain=(noiseAt(uv*62.)-0.5)*bandLimit(footprint,1./62.);
  if(id>=10.){base*=pattern(id,uv,footprint);}
  if(id==2.){
    vec2 p=(uv+vec2(grime,grain)*0.012)/vec2(0.265,0.215);
    float nearest=4.,second=4.,third=4.,stone=0.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 cell=floor(p)+vec2(x,y);
      float seed=hashCell(cell);
      vec2 centre=cell+0.22+0.56*vec2(seed,fract(seed*31.));
      float gap=length(p-centre);
      if(gap<nearest){third=second;second=nearest;nearest=gap;stone=seed;}
      else if(gap<second){third=second;second=gap;}
      else third=min(third,gap);
    }
    // The third closest centre rounds the junction where three stones meet.
    float corner=max(0.,1.-(third-second)*3.);
    float edge=second-nearest-0.1*corner*corner;
    float crown=smoothstep(0.012,0.135+min(0.07,footprint*1.5),edge);
    base=mix(vec3(0.2,0.205,0.2),base*(0.96+0.27*stone-0.32*nearest),crown);
  }
  bool brick=id==0., wood=id==3.;
  vec2 size=brick?vec2(0.44,0.14):wood?vec2(0.18,1.9):vec2(0.65,0.34);
  vec2 cell=(uv+vec2(grime*0.014,grain*0.004))/size;
  cell.x+=fract(floor(cell.y)*0.5)*0.5;
  vec2 border=(0.5-abs(fract(cell)-0.5))*size;
  float seam=min(border.x,border.y);
  float detail=bandLimit(footprint,min(size.x,size.y));
  float joint=max(stripePeriodic(cell.x,size.x,footprint),stripePeriodic(cell.y,size.y,footprint))*detail;
  float block=hashCell(floor(cell))-0.5;
  float relief=grain*0.25;
  if(brick||wood||id==7.||id==8.) {
    base*=1.+block*0.26*detail;
    relief+=0.55*detail*(smoothstep(0.,0.023,seam)-0.82);
    base=mix(base,brick?vec3(0.64,0.56,0.45):base*0.62,joint*0.76);
  }
  if(wood) base*=0.96+bandLimit(footprint,1./73.)*0.42*(noiseAt(vec2(uv.x*73.+grime*4.,uv.y*3.))-.5);
  float dirt=wear*(0.52-grime)*0.47;
  vec3 worn=base*(1.+grain*0.16+relief*finishData.y-dirt)-vec3(0.03,0.01,0.)*wear;
  float shine=(1.-finishData.x)*smoothstep(0.6,1.,grime)*0.16;
  if(id==4.||id==7.||id==14.||id==18.||id==19.){
    // Metre UVs foreshorten at grazing angles. Compare projected area with squared edge lengths.
    float grazing=1.-2.*abs(dx.x*dy.y-dx.y*dy.x)/max(1e-10,dot(dx,dx)+dot(dy,dy));
    shine+=(1.-finishData.x)*(0.04+0.26*grazing+0.065*noiseAt(uv*vec2(4.,24.)));
  }
  return (worn+shine)*light;
}`

export const materialWGSL = `
fn bandLimit(p:f32,period:f32)->f32{
 return smoothstep(0.,1.,clamp(1.6-3.2*p/period,0.,1.));
}
fn stripeIntegral(x:f32,width:f32)->f32{
 return floor(x)*width+min(fract(x),width);
}
fn stripePeriodic(x:f32,period:f32,p:f32)->f32{
 let width=.012/period;
 let span=max(.0001,p/period);
 let end=x+.5*(width+span);
 return (stripeIntegral(end,width)-stripeIntegral(end-span,width))/span;
}
fn hashCell(cell:vec2f)->f32 {
  let p=vec2u(vec2i(cell));
  var h=p.x*1597334677u+p.y*3812015801u;
  h=(h^(h>>16u))*2246822519u;
  return f32((h^(h>>13u))&65535u)/65535.;
}
fn noiseAt(p:vec2f)->f32 {
  let i=floor(p); let f=smoothstep(vec2f(0),vec2f(1),fract(p));
  return mix(mix(hashCell(i),hashCell(i+vec2f(1,0)),f.x),
             mix(hashCell(i+vec2f(0,1)),hashCell(i+vec2f(1)),f.x),f.y);
}

fn pattern(id:f32,uv:vec2f,footprint:f32)->f32{
  if(id==10.||id==13.){
    var period=1.4;
    if(id==13.){period=.36;}
    var p=uv/period;
    return 1.-.28*max(stripePeriodic(p.x,period,footprint),stripePeriodic(p.y,period,footprint))*bandLimit(footprint,period);
  }
  if(id==15.){return 1.+.11*cos(uv.y*62.83185)*bandLimit(footprint,.1);}
  if(id==16.||id==17.){return 1.+.09*sin(uv.x*180.)*sin(uv.y*180.)*bandLimit(footprint,.034);}
  if(id==11.||id==12.){return 1.+.22*(noiseAt(uv*11.)-.5)*bandLimit(footprint,.09);}
  return 1.;
}
fn surface(uv:vec2f,pigment:vec3f,info:vec4f,finishData:vec4f,light:vec3f)->vec3f {
  var base=pigment;
  let id=info.x; let wear=info.y;
  let footprint=length(fwidth(uv));
  let dx=dpdx(uv); let dy=dpdy(uv);
  if(finishData.z>0.){
    let local=(uv-d[7].xy)*d[7].zw;
    let core=1.-smoothstep(0.,1.6,dot(local,local));
    let lit=base*(light*finishData.y+finishData.z)*mix(vec3f(1.),vec3f(1.,1.12,1.18),core);
    return lit/max(1.,max(lit.r,max(lit.g,lit.b)))*mix(0.89,1.,core);
  }
  if(finishData.w>0.){return base*light;}
  let grime=noiseAt(uv*1.65)*0.65+noiseAt(uv*6.)*0.35;
  let grain=(noiseAt(uv*62.)-0.5)*bandLimit(footprint,1./62.);
  if(id>=10.){base*=pattern(id,uv,footprint);}
  if(id==2.){
    let p=(uv+vec2f(grime,grain)*0.012)/vec2f(0.265,0.215);
    var nearest=4.;var second=4.;var third=4.;var stone=0.;
    for(var y=-1;y<=1;y++){for(var x=-1;x<=1;x++){
      let cell=floor(p)+vec2f(f32(x),f32(y));
      let seed=hashCell(cell);
      let centre=cell+0.22+0.56*vec2f(seed,fract(seed*31.));
      let gap=length(p-centre);
      if(gap<nearest){third=second;second=nearest;nearest=gap;stone=seed;}
      else if(gap<second){third=second;second=gap;}
      else{third=min(third,gap);}
    }}
    let corner=max(0.,1.-(third-second)*3.);
    let edge=second-nearest-0.1*corner*corner;
    let crown=smoothstep(0.012,0.135+min(0.07,footprint*1.5),edge);
    base=mix(vec3f(0.2,0.205,0.2),base*(0.96+0.27*stone-0.32*nearest),crown);
  }
  let brick=id==0.; let wood=id==3.;
  var size=vec2f(0.65,0.34);
  if(brick){size=vec2f(0.44,0.14);}else if(wood){size=vec2f(0.18,1.9);}
  var cell=(uv+vec2f(grime*0.014,grain*0.004))/size;
  cell.x+=fract(floor(cell.y)*0.5)*0.5;
  let border=(0.5-abs(fract(cell)-0.5))*size;
  let seam=min(border.x,border.y);
  let detail=bandLimit(footprint,min(size.x,size.y));
  let joint=max(stripePeriodic(cell.x,size.x,footprint),stripePeriodic(cell.y,size.y,footprint))*detail;
  let block=hashCell(floor(cell))-0.5;
  var relief=grain*0.25;
  if(brick||wood||id==7.||id==8.) {
    base*=1.+block*0.26*detail;
    relief+=0.55*detail*(smoothstep(0.,0.023,seam)-0.82);
    base=mix(base,select(base*0.62,vec3f(0.64,0.56,0.45),brick),joint*0.76);
  }
  if(wood){base*=0.96+bandLimit(footprint,1./73.)*0.42*(noiseAt(vec2f(uv.x*73.+grime*4.,uv.y*3.))-.5);}
  let dirt=wear*(0.52-grime)*0.47;
  let worn=base*(1.+grain*0.16+relief*finishData.y-dirt)-vec3f(0.03,0.01,0.)*wear;
  var shine=(1.-finishData.x)*smoothstep(0.6,1.,grime)*0.16;
  if(id==4.||id==7.||id==14.||id==18.||id==19.){
    let grazing=1.-2.*abs(dx.x*dy.y-dx.y*dy.x)/max(1e-10,dot(dx,dx)+dot(dy,dy));
    shine+=(1.-finishData.x)*(0.04+0.26*grazing+0.065*noiseAt(uv*vec2f(4.,24.)));
  }
  return (worn+shine)*light;
}`
