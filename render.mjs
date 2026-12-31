import {roofs,finish,roofAt} from './route.mjs'
import {vertex,fragment,lighting,bloom} from './light.mjs'
import {runner} from './runner.mjs'

function cube() {
  const data=[]
  for(let axis=0;axis<3;axis++) for(const side of [-1,1]) {
    for(const corner of side>0?[0,1,2,2,1,3]:[0,2,1,2,3,1]) {
      const p=[0,0,0], normal=[0,0,0]
      p[axis]=side*.5
      normal[axis]=side
      p[(axis+1)%3]=corner&1?.5:-.5
      p[(axis+2)%3]=corner&2?.5:-.5
      data.push(...p,...normal)
    }
  }
  return new Float32Array(data)
}

function sphere(rows,sides) {
  const data=[]
  function point(i,j) {
    const lat=Math.PI*(i/rows-.5), lon=j*Math.PI*2/sides
    const x=Math.cos(lat)*Math.sin(lon), y=Math.sin(lat), z=Math.cos(lat)*Math.cos(lon)
    data.push(x*.5,y*.5,z*.5,x,y,z)
  }
  for(let i=0;i<rows;i++) for(let j=0;j<sides;j++) {
    if(i>0) {point(i,j);point(i,j+1);point(i+1,j)}
    if(i<rows-1) {point(i+1,j);point(i,j+1);point(i+1,j+1)}
  }
  return new Float32Array(data)
}

const levels=[
  {scale:1.4,range:115,shadow:2,limit:2100},
  {scale:1,range:88,shadow:1,limit:1440},
  {scale:.78,range:65,shadow:1,limit:960},
  {scale:.58,range:50,shadow:1,limit:650},
  {scale:.44,range:42,shadow:0,limit:480},
  {scale:.39,range:36,shadow:0,limit:380},
  {scale:.35,range:32,shadow:0,limit:320}
]
export async function renderer(canvas) {
  const gl=canvas.getContext('webgl2',{antialias:false,alpha:true,powerPreference:'high-performance'})
  if(!gl) throw Error('WebGL 2 diperlukan')
  function compile(vs,fs) {
    const program=gl.createProgram()
    for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
      const part=gl.createShader(type)
      gl.shaderSource(part,source)
      gl.compileShader(part)
      if(!gl.getShaderParameter(part,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part))
      gl.attachShader(program,part)
    }
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    return program
  }
  const program=compile(vertex,fragment)
  const glow=bloom(gl,compile)
  gl.useProgram(program)
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.CULL_FACE)
  gl.frontFace(gl.CW)
  const detail=gl.getUniformLocation(program,'detail')
  const camera=gl.getUniformLocation(program,'camera')
  const shadow=gl.getUniformLocation(program,'shadow')
  await lighting(gl,program)
  const stats={fps:0,drawCalls:0,triangles:0,bloom:false}
  function batch(geometry,capacity) {
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao)
    const data=new Float32Array(capacity*12)
    let offset=0
    function attr(name,size,start,step) {
      const i=gl.getAttribLocation(program,name)
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,size,gl.FLOAT,false,step?48:24,start*4)
      gl.vertexAttribDivisor(i,step)
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,geometry,gl.STATIC_DRAW)
    attr('corner',3,0,0)
    attr('normal',3,3,0)
    const buffer=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW)
    attr('center',3,0,1)
    attr('extent',3,3,1)
    attr('tint',3,6,1)
    attr('angles',2,9,1)
    attr('material',1,11,1)
    function add(x,y,z,w,h,d,color,pitch=0,roll=0,material=0) {
      data[offset++]=x
      data[offset++]=y
      data[offset++]=z
      data[offset++]=w
      data[offset++]=h
      data[offset++]=d
      data[offset++]=(color>>16)/255
      data[offset++]=((color>>8)&255)/255
      data[offset++]=(color&255)/255
      data[offset++]=pitch
      data[offset++]=roll
      data[offset++]=material
    }
    function submit() {
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
      gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,offset)
      const count=offset/12
      gl.drawArraysInstanced(gl.TRIANGLES,0,geometry.length/6,count)
      stats.drawCalls++
      stats.triangles+=count*geometry.length/18
      offset=0
    }
    return {add,submit}
  }
  const blocks=batch(cube(),2048), box=blocks.add
  const curves=batch(sphere(7,10),256), simple=batch(sphere(3,5),256)
  let quality=1,auto=true,frames=0,seconds=0,late=0
  function resize() {
    const q=levels[quality]
    const ratio=Math.min(devicePixelRatio,q.scale,q.limit/Math.max(innerWidth,innerHeight))
    canvas.width=Math.round(innerWidth*ratio)
    canvas.height=Math.round(innerHeight*ratio)
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.uniform1f(detail,quality<=3?1:0)
    Object.assign(stats,{quality,ratio,range:q.range,shadow:q.shadow,bloom:false})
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
    if(dt<=0) return
    seconds+=dt
    frames++
    if(dt>.026) late++
    if(seconds<1.1 && (seconds<.42||frames>8)) return
    stats.fps=frames/seconds
    stats.bloom=quality<=1 && stats.fps>54 && late/frames<.07
    if(auto && quality<levels.length-1 && (stats.fps<40||late/frames>.27)) {
      // Skip intermediate tiers on a severely overloaded GPU.
      const drop=stats.fps<14?4:stats.fps<25?2:1
      quality=Math.min(levels.length-1,quality+drop)
      resize()
    }
    frames=seconds=late=0
  }
  const cream=0xffe2ae, night=0x24304b, gold=0xffcb47, mint=0x44ffe1
  function tower(z,round) {
    box(0,1,z,23,7,6,0xffecd4,0,0,2)
    box(0,4.7,z,25,1.1,7,0xffffff,0,0,1)
    for(let i=-5;i<=5;i++) {
      box(i*1.94,2,z-3.1,.9,2.7,.3,night)
      box(i*1.94+.85,2,z-3.2,.25,4,.5,cream)
    }
    box(0,6,z,6,2.6,5,cream)
    box(0,7.6,z,6.6,.68,5.7,0x902d21)
    box(0,9,z,3.4,3.4,3,cream)
    round(0,9.2,z-1.55,2.45,2.45,.28,night)
    round(0,9.2,z-1.69,2.15,2.15,.2,cream,0,0,6)
    box(.21,9.5,z-1.84,.13,.91,.05,night,0,-.59)
    box(-.29,9,z-1.84,.14,.81,.05,night,0,-.93)
    for(let i=0;i<5;i++) box(0,10.8+i*.48,z,4.3-i*.82,.5,4.3-i*.82,night)
    box(0,14,z,.1,3,.1,night)
    box(1,15,z,2,.53,.08,0xff3425)
    box(1,14.47,z,2,.53,.08,0xffffff)
  }
  function rooftop(x,y,z,i,round) {
    if(i%3===0) {
      round(x,y+1,z,1.75,2.32,1.75,0x527172)
      for(const height of [.5,1.4]) round(x,y+height,z,1.89,.12,1.89,0x243239)
      box(x,y+2.16,z,.7,.13,.7,night)
    } else {
      box(x,y+1.44,z,.054,3.6,.05,night)
      for(let j=0;j<3;j++) box(x,y+2+j*.48,z,1.76-j*.32,.052,.046,night)
    }
  }
  function cables(z,left,right,height,thickness) {
    const span=(right-left)/8
    for(const x of [left,right]) {
      const base=(Math.abs(x)-9)*6/1.8-.16
      box(x,(height+base)/2,z,thickness*1.5,height-base+.32,thickness*1.5,night)
    }
    // A quadratic catenary approximation anchored to both poles.
    for(let j=0;j<8;j++) {
      const t=(j+.5)/8
      box(left+(right-left)*t,height-3.2*t*(1-t),z,span+.06,thickness,thickness,0x271a25,0,
        Math.atan(3.2*(2*t-1)/(span*8)))
    }
  }
  function city(run,q,round) {
    const first=Math.floor(run.s/10)
    const rich=q.range>42
    box(0,-9.5,25,23,.15,80,0xffffff,0,0,5)
    for(let i=first;i<=first+Math.ceil(q.range/10);i++) {
      const z=i*10-run.s
      if(z>0 && z<(rich?44:18) && i%2===0) {
        const left=Math.abs(Math.sin(i*14-5)), right=Math.abs(Math.sin(i*14+5))
        cables(z,-9-left*1.8,9+right*1.8,2+Math.max(left,right)*6,rich?.059:.135)
      }
      for(const side of [-1,1]) {
        const seed=Math.abs(Math.sin(i*14+side*5))
        const x=side*(9+seed*1.8), y=-2+seed*6
        const wall=seed>.5?0xffe3be:0xd7dddb
        const front=x-side*3.5
        box(x,y-6,z,7,12,9.8,wall,0,0,2)
        box(x,y,z,7.55,.29,10,cream)
        for(const slope of [-1,1]) {
          box(x+slope*1.77,y+1.07,z,4.35,.3,10,seed>.6?0xffdfc4:0xd9bfd0,0,-slope*.47,1)
        }
        if(rich && z<40) {
          // Fill the triangular ends between the two sloping roof planes.
          for(let j=0;j<6;j++) {
            box(x,y+.25+j*.27,z,6.92-j*1.12,.29,9.8,wall,0,0,2)
          }
        }
        if(z<(rich?45:16)) {
          box(x,y+2,z,.34,.34,10,0x773324)
          for(let j=-3;j<4;j+=3) {
            box(front-side*.08,y-2,z+j,.22,2.5,1.65,0x988d81,0,0,4)
            const lit=(i+j+side)%3===0
            box(front-side*.22,y-1.9,z+j,.1,1.88,1.12,lit?0xff9237:0x455562,0,0,lit?6:7)
            box(front-side*.25,y-3.3,z+j,.44,.16,1.88,cream)
            if(rich) {
              box(front-side*.27,y-1.9,z+j,.08,2,.075,night)
              box(front-side*.27,y-1.53,z+j,.08,.075,1.2,night)
              box(front-side*.3,y-.76,z+j,.7,.16,1.91,0xffffff,0,side*.27,4)
              for(const shutter of [-1,1]) box(front-side*.13,y-1.9,z+j+.94*shutter,.15,2,.46,0x648e88,0,0,4)
            }
          }
          if(q.shadow) box(front-side*.04,y-.32,z,.14,.35,9.9,0x513437)
          if(rich || i%2===0) {
            box(front-side*.26,y-3.89,z+1.54,.56,.86,1.38,0xaeb2a2)
            round(front-side*.56,y-3.89,z+1.38,.08,.66,.66,0x25303b)
            if(rich) for(let j=-2;j<=2;j++) box(front-side*.61,y-3.89+j*.112,z+1.38,.04,.027,.66,0xbebdaa)
          }
        }
        if(z>1 && z<55 && (rich || side===1)) {
          rooftop(x,y+2,z,i+(side===1?0:1),round)
        }
        if(q.range>60) {
          box(x*2,y-3,z,7,15,9,wall,0,0,2)
          box(x*2,y+4.8,z,7.5,.8,9.5,0xd1a297,0,0,1)
        }
      }
    }
  }
  function air(time,rich) {
    for(let i=0;i<(rich?8:3);i++) {
      const x=(time*3+i*8)%56-28
      const y=9+Math.sin(i*21)*3+Math.sin(time+i)
      const flap=.7*Math.sin(time*6+i)
      for(const side of [-1,1]) box(x+side*.23,y,30+i*3,.57,.074,.18,0x362537,0,flap*side)
    }
    if(rich) for(let i=0;i<32;i++) {
      const z=(i*7+24-time%24)%24
      box(Math.sin(i*61+time*.21)*6,2.9+Math.cos(i*15+time*.6)*2.7,z,.026,.024,.02,0xffcf81,0,0,6)
    }
  }
  function course(run,q,round) {
    const time=run.time
    for(const roof of roofs) {
      const z=roof.start-run.s
      if(z>q.range||roof.edge<run.s-7) continue
      const size=roof.edge-roof.start
      const middle=z+size/2
      // Deep facades matter most in gaps. Keep the running surface at every tier.
      box(0,-5.18,middle,6.6,10,size,0xbc8370,0,0,2)
      box(0,-.11,middle,6.8,.22,size,0xffdfca,0,0,3)
      for(const side of [-1,1]) {
        box(3.24*side,.06,middle,.3,.12,size,cream)
        box(1.05*side,.009,middle,.045,.012,size,0xffc58d)
      }
      for(let j=2;j<size;j+=q.range<=36?6:3) box(0,.006,z+j,6.12,.01,.044,0x674d43)
      const gate=z+13
      if(roof.slide) {
        for(const side of [-1,1]) box(3*side,1.4,gate,.24,2.8,.6,night)
        box(0,1.99,gate,6.2,2,.55,night)
        box(0,1.08,gate,6.25,.19,.62,mint)
        for(const side of [-1,1]) box(.27*side,1.95,gate-.31,.75,.16,.12,mint,0,side*.57)
      } else {
        box(0,.42,gate,6.2,.84,.52,0xff7a54,0,0,4)
        for(let j=-3;j<=3;j++) box(j,.42,gate-.28,.28,.85,.08,0xff8441,0,-.5)
        box(0,.86,gate,6.26,.12,.6,0xffbb39,0,0,6)
      }
      box(0,.018,z+size-.3,6.3,.03,.56,gold)
      if(roof.wall) {
        box(roof.wall*2.88,1,z+30,.55,6,14,0x339db3,0,0,2)
        for(let j=0;j<3;j++) box(roof.wall*2.58,.5+j*1.2,z+30,.09,.16,14,mint)
      }
      for(const gem of roof.gems) if(!run.marks.has(gem)) {
        const h=1.28+.12*Math.sin(time*4+gem.s)
        box(gem.lane*2,h,gem.s-run.s,.61,.61,.3,gold,0,.785)
        box(gem.lane*2,h,gem.s-run.s-.18,.31,.31,.08,0xffdd71,0,.785,6)
      }
    }
    const end=finish-run.s
    tower(Math.min(88,end+14),round)
    if(end<100) {
      for(const side of [-1,1]) box(side*3,2,end,.4,4,.4,night)
      for(let j=-6;j<=6;j++) for(let k=0;k<2;k++) box(j*.5,4+k*.5,end,.5,.5,.48,(j+k)%2?night:cream)
    }
  }
  function draw(run) {
    const q=levels[quality]
    const rounded=quality<4?curves:simple
    const round=rounded.add
    runner(run,round,box)
    course(run,q,round)
    city(run,q,round)
    air(run.time,quality<4)
    const aspect=canvas.width/canvas.height
    const lens=Math.min(1.62,aspect*1.95)
    gl.uniform4f(shadow,run.x,Math.max(0,run.y),roofAt(run.s).gate-run.s,q.shadow?1:0)
    gl.uniform4f(camera,run.x*.53,3.18+Math.max(0,run.y)*.31,lens/aspect,lens)
    if(stats.bloom) glow.begin()
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    stats.drawCalls=stats.triangles=0
    rounded.submit()
    blocks.submit()
    if(stats.bloom) {
      glow.end()
      gl.useProgram(program)
      stats.drawCalls++
      stats.triangles++
    }
  }
  return {draw,measure,select,stats}
}
