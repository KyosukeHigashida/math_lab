import {test} from 'node:test'
import assert from 'node:assert/strict'
import {worlds, possible, knows, story, reason, thought} from './model.js'

test('each player sees only the other card',()=>{
  assert.deepEqual(worlds,['SS','MS','SM'])
  assert.deepEqual(possible(worlds,'SS',0), ['SS','MS'])
  assert.deepEqual(possible(worlds,'SS',1), ['SS','SM'])
  assert.deepEqual(possible(worlds,'SM',0), ['SM'])
  assert.deepEqual(possible(worlds,'MS',1), ['MS'])
})
for(const w of worlds) test('truthful announcements and unique conclusion for '+w,()=>{
  const lines=story(w)
  assert.deepEqual(lines[2].u,w==='SM'?['SM']:['SS','MS'])
  assert.deepEqual(lines.filter(s=>s.quiz).map(s=>s.quiz.answer),w==='SM'?['M']:['S','?',w[0]])
  if(w!=='SM'){
    assert.deepEqual(lines[6].u,['SS','MS'])
    assert.deepEqual(lines[7].u,[w])
    assert.equal(knows(worlds,w,1),w==='MS')
  }
  let previous=worlds
  for(const s of lines){
    assert.deepEqual(s.before,previous)
    assert.ok(s.u.includes(w))
    assert.ok(s.u.every(v=>previous.includes(v)))
    for(const i of [0,1]){
      if(s.i===i) assert.deepEqual(possible(s.u,w,i),possible(previous,w,i))
      assert.ok(thought(w,s,i))
      for(const v of worlds) assert.ok(reason(w,s,i,v))
    }
    previous=s.u
  }
  assert.deepEqual(previous,[w])
})
