export const filterWGSL = `
@group(1) @binding(2) var shadows:texture_depth_2d_array;
@group(1) @binding(3) var comparison:sampler_comparison;
fn cascade(i:i32,p:vec3f,n:vec3f)->f32{
 let j=4+i*4;
 let texel=2.*lights[2][i]/lights[3].y;
 let slope=sqrt(max(0.,1.-pow(clamp(dot(n,lights[0].xyz),0.,1.),2.)));
 let q=mat4x4f(lights[j],lights[j+1],lights[j+2],lights[j+3])*vec4f(p+n*texel*slope*1.4,1);
 let uv=q.xy*vec2f(.5,-.5)+.5;
 let width=i32(lights[3].z);
 var total=0.;
 for(var y=0;y<width;y++){for(var x=0;x<width;x++){
 let offset=(vec2f(f32(x),f32(y))-.5*f32(width-1))/lights[3].y;
 total+=textureSampleCompareLevel(shadows,comparison,uv+offset,i,q.z-.18/lights[3].y);
 }}
 return total/f32(width*width);
}
fn sunlight(p:vec3f,n:vec3f)->f32{
 let distanceToEye=distance(p,lights[20].xyz);
 let count=i32(lights[3].x);
 for(var i=0;i<count;i++){
 let radius=lights[2][i];
 if(distanceToEye<radius){
 let value=cascade(i,p,n);
 let fade=smoothstep(.88*radius,radius,distanceToEye);
 if(fade==0.){return value;}
 var next=1.;
 if(i+1<count){next=cascade(i+1,p,n);}
 return mix(value,next,fade);
 }}
 return 1.;
}
fn localShadow(delta:vec3f,n:vec3f,slot:i32)->f32{
 if(slot<0){return 1.;}
 let stepUV=8./lights[3].y;
 let texel=2.*stepUV*max(max(abs(delta.x),abs(delta.y)),abs(delta.z));
 let ray=delta+n*texel;
 let a=abs(ray);
 let axis=select(select(2,1,a.y>a.z),0,a.x>=max(a.y,a.z));
 let face=axis*2+select(0,1,ray[axis]<0.);
 let depth=max(.031,a[axis]);
 let tile=vec2f(f32(face),f32(slot%4));
 let uv=vec2f(ray[(axis+1)%3],-ray[(axis+2)%3])*(.5/depth)+.5;
 let inset=vec2f(.5*stepUV);
 let reference=1.-.03/max(.03,depth-.35*texel);
 var total=0.;
 for(var y=-1;y<=1;y++){for(var x=-1;x<=1;x++){
 let tap=clamp(uv+vec2f(f32(x),f32(y))*stepUV,inset,1.-inset);
 total+=textureSampleCompareLevel(shadows,comparison,(tile+tap)/8.,i32(lights[3].x)+slot/4,reference);
 }}
 return total/9.;
}`
export const filterGLSL = `
uniform highp sampler2DShadow shadows;
float sunlight(vec3 p,vec3 n){
 float slope=sqrt(max(0.,1.-pow(clamp(dot(n,lights[0].xyz),0.,1.),2.)));
 vec4 q=mat4(lights[4],lights[5],lights[6],lights[7])*vec4(p+n*(2.8*lights[2].x/1024.)*slope,1.);
 float total=0.;
 for(int y=0;y<2;y++)for(int x=0;x<2;x++)
 total+=texture(shadows,vec3(q.xy*.5+.5+(vec2(x,y)-.5)/1024.,q.z-.18/1024.));
 return mix(total*.25,1.,smoothstep(.88,1.,distance(p,lights[20].xyz)/lights[2].x));
}`
