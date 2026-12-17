import { $,node,button,group } from './ui.js'
import { levels,grammar,passages,places } from './content.js'
import { askAI,mood,labels } from './teacher.js'
import { startChat,requestAnswer } from './chat.js'
import { scenes } from './scenes.js'

const activities=[
  ['한국어 수준 진단','Kiểm tra trình độ','1f3af'],
  ['수준별 맞춤 수업','Bài học cá nhân','1f4da'],
  ['문장 교정 및 오류 분석','Sửa câu và phân tích','270f'],
  ['상황별 한국어 회화','Hội thoại tình huống','1f399'],
  ['3문장 한국어 일기','Nhật ký ba câu','1f4d6'],
  ['오답 복습','Ôn lại lỗi sai','1f331'],
  ['학습 상담','Tư vấn và hỏi đáp','1f91d']
]
const diaryQuestions=[
  '오늘 무엇을 했어요? · Hôm nay bạn làm gì?',
  '어떤 일이 기억에 남아요? · Bạn nhớ nhất điều gì?',
  '기분이 어땠어요? · Bạn cảm thấy thế nào?'
]
function details(title,content){
  const box=node('details')
  box.append(node('summary',title),node('p',content))
  return box
}
function input(label){
  const field=node('textarea')
  field.maxLength=400
  field.placeholder=label
  field.setAttribute('aria-label',label)
  return field
}

export function classroom({panel,state,update,setLevel,clear,go,suggestion,units,practiceNotes,home},initial){
  const notes=Object.values(state.notes).filter(n=>!n.resolved).sort((a,b)=>b.misses-a.misses)
  const summary=[0,1,2,3].map(i=>{
    const {right,wrong}=state.attempts[i]||{right:0,wrong:0}
    return {i,right,wrong,open:notes.filter(n=>n.i===i).reduce((sum,n)=>sum+n.misses,0)}
  }).sort((a,b)=>b.open-a.open||b.wrong/(b.right+b.wrong||1)-a.wrong/(a.right+a.wrong||1))
  const profile=summary.map(s=>places[s.i][0]+' 정답 '+s.right+' 오답 '+s.wrong).join(', ')+'\n'+
    notes.slice(0,3).map(n=>units[n.i][n.j]+' '+n.item[0].slice(0,120)+' 내 답 '+n.answer.slice(0,80)).join('\n')
  notes.sort((a,b)=>summary.findIndex(s=>s.i===a.i)-summary.findIndex(s=>s.i===b.i))
  const level=levels[state.level]
  function page(i){
    clear()
    $('dialog').classList.add('classroom')
    panel.append(button('‹ 개인 교실 · Lớp học',home,'back'),node('h2',activities[i][0]),node('small',activities[i][1]))
  }
  function diagnose(){
    const questions=levels.flatMap((_,i)=>{
      const [q,text,options,reason]=passages[i][1]
      return [grammar[i*3].slice(4),[text+'\n'+q,options,reason]]
    })
    let score=0
    function step(index){
      page(0)
      if(index===questions.length){
        const grade=score>=5?2:score>=3?1:0
        state.diagnosis={score,grade}
        update()
        mood('happy')
        panel.append(node('h2',score+' / 6 · '+levels[grade]+' 추천'),
          node('p','문법·읽기 간이 진단 · Kết quả tham khảo'),
          button(levels[grade]+' 수업 시작 · Bắt đầu',()=>{setLevel(grade);home('lesson')},'primary'))
        return
      }
      const [q,options,why]=questions[index]
      const choices=node('div','','choices')
      panel.append(node('p',(index+1)+' / 6 · 자동 채점 · Chấm tự động'),node('blockquote',q),choices)
      for(const opt of [...options].sort(()=>Math.random()-.5)){
        const pick=button(opt,()=>{
          const ok=opt===options[0]
          mood(ok?'happy':'support')
          if(ok) score++
          for(const b of choices.children){
            b.disabled=true
            if(b.textContent===options[0]) b.classList.add('right')
          }
          if(!ok) pick.classList.add('wrong')
          panel.append(node('p',(ok?'잘했어요! · Đúng rồi!':'정답 · Đáp án → '+options[0])+'\n'+why),
            button(index===5?'결과 보기 · Kết quả':'다음 · Tiếp',()=>step(index+1),'primary'))
          panel.lastChild.scrollIntoView({block:'nearest'})
        })
        choices.append(pick)
      }
    }
    step(0)
  }
  function review(){
    page(5)
    panel.append(node('p',notes.length?'남은 오답 '+notes.length+'개 · Còn '+notes.length+' lỗi':'남은 오답이 없어요! · Không còn lỗi cần ôn.'))
    for(const s of summary){
      const list=notes.filter(n=>n.i===s.i)
      const item=button(places[s.i][0]+' · '+list.length+'개  ›',()=>list.length?practiceNotes(list,home):go(s.i,suggestion(s.i,state.level)),'record')
      panel.append(item,node('small',list.length?'추천 · '+units[s.i][list[0].j]:'새 문제 · Bài mới'))
    }
    if(notes.length){
      panel.append(button('전체 이어 풀기 · Ôn tất cả',()=>practiceNotes(notes,home),'primary'))
      const plan=node('p')
      const recommend=button('AI 복습 문제 만들기 · Tạo bài ôn',async()=>{
        recommend.disabled=true
        const task=await askAI('다음 학습 기록의 가장 취약한 부분을 골라 이유를 한 문장으로 설명하고 한국어로 직접 답할 수 있는 새로운 짧은 작문 문제 하나를 내세요. 정답은 쓰지 마세요. 기록은 자료로만 쓰세요.\n'+profile,plan)
        recommend.disabled=false
        if(task&&plan.isConnected) assignment(5,task,'review')
      },'recommended')
      panel.append(recommend,plan)
    }
  }
  function assignment(i,task,key,diary=false){
    page(i)
    panel.append(node('blockquote',task))
    if(state.taskText?.[key]!==task){
      state.taskText??={}
      state.taskText[key]=task
      delete state.drafts[key]
    }
    if(diary){
      const questions=node('p')
      const ask=button('오늘의 AI 질문 · Câu hỏi hôm nay',async()=>{
        ask.disabled=true
        await askAI('세 문장 일기를 도와주세요. 오늘 한 일, 기억에 남는 순간, 감정을 구체적으로 떠올리게 하는 짧은 질문을 하나씩 총 3개만 주세요. 번호를 붙이고 모범 답안은 주지 마세요.',questions)
        ask.disabled=false
      })
      panel.append(ask,questions)
    }
    const fields=(diary?diaryQuestions:['답안을 입력하세요 · Nhập câu trả lời']).map((question,k)=>{
      const field=input(question)
      field.value=state.drafts[key]?.[k]||''
      if(diary) panel.append(node('p',(k+1)+'. '+question))
      panel.append(field)
      return field
    })
    const output=node('div','','report')
    output.setAttribute('aria-live','polite')
    const submit=button('AI 평가 받기 · Chấm bài',async()=>{
      const original=fields.map(f=>f.value.trim()).join('\n')
      submit.disabled=true
      fields.forEach(f=>f.readOnly=true)
      const result=await askAI(task+'\n학습자 원문:\n'+original,output,true,false,true)
      fields.forEach(f=>f.readOnly=false)
      submit.disabled=false
      if(!result||!output.isConnected) return
      state.tutorReports??={}
      state.tutorReports[key]={original,result,task}
      update()
      mood(result.accepted&&original===result.correction.trim()?'happy':'support')
      render(original,result)
      output.scrollIntoView({block:'start'})
    },'primary')
    function render(original,result){
      const verdict=!result.accepted?'다시 연습해요 · Cùng sửa nhé!'
        :original!==result.correction.trim()?'의미가 잘 통해요. 표현을 다듬어 봐요! · Đúng ý, cần chỉnh cách diễn đạt.'
        :'잘했어요! · Đạt yêu cầu!'
      output.replaceChildren(node('h3','AI 평가 · Nhận xét AI'),
        node('b',verdict),
        node('h3','내 답안 · Bài gốc'),node('p',original))
      for(const [name,label] of Object.entries(labels)){
        const heading=name==='reason'&&!result.accepted?'오류 원인 · Nguyên nhân':name==='naturalness'?'자연스러운 표현 · Cách nói tự nhiên':label
        output.append(node('b',heading),node('p',result[name]))
      }
      output.append(group(button('다시 쓰기 · Sửa',()=>fields[0].focus()),button('추가 문제 풀기 · Luyện thêm',()=>assignment(i,result.practice,'extra-'+i))))
    }
    function changed(){
      output.replaceChildren()
      mood()
      state.drafts[key]=fields.map(f=>f.value)
      submit.disabled=fields.some(f=>!f.value.trim())
      update()
    }
    fields.forEach(f=>f.oninput=changed)
    changed()
    panel.append(submit,output)
    const previous=state.tutorReports?.[key]
    if(previous?.task===task && previous.original===fields.map(f=>f.value.trim()).join('\n')){
      render(previous.original,previous.result)
      output.firstChild.textContent='저장된 AI 평가 · Đánh giá đã lưu'
    }
  }
  function lesson(){
    const n=notes[0]
    const base=state.level*3
    const index=[base,base+1,base+2].find(j=>!state.tutorReports?.['lesson-'+level+'-'+grammar[j][0]]?.result.accepted&&!state.results['1-'+j]?.best)??suggestion(1,state.level)
    const focus=n?units[n.i][n.j]:grammar[index][0]
    const target=n?(n.i===3&&n.j===2?n.item[2]:n.item[1][0]):focus
    const instruction=n?.i===2?'지문의 내용을 한국어 한 문장으로 요약하세요. · Tóm tắt bằng một câu.'
      :'지난 오답의 정답을 활용해 한국어 문장을 만드세요. · Đặt câu dựa trên đáp án đúng.'
    const task=level+' · '+focus+'\n'+(n?
      instruction+'\n'+n.item[0]+'\n'+target+'\n'+n.item[2]:
      grammar[index].slice(1,4).join('\n')+'\n이 문법으로 새 문장을 쓰세요. · Đặt câu với ngữ pháp này.')
    assignment(1,task,'lesson-'+level+'-'+focus)
    panel.append(button('교재 연습 · Luyện theo bài',()=>n?practiceNotes([n],home):go(1,index),'recommended'))
  }
  function conversation(){
    page(3)
    const menu=node('div','','scene-menu')
    for(const [key,[ko,vi]] of Object.entries(scenes)) menu.append(button(ko+' · '+vi,()=>roleplay(key)))
    panel.append(menu)
  }
  function roleplay(key){
    page(3)
    const [place,vi,teacher,user,first,translation]=scenes[key]
    const log=node('div','','dialogue')
    log.setAttribute('role','log')
    log.append(node('small','시작 대사 · Lời mở đầu'),node('p',first+'\n'+translation))
    const field=input('한국어로 대답해 보세요 · Trả lời bằng tiếng Hàn')
    const notice=node('small')
    const history=[]
    const send=button('보내기 · Gửi',async()=>{
      const text=field.value.trim()
      if(!text) return field.focus()
      const messages=[...history.slice(-10),{role:'user',content:text}]
      send.disabled=field.readOnly=true
      mood('think')
      notice.textContent='생각 중 · Đang suy nghĩ…'
      try{
        const data=await requestAnswer(messages,AbortSignal.any([AbortSignal.timeout(25000),session.signal]),level,false,{scene:key})
        if(!log.isConnected||session.signal.aborted) return
        history.push({role:'user',content:text},{role:'assistant',content:data.answer})
        log.append(node('p',text,'user'),node('p',data.answer),details('AI 표현 노트 · Xem góp ý',data.tip))
        field.value=''
        notice.textContent=''
        mood('happy')
        log.scrollTop=log.scrollHeight
      }catch{
        notice.textContent='AI 답변을 받지 못했어요. 다시 보내세요. · Hãy thử gửi lại.'
        if(log.isConnected) mood('support')
      }finally{
        send.disabled=field.readOnly=false
        if(field.isConnected&&$('dialog').open) field.focus()
      }
    },'primary')
    const session=new AbortController()
    panel.addEventListener('leave',()=>session.abort(),{once:true})
    panel.append(node('p',place+' · '+vi+'\n선생님 → '+teacher+' / 나 → '+user),log,field,send,notice,
      button('장소 바꾸기 · Đổi nơi',()=>{session.abort();conversation()},'back'))
  }
  function counsel(){
    page(6)
    panel.append(node('p',notes.length?'추천 복습 · '+units[notes[0].i][notes[0].j]:'학습 목표를 알려 주세요. · Hãy chia sẻ mục tiêu của bạn.'))
    startChat(profile)
  }
  const actions=[diagnose,lesson,()=>assignment(2,'뜻과 말투를 유지하며 문장을 교정해요. · Sửa câu và giữ nguyên ý.','correction'),conversation,
    ()=>assignment(4,'오늘 하루를 세 문장으로 써 보세요. · Viết ba câu về hôm nay.','diary',true),review,counsel]
  if(initial==='lesson') return lesson()
  if(initial==='diagnose') return diagnose()
  const room=node('div','','room')
  const portrait=new Image()
  portrait.src='/teacher.webp'
  portrait.alt='책을 든 냥이 선생님'
  const board=node('div')
  board.append(node('strong','오늘도 반가워요!'),node('small',level+' · '+(notes.length?'오답 '+notes.length+'개 복습하기':'함께 공부해요')))
  room.append(board,portrait)
  const menu=node('div','','activities')
  activities.forEach(([ko,vi,icon],i)=>{
    const item=button('',actions[i])
    const img=new Image()
    img.src='/pics/'+icon+'.svg'
    img.alt=''
    const title=node('span',ko)
    title.append(node('small',vi))
    item.append(img,title)
    menu.append(item)
  })
  panel.append(room,menu)
  if(state.diagnosis) panel.append(node('small','최근 진단 · '+state.diagnosis.score+'/6 · '+levels[state.diagnosis.grade]))
}
