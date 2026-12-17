const form = document.querySelector("#chat form")
const input = document.querySelector("#chat textarea")
const send = document.querySelector('#send')
const status = document.querySelector('#status')
const notice = document.querySelector('#notice')
const welcome = document.querySelector('#welcome')
const messages = document.querySelector('#messages')
const hint = 'Enter로 전송 · Shift + Enter로 줄바꿈'
let history = []
let active = null
let profile = ''
export function startChat(summary){
  profile=summary
  document.querySelector('#chat').hidden=false
  updateInput()
}
export function stopChat(){
  if(active){
    input.value=active.question
    messages.lastElementChild?.remove()
    active.abort()
    active=null
    welcome.hidden=history.length>0
    messages.hidden=!history.length
    showStatus('중단됨',hint)
    updateInput()
  }
}
const connection=document.querySelector('#connection')
let latest=0


function showStatus(label, description) {
  document.querySelector('#chat').classList.toggle('thinking', Boolean(active) && label.startsWith('답변'))
  status.textContent = label
  status.dataset.ok = String(label === '요청 성공')
  notice.textContent = description
}

function updateInput() {
  document.querySelector("#level").disabled=Boolean(active)
  input.readOnly = Boolean(active)
  send.disabled = Boolean(active) || !input.value.trim()
  input.style.height = 'auto'
  input.style.height = (input.scrollHeight + 2) + 'px'
}

function reset() {
  active?.abort()
  active = null
  history = []
  messages.replaceChildren()
  messages.hidden = true
  welcome.hidden = false
  input.value = ''
  showStatus('질문 준비 완료', hint)
  updateInput()
}

function appendMessage(role, content) {
  const line = document.createElement('p')
  line.className = role
  line.textContent = content
  messages.append(line)
  messages.scrollTop = messages.scrollHeight
  return line
}

export async function requestAnswer(messages, signal, level = document.querySelector("#level").value, writing = false, options = {}) {
  const id=++latest
  connection.textContent='AI 응답 대기 중 · Đang chờ'
  try {
    const result=await fetchAnswer(messages,signal,level,writing,options)
    if(id===latest) connection.textContent='● AI 연결 성공 · Đã nhận phản hồi AI'
    return result
  }catch(error){
    if(id===latest) connection.textContent=signal?.reason?.name==='AbortError'?'AI 요청 취소 · Đã hủy':
      error.code==='missing_key'?'AI 키 미설정 · Chưa có khóa API':'AI 응답 실패 · Không có phản hồi AI'
    throw error
  }
}

async function fetchAnswer(messages,signal,level,writing,options){
  const response = await fetch('/.netlify/functions/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, level, writing, ...options }),
    signal,
  })
  const data = await response.json().catch(() => null)
  if (response.status === 504 || response.status === 408) {
    throw new Error('답변 시간이 초과되었습니다. 질문을 줄여 다시 보내세요.')
  }
  if (!response.ok || !(writing ? data?.review : data?.answer?.trim())) {
    const error = new Error(data?.message || '함수 응답을 확인할 수 없습니다. Netlify 개발 서버로 접속하세요.')
    error.code = data?.code
    throw error
  }
  return options.scene ? data : writing ? data.review : data.answer
}

form.addEventListener('submit', async event => {
  event.preventDefault()
  const text = input.value.trim()
  if (active || !text) return

  const controller = new AbortController()
  controller.question=text
  active = controller
  document.querySelector('#level').disabled=true
  const conversation = [...history.slice(-10), { role: 'user', content: text }]
  welcome.hidden = true
  messages.hidden = false
  const question = appendMessage('user', text)
  input.value = ''
  updateInput()
  showStatus('답변 작성 중…', '답변을 기다리고 있어요.')
  const timeout = AbortSignal.timeout(25_000)

  try {
    const answer = await requestAnswer(conversation, AbortSignal.any([controller.signal, timeout]),undefined,false,{profile})
    if (controller.signal.aborted) return
    history = [...conversation, { role: 'assistant', content: answer }]
    appendMessage('assistant', answer)
    showStatus('요청 성공', hint)
  } catch (error) {
    if (controller.signal.aborted) return
    question.remove()
    input.value = text
    welcome.hidden = history.length > 0
    messages.hidden = !history.length
    const label = error.code === 'missing_key' ? '키 미설정' : '요청 실패'
    if (timeout.aborted) {
      showStatus(label, '서버 응답 시간이 초과되었습니다. 다시 보내세요.')
      return
    }
    showStatus(label, error instanceof TypeError ?
      '연결할 수 없습니다. 인터넷 연결과 브라우저의 요청 차단 설정을 확인하세요.' : error.message)
  } finally {
    if (active === controller) {
      active = null
      updateInput()
      input.focus()
    }
  }
})

input.addEventListener('input', updateInput)
input.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
    event.preventDefault()
    form.requestSubmit()
  }
})
document.querySelector('#examples').addEventListener('click', event => {
  const example = event.target.closest('button')
  if (!example) return
  input.value = example.textContent
  updateInput()
  input.focus()
})
document.querySelector('#reset').addEventListener('click', reset)
reset()

