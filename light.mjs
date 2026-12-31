// Material numbers 1–5 are the layers of both arrays. 0 is painted, 6 emits, 7 is glass.
const materials=['clay_roof_tiles','rough_plaster_brick_02','concrete_floor_02','wood_planks','asphalt_02']
async function bitmap(file) {
  const image=new Image()
  image.src=new URL('./assets/'+file,import.meta.url).href
  await image.decode()
  return image
}

export async function lighting(gl,program) {
  const array=gl.TEXTURE_2D_ARRAY
  const images=await Promise.all(materials.flatMap(name=>[bitmap(name+'.webp'),bitmap(name+'_nr.webp')]))
  const environment=await bitmap('light.png')
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
  for(let channel=0;channel<2;channel++) {
    gl.activeTexture(gl.TEXTURE0+channel)
    gl.bindTexture(array,gl.createTexture())
    gl.texStorage3D(array,10,gl.RGBA8,512,512,materials.length)
    for(let i=0;i<materials.length;i++) {
      gl.texSubImage3D(array,0,0,0,i,512,512,1,gl.RGBA,gl.UNSIGNED_BYTE,images[2*i+channel])
    }
    gl.generateMipmap(array)
    gl.texParameteri(array,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.uniform1i(gl.getUniformLocation(program,channel?'surface':'diffuseMap'),channel)
  }
  gl.activeTexture(gl.TEXTURE2)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,environment)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.uniform1i(gl.getUniformLocation(program,'environment'),2)
}

export const vertex=`#version 300 es
in vec3 corner, normal, center, extent, tint;
in vec2 angles;
in float material;
uniform vec4 camera;
out float vignette;
out vec3 base, position, n, tangent;
out vec2 uv;
flat out int kind;
void main() {
  vec2 c=cos(angles), s=sin(angles);
  mat3 pitch=mat3(1,0,0,0,c.x,s.x,0,-s.x,c.x);
  mat3 roll=mat3(c.y,s.y,0,-s.y,c.y,0,0,0,1);
  mat3 rotation=roll*pitch;
  vec3 local=corner*extent;
  position=rotation*local+center;
  float d=position.z+6.;
  gl_Position=vec4((position.x-camera.x)*camera.z,(position.y-camera.y)*camera.w+.28*d,d*1.002-.46,d);
  vec2 screen=gl_Position.xy/max(1.,d);
  vignette=1.-.068*min(2.,dot(screen,screen));
  n=normalize(rotation*(normal/extent));
  vec3 axis=abs(normal.x)>.8 ? vec3(0,0,1) : vec3(1,0,0);
  tangent=rotation*axis;
  float scale=material==1. ? .38 : (material==3. ? .29 : .24);
  uv=vec2(dot(local,axis),dot(local,cross(axis,normal)))*scale;
  base=tint;
  kind=int(material);
}`

export const fragment=`#version 300 es
precision highp float;
precision highp sampler2DArray;
in float vignette;
in vec3 base, position, n, tangent;
in vec2 uv;
flat in int kind;
uniform vec4 camera;
uniform sampler2DArray diffuseMap, surface;
uniform sampler2D environment;
uniform float detail;
uniform vec4 shadow;
out vec4 pixel;
const vec3 sun=vec3(.305,.174,.936);
vec3 sky(vec3 r,float lod) {
  vec2 p=vec2(.5+atan(r.x,r.z)*.159155,.5-asin(clamp(r.y,-1.,1.))*.31831);
  return (exp2(textureLod(environment,p,lod).rgb*8.)-1.)*.0625;
}
vec3 aces(vec3 x) {
  return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);
}
float shade() {
  vec2 delta=position.xz-vec2(shadow.x,0.);
  float trail=clamp(-delta.y*.37,0.,1.);
  float dist=length((delta+vec2(.85,2.7)*trail)*vec2(1.5,1.));
  float feet=(1.-smoothstep(.03,.63,dist))*max(0.,1.-shadow.y*.43);
  float edge=smoothstep(2.64,3.2,abs(position.x));
  float gate=(1.-smoothstep(.3,1.6,abs(position.z-shadow.z+1.)))*shadow.w;
  return 1.-.61*max(feet,max(edge*.52,gate*.68));
}
void main() {
  // On software GPUs keep real albedo, but skip normal reconstruction, environment
  // lookups and the microfacet highlights. One coherent branch for the entire draw.
  if(detail<.5) {
    vec3 paint=base;
    if(kind>=1 && kind<=5) paint*=texture(diffuseMap,vec3(uv,float(kind-1))).rgb;
    float light=max(0.,dot(n,sun));
    vec3 warm=paint*(vec3(.76,.69,.72)+light*vec3(.72,.42,.21));
    if(kind==6) warm=paint*1.5;
    if(kind==3 && n.y>.8) warm*=.56+.44*shade();
    pixel=vec4(mix(warm,vec3(.96,.63,.47),smoothstep(4.,110.,position.z)*.78)*vignette,1.);
    return;
  }
  vec3 color=base;
  vec3 N=normalize(n);
  float rough=.64;
  bool mapped=kind>=1 && kind<=5;
  if(mapped) {
    vec3 coord=vec3(uv,float(kind-1));
    color*=texture(diffuseMap,coord).rgb;
    if(detail>.5) {
      vec3 packedMap=texture(surface,coord).rgb;
      vec2 xy=(packedMap.rg*2.-1.)*.88;
      rough=clamp(packedMap.b,.17,.96);
      N=normalize(N*sqrt(max(.02,1.-dot(xy,xy)))+xy.x*tangent+xy.y*cross(N,tangent));
    }
  }
  float direct=max(0.,dot(N,sun));
  vec3 ambient=mix(vec3(.23,.14,.18),vec3(.45,.53,.72),N.y*.5+.5);
  if(detail>.5) ambient+=min(sky(N,6.),vec3(1.4))*.43;
  vec3 lit=color*color*(ambient+vec3(3.3,1.55,.63)*direct);
  if(detail>.5 && (mapped || kind==7)) {
    vec3 V=normalize(vec3(camera.xy,-6.)-position);
    if(kind==7) rough=.18;
    float fresnel=.04+.96*pow(1.-max(0.,dot(V,N)),5.);
    vec3 spec=sky(reflect(-V,N),rough*6.);
    float highlight=pow(max(0.,dot(normalize(V+sun),N)),mix(110.,5.,rough*rough));
    lit+=(spec+vec3(4.,2.,.95)*highlight)*(1.-rough)*fresnel;
  }
  if(kind==3 && n.y>.8) lit*=shade();
  if(kind==6) lit=color*color*3.2;
  float haze=smoothstep(3.,110.,position.z+6.);
  lit=mix(lit,vec3(.98,.48,.31),haze*.76);
  pixel=vec4(pow(aces(lit),vec3(.4545))*vignette,1.);
}`

// Only enabled with measured headroom. Mip levels provide a wide, low-cost glow.
export function bloom(gl,compile) {
  const program=compile(`#version 300 es
    out vec2 tex;
    void main(){
      tex=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
      gl_Position=vec4(tex*2.-1.,0.,1.);
    }`,`#version 300 es
    precision highp float;
    in vec2 tex;
    uniform sampler2D scene;
    out vec4 pixel;
    void main(){
      vec4 c=textureLod(scene,tex,0.);
      vec3 bright=textureLod(scene,tex,3.).rgb;
      c.rgb+=max(bright-.64,0.)*.22;
      pixel=c;
    }`)
  gl.useProgram(program)
  gl.uniform1i(gl.getUniformLocation(program,'scene'),3)
  const frame=gl.createFramebuffer(), color=gl.createTexture(), depth=gl.createRenderbuffer()
  let width=0,height=0
  return {
    begin() {
      gl.bindFramebuffer(gl.FRAMEBUFFER,frame)
      if(width===gl.drawingBufferWidth && height===gl.drawingBufferHeight) return
      width=gl.drawingBufferWidth
      height=gl.drawingBufferHeight
      gl.activeTexture(gl.TEXTURE3)
      gl.bindTexture(gl.TEXTURE_2D,color)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0)
      gl.bindRenderbuffer(gl.RENDERBUFFER,depth)
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)
    },
    end() {
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      gl.disable(gl.DEPTH_TEST)
      gl.disable(gl.CULL_FACE)
      gl.activeTexture(gl.TEXTURE3)
      gl.bindTexture(gl.TEXTURE_2D,color)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.useProgram(program)
      gl.drawArrays(gl.TRIANGLES,0,3)
      gl.enable(gl.DEPTH_TEST)
      gl.enable(gl.CULL_FACE)
    }
  }
}
