import {Run,pilot} from './run.mjs'
import {roofAt,finish} from './route.mjs'
import {renderer} from './render.mjs'

const $=name=>document.querySelector(name)
const params=new URLSearchParams(location.search)
const bot=params.has('bot'), manual=params.has('man')
const touch=navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches
if(touch) {
  document.body.classList.add('touch')
  $('#keys').textContent='Geser kiri / kanan, ke atas untuk lompat, ke bawah untuk slide. Atau ketuk tombol.'
}

// Static HDR sky crop with distant city layers. Composite once, not on every frame.
const sunset=new Image()
sunset.src=new URL('./assets/sunset.webp',import.meta.url).href
function skyline() {
  const canvas=$('#sky')
  const ctx=canvas.getContext('2d')
  const w=canvas.width=innerWidth,h=canvas.height=innerHeight
  const panorama=Math.max(w,h*1.06)
  ctx.drawImage(sunset,(w-panorama)*.5,0,panorama,h*.365)
  const haze=ctx.createLinearGradient(0,0,0,h*.42)
  haze.addColorStop(0,'#34245580')
  haze.addColorStop(.6,'#fc743817')
  haze.addColorStop(.87,'#ffb26aad')
  haze.addColorStop(1,'#673945')
  ctx.fillStyle=haze
  ctx.fillRect(0,0,w,h)
  let seed=61
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647
  for(let layer=0;layer<3;layer++) {
    for(let x=-10;x<w;) {
      const width=8+rnd()*32
      const top=h*(.371+layer*.025-rnd()*.044)
      ctx.fillStyle=['#b26f59','#865052','#533648'][layer]
      ctx.fillRect(x,top,width,h)
      ctx.fillRect(x+width*.3,top-6,width*.5,7)
      if(rnd()<.3) ctx.fillRect(x+width*.5,top-20,1,22)
      ctx.fillStyle='#ffca8266'
      for(let j=0;j<10;j++) ctx.fillRect(x+rnd()*width,top+4+rnd()*70,2,3)
      x+=width-1
    }
  }
}
await sunset.decode()
skyline()
addEventListener('resize',skyline)
let view
try {view=await renderer($('#scene'))}
catch(error) {
  $('#goal').textContent=error.message
  $('#play').hidden=true
  throw error
}
let mode='ready',audio,sound=true,best=0,swipe,flash='',until=0
const key='langit-kota.best'
try {best=Number(localStorage.getItem(key))||0} catch {}
function tone(freq,duration=.11) {
  if(!sound||!audio) return
  const node=audio.createOscillator(), gain=audio.createGain(), now=audio.currentTime
  node.type='triangle'
  node.frequency.setValueAtTime(freq,now)
  node.frequency.exponentialRampToValueAtTime(freq*(freq<180?.46:1.4),now+duration)
  gain.gain.setValueAtTime(.13,now)
  gain.gain.exponentialRampToValueAtTime(.001,now+duration)
  node.connect(gain).connect(audio.destination)
  node.start()
  node.stop(now+duration)
}
function enable() {
  if(!sound||!window.AudioContext||bot) return
  audio??=new AudioContext()
  audio.resume()
  tone(460)
}
$('#sound').onclick=()=>{
  sound=!sound
  $('#sound').textContent=sound?'Suara aktif':'Suara mati'
  enable()
}
$('#quality').onchange=e=>{
  view.select(e.target.value)
  e.target.blur()
  view.draw(run)
}
const notes={gem:860,jump:350,fall:112,wall:540,recover:300,finish:990}
const run=new Run(event=>{
  tone(notes[event],event==='fall'?.35:.12)
  if(event==='recover'||event==='gem') {
    flash=event==='gem'?'+50':'Coba lagi'
    until=run.time+.38
  }
  if(event==='finish') {
    if(!bot && run.score>best) {
      best=run.score
      try {localStorage.setItem(key,best)} catch {}
    }
    menu('end')
  }
})
function menu(next) {
  mode=next
  swipe=null
  $('main').hidden=false
  $('#hud').hidden=true
  const paused=mode==='pause'
  $('#goal').textContent=(paused?'Jeda':'Finis')+' · '+run.score+' poin · '+run.time.toFixed(1)+' dtk · '+run.marks.size+'/48 berlian · '+run.falls+' jatuh'
  $('#play').textContent=paused?'Lanjutkan':'Lari lagi'
  $('#best').textContent='Rekor lokal  '+best
}
function play() {
  if(mode==='play') return
  if(mode!=='pause') {
    run.reset()
    until=0
  }
  enable()
  mode='play'
  $('main').hidden=true
  $('#hud').hidden=false
  last=performance.now()
  step(0)
}
function pause() {if(mode==='play') menu('pause')}
$('#play').onclick=play
$('#pause').onclick=pause
addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()})
const keys={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',
  KeyW:'jump',Space:'jump',ArrowUp:'jump',KeyS:'slide',ArrowDown:'slide'}
addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.tagName==='SELECT') return
  if(e.code==='Escape'||e.code==='KeyP') {
    if(mode==='pause') play()
    else pause()
  } else if(mode==='play'&&keys[e.code]) {
    e.preventDefault()
    run.act(keys[e.code])
  } else if(e.code==='Enter'&&e.target===document.body) play()
})
for(const b of document.querySelectorAll('[data-action]')) {
  b.onpointerdown=e=>{e.preventDefault();run.act(b.dataset.action)}
}
$('#hud').onpointerdown=e=>{
  if(e.target.closest('button')) return
  swipe={id:e.pointerId,x:e.clientX,y:e.clientY}
  $('#hud').setPointerCapture(e.pointerId)
}
function gesture(e) {
  if(e.pointerId!==swipe?.id) return
  const dx=e.clientX-swipe.x, dy=e.clientY-swipe.y
  if(Math.max(Math.abs(dx),Math.abs(dy))<20) return
  if(Math.abs(dx)>Math.abs(dy)) run.act(dx>0?'right':'left')
  else run.act(dy>0?'slide':'jump')
  swipe=null
}
$('#hud').onpointermove=gesture
$('#hud').onpointerup=e=>{gesture(e);swipe=null}
$('#hud').onpointercancel=()=>{swipe=null}
function prompt() {
  if(run.fall) return 'Jatuh  −25'
  if(run.wall) return 'Wall-run'
  const roof=roofAt(run.s)
  const gate=roof.gate-run.s, edge=roof.edge-run.s
  if(gate>0 && gate<10) {
    if(gate>run.speed*.48) return roof.slide?'Gerbang rendah':'Palang di depan'
    return roof.slide?'↓  Slide sekarang':'↑  Lompat sekarang'
  }
  if(edge>0 && edge<12 && roof.edge<finish) {
    if(roof.wall && run.lane!==roof.wall) return roof.wall>0?'Dinding  →':'←  Dinding'
    return edge<run.speed*.45?'↑  Lompat sekarang':'Tepi atap'
  }
  return run.time<until?flash:''
}
let lastHud=-1,lastPrompt
function step(dt,draw=true) {
  if(mode==='play') run.update(dt,bot?pilot:null)
  if(!draw) return
  // The 3D view updates at display speed; the text needn't relayout every frame.
  if(run.time<lastHud || run.time-lastHud>.1 || mode!=='play') {
    $('#score').textContent=run.score
    $('#gems').textContent='◆ '+run.marks.size+'/48'
    $('progress').value=run.s
    lastHud=run.time
  }
  const hint=prompt()
  if(hint!==lastPrompt) {
    $('#hint').textContent=hint
    lastPrompt=hint
  }
  if($('#finish').hidden!==run.done) $('#finish').hidden=run.done
  view.draw(run)
}
let last=performance.now()
function frame(now) {
  const dt=(now-last)/1000
  last=now
  if(!manual && mode==='play' && dt>0) {
    view.measure(dt)
    step(dt)
  }
  requestAnimationFrame(frame)
}
addEventListener('resize',()=>step(0))
step(0)
$('#play').disabled=false
$('#play').textContent='Mulai lari →'
$('#best').textContent='Rekor lokal  '+best
window.G={run,play,step,stats:view.stats,get mode(){return mode}}
window.READY=true
requestAnimationFrame(frame)
