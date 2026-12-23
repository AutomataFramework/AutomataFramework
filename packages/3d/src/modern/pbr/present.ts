export const depthWGSL = `
 let z=u32(round(textureLoad(image,pixel,0)*16777215.));
 return vec4f(vec4u(z&255u,(z>>8u)&255u,z>>16u,255u))/255.;`
