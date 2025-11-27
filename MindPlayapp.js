
/*
MindPlay offline - heuristics-based activity generator
Generates: trivia (MC), memory pairs, fill-in-the-blanks, matching columns, flashcards.
*/

const $ = id => document.getElementById(id);
const btnGenerate = $('btnGenerate');
const btnClear = $('btnClear');
const inputText = $('inputText');
const activityType = $('activityType');
const gameArea = $('gameArea');
const gameTitle = $('gameTitle');
const gameContent = $('gameContent');
const gameControls = $('gameControls');
const btnRestart = $('btnRestart');

// Helpers
function splitSentences(text){ return text.replace(/\n+/g,' ').split(/(?<=[\.\?\!])\s+/).map(s=>s.trim()).filter(Boolean); }
function tokenize(text){ return text.toLowerCase().replace(/[^a-záéíóúñü0-9\s]/g,' ').split(/\s+/).filter(Boolean); }
function stopwords(){ return new Set(['de','la','el','y','en','que','a','los','las','por','para','con','se','es','un','una','no','su','al','como']); }
function topKeywords(text,n=8){ const sw=stopwords(); const freq={}; tokenize(text).forEach(w=>{ if(w.length>2 && !sw.has(w)) freq[w]=(freq[w]||0)+1; }); return Object.keys(freq).sort((a,b)=>freq[b]-freq[a]).slice(0,n); }
function pick(arr,n){ const copy=arr.slice(); for(let i=copy.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [copy[i],copy[j]]=[copy[j],copy[i]];} return copy.slice(0,n); }

// Generate multiple-choice questions from sentences and keywords
function generateTrivia(text){ const sents=splitSentences(text); const kws=topKeywords(text,8); const qlist=[]; for(let i=0;i<Math.min(6,sents.length);i++){ const sent=sents[i]; const correct = pick(tokenize(sent).filter(w=>w.length>3 && kws.includes(w)),1)[0] || pick(kws,1)[0]; if(!correct) continue; const wrong = pick(kws.filter(k=>k!==correct),3); const options = pick([correct].concat(wrong),4); qlist.push({q: sent.replace(new RegExp(correct,'i'), '____'), answer: correct, options}); } return qlist; }

// Memory pairs: generate pairs from keywords and short phrases from sentences
function generateMemory(text){ const kws=topKeywords(text,8); const sents=splitSentences(text); const pairs = []; kws.forEach((k,i)=>{ const sent = sents.find(s=>s.toLowerCase().includes(k)) || ''; pairs.push({k, v: sent ? (sent.length>60? sent.slice(0,60)+'...':sent) : 'Definición: '+k}); }); return pairs; }

// Fill-in-the-blanks: blank out keywords in sentences
function generateFill(text){ const sents=splitSentences(text); const kws=topKeywords(text,8); const items=[]; sents.slice(0,6).forEach(s=>{ const k = pick(tokenize(s).filter(w=>w.length>3 && kws.includes(w)),1)[0]; if(k){ const blank = s.replace(new RegExp(k,'i'),'____'); items.push({sentence: blank, answer: k}); } }); return items; }

// Match columns: left: definitions or short phrases, right: keywords
function generateMatch(text){ const pairs = generateMemory(text); const left = pairs.map(p=>p.v); const right = pairs.map(p=>p.k); // shuffle right
const shuffled = pick(right, right.length); return {left, right: shuffled, pairs}; }

// Flashcards: Q/A pairs
function generateFlash(text){ const pairs = generateMemory(text); return pairs.map(p=>({q: `¿Qué se refiere a "${p.k}"?`, a: p.v})); }

// Renderers for each activity
function renderTrivia(list){
  gameContent.innerHTML = '';
  let score=0;
  list.forEach((it, idx)=>{
    const div = document.createElement('div'); div.className='quiz-item';
    div.innerHTML = `<div class="qnum">Pregunta ${idx+1}:</div><div class="qtext">${it.q}</div>`+
      it.options.map((o,i)=>`<label><input type="radio" name="q${idx}" value="${o}"> ${o}</label>`).join('<br>');
    gameContent.appendChild(div);
  });
  const btnCheck = document.createElement('button'); btnCheck.textContent='Verificar respuestas'; btnCheck.addEventListener('click', ()=>{
    let correct=0, total=list.length;
    list.forEach((it,i)=>{ const sel = document.querySelector(`input[name="q${i}"]:checked`); if(sel && sel.value===it.answer) correct++; });
    alert(`Respuestas correctas: ${correct} / ${total}`);
  });
  gameContent.appendChild(btnCheck);
}

function renderMemory(pairs){
  gameContent.innerHTML='';
  const items = pairs.slice(); // array of {k,v}
  const cards = [];
  items.forEach((p,i)=>{ cards.push({id:i, text:p.k, type:'k', matched:false}); cards.push({id:i, text:p.v, type:'v', matched:false}); });
  // shuffle
  for(let i=cards.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [cards[i],cards[j]]=[cards[j],cards[i]]; }
  const grid = document.createElement('div'); grid.className='memory-grid';
  cards.forEach((c,idx)=>{
    const tile = document.createElement('div'); tile.className='card-tile'; tile.dataset.idx=idx; tile.dataset.pair=c.id; tile.dataset.type=c.type; tile.textContent=''; // hidden
    tile.addEventListener('click', ()=> reveal(tile));
    grid.appendChild(tile);
  });
  gameContent.appendChild(grid);
  let first=null, lock=false, matchedCount=0;
  function reveal(tile){
    if(lock || tile.classList.contains('revealed') || tile.classList.contains('done')) return;
    tile.classList.add('revealed'); const c = cards[tile.dataset.idx]; tile.textContent = c.text;
    if(!first){ first={tile,c}; return; }
    // second
    lock=true;
    setTimeout(()=>{
      const second = {tile,c};
      if(first.c.id===second.c.id && first.c.type!==second.c.type){
        // match
        first.tile.classList.add('done'); second.tile.classList.add('done');
        matchedCount+=1;
        if(matchedCount===pairs.length){ alert('¡Completado!'); }
      } else {
        first.tile.classList.remove('revealed'); second.tile.classList.remove('revealed');
        first.tile.textContent=''; second.tile.textContent='';
      }
      first=null; lock=false;
    },700);
  }
}

function renderFill(items){
  gameContent.innerHTML='';
  items.forEach((it,idx)=>{
    const div = document.createElement('div'); div.className='quiz-item';
    div.innerHTML = `<div>${it.sentence}</div><input class="fill-input" id="fill${idx}" placeholder="Escribe la palabra">`;
    gameContent.appendChild(div);
  });
  const btnCheck = document.createElement('button'); btnCheck.textContent='Verificar'; btnCheck.addEventListener('click', ()=>{
    let ok=0; items.forEach((it,i)=>{ const v = document.getElementById('fill'+i).value.trim().toLowerCase(); if(v===it.answer.toLowerCase()) ok++; });
    alert(`Respuestas correctas: ${ok} / ${items.length}`);
  });
  gameContent.appendChild(btnCheck);
}

function renderMatch(obj){
  gameContent.innerHTML='';
  const leftCol = document.createElement('div'); leftCol.className='col';
  const rightCol = document.createElement('div'); rightCol.className='col';
  const container = document.createElement('div'); container.className='match-row';
  obj.left.forEach((l,i)=>{ const div = document.createElement('div'); div.className='pair'; div.textContent = l; leftCol.appendChild(div); });
  obj.right.forEach((r,i)=>{ const div = document.createElement('div'); div.className='pair'; div.textContent = r; rightCol.appendChild(div); });
  container.appendChild(leftCol); container.appendChild(rightCol);
  gameContent.appendChild(container);
  gameContent.appendChild(document.createElement('div')).textContent = 'Relacioná las columnas manualmente o copialas para imprimir.';
}

function renderFlash(cards){
  gameContent.innerHTML='';
  cards.forEach((c,i)=>{ const d=document.createElement('div'); d.className='flashcard'; d.innerHTML = `<b>Q${i+1}:</b> ${c.q}<div class="hint">A: ${c.a}</div>`; gameContent.appendChild(d); });
}

// Main generator
btnGenerate.addEventListener('click', ()=>{
  const text = inputText.value.trim();
  if(!text){ alert('Ingresá contenido del profesor.'); return; }
  const type = activityType.value;
  gameArea.classList.remove('hidden');
  gameControls.classList.remove('hidden');
  gameTitle.textContent = ({trivia:'Trivia', memory:'Memory', fill:'Completar', match:'Relacionar', flash:'Flashcards'})[type] + ' — MindPlay';
  if(type==='trivia'){ const q = generateTrivia(text); renderTrivia(q); }
  else if(type==='memory'){ const p = generateMemory(text); renderMemory(p); }
  else if(type==='fill'){ const f = generateFill(text); renderFill(f); }
  else if(type==='match'){ const m = generateMatch(text); renderMatch(m); }
  else if(type==='flash'){ const fl = generateFlash(text); renderFlash(fl); }
});

btnRestart.addEventListener('click', ()=>{ // simple refresh
  const type = activityType.value; btnGenerate.click();
});

btnClear.addEventListener('click', ()=>{
  inputText.value=''; gameArea.classList.add('hidden'); gameContent.innerHTML='';
  gameControls.classList.add('hidden');
});
