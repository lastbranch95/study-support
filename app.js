const STORAGE_KEY = 'study-support-cards-v1';
const choiceLabels = ['A','B','C','D','E'];
let cards = loadCards();
let reviewQueue = [];
let reviewIndex = 0;
let activeReviewId = null;

const $ = (id) => document.getElementById(id);
const cardList = $('cardList');
const cardDialog = $('cardDialog');
const reviewDialog = $('reviewDialog');

function loadCards(){
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || seedCards(); }
  catch { return seedCards(); }
}
function saveCards(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(cards)); }
function uid(){ return crypto?.randomUUID?.() || String(Date.now() + Math.random()); }
function now(){ return new Date().toISOString(); }
function jpDate(iso){ return iso ? new Date(iso).toLocaleDateString('ja-JP') : '-'; }
function normalizeTags(value){ return (value || '').split(',').map(t=>t.trim()).filter(Boolean); }
function textIncludes(card, q){
  const blob = [card.title,card.subject,card.material,card.chapter,card.page,card.questionNo,card.ocrText,card.questionText,card.correctAnswer,card.myAnswer,card.chatgptNote,card.myNote,card.attachments,...(card.tags||[]),...(card.choices||[]).flatMap(c=>[c.text,c.reason])].join('\n').toLowerCase();
  return blob.includes(q.toLowerCase());
}
function seedCards(){
  return [{
    id: uid(), title:'サンプル：選択肢ごとの理由を書く', subject:'Java Silver', material:'', chapter:'', page:'', questionNo:'',
    status:'未理解', tags:['サンプル','使い方'], ocrText:'', questionText:'ここに問題文やOCR本文を貼る。', correctAnswer:'A', myAnswer:'',
    chatgptNote:'ChatGPTに聞いて理解が深まった内容を要約して貼る。',
    myNote:'最終的に自分の言葉で説明できる形にする。', attachments:'スクショ名や保存先メモを書く。',
    choices: choiceLabels.map(label => ({ label, text:'', isCorrect: label==='A', reason: label==='A' ? 'なぜ正解かを書く。' : 'なぜ不正解かを書く。' })),
    reviewLogs: [], createdAt: now(), updatedAt: now(), lastReviewedAt:null
  }];
}

function renderChoicesForm(card={}){
  const area = $('choicesArea');
  area.innerHTML = '';
  const choices = card.choices || choiceLabels.map(label => ({label,text:'',isCorrect:false,reason:''}));
  choiceLabels.forEach(label => {
    const existing = choices.find(c=>c.label===label) || {label,text:'',isCorrect:false,reason:''};
    const div = document.createElement('div');
    div.className = 'choice-row';
    div.innerHTML = `
      <div class="choice-line">
        <label>${label}<input type="checkbox" data-choice-correct="${label}" ${existing.isCorrect ? 'checked':''}></label>
        <label>選択肢<input data-choice-text="${label}" value="${escapeAttr(existing.text)}" placeholder="選択肢${label}"></label>
      </div>
      <label>理由<textarea rows="2" data-choice-reason="${label}" placeholder="なぜ正しい/間違いか">${escapeHtml(existing.reason)}</textarea></label>
    `;
    area.appendChild(div);
  });
}
function escapeHtml(s=''){ return String(s).replace(/[&<>"]/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m])); }
function escapeAttr(s=''){ return escapeHtml(s).replace(/'/g,'&#39;'); }

function openForm(card=null){
  $('dialogTitle').textContent = card ? 'カード編集' : 'カード登録';
  $('cardId').value = card?.id || '';
  for (const id of ['title','subject','material','chapter','page','questionNo','ocrText','questionText','correctAnswer','myAnswer','chatgptNote','myNote','attachments']) $(id).value = card?.[id] || '';
  $('status').value = card?.status || '未理解';
  $('tags').value = (card?.tags || []).join(', ');
  $('deleteBtn').style.display = card ? 'inline-block' : 'none';
  renderChoicesForm(card || {});
  cardDialog.showModal();
}
function readForm(){
  const id = $('cardId').value || uid();
  const old = cards.find(c=>c.id===id);
  const choices = choiceLabels.map(label => ({
    label,
    text: document.querySelector(`[data-choice-text="${label}"]`).value.trim(),
    isCorrect: document.querySelector(`[data-choice-correct="${label}"]`).checked,
    reason: document.querySelector(`[data-choice-reason="${label}"]`).value.trim(),
  }));
  return {
    id,
    title: $('title').value.trim(), subject: $('subject').value.trim() || '未分類', material: $('material').value.trim(), chapter: $('chapter').value.trim(), page: $('page').value.trim(), questionNo: $('questionNo').value.trim(),
    status: $('status').value, tags: normalizeTags($('tags').value), ocrText: $('ocrText').value.trim(), questionText: $('questionText').value.trim(), correctAnswer: $('correctAnswer').value.trim(), myAnswer: $('myAnswer').value.trim(),
    chatgptNote: $('chatgptNote').value.trim(), myNote: $('myNote').value.trim(), attachments: $('attachments').value.trim(), choices,
    reviewLogs: old?.reviewLogs || [], createdAt: old?.createdAt || now(), updatedAt: now(), lastReviewedAt: old?.lastReviewedAt || null
  };
}
function render(){
  const q = $('searchInput').value.trim();
  const subject = $('subjectFilter').value;
  const status = $('statusFilter').value;
  let list = cards.filter(c => (!q || textIncludes(c,q)) && (!subject || c.subject===subject) && (!status || c.status===status));
  list.sort((a,b)=> new Date(b.updatedAt) - new Date(a.updatedAt));
  renderSubjectFilter();
  $('totalCount').textContent = cards.length;
  $('weakCount').textContent = cards.filter(c=>['未理解','理解途中'].includes(c.status)).length;
  $('masteredCount').textContent = cards.filter(c=>['説明できる','定着'].includes(c.status)).length;
  cardList.innerHTML = '';
  if (!list.length) { cardList.innerHTML = '<div class="empty">該当カードなし。まずは「＋ 新規」から登録。</div>'; return; }
  const template = $('cardTemplate');
  list.forEach(card => {
    const node = template.content.cloneNode(true);
    node.querySelector('h3').textContent = card.title || '(無題)';
    node.querySelector('.meta').textContent = [card.subject, card.chapter, card.page, card.questionNo].filter(Boolean).join(' / ') || '未分類';
    const badge = node.querySelector('.badge'); badge.textContent = card.status; badge.classList.add(['未理解','理解途中'].includes(card.status)?'weak':'ok');
    node.querySelector('.summary').textContent = card.myNote || card.chatgptNote || card.questionText || card.ocrText || 'メモなし';
    const tags = node.querySelector('.tags');
    (card.tags||[]).forEach(t=>{ const span=document.createElement('span'); span.className='tag'; span.textContent=t; tags.appendChild(span); });
    node.querySelector('.open').onclick = () => openForm(card);
    node.querySelector('.review-one').onclick = () => startReview([card]);
    cardList.appendChild(node);
  });
}
function renderSubjectFilter(){
  const current = $('subjectFilter').value;
  const subjects = [...new Set(cards.map(c=>c.subject).filter(Boolean))].sort();
  $('subjectFilter').innerHTML = '<option value="">全科目</option>' + subjects.map(s=>`<option ${s===current?'selected':''}>${escapeHtml(s)}</option>`).join('');
}
function startReview(list=null){
  reviewQueue = list || cards.filter(c=>c.status!=='定着').sort((a,b)=>(a.lastReviewedAt||'').localeCompare(b.lastReviewedAt||''));
  if (!reviewQueue.length) reviewQueue = [...cards];
  reviewIndex = 0;
  showReview();
  reviewDialog.showModal();
}
function showReview(){
  const card = reviewQueue[reviewIndex % reviewQueue.length];
  activeReviewId = card?.id;
  if (!card) { $('reviewContent').innerHTML = '<p>カードなし</p>'; return; }
  $('reviewContent').innerHTML = `
    <p class="meta">${escapeHtml([card.subject,card.chapter,card.page,card.questionNo].filter(Boolean).join(' / '))}</p>
    <h3>${escapeHtml(card.title)}</h3>
    <p><b>問題</b><br>${escapeHtml(card.questionText || card.ocrText || '問題文なし').replace(/\n/g,'<br>')}</p>
    <details><summary>正解・理由を見る</summary>
      <p><b>正解：</b>${escapeHtml(card.correctAnswer || '-')}　<b>自分の回答：</b>${escapeHtml(card.myAnswer || '-')}</p>
      ${(card.choices||[]).map(c=>`<div class="choice-review"><b>${escapeHtml(c.label)} ${c.isCorrect?'◎':''}</b><br>${escapeHtml(c.text||'').replace(/\n/g,'<br>')}<br><small>${escapeHtml(c.reason||'理由未入力').replace(/\n/g,'<br>')}</small></div>`).join('')}
      <p><b>ChatGPT解説</b><br>${escapeHtml(card.chatgptNote || '-').replace(/\n/g,'<br>')}</p>
      <p><b>自分メモ</b><br>${escapeHtml(card.myNote || '-').replace(/\n/g,'<br>')}</p>
    </details>
  `;
}
function updateReviewStatus(status){
  const card = cards.find(c=>c.id===activeReviewId); if (!card) return;
  card.status = status; card.lastReviewedAt = now(); card.updatedAt = now();
  card.reviewLogs = card.reviewLogs || []; card.reviewLogs.unshift({status, reviewedAt: now()});
  saveCards(); render(); showReview();
}

$('newCardBtn').onclick = () => openForm();
$('closeDialogBtn').onclick = () => cardDialog.close();
$('closeReviewBtn').onclick = () => reviewDialog.close();
$('cardForm').onsubmit = (e) => { e.preventDefault(); const card = readForm(); const i = cards.findIndex(c=>c.id===card.id); if (i>=0) cards[i]=card; else cards.unshift(card); saveCards(); cardDialog.close(); render(); };
$('deleteBtn').onclick = () => { const id=$('cardId').value; if(confirm('削除する？')){ cards = cards.filter(c=>c.id!==id); saveCards(); cardDialog.close(); render(); }};
$('searchInput').oninput = render; $('subjectFilter').onchange = render; $('statusFilter').onchange = render;
document.querySelectorAll('[data-status]').forEach(btn=>btn.onclick=()=>{ $('statusFilter').value=btn.dataset.status; render(); });
$('reviewBtn').onclick = () => startReview(); $('nextReviewBtn').onclick = () => { reviewIndex++; showReview(); };
document.querySelectorAll('[data-review]').forEach(btn=>btn.onclick=()=>updateReviewStatus(btn.dataset.review));
$('exportBtn').onclick = () => { const blob = new Blob([JSON.stringify(cards,null,2)], {type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='study-support-backup.json'; a.click(); URL.revokeObjectURL(a.href); };
$('importInput').onchange = async (e) => { const file=e.target.files[0]; if(!file)return; try{ const data=JSON.parse(await file.text()); if(!Array.isArray(data)) throw new Error(); cards=data; saveCards(); render(); alert('読み込み完了'); } catch { alert('JSON形式が違う'); } e.target.value=''; };
render();
