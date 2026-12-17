export const $ = selector => document.querySelector(selector)
export function node(tag, text = '', cls = '') {
  const el = document.createElement(tag)
  el.textContent = text
  el.className = cls
  return el
}
export function button(text, action, cls) {
  const el = node('button', text, cls)
  el.onclick = action
  return el
}
export function group(...items) {
  const row = node('div', '', 'row')
  row.append(...items)
  return row
}

const seasons = ['🌸 봄','🌿 여름','🍁 가을','❄️ 겨울','🌙 밤']
export function setupMap() {
  function change(i) {
    document.body.dataset.season = i
    illustrate($('#theme'),seasons[i] + '  ▾')
    $('#palette').hidePopover()
    $('#weather').replaceChildren()
    for(let j=0;j<22;j++){
      const particle = node('i', ['','✧','','•','✦'][i])
      particle.style.left = Math.random()*96+'%'
      particle.style.top = Math.random()*96+'%'
      particle.style.animationDelay = -Math.random()*12+'s'
      $('#weather').append(particle)
    }
    const background = new Image()
    background.onload = () => {
      if (+document.body.dataset.season !== i) return
      const previous = [...document.querySelectorAll("#land img")]
      $('#land').append(background)
      setTimeout(()=>previous.forEach(img=>img.remove()),650)
    }
    background.src = '/season'+i+'.webp'
    try {localStorage.setItem('nyang-season',i)} catch {}
  }
  seasons.forEach((name,i)=>{const item=button('',()=>change(i)); illustrate(item,name); $('#palette').append(item)})
  let initial = 0
  try {initial = Number(localStorage.getItem('nyang-season'))} catch {}
  change(seasons[initial]?initial:0)
  for(let i=0;i<3;i++){
    const cat = $('#cat').content.firstElementChild.cloneNode(true)
    cat.onclick = () => {
      cat.classList.remove('jump')
      void cat.offsetWidth
      cat.classList.add('jump')
      setTimeout(()=>cat.classList.remove('jump'),1100)
    }
    if(i===1) {
      cat.querySelector('.eyes').setAttribute('d','M19 36q4 4 8 0m19 0q4 4 8 0')
      cat.querySelector('.eyes').setAttribute('stroke-width',3)
    }
    $('#cats').append(cat)
  }
}

export function illustrate(el,text){
  el.replaceChildren()
  for(const part of text.split(/([\u{1F000}-\u{1FAFF}⭐❄☔☁✏⚖]️?)/gu)){
    if(!part) continue
    if(!/^[\u{1F000}-\u{1FAFF}⭐❄☔☁✏⚖]/u.test(part)){
      el.append(part)
      continue
    }
    const icon=new Image()
    icon.src='/pics/'+part.codePointAt(0).toString(16)+'.svg'
    icon.className='glyph'
    icon.alt=part
    el.append(icon)
  }
}
