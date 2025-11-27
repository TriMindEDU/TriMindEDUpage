// app.js — MindTeach Offline PRO (corregido)
// Requiere los elementos del HTML: inputText, level, btnExplain, btnSteps, btnPlan,
// btnFlash, btnQuiz, btnClear, results, mainIdea, explanation, steps, plan, flashcards, quiz

// ---------- Helpers generales ----------
const $ = id => document.getElementById(id);

const inputText = $('inputText');
const levelSelect = $('level');

const btnExplain = $('btnExplain');
const btnSteps = $('btnSteps');
const btnPlan = $('btnPlan');
const btnFlash = $('btnFlash');
const btnQuiz = $('btnQuiz');
const btnClear = $('btnClear');

const resultsBox = $('results');
const mainIdeaEl = $('mainIdea');
const explanationEl = $('explanation');
const stepsEl = $('steps');
const planEl = $('plan');
const flashEl = $('flashcards');
const quizEl = $('quiz');

// Safe guards if any element is missing (fail gracefully)
if (!inputText || !levelSelect || !btnExplain) {
  console.error('app.js: faltan elementos HTML necesarios. Asegurate de tener los IDs correctos.');
}

// Stopwords (mejoradas)
const STOPWORDS = new Set(
  ("a,acá,adelante,ahora,al,algo,algunas,algunos,ambos,ante,antes,apenas,asi,atras,ayer,como,con,contra,cuando,cuanto,cuenta,del,de,debe,donde,el,ella,ellos,ellas,este,esta,esto,estos,estoy,fue,fuera,gente,hasta,hay,la,las,le,les,lo,los,mas,me,mi,mientras,mismo,muy,necesita,no,nos,nuestro,para,pero,por,porque,que,quien,quienes,si,sea,sean,ser,son,sus,tu,tus,un,una,uno,unos,ya,y")
  .split(',').map(s => s.trim())
);

// Split sentences (robusto)
function splitSentences(text) {
  if (!text) return [];
  // Preserve abbreviations a bit by limiting on punctuation followed by space + capital or number
  return text
    .replace(/\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(Boolean);
}

// Tokenize (normalized)
function tokenize(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-záéíóúñü0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOPWORDS.has(w));
}

// Frequency map of tokens
function buildFreq(sentences) {
  const freq = {};
  sentences.forEach(s => tokenize(s).forEach(w => freq[w] = (freq[w] || 0) + 1));
  return freq;
}

// Score sentences by token freq (and position/length heuristics)
function scoreSentences(sentences, freq) {
  return sentences.map((s, idx) => {
    const tokens = tokenize(s);
    let score = 0;
    tokens.forEach(t => score += (freq[t] || 0));
    // reward sentences earlier in text slightly
    score += Math.max(0, (sentences.length - idx) * 0.05);
    // penalize extremely short lines
    if (tokens.length < 3) score *= 0.6;
    return score;
  });
}

// Top N sentences
function topSentences(sentences, scores, n = 1) {
  if (!sentences.length) return [];
  const arr = sentences.map((s, i) => ({ s, i, score: scores[i] }));
  arr.sort((a, b) => b.score - a.score);
  return arr.slice(0, n).map(x => x.s);
}

// Top keywords
function topKeywords(freq, n = 6) {
  return Object.keys(freq)
    .sort((a, b) => freq[b] - freq[a])
    .slice(0, n);
}

// Small utility: humanize list
function joinList(arr) {
  if (!arr || arr.length === 0) return '';
  if (arr.length === 1) return arr[0];
  return arr.slice(0, -1).join(', ') + ' y ' + arr.slice(-1);
}

// ---------- Mejor razonamiento: plantillas y funciones ----------

// Explicación paso a paso (más "profunda")
function explainAdvanced(mainSentence, keywords, level) {
  const k0 = keywords[0] || null;
  const kOthers = keywords.slice(1, 5);
  const keysText = kOthers.length ? joinList(kOthers) : 'otros conceptos relacionados';

  const what = k0
    ? `**¿Qué es ${k0}?**\n${shortDefinition(k0)}`
    : '**¿Qué es?**\nEl texto no deja un solo término claro, pero aborda una idea central.';

  const why = k0
    ? `**¿Por qué importa ${k0}?**\n${shortUse(k0)}`
    : '**¿Por qué importa?**\nPorque ayuda a entender el contexto y a resolver problemas relacionados.';

  const how = `**¿Cómo se relaciona con ${keysText}?**\n${relateConcepts(k0, kOthers)}`;

  const deeper = level === 'avanzado'
    ? `**Detalles técnicos y matices**\nRevisá términos claves: ${joinList(keywords.slice(0,6))}. Busca conexiones causales entre ellos.`
    : '';

  return [what, why, how, deeper].filter(Boolean).join('\n\n');
}

// Pequeñas "explicaciones" generadas por heurística
function shortDefinition(term) {
  return `El término "${term}" se refiere a un idea central del texto; en contextos académicos suele abarcar definiciones, propiedades o acciones relacionadas con "${term}".`;
}
function shortUse(term) {
  return `Conocer "${term}" sirve para entender procesos, resolver problemas prácticos y conectar teoría con ejemplos reales.`;
}
function relateConcepts(k0, others) {
  if (!k0 || !others.length) return 'Los conceptos complementan la idea central y permiten ver aplicaciones y ejemplos.';
  return `Generalmente, "${k0}" funciona junto a ${joinList(others)}: el primero aporta la base teórica y los otros son aplicaciones o componentes prácticos.`;
}

// Ejemplo generado: intenta ser concreto usando fragmentos del texto
function generateConcreteExample(sentences, keywords) {
  // prefer a sentence containing the main keyword
  const k = keywords[0];
  if (k) {
    const found = sentences.find(s => s.toLowerCase().includes(k));
    if (found) return `${found} (Ejemplo relacionado con "${k}").`;
  }
  // fallback: use first sentence short
  if (sentences.length) {
    return `${sentences[0]} (Ejemplo práctico).`;
  }
  return 'Ejemplo sencillo: aplicar la idea principal en un caso cotidiano.';
}

// Resumen simple: transformar idea principal a frase corta
function simpleSummary(mainSentence) {
  if (!mainSentence) return 'Resumen no disponible.';
  // make it shorter and simpler
  let s = mainSentence.replace(/\((.*?)\)/g, '').replace(/\s{2,}/g, ' ').trim();
  if (s.length > 180) s = s.split(/[,;]\s/)[0] + '.';
  return s;
}

// Steps generator improved: build short ordered steps to understand
function generateSteps(sentences, keywords) {
  const steps = [];
  // 1) Read main idea
  if (sentences.length) steps.push(`Leer la idea principal: "${sentences[0].slice(0,200)}".`);
  // 2) Identify 3 keywords
  const top = keywords.slice(0,3);
  if (top.length) steps.push(`Identificar y definir: ${joinList(top)}.`);
  // 3) Break down into sub-points (try to split main sentence)
  if (sentences.length) {
    const parts = sentences[0].split(/,|;| y /).map(p => p.trim()).filter(Boolean);
    parts.slice(0,4).forEach((p,i)=> steps.push(`Paso ${i+1}: ${p}`));
  }
  // 4) Practice
  steps.push('Practicar con un ejemplo real y explicar con tus propias palabras.');
  return steps.map((s,i)=>`${i+1}. ${s}`).join('\n');
}

// Plan de estudio mejorado: variado según longitud
function generateStudyPlan(text) {
  const words = (text || '').split(/\s+/).filter(Boolean).length;
  const days = Math.min(7, Math.max(2, Math.ceil(words / 300)));
  const plan = [];
  for (let d = 1; d <= days; d++) {
    plan.push(`Día ${d}: Objetivo — leer y resumir la sección ${d} (30-45 min). Actividad: 5 preguntas y 3 flashcards.`);
  }
  plan.push('Revisión final: repasar flashcards y realizar el quiz.');
  return plan.join('\n');
}

// Flashcards improved: question from sentence
function generateFlashcards(keywords, sentences) {
  const cards = [];
  keywords.slice(0,8).forEach((k,i) => {
    const sent = sentences.find(s => s.toLowerCase().includes(k)) || sentences[i] || '';
    const q = sent ? `Según el texto, ¿qué significa "${k}"?` : `Define: ${k}`;
    const a = sent ? `${sent.replace(new RegExp(k, 'i'), k.toUpperCase())}` : `Respuesta esperada: ${k}`;
    cards.push({ q, a });
  });
  return cards;
}

// Quiz improved: diverse items
function generateQuiz(keywords, sentences) {
  const quiz = [];
  if (keywords.length) {
    const correct = keywords[0];
    const options = [correct];
    // add up to 3 distractors from other keywords or generated pseudo-distractors
    for (let i=1;i<4;i++) options.push(keywords[i] || `distractor${i}`);
    shuffle(options);
    quiz.push({
      type: 'choice',
      question: `¿Cuál es uno de los conceptos clave del texto?`,
      options,
      answer: correct
    });
  }
  if (sentences.length) {
    quiz.push({ type: 'tf', statement: sentences[0], answer: 'Verdadero / Falso (según el texto)'});
  }
  return quiz;
}

// small shuffle
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

// renderers
function renderFlashcards(cards) {
  return cards.map((c,i)=>`<div class="cardflash"><b>Q${i+1}:</b> ${c.q}<div class="hint">A: ${c.a}</div></div>`).join('<hr>');
}
function renderQuiz(quiz) {
  return quiz.map((q,i)=>{
    if (q.type === 'choice') {
      return `<div><b>Q${i+1} (MC):</b> ${q.question}<br>${q.options.map(o=>`<label><input type="radio" name="mc${i}"> ${o}</label>`).join('<br>')}<div class="hint">Respuesta: <i>${q.answer}</i></div></div>`;
    } else if (q.type === 'tf') {
      return `<div><b>Q${i+1} (V/F):</b> ${q.statement}<br><label><input type="radio" name="tf${i}"> Verdadero</label> <label><input type="radio" name="tf${i}"> Falso</label></div>`;
    }
    return '';
  }).join('<hr>');
}

// ---------- Main analyze core (reused) ----------
function analyzeBase(text) {
  const sentences = splitSentences(text);
  const freq = buildFreq(sentences);
  const scores = scoreSentences(sentences, freq);
  const main = topSentences(sentences, scores, 1)[0] || sentences[0] || '';
  const secondary = topSentences(sentences, scores, Math.min(4, sentences.length)).filter(s => s !== main);
  const keywords = topKeywords(freq, 10);
  return { sentences, freq, scores, main, secondary, keywords };
}

// ---------- Button handlers (tie UI -> logic) ----------
btnExplain && btnExplain.addEventListener('click', ()=> {
  const text = (inputText && inputText.value || '').trim();
  if (!text) { alert('Ingresá texto o tema.'); return; }

  const level = (levelSelect && levelSelect.value) || 'intermedio';
  const base = analyzeBase(text);

  resultsBox && resultsBox.classList.remove('hidden');
  mainIdeaEl && (mainIdeaEl.textContent = base.main || 'Sin idea principal detectada.');
  explanationEl && (explanationEl.textContent = explainAdvanced(base.main, base.keywords, level) + '\n\n' + 
    'Resumen:\n' + simpleSummary(base.main));
  stepsEl && (stepsEl.textContent = '');
  planEl && (planEl.textContent = '');
  flashEl && (flashEl.innerHTML = '');
  quizEl && (quizEl.innerHTML = '');
});

btnSteps && btnSteps.addEventListener('click', ()=> {
  const text = (inputText && inputText.value || '').trim();
  if (!text) { alert('Ingresá texto o tema.'); return; }
  const base = analyzeBase(text);
  resultsBox && resultsBox.classList.remove('hidden');
  mainIdeaEl && (mainIdeaEl.textContent = base.main || '');
  explanationEl && (explanationEl.textContent = '');
  stepsEl && (stepsEl.textContent = generateSteps(base.sentences, base.keywords));
  planEl && (planEl.textContent = '');
  flashEl && (flashEl.innerHTML = '');
  quizEl && (quizEl.innerHTML = '');
});

btnPlan && btnPlan.addEventListener('click', ()=> {
  const text = (inputText && inputText.value || '').trim();
  if (!text) { alert('Ingresá texto o tema.'); return; }
  const base = analyzeBase(text);
  resultsBox && resultsBox.classList.remove('hidden');
  mainIdeaEl && (mainIdeaEl.textContent = base.main || '');
  explanationEl && (explanationEl.textContent = '');
  stepsEl && (stepsEl.textContent = '');
  planEl && (planEl.textContent = generateStudyPlan(text));
  flashEl && (flashEl.innerHTML = '');
  quizEl && (quizEl.innerHTML = '');
});

btnFlash && btnFlash.addEventListener('click', ()=> {
  const text = (inputText && inputText.value || '').trim();
  if (!text) { alert('Ingresá texto o tema.'); return; }
  const base = analyzeBase(text);
  resultsBox && resultsBox.classList.remove('hidden');
  mainIdeaEl && (mainIdeaEl.textContent = base.main || '');
  explanationEl && (explanationEl.textContent = '');
  stepsEl && (stepsEl.textContent = '');
  planEl && (planEl.textContent = '');
  const cards = generateFlashcards(base.keywords, base.sentences);
  flashEl && (flashEl.innerHTML = renderFlashcards(cards));
  quizEl && (quizEl.innerHTML = '');
});

btnQuiz && btnQuiz.addEventListener('click', ()=> {
  const text = (inputText && inputText.value || '').trim();
  if (!text) { alert('Ingresá texto o tema.'); return; }
  const base = analyzeBase(text);
  resultsBox && resultsBox.classList.remove('hidden');
  mainIdeaEl && (mainIdeaEl.textContent = base.main || '');
  explanationEl && (explanationEl.textContent = '');
  stepsEl && (stepsEl.textContent = '');
  planEl && (planEl.textContent = '');
  const quiz = generateQuiz(base.keywords, base.sentences);
  quizEl && (quizEl.innerHTML = renderQuiz(quiz));
  flashEl && (flashEl.innerHTML = '');
});

btnClear && btnClear.addEventListener('click', ()=> {
  if (inputText) inputText.value = '';
  resultsBox && resultsBox.classList.add('hidden');
  mainIdeaEl && (mainIdeaEl.textContent = '');
  explanationEl && (explanationEl.textContent = '');
  stepsEl && (stepsEl.textContent = '');
  planEl && (planEl.textContent = '');
  flashEl && (flashEl.innerHTML = '');
  quizEl && (quizEl.innerHTML = '');
});

// initial hide results
resultsBox && resultsBox.classList.add('hidden');
