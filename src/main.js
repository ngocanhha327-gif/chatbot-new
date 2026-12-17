import '@fontsource/jua/400.css'
import '@fontsource/nanum-gothic/400.css'
import '@fontsource/nanum-gothic/700.css'
import './style.css'
import './classroom.css'
import { classroom } from './classroom.js'
import { stopChat } from './chat.js'
import { $, node, button, group, setupMap, illustrate } from './ui.js'
import { places, topics, words, grammar, reading, writing, games, blanks, sentences, levels, levelNames, passages, compositions } from './content.js'
import { assessReading, setupTeacher, stopTeacher, coaching, mood, editor, labels } from './teacher.js'

const dialog = $('dialog')
const panel = $('#lesson')
const storeKey = 'nyang-progress-1'
const state = { results:{}, learned:[], daily:[], day:'', drafts:{}, level:null, attempts:{}, notes:{}, reviews:{}, rules:[] }
let temporary = false
try { Object.assign(state, JSON.parse(localStorage.getItem(storeKey))) } catch { temporary = true }
const units = [topics, grammar.map(g=>g[0]), ['읽기 · Đọc',...writing.map(w=>w[0]), ...levels.map(l=>l+" 읽기"), ...levels.map(l=>l+" 쓰기"), "자유 쓰기 · Viết tự do"], games]
const total = units.flat().length
const stars = () => Object.values(state.results).reduce((sum,r)=>sum+r.best+1,0)
const date = () => new Date().toLocaleDateString('sv-SE')
function update(){
  if(state.day!==date()){
    state.day=date()
    state.daily=[]
  }
  try {localStorage.setItem(storeKey,JSON.stringify(state))} catch {temporary=true}
  illustrate($('#stars'),'⭐ '+stars())
  $('#daily').textContent= Math.min(3,state.daily.length)+' / 3 완료'
  $('progress').value=state.daily.length
  $('#goal').title='서로 다른 학습 3개 완료 · Hoàn thành 3 bài học'
}
function complete(id,score,max){
  update()
  const before=stars()
  const best=Math.max(state.results[id]?.best||0,score)
  state.results[id]={score,max,best}
  if(!state.daily.includes(id)) state.daily.push(id)
  update()
  return stars()-before
}
function image(src){
  const img=new Image()
  img.src='/'+src+'.webp'
  img.alt=''
  return img
}
let space

function painted(tag,text,cls){
  const el=node(tag,'',cls)
  illustrate(el,text)
  return el
}
function choose(i){
  clear()
  space=i

  $('#picker').hidden=false
  $('#chat').hidden=panel.hidden=$('#mentor').hidden=$('#grade').hidden=true
  $('#title').textContent='학습 수준 · Trình độ'
  if(!dialog.open) dialog.showModal()
}
function setLevel(index){
  state.level=index
  $('#grade').textContent=$('#level').value=levels[index]
  update()
}
function go(i,j){
  space=i
  $('#title').textContent=places[i][0]
  $('#title').append(node('small',places[i][1]))
  ;[cards,rule,exam,game][i](j)
}
function suggestion(i,level){
  if(i===0) return 6+level
  if(i===1) return [0,1,2].map(k=>level*3+k).find(j=>!state.results['1-'+j])??level*3
  if(i===2) return state.results['2-'+(4+level)]&&!state.results['2-'+(7+level)]?7+level:4+level
  return [1,2,3][level]
}
function logAttempt(i,j,item,answer,correct){
  const key=JSON.stringify([i,j,item[0],item[2]])
  const stats=state.attempts[i]??={right:0,wrong:0}
  stats[correct?'right':'wrong']++
  if(!correct){
    state.notes[key]={i,j,item,answer,misses:(state.notes[key]?.misses||0)+1,resolved:false}
  }else if(state.notes[key]) state.notes[key].resolved=true
  update()
}
function clear(){
  panel.dispatchEvent(new Event("leave"))
  stopChat()
  $('#chat').hidden=true
  panel.hidden=false
  dialog.classList.remove('classroom')
  stopTeacher()
  panel.replaceChildren()
  dialog.scrollTop=0
}
function lesson(title){
  clear()
  panel.append(button('‹ 목록 · Danh sách',()=>open(space),'back'),node('h2',title))
}
function open(i,initial){
  if(state.level===null) return choose(i)
  clear()
  space=i

  $('#picker').hidden=true
  $('#mentor').hidden=$('#grade').hidden=false
  $('#title').textContent=places[i][0]
  $('#title').append(node('small',places[i][1]))

  if(!dialog.open) dialog.showModal()
  if(i===5) return records()
  if(i===4){
    dialog.classList.add('classroom')
    return classroom({panel,state,update,setLevel,clear,go,suggestion,units,practiceNotes,home:action=>open(4,typeof action==='string'?action:undefined)},initial)
  }
  const menu=node('div','','menu')
  units[i].forEach((name,j)=>{
    if(i===2&&j===10) return
    const result=state.results[i+'-'+j]
    const prefix=i===0?words[j][0][0]+' ':i===1?levels[Math.floor(j/3)]+' · ':''
    const item=button('',()=>go(i,j))
    illustrate(item,prefix+name)
    item.append(node('span',result?'✓':'›'))
    menu.append(item)
  })
  const next=suggestion(i,state.level)
  panel.append(button('★ '+levels[state.level]+' 추천 · '+units[i][next],()=>go(i,next),'recommended'))
  if(i===2) panel.append(button('직접 쓰기 · Viết tự do',()=>exam(10),'recommended'))
  panel.append(menu)
}
function records(){
  const count=Object.keys(state.results).length
  const bar=node('progress')
  bar.max=total
  bar.value=count
  panel.append(node('h2','학습 진행률 '+Math.round(count/total*100)+'%'),bar,
    painted('p',count+' / '+total+' 완료 · 단어 '+state.learned.length+'개 · 문법 '+state.rules.length+'개 · ⭐ '+stars()),
    node('p','오늘의 목표 · Hoàn thành 3 bài học mỗi ngày'))
  for(const [min,title] of [[1,'🌱 새싹'],[10,'🐾 탐험가'],[30,'🏅 한국어 달인']]){
    panel.append(painted('span',stars()>=min?title:'🔒 '+min+'★','badge'))
  }
  panel.append(node('p','학습별 첫 완료 +1★ · 최고 정답 수만큼 추가 별을 받아요.'))
  analytics()
  if(temporary) panel.append(node('p','저장소를 사용할 수 없어 이번 방문 동안만 기록됩니다.'))
  panel.append(node('h3','완료한 학습 · 최근 / 최고 점수'))
  if(!count) panel.append(button('첫 단어 배우기 →',()=>open(0),'primary'))
  for(const [id,r] of Object.entries(state.results)){
    const [i,j]=id.split('-').map(Number)
    panel.append(button(units[i][j]+'   '+(r.max?r.score+'/'+r.max+' · 최고 '+r.best+'/'+r.max:r.ai?'AI 평가 ✓':'자가 검토 ✓'),()=>go(i,j),'record'))
  }
  panel.append(node('small','Twemoji © Twitter, Inc and other contributors · CC BY 4.0 · https://creativecommons.org/licenses/by/4.0/'))
}
function cards(j,k=0){
  lesson(topics[j])
  const deck=words[j]
  const [pic,word,vi,example]=deck[k]
  const card=button('',()=>{
    meaning.hidden=!meaning.hidden
    if(!meaning.hidden&&!state.learned.includes(word)){
      state.learned.push(word)
      update()
    }
  },'card')
  const meaning=node('p',vi+'\n'+example)
  meaning.hidden=true
  card.append(painted('span',pic),node('h2',word),node('small','뜻 보기 / 숨기기 · Lật thẻ'),meaning)
  const test=()=>quiz(j,deck.map(([,w,v,e])=>[w+'의 뜻은?', [v,...deck.map(d=>d[2]).filter(x=>x!==v)],w+' = '+v+'\n'+e]))
  panel.append(card,group(button('‹ 이전',()=>cards(j,(k+deck.length-1)%deck.length)),node('b',(k+1)+' / '+deck.length),
    button(k===deck.length-1?'다시 보기':'다음 ›',()=>cards(j,(k+1)%deck.length))),
    button('확인 문제 · Kiểm tra',test,'primary'))
}
function rule(j){
  const [form,ko,vi,example,...exercise]=grammar[j]
  lesson(form)
  if(!state.rules.includes(form)){state.rules.push(form);update()}
  panel.append(node('p',ko),node('p',vi),node('blockquote',example),button('연습하기 · Luyện tập',()=>quiz(j,[exercise]),'primary'))
}
function exam(j){
  const free=j===10
  if(j===0||j>=4&&j<7){
    const list=j===0?reading:passages[j-4]
    return quiz(j,list.map(([q,text,...rest])=>[q+'\n\n'+text,...rest]))
  }
  const id=free?'free-'+state.level:j
  const [title,prompt,guide]=free?
    ['자유 쓰기 · Viết tự do','한국어로 자유롭게 써 보세요. · Viết câu hoặc đoạn văn tùy ý.',compositions[state.level].slice(2).join('\n')]:
    j<=3?writing[j-1]:[units[2][j],compositions[j-7].slice(0,2).join('\n'),compositions[j-7].slice(2).join('\n')]
  lesson(j<=3?'TOPIK II · '+title:title)
  panel.append(...editor({
    prompt:(j<=3?'TOPIK II '+title+'\n':'')+prompt,guide,draft:state.drafts[id],
    save:value=>{state.drafts[id]=value;update()},
    record:result=>{
      state.reviews[id]={title,original:state.drafts[id],...result}
      update()
    },
    complete:ai=>{
      finish(j,0,0,ai)
    }
  }))
}
function shuffled(items){
  const copy=[...items]
  for(let i=copy.length-1;i>0;i--){
    const k=Math.floor(Math.random()*(i+1))
    ;[copy[i],copy[k]]=[copy[k],copy[i]]
  }
  return copy
}
function matching(){
  lesson(games[0])
  const deck=shuffled(words.flat()).slice(0,5)
  const grid=node('div','','pairs')
  const result=node('div','','feedback')
  result.setAttribute('role','status')
  const touched=new Set()
  let chosen, matched=0, score=0
  const left=node('div')
  const right=node('div')
  for(const entry of deck){
    const pick=button(entry[1],()=>{
      chosen?.pick.classList.remove('selected')
      chosen={entry,pick}
      pick.classList.add('selected')
    })
    left.append(pick)
  }
  for(const entry of shuffled(deck)){
    const pick=button(entry[2],()=>{
      if(!chosen){
        result.textContent='한국어부터 골라요. · Chọn từ tiếng Hàn trước.'
        return
      }
      const correct=chosen.entry===entry
      const [,word,vi,ex]=chosen.entry
      logAttempt(3,0,[word+'의 뜻은?', [vi,...deck.map(d=>d[2]).filter(v=>v!==vi)],word+' = '+vi+'\n'+ex],entry[2],correct)
      mood(correct?'happy':'support')
      if(correct){
        if(!state.learned.includes(word)){state.learned.push(word);update()}
        if(!touched.has(entry)) score++
        matched++
        chosen.pick.disabled=pick.disabled=true
        chosen.pick.classList.remove('selected')
        chosen.pick.classList.add('right')
        pick.classList.add('right')
        result.replaceChildren(image('happy'),node('p','잘했어냥! · Chính xác! '+entry[1]+' = '+entry[2]+'\n'+entry[3]))
        chosen=null
        if(matched===deck.length) result.append(button('결과 보기',()=>finish(0,score,deck.length),'primary'))
      }else{
        touched.add(chosen.entry)
        result.replaceChildren(image('support'),node('p','다시 해 보자냥! · Thử lại nhé!\n'+entry[2]+' = '+entry[1]+'\n'+word+' = '+vi+'\n'+ex))
      }
    })
    right.append(pick)
  }
  grid.append(left,right)
  panel.append(node('p','한국어와 뜻을 연결해요. 첫 시도 정답만 점수에 포함돼요.\nGhép từ với nghĩa. Chỉ tính điểm lần đầu.'),grid,result)
}
function game(j){
  if(j===0) return matching()
  if(j===1) quiz(j,blanks)
  if(j===2) quiz(j,sentences.map(s=>['문장을 순서대로 만들어요.',s.split(' '),s]))
  if(j===3) quiz(j,shuffled(grammar).map(g=>g.slice(4)))
}
function hintFor(i,j,q,answer){
  if(i===0||i===3&&j===0){
    const w=words.flat().find(w=>w[2]===answer)
    return '예문에서 뜻을 추측해요. · Đoán nghĩa qua ví dụ.\n'+w[3]
  }
  if(i===1||i===3&&j===3){
    const rule=grammar.find(g=>g[4]===q)
    return rule[1]+'\n'+rule[2]+'\n'+rule[3]
  }
  if(i===2) return '지문에서 시간, 원인, 대조 표현을 찾아보세요.\nTìm dấu hiệu về thời gian, nguyên nhân và sự đối lập trong bài.'
  if(j===2) return '주어 → 목적어 → 동사 · Chủ ngữ → Tân ngữ → Động từ'
  return '뒤에 오는 동사에 주목해요. · Chú ý động từ phía sau chỗ trống.'
}
function explain(i,j,q,answer,selected,why){
  if(i===0||i===3&&j===0){
    const wrong=words.flat().find(w=>w[2]===selected)
    const contrast=selected===answer?'':selected+' → '+wrong[1]+'\n'
    return contrast+'단어의 뜻과 예문 · Nghĩa và ví dụ\n'+why
  }
  if(i===1||i===3&&j===3) return hintFor(i,j,q,answer)+'\n'+why
  if(i===2) return why+'\n지문 근거 · Dẫn chứng\n'+q.split('\n\n')[1]
  if(i===3&&j===1) return why+'\n'+q.replace('___',answer)
  if(i===3&&j===2) return hintFor(i,j,q,answer)+'\n'+why
  return why
}
function quiz(j,list,review=false){
  let score=0,index=0,retried=false
  const area=space
  const order=area===3&&j===2
  function show(){
    lesson(units[area][j])
    const [q,options,why]=list[index]
    const answer=order?why:options[0]
    const choices=node('div','','choices')
    const result=node('div','','feedback')
    result.setAttribute('role','status')
    const clue=node('blockquote',hintFor(area,j,q,answer))
    clue.hidden=true
    panel.append(node('small',(index+1)+' / '+list.length+' · ✓ '+score),node('p',q),
      button('힌트 · Gợi ý',()=>{clue.hidden=!clue.hidden},'hint'),clue,choices,result)
    let toggle
    if(area===2){
      const field=node('textarea')
      field.placeholder='한국어로 답해 보세요 · Trả lời bằng tiếng Hàn'
      field.maxLength=500
      field.setAttribute('aria-label',field.placeholder)
      const status=node('p')
      status.setAttribute('role','status')
      const submit=button('AI 채점 · Chấm bằng AI',async()=>{
        const text=field.value.trim()
        if(!text) return field.focus()
        toggle.disabled=submit.disabled=field.readOnly=true
        const report=await assessReading(q,answer,text,status)
        toggle.disabled=submit.disabled=field.readOnly=false
        if(!report||!field.isConnected) return
        form.hidden=toggle.hidden=true
        choices.hidden=false
        check(text,report)
      })
      const form=node('div','','written')
      form.hidden=true
      form.append(field,submit,status)
      toggle=button('직접 답하기 · Tự trả lời',()=>{
        form.hidden=!form.hidden
        choices.hidden=!form.hidden
        toggle.textContent=form.hidden?'직접 답하기 · Tự trả lời':'객관식 · Trắc nghiệm'
        if(!form.hidden) field.focus()
      },'hint')
      choices.before(toggle,form)
    }
    function check(selected,report){
      if(toggle) toggle.hidden=true
      const correct=report?report.accepted:selected===answer
      logAttempt(area,j,list[index],selected,correct)
      if(correct&&!retried) score++
      if(correct&&area===0){
        const word=words[j].find(w=>w[2]===answer)[1]
        if(!state.learned.includes(word)){state.learned.push(word);update()}
      }
      mood(correct?'happy':'support')
      for(const b of choices.querySelectorAll('button')){
        b.disabled=true
        if(!order&&b.textContent===answer) b.classList.add('right')
      }
      const last=index===list.length-1
      const reason=explain(area,j,q,answer,selected,why)
      result.append(image(correct?'happy':'support'),node('b',correct?'잘했어냥! · Chính xác!':'괜찮아, 다시 배워 보자! · Cố lên!'),
        node('p',(correct?'':'내 답 · Bạn chọn → '+selected+'\n정답 · Đáp án → '+answer+'\n')+reason))
      if(report){
        const correction=report.accepted&&report.correction.trim()===selected
          ? '수정할 부분이 없어요. · Không cần chỉnh sửa.'
          : labels.correction+' → '+report.correction+'\n'+report.reason
        result.append(node('b','AI 평가 · Nhận xét AI'),node('p','내 답 · Bài gốc → '+selected+'\n'+correction+'\n'+report.grammar+'\n'+report.practice))
      }
      if(!correct) clue.hidden=false
      if(!correct) result.append(button('다시 풀기 · Thử lại',()=>{retried=true;show()}))
      result.append(coaching([q,'내 답 '+selected,'정답 '+answer,reason].join('\n')),
        button(review?'복습 계속 · Tiếp tục':last?'결과 보기 · Kết quả':'다음 ›',()=>{
          if(review) return review()
          if(last) finish(j,score,list.length)
          else {index++;retried=false;show()}
        },'primary'))
      result.scrollIntoView({block:'nearest'})
    }
    const chosen=[]
    const line=node('blockquote','…')
    if(order) choices.append(line)
    const items=shuffled(options)
    if(order&&items.join(' ')===why) items.reverse()
    for(const opt of items){
      const pick=button(opt,()=>{
        if(!order){
          if(opt!==answer) pick.classList.add('wrong')
          check(opt)
          return
        }
        pick.disabled=true
        chosen.push(opt)
        line.textContent=chosen.join(' ')
        if(chosen.length===items.length) check(line.textContent)
      })
      choices.append(pick)
    }
    if(order) choices.append(button('다시 배열',show))
  }
  show()
}
function practiceNotes([n,...remaining],done=()=>open(5)){
  space=n.i
  $('#title').textContent='오답 복습 · Ôn lỗi'
  quiz(n.j,[n.item],()=>remaining.length?practiceNotes(remaining,done):done())
}
function analytics(){
  const stats=units.map((_,i)=>state.attempts[i]||{right:0,wrong:0})
  const correct=stats.reduce((n,r)=>n+r.right,0)
  const attempts=stats.reduce((n,r)=>n+r.right+r.wrong,0)
  const rate=attempts?Math.round(correct/attempts*100):0
  const summary=node('div','','metrics')
  for(const [label,value] of [['정답 · Đúng',attempts?rate+'%':'–'],['오답 · Sai',attempts?(100-rate)+'%':'–'],['복습 · Ôn tập',Object.values(state.notes).filter(n=>!n.resolved).length]]){
    const metric=node('div')
    metric.append(node('strong',value),node('small',label))
    summary.append(metric)
  }
  panel.append(summary,node('h3','영역별 성취도 · Kết quả'),
    node('p',attempts?'정답 '+rate+'% · 오답 '+(100-rate)+'% · '+attempts+'회':'아직 풀이 기록이 없어요. · Chưa có dữ liệu.'),
    node('small','재시도 포함 · Bao gồm cả lần thử lại'))
  stats.forEach(({right,wrong},i)=>{
    const progress=node('progress')
    progress.max=right+wrong||1
    progress.value=right
    const title=places[i][0]+' '+right+' / '+(right+wrong)
    progress.setAttribute('aria-label',title)
    panel.append(group(node('b',title),progress))
  })
  const notes=Object.values(state.notes).sort((a,b)=>Number(a.resolved)-Number(b.resolved)||b.misses-a.misses)
  const unresolved=notes.filter(n=>!n.resolved)
  const assessments=Object.values(state.reviews)
  if(assessments.length){
    const passed=assessments.filter(r=>r.accepted).length
    const bar=node('progress')
    bar.max=assessments.length
    bar.value=passed
    bar.setAttribute('aria-label','쓰기 과제 충족')
    panel.append(group(node('b','AI 쓰기 충족 '+passed+' / '+assessments.length),bar))
  }
  panel.append(node('h3','맞춤 추천 · Gợi ý ôn tập'))
  if(unresolved.length){
    panel.append(button('오답 '+unresolved.length+'개 이어 풀기 · Ôn tập',()=>practiceNotes(unresolved),'primary'))
    const n=unresolved[0]
    panel.append(button('가장 많이 틀린 문제 · '+units[n.i][n.j]+' ('+n.misses+'회)',()=>practiceNotes([n]),'recommended'))
  }
  const level=Math.min(2,Math.max(0,state.level+(attempts>=3?(rate>=80?1:rate<50?-1:0):0)))
  const weak=[0,1,2,3].sort((a,b)=>stats[b].wrong/(stats[b].right+stats[b].wrong||1)-stats[a].wrong/(stats[a].right+stats[a].wrong||1))[0]
  const target=suggestion(weak,level)
  panel.append(button(levels[level]+' 도전 · '+units[weak][target],()=>go(weak,target),'recommended'))
  if(attempts) panel.append(coaching('영역별 정답/오답 '+stats.map((r,i)=>places[i][0]+' '+r.right+'/'+r.wrong).join(', ')+'\n오답 '+unresolved.slice(0,4).map(n=>n.item[0]+' 내 답 '+n.answer).join('\n')+'\n취약점과 수준별 복습 계획을 제시해 주세요.'))
  panel.append(node('h3','오답 노트 · Sổ lỗi'))
  if(!notes.length) panel.append(node('small','오답이 없어요. · Chưa có lỗi.'))
  for(const n of notes){
    const row=node('details')
    const [question,options,reason]=n.item
    const answer=n.i===3&&n.j===2?reason:options[0]
    row.append(node('summary',(n.resolved?'✓ ':'')+units[n.i][n.j]+' · '+n.misses+'회 · '+n.item[0].split('\n')[0]),
      node('p','내 답 · Câu trả lời → '+n.answer+'\n정답 · Đáp án → '+answer+'\n'+explain(n.i,n.j,question,answer,n.answer,reason)),button('다시 풀기 · Ôn lại',()=>practiceNotes([n])))
    panel.append(row)
  }
  for(const [id,r] of Object.entries(state.reviews)){
    const row=node('details')
    row.append(node('summary','AI · '+r.title),node('p','원문 · Bài gốc\n'+r.original))
    for(const [key,label] of Object.entries(labels)) row.append(node('b',label),node('p',r[key]))
    row.append(button('다시 쓰기 · Viết lại',()=>{
      if(id.startsWith('free-')) setLevel(Number(id.slice(5)))
      go(2,id.startsWith('free-')?10:Number(id))
    }))
    panel.append(row)
  }
}
function finish(j,score,max,ai=false){
  const earned=complete(space+'-'+j,score,max)
  const needsPractice=Object.values(state.notes).filter(n=>!n.resolved&&n.i===space&&n.j===j)
  lesson('학습 완료! · Hoàn thành!')
  mood('happy')
  if(!max){state.results[space+'-'+j].ai=ai;update()}
  panel.append(image('happy'),painted('h2',(max?score+' / '+max+'   ':'')+'⭐ +'+earned),
    node('p',earned?'별을 받았어냥! · Bạn đã nhận được sao!':'복습도 멋져요! · Ôn tập rất tốt!'),
    group(button('복습하기',()=>[cards,rule,exam,game][space](j)),button('나의 기록',()=>open(5))))
  if(needsPractice.length){
    panel.append(button('틀린 문제 '+needsPractice.length+'개 다시 풀기 · Ôn lỗi',()=>practiceNotes(needsPractice),'recommended'))
  }else if(max){
    const level=Math.min(2,Math.max(0,state.level+(score===max?1:score*2<max?-1:0)))
    const area=(space+1)%4
    const target=suggestion(area,level)
    panel.append(button(levels[level]+' 추천 · '+units[area][target],()=>go(area,target),'recommended'))
  }
}

setupMap()
setupTeacher()
levels.forEach((label,i)=>$('#picker .menu').append(button(label+' · '+levelNames[i],()=>{
  setLevel(i)
  open(space)
})))
$('#picker .menu').append(button('수준 진단부터 · Kiểm tra trình độ',()=>{
  if(state.level===null) setLevel(0)
  open(4,'diagnose')
},'primary'))
if(levels[state.level]) setLevel(state.level)
$('#grade').onclick=()=>choose(space)
$('#level').onchange=()=>setLevel($('#level').selectedIndex)
places.forEach(([name,vi],i)=>{
  const house=button('',()=>open(i),'house')
  const label=node('span',name)
  label.append(node('small',vi))
  house.append(image('house'+i),label)
  $('nav').append(house)
})
$('#stars').onclick=()=>open(5)
$('#close').onclick=()=>dialog.close()
dialog.onclose=()=>{if(!dialog.open){panel.dispatchEvent(new Event('leave'));stopTeacher();stopChat()}}
dialog.onclick=e=>{
  if(e.target!==dialog) return
  const rect=dialog.getBoundingClientRect()
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom) dialog.close()
}
update()
setInterval(()=>{if(state.day!==date()) update()},60000)
