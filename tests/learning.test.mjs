import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import chat from '../netlify/functions/chat.mjs'
import {words, grammar, reading, passages, blanks, levels, compositions} from '../src/content.js'

test('all decks have local pictures and unambiguous choices',()=>{
  for(const deck of words){
    assert.equal(new Set(deck.map(w=>w[2])).size,deck.length)
    for(const [pic] of deck) assert.ok(existsSync('public/pics/'+pic.codePointAt(0).toString(16)+'.svg'))
  }
  assert.equal(passages.length,levels.length)
  assert.equal(compositions.length,levels.length)
  for(const exercise of [...reading,...passages.flat(),...blanks,...grammar]){
    const options=exercise.at(-2)
    assert.ok(options.length>=3)
    assert.equal(options.length,new Set(options).size)
    assert.ok(exercise.at(-1).length)
  }
})

function send(writing=false){
  return chat(new Request('https://test.invalid',{method:'POST',body:JSON.stringify({
    writing,level:'고급',messages:[{role:'user',content:'저는 공부해요.'}]
  })}))
}
test('server distinguishes missing key, chat and structured assessment',async t=>{
  const original=process.env.OPENAI_API_KEY
  t.after(()=>{
    if(original===undefined) delete process.env.OPENAI_API_KEY
    else process.env.OPENAI_API_KEY=original
  })
  delete process.env.OPENAI_API_KEY
  assert.equal((await send()).status,503)
  process.env.OPENAI_API_KEY='mock-test-key'
  const mock=t.mock.method(globalThis,'fetch',async(url,options)=>{
    const payload=JSON.parse(options.body)
    assert.match(payload.instructions,/고급/)
    assert.match(payload.instructions,/베트남어/)
    assert.equal(payload.store,false)
    assert.equal(options.headers.Authorization,'Bearer mock-test-key')
    const fields=payload.text?.format.schema.required
    const pair={ko:'답변',vi:'Trả lời'}
    const text=JSON.stringify(fields.includes('accepted')
      ?Object.fromEntries(fields.map(k=>[k,k==='accepted'?true:k==='correction'?'수정문':pair])):pair)
    return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text}]}]})
  })
  assert.deepEqual(await (await send()).json(),{answer:'답변\nTrả lời'})
  const {review}=await (await send(true)).json()
  assert.equal(review.accepted,true)
  assert.equal(review.reason,'답변\nTrả lời')
  for(const field of ['correction','reason','grammar','vocabulary','spelling','structure','naturalness','criteria','practice']) assert.ok(review[field])
  mock.mock.mockImplementation(async()=>Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'mock-test-key'}]}]}))
  assert.equal((await send()).status,502)
})

test('rejects incomplete translations and oversized requests', async t=>{
  const env={OPENAI_API_KEY:'mock-secret'}
  const request=content=>chat(new Request('https://test.invalid',{method:'POST',
    body:JSON.stringify({messages:[{role:'user',content}]})}),undefined,env)
  const upstream=t.mock.method(globalThis,'fetch',async()=>Response.json({
    status:'completed',output:[{type:'message',content:[{type:'output_text',text:'{"ko":"답변","vi":""}'}]}]
  }))
  assert.equal((await request('가'.repeat(6001))).status,400)
  assert.equal(upstream.mock.callCount(),0)
  assert.equal((await request('안녕하세요')).status,502)
})

test('roleplay keeps teacher notes separate from spoken dialogue',async t=>{
  const pair={ko:'어서 오세요.',vi:'Xin chào.'}
  const tip={ko:'높임말을 잘 썼어요.',vi:'Dùng kính ngữ tốt.'}
  const upstream=t.mock.method(globalThis,'fetch',async()=>Response.json({
    status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({...pair,tip})}]}]
  }))
  const response=await chat(new Request('https://test.invalid',{method:'POST',body:JSON.stringify({
    scene:'restaurant',messages:[{role:'user',content:'두 명이에요.'}]
  })}),undefined,{OPENAI_API_KEY:'mock-secret'})
  const payload=JSON.parse(upstream.mock.calls[0].arguments[1].body)
  assert.match(payload.instructions,/식당/)
  assert.deepEqual(payload.text.format.schema.properties.tip.required,['ko','vi'])
  assert.deepEqual(await response.json(),{answer:pair.ko+'\n'+pair.vi,tip:tip.ko+'\n'+tip.vi})
})
