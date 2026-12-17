import { $, node, button, group } from './ui.js'
import { requestAnswer } from './chat.js'

let pending
let context=''
export function mood(name=''){
  $('#mentor').dataset.mood=name
  const portrait=['happy','support'].includes(name)?name:'teacher'
  for(const img of document.querySelectorAll('#mentor img,.room img')) img.src='/'+portrait+'.webp'
}
export function stopTeacher(){
  pending?.abort()
  $('#ask').hidden=true
  $('#ask textarea').value=''
  $('#ask p').textContent=''
  $('#askSend').disabled=false
  context=''
  mood()
}
export async function askAI(text,box,writing=false,reading=false,tutor=false){
  pending?.abort()
  const controller=new AbortController()
  controller.signal.addEventListener('abort',()=>{
    if(box.textContent.startsWith('생각 중')) box.textContent=''
  })
  pending=controller
  const previous=$('#mentor').dataset.mood
  mood('think')
  box.textContent='생각 중… · Đang suy nghĩ…'
  box.scrollIntoView({block:'nearest'})
  try{
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(writing?55000:25000)])
    const result=await requestAnswer([{role:'user',content:text}],signal,$('#level').value,writing,{tutor})
    if(controller.signal.aborted) return
    if(!writing) box.textContent='AI 선생님 · Giáo viên AI\n'+result
    return result
  }catch(error){
    if(!controller.signal.aborted) box.textContent=(error.code==='missing_key'?'AI 키 미설정':'AI 연결 실패')+' · Không nhận được phản hồi AI.'+
      (tutor?'':reading?'\n객관식으로 바꿔 풀어 보세요. · Hãy chuyển sang trắc nghiệm.':writing?'\n예시 보기를 눌러 직접 비교해 보세요. · Xem mẫu để tự đối chiếu.':'')
  }finally{
    if(!controller.signal.aborted) mood(previous==='think'?'':previous)
  }
}
export function assessReading(question,reference,submission,box){
  return askAI('읽기 주관식 평가. 지문과 질문에 맞는 한국어 답이면 참고 답안과 표현이 달라도 인정하세요. 선택지를 요구하는 지시 대신 직접 답하는 과제입니다.\n'+
    JSON.stringify({question,reference,submission}),box,true,true)
}

export function setupTeacher(){
  $('#mentor').onclick=()=>{
    if(!$('#chat').hidden) return $('#chat textarea').focus()
    $('#ask').hidden=!$('#ask').hidden
    if(!$('#ask').hidden){
      $('dialog').scrollTop=0
      $('#ask textarea').focus()
    }
  }
  $('#askSend').onclick=async()=>{
    const field=$('#ask textarea')
    if(!field.value.trim()) return field.focus()
    $('#askSend').disabled=true
    const material=context||$('#lesson').innerText.slice(0,1600)
    await askAI('학습 내용: '+material+'\n학습자 질문: '+field.value,$('#ask p'))
    $('#askSend').disabled=false
  }
}
export function coaching(material){
  context=material
  const box=node('div')
  const response=node('p')
  const ask=button('AI 맞춤 해설 · Giải thích thêm',async()=>{
    ask.disabled=true
    await askAI(material+'\n제 답을 분석하고 맞춤 예문과 다음 연습을 주세요.',response)
    ask.disabled=false
  })
  box.append(ask,response)
  return box
}

export const labels={
  correction:'수정 문장 · Câu sửa',reason:'수정 이유 · Lý do',
  grammar:'문법 · Ngữ pháp',vocabulary:'어휘 · Từ vựng',spelling:'맞춤법 · Chính tả',
  structure:'구성 · Bố cục',naturalness:'자연스러움 · Độ tự nhiên',
  criteria:'참고 평가 · Đánh giá tham khảo',practice:'다음 연습 · Bài tập tiếp theo'
}
export function editor({prompt,guide,draft,save,complete,record}){
  const answer=node('textarea')
  answer.placeholder='답안을 입력하세요 · Nhập bài viết'
  answer.value=draft||''
  answer.maxLength=1200
  answer.setAttribute('aria-label','한국어 쓰기 · Bài viết')
  const counter=node('small')
  const output=node('div','','report')
  output.setAttribute('aria-live','polite')
  const example=node('div')
  const review=button('예시 보기 · Mẫu',()=>{
    example.replaceChildren(node('blockquote','학습용 예시 · Mẫu có sẵn (không phải AI)\n'+guide),
      button('자가 검토 완료 · Đã tự kiểm tra',()=>complete(false),'primary'))
    example.scrollIntoView({block:'nearest'})
  })
  const ai=button('AI 평가 · Chấm bài',async()=>{
    const original=answer.value
    ai.disabled=true
    const result=await askAI(prompt+'\n학습자 답안: '+original,output,true)
    ai.disabled=!answer.value.trim()
    if(!result && original===answer.value && output.textContent) review.click()
    if(!result||original!==answer.value||!output.isConnected) return
    mood(result.accepted?'happy':'support')
    output.replaceChildren(node('h3','AI 평가 · Nhận xét AI'),
      node('b',result.accepted?'잘했어요! · Bài đạt yêu cầu!':'함께 고쳐 봐요 · Cùng sửa nhé!'),
      node('h3','원문 · Bài gốc'),node('p',original))
    for(const [key,label] of Object.entries(labels)) output.append(node('b',label),node('p',result[key]))
    record(result)
    output.append(group(button('수정하기 · Sửa bài',()=>answer.focus()),button('평가 완료 ✓',()=>complete(true))))
    output.scrollIntoView({block:'start'})
  })
  answer.oninput=()=>{
    if(ai.disabled&&output.textContent) pending?.abort()
    mood()
    output.replaceChildren()
    example.replaceChildren()
    save(answer.value)
    counter.textContent=answer.value.length+' / 1200자'
    review.disabled=ai.disabled=!answer.value.trim()
  }
  answer.oninput()
  return [node('p',prompt),answer,counter,group(review,ai),example,output]
}
