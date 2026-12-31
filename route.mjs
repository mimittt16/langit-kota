// One route for collision detection, drawing and the test pilot. Units are metres.
export const length = 36
export const finish = 24 * length
export const roofs = Array.from({length:24}, (_, i) => {
  const start = i * length
  const wall = i%4 === 2 ? (i%8 === 2 ? 1 : -1) : 0
  const lane = wall || [0,-1,1,0,1,-1,0,-1][i%8]
  return {
    start, wall, lane, gate:start+13, slide:i%2===1,
    edge:start+(wall ? 25 : i===23 ? 46 : 32),
    gems:[{s:start+6,lane:i===0?0:[0,1,-1][i%3]}, {s:start+21,lane}]
  }
})
export const roofAt = distance => roofs[Math.min(roofs.length-1,Math.floor(distance/length))]
