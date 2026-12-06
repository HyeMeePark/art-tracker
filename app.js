{
const TYPES={prop:'프랍',anim:'애니메이션',vfx:'VFX'};
const STAT={todo:'미진행',doing:'진행 중',done:'작업 완료'};
const AREAS=['카르타 지하 수로','변방 유적','허브','잿빛 안식처','튜토리얼','제라켓의 방','폐쇄된 피난처','메인 퀘스트','서브 퀘스트'];
const TEX={todo:'텍스처 미진행',doing:'텍스처 진행 중',done:'텍스처 완료'};
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let tasks=[],draft=null,area='',view='list',filt='all',sortBy='',query='',openId=null,shut={};
let db=null,local=false,keepPane=false,imgCache={},imgLoading={},myName='',paneId=null,pend=false;
try{shut=JSON.parse(localStorage.getItem('art-shut')||'{}')}catch(e){}

const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),2400)};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fmtDue=d=>{if(!d)return'';const[y,m,dd]=d.split('-');return +m+'월 '+(+dd)+'일'};
try{myName=localStorage.getItem('art-name')||''}catch(e){}
const pctOf=t=>t.status==='done'?100:Math.max(0,Math.min(100,+t.pct||0));
const texPctOf=t=>t.texStatus==='done'?100:Math.max(0,Math.min(100,+t.texPct||0));
const isProp=t=>t.type==='prop';
const showFace=()=>filt==='all'||filt==='prop';
const inScope=t=>(filt==='all'||t.type===filt)&&(filt!=='prop'||!area||(area==='_none'?!t.area:t.area===area));
const okData=d=>typeof d==='string'&&/^data:image\/(jpeg|png|webp|gif);base64,/.test(d)?d:'';
function imgSrc(x){
  if(!x)return'';if(x.data)return okData(x.data);
  if(!x.img||!db)return'';
  if(x.img in imgCache)return imgCache[x.img];
  if(!imgLoading[x.img]){imgLoading[x.img]=1;db.collection('images').doc(x.img).get().then(d=>{imgCache[x.img]=d.exists?okData(d.data().data):'';render()}).catch(()=>{imgCache[x.img]=''})}
  return'';
}
function dropImgs(L){if(db)for(const x of L||[])if(x.img)db.collection('images').doc(x.img).delete().catch(()=>{})}

/* 저장: 문서별로 한 번에 한 번씩 */
const q8={};
function save(t){
  if(t===draft){if(openId)renderPane();return}
  t.updated=Date.now();
  if(local){saveLocal();render();return}
  const body=JSON.parse(JSON.stringify(t));delete body.id;
  q8[t.id]=(q8[t.id]||Promise.resolve()).then(()=>db.collection('tasks').doc(t.id).set(body)).catch(e=>toast(e&&e.code==='resource-exhausted'?'Firebase 무료 사용량을 넘었어요':'저장하지 못했어요 — 인터넷 연결을 확인해 주세요'));
  render();
}
function remove(t){
  tasks=tasks.filter(x=>x.id!==t.id);
  if(local){saveLocal()}else{db.collection('tasks').doc(t.id).delete().catch(()=>toast('삭제하지 못했어요'));dropImgs(t.images)}
  closePane();render();
}
function saveLocal(){try{localStorage.setItem('art-tasks',JSON.stringify(tasks))}catch(e){toast('브라우저 저장 공간이 부족해요')}}
function newTask(status='todo'){
  if(draft)discard();
  const id='t'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  draft={id,name:'',assignee:'',type:filt==='all'?'prop':filt,area:filt==='prop'&&area&&area!=='_none'?area:'',status,pct:status==='done'?100:0,verts:0,texStatus:'todo',texPct:0,gd:false,gdLink:'',due:'',note:'',images:[],feedback:[],created:Date.now(),order:Date.now()};
  openPane(id,true);
}
function discard(){
  if(!draft)return;
  dropImgs(draft.images);
  draft=null;
}
function register(){
  const t=draft;if(!t)return;
  document.querySelectorAll('#pane [data-k]').forEach(el=>setField(t,el.dataset.k,el.value));
  if(!t.name||t.name==='이름 없는 작업'){t.name='';toast('작업 이름을 적어 주세요');$('#pName')&&$('#pName').focus();return}
  draft=null;t.order=Date.now();tasks.push(t);closePane();save(t);toast('작업을 등록했어요');
}
const get=id=>tasks.find(t=>t.id===id)||(draft&&draft.id===id?draft:null);

/* 진행도와 퍼센트를 서로 맞춰 줌 */
function setField(t,k,v){
  if(k==='verts')v=Math.max(0,Math.round(+v||0));
  if(k==='pct'||k==='texPct')v=Math.max(0,Math.min(100,Math.round(+v||0)));
  if(k==='name')v=String(v).trim()||(t===draft?'':'이름 없는 작업');
  if(t[k]===v)return false;
  t[k]=v;
  const [sk,pk]=k==='status'||k==='pct'?['status','pct']:k==='texStatus'||k==='texPct'?['texStatus','texPct']:[];
  if(k===sk){if(v==='done')t[pk]=100;else if(v==='todo')t[pk]=0;else if(+t[pk]===100)t[pk]=90}
  if(k===pk){if(v===100)t[sk]='done';else if(v>0)t[sk]='doing';else t[sk]='todo'}
  return true;
}

function visible(){
  let a=tasks.filter(t=>inScope(t)&&(!query||(t.name+' '+(t.assignee||'')).toLowerCase().includes(query)));
  const s={due:(x,y)=>(x.due||'9999').localeCompare(y.due||'9999'),verts:(x,y)=>(isProp(y)?+y.verts||0:-1)-(isProp(x)?+x.verts||0:-1),pct:(x,y)=>pctOf(y)-pctOf(x),name:(x,y)=>x.name.localeCompare(y.name,'ko')}[sortBy]||((x,y)=>(x.order||0)-(y.order||0));
  return a.sort(s);
}

function summary(){
  const T=tasks.filter(inScope),n=T.length,c=k=>T.filter(t=>t.status===k).length,d=c('done'),g=c('doing');
  const avg=n?Math.round(T.reduce((s,t)=>s+pctOf(t),0)/n):0;
  $('#sLbl').textContent=(filt==='all'?'전체':TYPES[filt]+(filt==='prop'&&area?' · '+(area==='_none'?'사용처 미지정':area):''))+' 진척도 (평균)';
  $('#sPct').textContent=avg+'%';
  $('#sTxt').textContent=d+' / '+n+' 완료';
  $('#pDone').style.width=(n?d/n*100:0)+'%';$('#pDoing').style.width=(n?g/n*100:0)+'%';
  $('#sTodo').textContent=c('todo');$('#sDoing').textContent=g;
  $('#sGd').textContent=T.filter(t=>t.gd).length+'/'+n;
  $('#sVerts').textContent=T.filter(isProp).reduce((s,t)=>s+(+t.verts||0),0).toLocaleString('ko-KR');
  $('#sFaceBox').style.display=showFace()?'':'none';
  const cnt=f=>tasks.filter(f).length,P=tasks.filter(isProp);
  const nav=(lbl,n,on,attr,cls='')=>`<button class="nav${cls}${on?' on':''}" ${attr}>${lbl} <b>${n}</b></button>`;
  $('#sideNav').innerHTML=nav('작업 진척도',tasks.length,filt==='all','data-f="all"')+'<h4>종류</h4>'+
    nav('프랍',P.length,filt==='prop'&&!area,'data-f="prop"')+
    AREAS.map(a=>nav(esc(a),P.filter(t=>t.area===a).length,filt==='prop'&&area===a,`data-area="${esc(a)}"`,' sub')).join('')+
    nav('애니메이션',cnt(t=>t.type==='anim'),filt==='anim','data-f="anim"')+nav('VFX',cnt(t=>t.type==='vfx'),filt==='vfx','data-f="vfx"');
  const sb=$('#subbar');sb.hidden=filt!=='prop';
  if(filt==='prop'){const none=P.filter(t=>!t.area).length;
    sb.innerHTML=`<button class="chip${!area?' on':''}" data-area="">전체<b>${P.length}</b></button>`+AREAS.map(a=>`<button class="chip${area===a?' on':''}" data-area="${esc(a)}">${esc(a)}<b>${P.filter(t=>t.area===a).length}</b></button>`).join('')+(none?`<button class="chip${area==='_none'?' on':''}" data-area="_none">사용처 미지정<b>${none}</b></button>`:'');}
  document.querySelectorAll('.bar [data-f]').forEach(b=>b.classList.toggle('on',b.dataset.f===filt));
}
const areaSel=t=>{const o=[...AREAS];if(t.area&&!o.includes(t.area))o.push(t.area);return `<select class="cell-in" data-k="area" data-id="${esc(t.id)}" aria-label="사용처"><option value="">사용처 선택</option>${o.map(a=>`<option${t.area===a?' selected':''}>${esc(a)}</option>`).join('')}</select>`};

const sel=(t,k,map,cls,lbl)=>`<select class="pill ${cls}${esc(t[k]||'todo')}" data-k="${k}" data-id="${esc(t.id)}" aria-label="${lbl}">${Object.entries(map).map(([v,l])=>`<option value="${v}"${(t[k]||'todo')===v?' selected':''}>${l}</option>`).join('')}</select>`;
const typeSel=t=>sel(t,'type',TYPES,'t-','종류').replace('t-'+esc(t.type||'todo'),'t-'+esc(t.type));
const pcell=(t,sk,pk,map,p)=>`<div class="pc">${sel(t,sk,map,'s-',map===TEX?'텍스처 진행도':'진행도')}<div class="pcr"><div class="mb"><span style="width:${p}%"></span></div><input class="pi" type="number" min="0" max="100" data-k="${pk}" data-id="${esc(t.id)}" value="${p}" aria-label="퍼센트">%</div></div>`;

function renderList(){
  const v=visible(),lv=$('#listView');
  if(!tasks.length){lv.innerHTML=`<div class="empty">아직 등록된 작업이 없어요.<br><br><button class="btn" data-add="todo">+ 첫 작업 추가</button></div>`;return}
  let h=`<div class="tbl${showFace()?'':' nofc'}${filt==='prop'&&area&&area!=='_none'?' noarea':''}"><div class="inner"><div class="hd"><div>작업 이름</div><div>담당자</div><div>종류</div><div class="c-area">사용처</div><div>진행도</div><div class="num c-face">면 수</div><div class="c-tex">텍스처</div><div>구드 업로드</div><div>마감일</div><div>피드백</div></div>`;
  for(const s of Object.keys(STAT)){
    const rs=v.filter(t=>t.status===s);
    h+=`<div class="sec${shut[s]?' shut':''}"><button class="sech" data-sec="${s}"><span class="car">▾</span>${STAT[s]} <em>${rs.length}</em></button><div class="rows">`;
    h+=rs.map(t=>{const im=imgSrc((t.images||[]).at(-1));return `<div class="row${t.status==='done'?' done':''}${t.gd?' up':''}">
      <div class="nm"><button class="chk${t.status==='done'?' on':''}" data-chk="${esc(t.id)}" aria-label="완료 표시">✓</button>${im?`<img class="th" src="${esc(im)}" alt="" data-open="${esc(t.id)}">`:''}<button class="nmt" data-open="${esc(t.id)}">${esc(t.name)}</button></div>
      <div class="c-as"><button class="nmt asn" data-open="${esc(t.id)}">${esc(t.assignee)||'—'}</button></div>
      <div>${typeSel(t)}</div>
      <div class="c-area">${isProp(t)?areaSel(t):'<div class="na">—</div>'}</div>
      <div class="c-pr">${pcell(t,'status','pct',STAT,pctOf(t))}</div>
      <div class="c-face">${isProp(t)?`<input class="cell-in num" type="number" min="0" step="1" data-k="verts" data-id="${esc(t.id)}" value="${+t.verts||0}" aria-label="면 수">`:'<div class="na">—</div>'}</div>
      <div class="c-tex">${isProp(t)?pcell(t,'texStatus','texPct',TEX,texPctOf(t)):'<div class="na">—</div>'}</div>
      <div><button class="gd${t.gd?' on':''}" data-gd="${esc(t.id)}">${t.gd?'업로드 ✓':'미업로드'}</button></div>
      <div class="dl"><input class="cell-in" type="date" data-k="due" data-id="${esc(t.id)}" value="${esc(t.due)}" aria-label="마감일" style="${t.due&&t.due<today()&&t.status!=='done'?'color:#c0392b':''}"></div>
      <div class="fbc"><button class="nmt fb" data-open="${esc(t.id)}">💬 ${(t.feedback||[]).length}</button></div></div>`}).join('');
    h+=`<button class="addrow" data-add="${s}">+ 작업 추가…</button></div></div>`;
  }
  lv.innerHTML=h+'</div></div>';
}

function renderBoard(){
  const v=visible();
  $('#boardView').innerHTML=Object.keys(STAT).map(s=>{const rs=v.filter(t=>t.status===s);return `<div class="col" data-col="${s}"><h3>${STAT[s]} <span style="color:var(--mut);font-weight:400">${rs.length}</span></h3>${rs.map(t=>{const im=imgSrc((t.images||[]).at(-1)),p=pctOf(t);return `<div class="card${t.gd?' up':''}" draggable="true" data-card="${esc(t.id)}" data-open="${esc(t.id)}">
    ${im?`<img class="cover" src="${esc(im)}" alt="" draggable="false">`:''}
    <div class="cn"><span class="chk${t.status==='done'?' on':''}" style="pointer-events:none">✓</span>${esc(t.name)}</div>
    <div class="pcr" style="margin-bottom:8px"><div class="mb"><span style="width:${p}%"></span></div>${p}%</div>
    <div class="tags"><span class="tag t-${esc(t.type)}">${TYPES[t.type]||''}</span>${isProp(t)&&t.area?`<span class="area">${esc(t.area)}</span>`:''}${isProp(t)?`<span class="tag s-${esc(t.texStatus||'todo')}">텍스처 ${texPctOf(t)}%</span>`:''}${t.gd?'<span class="tag" style="background:#d6e6fb;color:#1c4f9a">구드 ✓</span>':''}${isProp(t)?`<span>${(+t.verts||0).toLocaleString('ko-KR')}면</span>`:''}${t.due?`<span>· ${fmtDue(t.due)}</span>`:''}${(t.feedback||[]).length?`<span>· 💬 ${t.feedback.length}</span>`:''}</div>
    ${t.assignee?`<div class="tags" style="margin-top:8px"><span class="av" style="width:22px;height:22px;font-size:11px">${esc(t.assignee.slice(0,1))}</span>${esc(t.assignee)}</div>`:''}</div>`}).join('')}<button class="addrow" style="padding:8px" data-add="${s}">+ 작업 추가</button></div>`}).join('');
}

function render(){
  const a=document.activeElement;
  if(a&&a.closest&&a.closest('#listView')&&a.matches('input')){pend=true;summary();if(openId)renderPane();return}
  pend=false;summary();view==='list'?renderList():renderBoard();if(openId)renderPane();
}

/* 상세 패널 */
function openPane(id,focus){openId=id;paneId=null;renderPane();$('#pane').classList.add('on');$('#dim').classList.add('on');if(focus)setTimeout(()=>{const i=$('#pName');i&&(i.focus(),i.select())},260)}
function closePane(){if(draft)discard();openId=null;paneId=null;$('#pane').classList.remove('on');$('#dim').classList.remove('on')}
const rng=(t,k,p,id)=>`<div class="rng"><input id="${id}" type="range" min="0" max="100" step="5" data-k="${k}" data-id="${esc(t.id)}" value="${p}" aria-label="퍼센트"><b>${p}%</b></div>`;
function renderPane(){
  const t=get(openId);if(!t){closePane();return}
  const a=document.activeElement;
  if(paneId===t.id&&(keepPane||a&&a.closest&&a.closest('#pane')&&a.matches('input,textarea'))){keepPane=false;refreshSide(t);return}
  const fbDraft=paneId===t.id&&$('#fbIn')?$('#fbIn').value:'';paneId=t.id;
  const link=/^https:\/\//.test(t.gdLink||'')?`<a href="${esc(t.gdLink)}" target="_blank" rel="noopener">열기 ↗</a>`:'';
  const P=isProp(t),D=t===draft;
  $('#pane').innerHTML=`<div class="ph">${D?'<b style="font-size:15px">새 작업</b>':`<button class="gh${t.status==='done'?' on':''}" data-chk="${esc(t.id)}">✓ ${t.status==='done'?'완료됨':'완료로 표시'}</button>`}<span class="sp"></span>${D?'':'<button class="gh del" id="pDel">삭제</button><button class="btn" id="pSaveEdit">수정 완료</button>'}<button class="gh" id="pClose" aria-label="닫기">✕</button></div>
  <div class="pb"><input class="pn" id="pName" data-k="name" data-id="${esc(t.id)}" value="${esc(t.name)}" placeholder="작업 이름을 입력하세요" aria-label="작업 이름">
  <div class="fl">
   <label for="fA">담당자</label><input id="fA" data-k="assignee" data-id="${esc(t.id)}" value="${esc(t.assignee)}" placeholder="이름 입력">
   <label>종류</label><div>${typeSel(t)}</div>
   <label>진행도</label><div>${sel(t,'status',STAT,'s-','진행도')}</div>
   <label for="fP">진행률</label>${rng(t,'pct',pctOf(t),'fP')}
   ${P?`<label for="fAr">사용처</label>${areaSel(t).replace('class="cell-in"','id="fAr"')}
   <label for="fV">면 수</label><input id="fV" type="number" min="0" data-k="verts" data-id="${esc(t.id)}" value="${+t.verts||0}">
   <label>텍스처</label><div>${sel(t,'texStatus',TEX,'s-','텍스처 진행도')}</div>
   <label for="fT">텍스처 진행률</label>${rng(t,'texPct',texPctOf(t),'fT')}`:''}
   <label for="fD">마감일</label><input id="fD" type="date" data-k="due" data-id="${esc(t.id)}" value="${esc(t.due)}">
   <label>구드 업로드</label><div><button class="gd${t.gd?' on':''}" data-gd="${esc(t.id)}">${t.gd?'업로드 ✓':'미업로드'}</button></div>
   <label for="fL">구드 링크</label><div style="display:flex;gap:8px;align-items:center"><input id="fL" data-k="gdLink" data-id="${esc(t.id)}" value="${esc(t.gdLink)}" placeholder="https://drive.google.com/…">${link}</div>
  </div>
  <h5>진행 이미지 <span id="imN" style="color:var(--mut);font-weight:400"></span></h5><div class="imgs" id="imgs"></div>
  <input type="file" id="imFile" accept="image/*" multiple hidden>
  <h5>메모</h5><textarea id="fN" data-k="note" data-id="${esc(t.id)}" placeholder="레퍼런스, 텍스처 해상도, 폴리 예산 등">${esc(t.note)}</textarea>
  ${D?'':'<h5>피드백 <span id="fbN" style="color:var(--mut);font-weight:400"></span></h5><div id="fbList"></div>'}</div>
  ${D?'<div class="pf" style="justify-content:flex-end"><button class="gh" id="pClose2">취소</button><button class="btn" id="dSave">작업 등록</button></div>':`<div class="pf" style="flex-wrap:wrap"><input id="fbName" placeholder="내 이름" value="${esc(myName)}" style="width:100%;border:1px solid var(--line);border-radius:6px;padding:6px 10px;background:var(--bg);font-size:16px;min-height:36px"><textarea id="fbIn" placeholder="피드백 남기기 (Ctrl+Enter로 등록)"></textarea><button class="btn" id="fbSend">등록</button></div>`}`;
  if($('#fbIn'))$('#fbIn').value=fbDraft;refreshSide(t);
}
function refreshSide(t){refreshImages(t);refreshFeedback(t)}
let uploading=0;
function refreshImages(t){
  const el=$('#imgs');if(!el)return;const L=t.images||[];
  $('#imN').textContent=L.length||'';
  const canUp=true;
  el.innerHTML=L.map((x,i)=>{const s=imgSrc(x);return s?`<div class="im"><img src="${esc(s)}" alt="진행 이미지 ${i+1}" data-zoom="${esc(s)}"><button data-imdel="${i}">삭제</button></div>`:''}).join('')+
   (canUp?`<div class="drop" id="drop" role="button" tabindex="0">${uploading?'올리는 중…':'+ 이미지 추가<br><small>클릭하거나 끌어다 놓기</small>'}</div>`:(L.length?'':'<p style="color:var(--mut);grid-column:1/-1">이미지를 올리려면 편집 권한이 필요해요.</p>'));
}
async function refreshFeedback(t){
  const f=t.feedback||[];$('#fbN')&&($('#fbN').textContent=f.length);
  const el=$('#fbList');if(!el)return;
  el.innerHTML=f.length?f.map((x,i)=>{const who=x.name||'팀원';const d=new Date(x.at);return `<div class="fbi"><span class="av">${esc(who.slice(0,1))}</span><div style="flex:1"><b>${esc(who)}</b><time>${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}</time><p>${esc(x.text)}</p></div>${myName&&x.name===myName?`<button class="fbx" data-fbdel="${i}">삭제</button>`:''}</div>`}).join(''):'<p style="color:var(--mut)">아직 피드백이 없어요. 수정 요청이나 리뷰 의견을 남겨 주세요.</p>';
}
function sendFb(){
  const t=get(openId),i=$('#fbIn');if(!t||!i.value.trim())return;
  const n=$('#fbName');myName=(n&&n.value.trim())||myName;
  if(!myName){toast('이름을 먼저 적어 주세요');n&&n.focus();return}
  try{localStorage.setItem('art-name',myName)}catch(e){}
  t.feedback=[...(t.feedback||[]),{name:myName.slice(0,30),text:i.value.trim().slice(0,2000),at:Date.now()}];
  i.value='';save(t);
}

/* 이미지: 긴 변 1600px JPEG로 줄여서 올림 */
async function shrink(file,max){
  const bm=await createImageBitmap(file);const k=Math.min(1,max/Math.max(bm.width,bm.height));
  const c=document.createElement('canvas');c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(bm,0,0,c.width,c.height);
  return new Promise(r=>c.toBlob(r,'image/jpeg',.85)).then(b=>({blob:b,canvas:c}));
}
async function addImages(files){
  const t=get(openId);if(!t)return;
  files=[...files].filter(f=>f.type.startsWith('image/')).slice(0,6);if(!files.length)return;
  uploading++;refreshImages(t);
  for(const f of files){
    try{
      if(local){const{canvas}=await shrink(f,700);t.images=[...(t.images||[]),{data:canvas.toDataURL('image/jpeg',.7),at:Date.now()}]}
      else{let{canvas}=await shrink(f,1200),d=canvas.toDataURL('image/jpeg',.75);if(d.length>700000){({canvas}=await shrink(f,800));d=canvas.toDataURL('image/jpeg',.65)}
        const img='i'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
        await db.collection('images').doc(img).set({data:d,task:t.id,at:Date.now()});imgCache[img]=d;
        t.images=[...(t.images||[]),{img,at:Date.now()}]}
    }catch(e){toast('이미지를 올리지 못했어요')}
  }
  uploading--;save(get(openId)||t);if(get(t.id))refreshImages(t);
}

/* 이벤트 */
document.addEventListener('click',e=>{
  const g=e.target.closest('#pSaveEdit,#dSave,#pClose2,[data-area],[data-zoom],[data-imdel],#drop,[data-gd],[data-chk],[data-add],[data-sec],[data-f],.tab,[data-fbdel],#pClose,#pDel,#fbSend,#addBtn,#dim,#lb,[data-open]');if(!g)return;
  if(g.id==='pSaveEdit'){const t=get(openId);if(t){let ch=false;document.querySelectorAll('#pane [data-k]').forEach(el=>{if(setField(t,el.dataset.k,el.value))ch=true});if(ch)save(t)}closePane();toast('수정 내용을 저장했어요')}
  else if(g.id==='dSave')register();
  else if(g.id==='pClose2')closePane();
  else if(g.dataset.area!==undefined){filt='prop';area=g.dataset.area;render()}
  else if(g.dataset.zoom){$('#lbImg').src=g.dataset.zoom;$('#lb').classList.add('on')}
  else if(g.id==='lb')g.classList.remove('on');
  else if(g.dataset.imdel){const t=get(openId),i=+g.dataset.imdel,x=t.images[i];t.images=t.images.filter((_,j)=>j!==i);save(t);dropImgs([x])}
  else if(g.id==='drop')$('#imFile').click();
  else if(g.dataset.gd){const t=get(g.dataset.gd);t.gd=!t.gd;save(t)}
  else if(g.dataset.chk){const t=get(g.dataset.chk);setField(t,'status',t.status==='done'?'doing':'done');paneId=null;save(t)}
  else if(g.dataset.add)newTask(g.dataset.add);
  else if(g.dataset.sec){shut[g.dataset.sec]=!shut[g.dataset.sec];try{localStorage.setItem('art-shut',JSON.stringify(shut))}catch(x){}render()}
  else if(g.dataset.f){filt=g.dataset.f;area='';render()}
  else if(g.classList.contains('tab')){view=g.dataset.v;document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('on',b===g));$('#listView').hidden=view!=='list';$('#boardView').hidden=view!=='board';render()}
  else if(g.dataset.fbdel){const t=get(openId);t.feedback=t.feedback.filter((_,i)=>i!==+g.dataset.fbdel);save(t)}
  else if(g.id==='pClose'||g.id==='dim')closePane();
  else if(g.id==='pDel'){if(g.dataset.sure){remove(get(openId))}else{g.dataset.sure=1;g.textContent='정말 삭제?';setTimeout(()=>{g.dataset.sure='';g.textContent='삭제'},3000)}}
  else if(g.id==='fbSend')sendFb();
  else if(g.id==='addBtn')newTask('todo');
  else if(g.dataset.open)openPane(g.dataset.open);
});
document.addEventListener('change',e=>{
  const el=e.target;
  if(el.id==='imFile'){addImages(el.files);el.value='';return}
  const k=el.dataset.k,t=k&&get(el.dataset.id);if(!t)return;
  if(!setField(t,k,el.value)){if(k==='pct'||k==='texPct')render();return}
  const inPane=el.closest('#pane'),fid=el.id;
  const structural=['type','status','pct','texStatus','texPct','area'].includes(k);
  if(inPane){if(structural)paneId=null;else keepPane=true}
  if(el.closest('#listView')&&el.matches('input'))el.blur();
  save(t);
  keepPane=false;
  if(inPane&&structural&&fid&&$('#'+fid))$('#'+fid).focus();
});
document.addEventListener('input',e=>{const el=e.target;if(draft&&el.dataset&&el.dataset.id===draft.id&&el.dataset.k&&el.type!=='range'&&el.dataset.k!=='name')setField(draft,el.dataset.k,el.value);if(e.target.type==='range'){const b=e.target.nextElementSibling;b&&(b.textContent=e.target.value+'%')}});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if($('#lb').classList.contains('on'))$('#lb').classList.remove('on');else if(openId)closePane()}
  if(e.target.id==='fbIn'&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();sendFb()}
  if(e.target.id==='drop'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();$('#imFile').click()}
  if(e.key==='Enter'&&draft&&e.target.closest('#pane')&&e.target.matches('input')){e.preventDefault();register();return}
  if(e.key==='Enter'&&e.target.matches('input[data-k]'))e.target.blur();
});
document.addEventListener('focusout',()=>setTimeout(()=>{if(pend)render()},0));
const pane=$('#pane');
pane.addEventListener('dragover',e=>{const d=e.target.closest('#drop');if(d){e.preventDefault();d.classList.add('over')}});
pane.addEventListener('dragleave',e=>{const d=e.target.closest('#drop');d&&d.classList.remove('over')});
pane.addEventListener('drop',e=>{const d=e.target.closest('#drop');if(!d)return;e.preventDefault();d.classList.remove('over');addImages(e.dataTransfer.files)});
pane.addEventListener('paste',e=>{const f=[...(e.clipboardData?.files||[])];if(f.length&&openId){e.preventDefault();addImages(f)}});
$('#q').addEventListener('input',e=>{query=e.target.value.trim().toLowerCase();render()});
$('#sortSel').addEventListener('change',e=>{sortBy=e.target.value;render()});
const bv=$('#boardView');
bv.addEventListener('dragstart',e=>{const c=e.target.closest('[data-card]');c&&e.dataTransfer.setData('text/plain',c.dataset.card)});
bv.addEventListener('dragover',e=>{const c=e.target.closest('[data-col]');if(c){e.preventDefault();c.classList.add('over')}});
bv.addEventListener('dragleave',e=>{const c=e.target.closest('[data-col]');c&&c.classList.remove('over')});
bv.addEventListener('drop',e=>{const c=e.target.closest('[data-col]');if(!c)return;e.preventDefault();c.classList.remove('over');const t=get(e.dataTransfer.getData('text/plain'));if(t&&t.status!==c.dataset.col){setField(t,'status',c.dataset.col);t.order=Date.now();save(t)}});

/* 데이터 연결 */
function goLocal(msg){
  local=true;try{tasks=JSON.parse(localStorage.getItem('art-tasks')||'[]')}catch(e){tasks=[]}
  $('#modeNote').textContent=msg;render();
}
render();
(async()=>{
  const cfg=window.FIREBASE_CONFIG;
  if(!cfg||!cfg.apiKey||!window.firebase){goLocal('Firebase 설정 전 — 이 브라우저에만 저장돼요');return}
  try{firebase.initializeApp(cfg);db=firebase.firestore()}catch(e){goLocal('Firebase 연결 실패 — 이 브라우저에만 저장돼요');return}
  $('#modeNote').textContent='불러오는 중…';
  const timer=setTimeout(()=>{$('#modeNote').textContent='데이터에 아직 연결되지 않았어요'},10000);
  db.collection('tasks').onSnapshot(s=>{
    if(!s.metadata.fromCache){clearTimeout(timer);$('#modeNote').textContent='팀 전체와 실시간 공유 중'}
    tasks=s.docs.map(d=>({...JSON.parse(JSON.stringify(d.data())),id:d.id}));render();
  },()=>{clearTimeout(timer);$('#modeNote').textContent='데이터를 불러오지 못했어요'});
})();
}
