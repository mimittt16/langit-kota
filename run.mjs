import {finish,length,roofAt} from './route.mjs'

const tick = 1/120
export class Run {
  constructor(event=()=>{}) {
    this.event=event
    this.reset()
  }
  reset() {
    Object.assign(this,{s:0,x:0,lane:0,y:0,vy:0,slide:0,wall:0,fall:0,
      falls:0,time:0,buffer:0,elapsed:0,done:false,marks:new Set(),furthest:0})
  }
  get speed(){return 9+3*this.s/finish}
  get score(){return Math.max(0,Math.floor(this.furthest)+50*this.marks.size-25*this.falls)}
  act(action) {
    if(this.done||this.fall||this.wall) return
    if(action==='left'||action==='right') {
      this.lane=Math.min(1,Math.max(-1,this.lane+(action==='left'?-1:1)))
    }
    if(action==='jump') this.buffer=.14
    if(action==='slide' && this.y===0) this.slide=.84
  }
  crash() {
    this.fall=.72
    this.falls++
    this.event('fall')
  }
  update(seconds,pilot) {
    this.elapsed+=Math.min(seconds,.2)
    while(this.elapsed>=tick && !this.done) {
      this.elapsed-=tick
      if(pilot) pilot(this)
      this.step()
    }
  }
  step() {
    this.time+=tick
    const roof=roofAt(this.s)
    if(this.fall) {
      this.fall=Math.max(0,this.fall-tick)
      this.y-=tick*6
      if(!this.fall) {
        this.s=roof.start+(this.s>roof.gate+2?16:0)
        this.y=this.vy=this.wall=this.slide=this.buffer=this.x=this.lane=0
        this.event('recover')
      }
      return
    }
    this.x+=Math.max(-10*tick,Math.min(10*tick,this.lane*2-this.x))
    this.slide=Math.max(0,this.slide-tick)
    if(this.buffer>0 && this.y===0 && !this.slide && this.s<=roof.edge) {
      this.vy=8.4
      this.buffer=0
      this.event('jump')
    }
    this.buffer=Math.max(0,this.buffer-tick)
    this.s+=this.speed*tick
    if(this.wall && this.s>=roof.start+length) {
      this.wall=0
      this.vy=-1
    }
    const gap=this.s>roof.edge && this.s<roof.start+length
    if(gap && roof.wall && !this.wall && this.x*roof.wall>1.55 && this.y>.2) {
      this.wall=roof.wall
      this.y=1.12
      this.vy=0
      this.event('wall')
    }
    if(!this.wall) {
      this.vy-=18*tick
      this.y+=this.vy*tick
      if(this.y<=0) {
        if(gap) return this.crash()
        this.y=this.vy=0
      }
    }
    if(Math.abs(this.s-roof.gate)<.55 && (roof.slide ? !this.slide : this.y<.85)) return this.crash()
    for(const gem of roof.gems) {
      if(!this.marks.has(gem)&&Math.abs(gem.s-this.s)<.7&&Math.abs(gem.lane*2-this.x)<.85) {
        this.marks.add(gem)
        this.event('gem')
      }
    }
    this.furthest=Math.max(this.s,this.furthest)
    if(this.s>=finish) {
      this.done=true
      this.event('finish')
    }
  }
}

export function pilot(run) {
  if(run.fall) return
  const roof=roofAt(run.s)
  const target=run.s<roof.start+7 ? roof.gems[0].lane : roof.lane
  if(run.lane!==target) run.act(target<run.lane?'left':'right')
  const gate=roof.gate-run.s
  if(gate>0 && gate<run.speed*.37 && !run.slide && !run.y) run.act(roof.slide?'slide':'jump')
  if(roof.edge-run.s<run.speed*.23 && run.s<roof.edge && !run.y) run.act('jump')
}
