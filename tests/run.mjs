import assert from 'node:assert/strict'
import {Run,pilot} from '../run.mjs'
for(const hz of [10,30,60,90,144]) {
  let walls=0
  const run=new Run(event=>{if(event==='wall') walls++})
  while(!run.done && run.time<180) run.update(1/hz,pilot)
  console.log(hz,run.time.toFixed(2),run.score,run.falls,run.marks.size,walls)
  assert.ok(run.done && run.time>60)
  assert.deepEqual([run.falls,run.marks.size,walls],[0,48,6])
}
const run=new Run()
for(let i=0;i<140;i++) run.update(1/60)
assert.equal(run.falls,1)
assert.equal(run.fall,0)
while(!run.done && run.time<180) run.update(1/60,pilot)
assert.equal(run.score,3239)
run.reset()
assert.equal(run.score,0)
