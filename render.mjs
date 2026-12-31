import {roofs,finish} from './route.mjs'

// Unit cube, flat face light. The same mesh draws the street and articulated runner.
function cube() {
  const data=[]
  for(let axis=0;axis<3;axis++) for(const side of [-1,1]) {
    // The forward-positive projection flips handedness, so wind faces clockwise.
    for(const corner of side>0?[0,1,2,2,1,3]:[0,2,1,2,3,1]) {
      const p=[0,0,0]
      p[axis]=side*.5
      p[(axis+1)%3]=corner&1?.5:-.5
      p[(axis+2)%3]=corner&2?.5:-.5
      data.push(...p,axis===1?(side>0?1.08:.47):axis===0?(side<0?1:.66):.79)
    }
  }
  return new Float32Array(data)
}

const vertex=`#version 300 es
in vec4 corner;
in vec3 center, extent, tint;
in vec2 angles;
uniform vec4 camera;
uniform float distanceRun;
out vec3 ink;
out vec2 uv;
void main() {
  vec3 p=corner.xyz*extent;
  vec2 c=cos(angles), s=sin(angles);
  p.yz=mat2(c.x,s.x,-s.x,c.x)*p.yz;
  p.xy=mat2(c.y,s.y,-s.y,c.y)*p.xy;
  p+=center;
  float d=p.z+6.;
  gl_Position=vec4((p.x-camera.x)*camera.z,(p.y-camera.y)*camera.w+.28*d,d*1.002-.46,d);
  float fog=smoothstep(6.,130.,d)*.78;
  ink=mix(tint*corner.w,vec3(1.,.64,.51),fog);
  uv=vec2(p.x+p.z+distanceRun,p.y+p.z+distanceRun)*.29;
}`
const fragment=`#version 300 es
precision mediump float;
in vec3 ink;
in vec2 uv;
uniform sampler2D grain;
uniform float detail;
out vec4 pixel;
void main(){float shade=detail>.5 ? .94+.12*texture(grain,uv).r : 1.; pixel=vec4(ink*shade,1.);}`

const levels=[
  {scale:1.4,range:115,shadow:2,limit:2100},
  {scale:1,range:88,shadow:1,limit:1440},
  {scale:.78,range:65,shadow:1,limit:960},
  {scale:.58,range:50,shadow:0,limit:650},
  {scale:.44,range:42,shadow:0,limit:480},
  {scale:.39,range:36,shadow:0,limit:380},
  {scale:.35,range:32,shadow:0,limit:320}
]
export function renderer(canvas) {
  const gl=canvas.getContext('webgl2',{antialias:false,alpha:true,powerPreference:'high-performance'})
  if(!gl) throw Error('WebGL 2 diperlukan')
  const program=gl.createProgram()
  function shader(type,source) {
    const part=gl.createShader(type)
    gl.shaderSource(part,source)
    gl.compileShader(part)
    if(!gl.getShaderParameter(part,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part))
    gl.attachShader(program,part)
  }
  shader(gl.VERTEX_SHADER,vertex)
  shader(gl.FRAGMENT_SHADER,fragment)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.CULL_FACE)
  gl.frontFace(gl.CW)
  const detail=gl.getUniformLocation(program,'detail')
  const camera=gl.getUniformLocation(program,'camera')
  const distanceRun=gl.getUniformLocation(program,"distanceRun")
  const instances=new Float32Array(2048*11)
  function attr(name,size,offset,step) {
    const i=gl.getAttribLocation(program,name)
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i,size,gl.FLOAT,false,step?44:16,offset*4)
    gl.vertexAttribDivisor(i,step)
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,cube(),gl.STATIC_DRAW)
  attr('corner',4,0,0)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,instances.byteLength,gl.DYNAMIC_DRAW)
  attr('center',3,0,1)
  attr('extent',3,3,1)
  attr('tint',3,6,1)
  attr('angles',2,9,1)
  const noise=new Uint8Array(64*64)
  for(let i=0;i<noise.length;i++) noise[i]=Math.random()*256
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,64,64,0,gl.RED,gl.UNSIGNED_BYTE,noise)
  gl.generateMipmap(gl.TEXTURE_2D)

  let offset=0,quality=1,auto=true,frames=0,seconds=0,late=0
  const stats={fps:0,drawCalls:0,triangles:0}
  function resize() {
    const q=levels[quality]
    const ratio=Math.min(devicePixelRatio,q.scale,q.limit/Math.max(innerWidth,innerHeight))
    canvas.width=Math.round(innerWidth*ratio)
    canvas.height=Math.round(innerHeight*ratio)
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.uniform1f(detail,quality<5?1:0)
    Object.assign(stats,{quality,ratio,range:q.range,shadow:q.shadow})
  }
  addEventListener('resize',resize)
  resize()
  function select(value) {
    auto=value==='auto'
    quality=auto?1:Number(value)
    frames=seconds=late=0
    resize()
  }
  function measure(dt) {
    if(dt<=0||dt>.5) return
    seconds+=dt
    frames++
    if(dt>.026) late++
    if(seconds<1.1) return
    stats.fps=frames/seconds
    if(auto && quality<levels.length-1 && (stats.fps<38||late/frames>.27)) {
      quality++
      resize()
    }
    frames=seconds=late=0
  }
  function box(x,y,z,w,h,d,color,pitch=0,roll=0) {
    instances[offset++]=x
    instances[offset++]=y
    instances[offset++]=z
    instances[offset++]=w
    instances[offset++]=h
    instances[offset++]=d
    instances[offset++]=(color>>16)/255
    instances[offset++]=((color>>8)&255)/255
    instances[offset++]=(color&255)/255
    instances[offset++]=pitch
    instances[offset++]=roll
  }
  const cream=0xffe2ae, night=0x24304b, tile=0xb04d39, gold=0xffcb47, mint=0x44ffe1
  function tower(z) {
    box(0,1,z,23,7,6,cream)
    box(0,4.7,z,25,1.1,7,tile)
    for(let i=-5;i<=5;i++) {
      box(i*1.94,2,z-3.1,.9,2.7,.3,night)
      box(i*1.94+.85,2,z-3.2,.25,4,.5,cream)
    }
    box(0,6,z,6,2.6,5,cream)
    box(0,7.6,z,6.6,.68,5.7,tile)
    box(0,9,z,3.4,3.4,3,cream)
    box(0,9.2,z-1.55,1.55,1.55,.2,night,0,.785)
    box(0,9.2,z-1.75,1,1,.26,gold,0,.785)
    for(let i=0;i<5;i++) box(0,10.8+i*.48,z,4.3-i*.82,.5,4.3-i*.82,night)
    box(0,14,z,.1,3,.1,night)
    box(1,15,z,2,.53,.08,0xff3425)
    box(1,14.47,z,2,.53,.08,0xffffff)
  }
  function city(run,q) {
    const first=Math.floor(run.s/10)
    for(let i=first;i<=first+Math.ceil(q.range/10);i++) {
      const z=i*10-run.s
      for(const side of [-1,1]) {
        const seed=Math.abs(Math.sin(i*14+side*5))
        const x=side*(9+seed*1.8), y=-2+seed*6
        const wall=seed>.5?0xffc581:0xeaa483
        box(x,y-6,z,7,12,9.8,wall)
        box(x,y,z,7.55,.45,10,cream)
        for(const slope of [-1,1]) box(x+slope*1.77,y+1.07,z,4.35,.3,10,seed>.6?tile:0x793747,0,-slope*.47)
        if(z<(q.range<=36?12:45)) {
          box(x,y+1.9,z,.3,.3,10,0x6f3344)
          for(let j=-3;j<4;j+=3) {
            box(x-side*3.51,y-2,z+j,.15,2.5,1.55,night)
            box(x-side*3.62,y-1.9,z+j,.1,1.88,1.12,j===0?0xffc259:0x407681)
            box(x-side*3.7,y-3.3,z+j,.42,.2,1.9,cream)
          }
          if(q.shadow) box(x-side*3.53,y-.44,z,.14,.5,9.9,0x994e46)
        }
        if(q.range>60) {
          box(x*2,y-3,z,7,15,9,0x905678)
          box(x*2,y+4.8,z,7.5,.8,9.5,0x603c59)
        }
      }
    }
  }
  function course(run,q) {
    const time=run.time
    for(const roof of roofs) {
      const z=roof.start-run.s
      if(z>q.range||roof.edge<run.s-7) continue
      const size=roof.edge-roof.start
      const middle=z+size/2
      // Deep facades matter most in gaps. Keep the running surface at every tier.
      box(0,-5.18,middle,6.6,10,size,0x794351)
      box(0,-.11,middle,6.8,.22,size,0xd38a68)
      for(const side of [-1,1]) {
        box(3.24*side,.06,middle,.3,.12,size,cream)
        box(1.05*side,.009,middle,.045,.012,size,0xffc58d)
        if(q.shadow===2) box(2.97*side,.016,middle,.25,.02,size,0xae634e)
      }
      for(let j=2;j<size;j+=q.range<=36?6:3) box(0,.006,z+j,6.12,.01,.044,0x9d514d)
      const gate=z+13
      if(roof.slide) {
        for(const side of [-1,1]) box(3*side,1.4,gate,.24,2.8,.6,night)
        box(0,1.99,gate,6.2,2,.55,night)
        box(0,1.08,gate,6.25,.19,.62,mint)
        for(const side of [-1,1]) box(.27*side,1.95,gate-.31,.75,.16,.12,mint,0,side*.57)
      } else {
        box(0,.42,gate,6.2,.84,.52,0x922f35)
        for(let j=-3;j<=3;j++) box(j,.42,gate-.28,.28,.85,.08,0xff8441,0,-.5)
        box(0,.86,gate,6.26,.12,.6,0xffda70)
      }
      if(q.shadow && gate>-2) box(.25,.02,gate+.48,6,.024,.92,0x9a5250)
      box(0,.018,z+size-.3,6.3,.03,.56,gold)
      if(roof.wall) {
        box(roof.wall*2.88,1,z+30,.55,6,14,0x165666)
        for(let j=0;j<3;j++) box(roof.wall*2.58,.5+j*1.2,z+30,.09,.16,14,mint)
      }
      for(const gem of roof.gems) if(!run.marks.has(gem)) {
        const h=1.28+.12*Math.sin(time*4+gem.s)
        box(gem.lane*2,h,gem.s-run.s,.61,.61,.3,gold,0,.785)
        box(gem.lane*2,h,gem.s-run.s-.18,.31,.31,.08,0xfffee1,0,.785)
      }
    }
    const end=finish-run.s
    tower(Math.min(88,end+14))
    if(end<100) {
      for(const side of [-1,1]) box(side*3,2,end,.4,4,.4,night)
      for(let j=-6;j<=6;j++) for(let k=0;k<2;k++) box(j*.5,4+k*.5,end,.5,.5,.48,(j+k)%2?night:cream)
    }
  }
  function runner(run,q) {
    const x=run.x, y=run.y, sliding=run.slide>0
    const swing=sliding?0:run.y>0&&!run.wall?.72:Math.sin(run.s*1.48)
    const bob=Math.abs(swing)*.075
    const hip=y+(sliding?.31:.89)+bob
    const lean=run.wall*.33
    if(q.shadow && !run.fall && !run.wall) {
      box(x+.18,.046,.1,.76,.02,1.04,0x83434a)
      if(q.shadow===2) box(x+.59,.044,.2,.58,.016,.78,0x9c5149)
    }
    const coat=0x12c7bd
    box(x,hip+.29,0,.55,sliding?.4:.76,.36,coat,sliding?-.96:.17,lean)
    box(x,hip+.28,-.214,.42,.48,.16,night,.17,lean)
    box(x,hip+.31,-.31,.32,.08,.04,gold)
    box(x-lean,hip+(sliding?.46:.9),sliding?.4:.13,.43,.44,.43,0x342640)
    box(x-lean,hip+(sliding?.53:.98),sliding?.4:.13,.47,.13,.47,0xff5325)
    box(x,hip+(sliding?.41:.67),.02,.54,.15,.47,0xff5927)
    box(x-.12,hip+.56,-.48,.17,.07,.78,0xff6629,.26+swing*.16)
    for(const side of [-1,1]) {
      const stride=swing*side
      const leg=x+side*.15
      const angle=sliding?-1.49:stride*.91-.19
      const kneeY=hip-.43*Math.cos(angle), kneeZ=-.43*Math.sin(angle)
      box(leg,(hip+kneeY)/2,kneeZ/2,.226,.5,.22,night,angle)
      const shin=sliding?-1.49:angle+.53
      box(leg,kneeY-.2*Math.cos(shin),kneeZ-.2*Math.sin(shin),.19,.44,.19,0x33375b,shin)
      box(leg,kneeY-.38*Math.cos(shin),kneeZ-.38*Math.sin(shin)+.04,.23,.15,.39,cream,shin*.24)
      const arm=sliding?.9:-stride
      box(x+.36*side,hip+.36,-.19*Math.sin(arm),.17,.48,.2,coat,arm)
      box(x+.36*side,hip+.17,.17-.38*Math.sin(arm),.16,.42,.16,0x572f3a,arm-1.34)
    }
  }
  function draw(run) {
    const q=levels[quality]
    offset=0
    runner(run,q)
    course(run,q)
    city(run,q)
    const aspect=canvas.width/canvas.height
    const lens=Math.min(1.62,aspect*1.95)
    gl.uniform1f(distanceRun,run.s)
    gl.uniform4f(camera,run.x*.53,3.18+Math.max(0,run.y)*.31,lens/aspect,lens)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.bufferSubData(gl.ARRAY_BUFFER,0,instances,0,offset)
    const count=offset/11
    gl.drawArraysInstanced(gl.TRIANGLES,0,36,count)
    stats.drawCalls=1
    stats.triangles=count*12
  }
  return {draw,measure,select,stats}
}
