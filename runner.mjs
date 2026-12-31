const clamp=x=>Math.max(0,Math.min(1,x))
function ease(value) {
  const t=clamp(value)
  return t*t*(3-2*t)
}

// Positions are rooted at the physics capsule. Swing and bend share the same phase.
export function runner(run,round,box) {
  const {x,y}=run
  const slide=ease(run.slide/.16)*ease((.85-run.slide)/.13)
  const air=ease(y/.65)
  const phase=run.s*1.48
  const swing=(1-slide)*(Math.sin(phase)*(1-air)+air*.8)
  const hip=y+.91-.64*slide+.045*Math.abs(swing)
  const lean=run.wall*.28+(run.x-2*run.lane)*.045
  const twist=Math.sin(phase)*.045*(1-air)
  const torso=hip+.32-slide*.16
  const head=hip+.88-slide*.5
  const front=.12+slide*.42
  const jacket=0x0d9894, dark=0x17243a, orange=0xff5920, skin=0xad633d
  const white=0xe5decd
  round(x,hip,.01,.46,.34,.33,dark)
  round(x-lean*.34,torso,.07,.57,.79,.39,jacket,.22+slide,lean)
  round(x-lean*.55,torso+.19,.09,.69,.31,.34,0x11b5aa,.25,lean)
  round(x-lean*.75,head-.15,front,.19,.25,.21,skin)
  round(x-lean,head,front,.328,.416,.34,skin)
  round(x-lean,head+.062,front-.025,.365,.364,.38,0x241927)
  round(x-lean,head+.13,front-.13,.29,.21,.25,0x38242c)
  round(x-lean,head+.03,front-.015,.386,.085,.4,orange)
  round(x-lean*.63,head-.203,front-.052,.49,.18,.42,orange,0,lean)
  // Sling bag and a reflective band
  round(x-lean*.3,torso,-.154,.42,.54,.22,0x253045,.25,.2)
  box(x-lean*.3,torso-.035,-.263,.29,.042,.02,0xffba39,.1,.19)
  box(x-lean*.3,torso+.145,-.253,.104,.071,.023,white,0,.2)
  for(const side of [-1,1]) {
    const thigh=x+.126*side
    const angle=-1.48*slide+.92*swing*side-.19-air*.21
    const shin=angle+.23+.97*Math.max(0,swing*side)+.41*air
    const knee=hip-.43*Math.cos(angle)
    const z=-.43*Math.sin(angle)
    const heel=knee-.414*Math.cos(shin)
    const heelZ=z-.414*Math.sin(shin)
    round(thigh,(hip+knee)/2,z/2,.243,.591,.24,dark,angle)
    round(thigh,knee,z,.202,.22,.224,0x21304b)
    round(thigh,knee-.199*Math.cos(shin),z-.199*Math.sin(shin),.177,.519,.192,0x263453,shin)
    round(thigh,heel+.05,heelZ,.15,.154,.17,orange,shin)
    round(thigh,heel,heelZ+.048,.195,.163,.33,dark,shin*.42)
    round(thigh,heel-.045,heelZ+.052,.211,.087,.36,white,shin*.42)
    const armX=x+.32*side-lean*.45
    const shoulder=torso+.203+side*twist
    const upper=-swing*side+.53+slide*.41
    const elbow=shoulder-.337*Math.cos(upper)
    const elbowZ=.08-.337*Math.sin(upper)
    const lower=upper-1.37
    round(armX,(elbow+shoulder)/2,(elbowZ+.08)/2,.198,.47,.196,jacket,upper)
    round(armX,elbow,elbowZ,.177,.19,.174,0x087374)
    round(armX,elbow-.148*Math.cos(lower),elbowZ-.148*Math.sin(lower),.149,.385,.157,dark,lower)
    round(armX,elbow-.31*Math.cos(lower),elbowZ-.31*Math.sin(lower),.135,.18,.15,skin,lower)
    box(x+side*.169-lean*.4,torso+.09,-.113,.053,.55,.06,dark,.28,side*.145)
  }
  // Connected panels follow the same travelling wave at shared endpoints.
  let previous=head-.19
  for(let i=0;i<5;i++) {
    const next=head-.19-(i+1)*.039+.047*Math.sin(i*.84-run.time*10)
    const pitch=Math.atan2(next-previous,.13)
    box(x-.19-lean*.5+i*.018,(next+previous)/2,-.13-i*.13,.118,.029,.19,orange,pitch)
    previous=next
  }
}
