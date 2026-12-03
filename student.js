import {scenes,cardIds,W,H,scenePath,cardPath} from './config.js';
import {configured,rootPath,roster,connect,idKey,stateKey,readLocal,writeLocal} from './common.js';
const $=id=>document.getElementById(id), mk=(tag,cls,text)=>{let e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const clone=o=>JSON.parse(JSON.stringify(o));const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const fresh=()=>({seen:[],placements:{},order:shuffle(cardIds),history:[],tutorial:false,page:1});
let identity=null,state=fresh(),library=false,preview=false,active=false,modalScene=null,toastTimer,network=null,uid=null,online=false,saveSeq=0,sessionVersion=0;
let view={x:0,y:0,z:1},minZ=1,points=new Map(),gesture=null,drag=null,rosterData={},chosenSeat=null;
const viewport=$('viewport'),map=$('map');
// 圖片庫觸控手勢：停留 300ms 才拿起圖卡；移動超過 8px 則改為滑動。
const CARD_HOLD_MS=300;
const CARD_MOVE_TOLERANCE=8;
let cardGesture=null, libraryScroll=0;
const touchHint=window.matchMedia('(any-pointer: coarse)').matches;
const libraryHint=document.querySelector('#library .libhead small');
if(libraryHint)libraryHint.textContent='左右滑動瀏覽；手指長按圖卡再拖曳配對。滑鼠可直接拖曳。';
function status(s){$('sync').textContent=s;}
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2200);}
function position(e,arr){['left','top','width','height'].forEach((k,i)=>{if(arr[i]!==undefined)e.style[k]=arr[i]+'px';});}
function pic(id){let wrap=mk('div','missing','圖卡 '+id+'\n待放入 psych'+id+'.png');let img=mk('img');img.alt='心理變化圖卡 '+id;img.draggable=false;img.src=cardPath(id);img.addEventListener('error',()=>img.replaceWith(wrap),{once:true});return img;}
function makeButton(t,fn,cls=''){let b=mk('button',cls,t);b.type='button';if(fn)b.addEventListener('click',fn);return b;}
function paired(){return Object.values(state.placements).filter(Boolean).length;}
function sanitize(s){const f=fresh();if(!s||typeof s!=='object')return f;f.seen=Array.isArray(s.seen)?[...new Set(s.seen.filter(i=>cardIds.includes(i)))]:[];const used=new Set();for(const i of cardIds){const c=s.placements?.[i];if(cardIds.includes(c)&&!used.has(c)){f.placements[i]=c;used.add(c);}}if(Array.isArray(s.order)&&s.order.length===6&&new Set(s.order).size===6&&s.order.every(i=>cardIds.includes(i)))f.order=s.order;f.history=Array.isArray(s.history)?s.history.slice(-30):[];f.tutorial=!!s.tutorial;f.page=s.page===2?2:1;return f;}
function syncPayload(){return {explored:state.seen.length,paired:paired(),seen:Object.fromEntries(state.seen.map(x=>[x,true])),placements:clone(state.placements),page:state.page,updatedAt:network.serverTimestamp()};}
function saveCloud(){if(!identity||!network||!uid)return;const seq=++saveSeq, id={...identity}, ver=sessionVersion;const ref=network.ref(network.db,`${rootPath}/progress/${id.class}/${id.seat}/${uid}`);status(online?'同步中…':'離線待同步');network.set(ref,syncPayload()).then(()=>{if(seq===saveSeq&&ver===sessionVersion)status(online?'已同步':'離線待同步');}).catch(e=>{console.warn(e);if(seq===saveSeq&&ver===sessionVersion)status('同步失敗／本機已存');});}
function save({cloud=true}={}){if(!identity)return;const ok=writeLocal(stateKey(identity.class,identity.seat),state);if(!ok)status('本機儲存失敗');if(cloud)saveCloud();}
async function startNetwork(){if(!configured){status('本機試用');return;}try{status('連線中…');network=await connect();await network.auth.authStateReady();let user=network.auth.currentUser;if(user&&!user.isAnonymous){await network.signOut(network.auth);user=null;}if(!user)user=(await network.signInAnonymously(network.auth)).user;uid=user.uid;network.onValue(network.ref(network.db,'.info/connected'),s=>{online=s.val()===true;status(online?'已連線':'離線待同步');if(online&&active)saveCloud();});if(active)saveCloud();}catch(e){console.warn(e);status('Firebase 未連線／本機模式');}}
function render(){if(!active)return;$('explored').textContent=`探索 ${state.seen.length}/6`;$('paired').textContent=`配對 ${paired()}/6`;$('undo').disabled=!state.history.length;$('libraryToggle').textContent=`▧ 開啟心理變化圖卡（${6-paired()}）`;renderLayers();renderCards();}
function renderLayers(){const root=$('layers');root.replaceChildren();for(const s of scenes){const isSeen=state.seen.includes(s.id),c=state.placements[s.id];const hot=makeButton('',null,'hotspot');hot.dataset.scene=s.id;hot.setAttribute('aria-label','探索情境 '+s.id);position(hot,s.hot);root.append(hot);const marker=makeButton(c&&isSeen?'✓':isSeen?'…':'!',null,'marker '+(c&&isSeen?'placed':isSeen?'seen':'unseen'));marker.dataset.scene=s.id;marker.title=isSeen?'再次觀看':'尚未探索';marker.setAttribute('aria-label',marker.title+' '+s.id);position(marker,s.badge);root.append(marker);
 const slot=mk('div','slot '+(c?'filled':'empty'));slot.dataset.slot=s.id;slot.tabIndex=0;slot.setAttribute('role','button');slot.setAttribute('aria-label',`配對框 ${s.id}${c?' 已放入圖卡 '+c:' 空白'}`);position(slot,s.box);if(c){slot.append(pic(c));let actions=mk('div','slot-actions');let pre=makeButton('🔍',()=>openCard(c));pre.title='放大查看';pre.setAttribute('aria-label','放大查看圖卡');let rem=makeButton('✕',()=>remove(s.id));rem.title='移回圖片庫';rem.setAttribute('aria-label','移回圖片庫');actions.append(pre,rem);slot.append(actions);}else slot.append(mk('span','', '放置圖卡'));root.append(slot);
 if(isSeen&&!preview)for(const [x,y,w,t,dir] of s.dialogs){const d=mk('div','dialogue '+dir,t);position(d,[x,y,w]);root.append(d);}}
}
function renderCards(){const root=$('cards');const scroll=library?root.scrollLeft:libraryScroll;root.replaceChildren();for(const id of state.order){const used=Object.values(state.placements).includes(id);let c=mk('div','card'+(used?' used':''));c.dataset.card=id;let picture=mk('div','picture');picture.setAttribute('aria-label','拖曳圖卡 '+id);picture.append(pic(id));picture.addEventListener('pointerdown',e=>beginCardGesture(e,id,used));let pre=makeButton('🔍',()=>openCard(id),'magnify');pre.title='放大查看';pre.setAttribute('aria-label','放大查看圖卡');let badge=mk('div','cardbadge',used?'已放置':touchHint?'長按拖曳':'拖曳配對');c.append(picture,pre,badge);root.append(c);}if(library)root.scrollLeft=scroll;}
function setLibrary(v){if(!v){clearCardGesture();if(library)libraryScroll=$('cards').scrollLeft;}library=v;$('library').hidden=!v;$('libraryToggle').hidden=v;$('libraryToggle').setAttribute('aria-expanded',String(v));if(v)$('cards').scrollLeft=libraryScroll;}

function pushUndo(){state.history.push(clone(state.placements));if(state.history.length>30)state.history.shift();}
function put(id,target){if(!cardIds.includes(id)||!cardIds.includes(target))return;const from=Object.keys(state.placements).find(k=>state.placements[k]===id);if(from===target){render();return;}pushUndo();const old=state.placements[target];if(from){if(old)state.placements[from]=old;else delete state.placements[from];}state.placements[target]=id;save();render();}
function remove(target){if(!state.placements[target])return;pushUndo();delete state.placements[target];save();render();toast('圖卡已移回圖片庫');}
function undo(){if(!state.history.length)return;state.placements=state.history.pop();save();render();toast('已撤銷上一步');}
function openModal(title,body,foot){$('modalTitle').textContent=title;$('modalBody').replaceChildren(...body);$('modalFoot').replaceChildren(...foot);if(!$('modal').open)$('modal').showModal();}
function openScene(id){const s=scenes.find(x=>x.id===id);if(!s)return;modalScene=id;const frame=mk('div');function load(replay=false){const img=mk('img');img.alt='情境 '+id+' 動畫';img.src=scenePath(id)+(replay?'?replay='+Date.now():'');img.onerror=()=>{const fallback=mk('div','scene-fallback');fallback.append(mk('strong','','GIF 尚未放入：scene'+id+'.gif'));for(const d of s.dialogs)fallback.append(mk('p','',d[3]));frame.replaceChildren(fallback);};frame.replaceChildren(img);}load();openModal('情境 '+id,[frame],[makeButton('↻ 重新播放',()=>load(true)),makeButton('看完了，返回教室',()=> $('modal').close(),'primary')]);}
function openCard(id){modalScene=null;openModal('心理變化圖卡',[pic(id)],[makeButton('返回',()=> $('modal').close(),'primary')]);}
function help(){modalScene=null;const list=mk('ol','help-steps');for(const t of ['點擊人物或黃色驚嘆號，觀看情境動畫；關閉後對話保留在地圖上。','單指拖曳空白地圖、雙指縮放；電腦可用滑鼠滾輪。','點底部圖卡庫，手指可直接左右滑動圖片；長按圖卡約 0.3 秒，浮起後拖到黑框。電腦滑鼠可直接拖曳。','已放入的圖卡可拖移、交換、放大或移回圖卡庫；撤銷可以復原。','這是自由探索活動，沒有正誤提示。'])list.append(mk('li','',t));openModal('操作說明',[list],[makeButton('開始探索',()=>{state.tutorial=true;save({cloud:false});$('modal').close();},'primary')]);}
$('modalX').onclick=()=>$('modal').close();$('modal').addEventListener('close',()=>{if(modalScene){if(!state.seen.includes(modalScene)){state.seen.push(modalScene);save();render();}modalScene=null;}$('modalBody').replaceChildren();});
function confirmModal(title,text,fn){modalScene=null;openModal(title,[mk('p','',text)],[makeButton('取消',()=>$('modal').close()),makeButton('確認',()=>{$('modal').close();fn();},'primary')]);}
function measure(){const w=viewport.clientWidth,h=viewport.clientHeight;if(!w||!h)return;minZ=Math.min(w/W,h/H);}
function constrain(){const w=viewport.clientWidth,h=viewport.clientHeight;view.z=Math.max(minZ,Math.min(minZ*4,view.z));const mw=W*view.z,mh=H*view.z;view.x=mw<=w?(w-mw)/2:Math.min(0,Math.max(w-mw,view.x));view.y=mh<=h?(h-mh)/2:Math.min(0,Math.max(h-mh,view.y));map.style.transform=`translate(${view.x}px,${view.y}px) scale(${view.z})`;}
function fit(){measure();view={z:minZ,x:0,y:0};constrain();}
function zoomAt(x,y,z){const old=view.z;z=Math.max(minZ,Math.min(minZ*4,z));view.x=x-(x-view.x)*z/old;view.y=y-(y-view.y)*z/old;view.z=z;constrain();}
function local(x,y){const r=viewport.getBoundingClientRect();return {x:x-r.left,y:y-r.top};}
function updateGesture(){const a=[...points.values()];if(a.length>=2){const [p,q]=a;gesture={type:'pinch',dist:Math.hypot(p.x-q.x,p.y-q.y)||1,cx:(p.x+q.x)/2,cy:(p.y+q.y)/2,z:view.z,x:view.x,y:view.y};}else if(a.length===1){let p=a[0];gesture={type:'pan',x:p.x,y:p.y,vx:view.x,vy:view.y,moved:true,target:null};}else gesture=null;}
viewport.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse'||e.target.closest('.slot-actions')||drag)return;const p=local(e.clientX,e.clientY);points.set(e.pointerId,p);viewport.setPointerCapture(e.pointerId);if(points.size===1)gesture={type:'pan',x:p.x,y:p.y,vx:view.x,vy:view.y,moved:false,target:e.target.closest('[data-slot],[data-scene]'),pointer:e.pointerId};else updateGesture();});
viewport.addEventListener('pointermove',e=>{if(!points.has(e.pointerId)||!gesture)return;const p=local(e.clientX,e.clientY);points.set(e.pointerId,p);if(points.size>=2){if(gesture.type!=='pinch')updateGesture();const [a,b]=[...points.values()],g=gesture,cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;const z=Math.max(minZ,Math.min(minZ*4,g.z*Math.hypot(a.x-b.x,a.y-b.y)/g.dist));view={z,x:cx-(g.cx-g.x)*z/g.z,y:cy-(g.cy-g.y)*z/g.z};constrain();return;}const g=gesture,dx=p.x-g.x,dy=p.y-g.y;if(!g.moved&&Math.hypot(dx,dy)>7){g.moved=true;const target=g.target?.dataset.slot;if(target&&state.placements[target]){points.clear();gesture=null;try{viewport.releasePointerCapture(e.pointerId);}catch{}startDrag(e,state.placements[target],target);return;}}if(g.moved){view.x=g.vx+dx;view.y=g.vy+dy;constrain();}});
function endPointer(e,cancel=false){if(!points.has(e.pointerId))return;const g=gesture;points.delete(e.pointerId);if(!cancel&&!points.size&&g?.type==='pan'&&!g.moved){const el=g.target;if(el?.dataset.slot){const id=el.dataset.slot;if(state.placements[id])openCard(state.placements[id]);else {setLibrary(true);toast('請拖曳一張圖卡到配對框');}}else if(el?.dataset.scene)openScene(el.dataset.scene);}updateGesture();}
viewport.addEventListener('pointerup',e=>endPointer(e));viewport.addEventListener('pointercancel',e=>endPointer(e,true));viewport.addEventListener('lostpointercapture',e=>endPointer(e,true));viewport.addEventListener('keydown',e=>{if(!['Enter',' '].includes(e.key)||e.target.closest('.slot-actions'))return;const t=e.target.closest('[data-slot],[data-scene]');if(!t)return;e.preventDefault();if(t.dataset.scene)openScene(t.dataset.scene);else if(state.placements[t.dataset.slot])openCard(state.placements[t.dataset.slot]);else setLibrary(true);});
viewport.addEventListener('wheel',e=>{e.preventDefault();const p=local(e.clientX,e.clientY);zoomAt(p.x,p.y,view.z*Math.exp(-e.deltaY*.0015));},{passive:false});
function centerZoom(f){zoomAt(viewport.clientWidth/2,viewport.clientHeight/2,view.z*f);}
$('plus').onclick=()=>centerZoom(1.25);$('minus').onclick=()=>centerZoom(.8);$('fit').onclick=fit;$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else toast('此瀏覽器不支援全螢幕，仍可正常操作');}catch{toast('此瀏覽器無法進入全螢幕');}};document.addEventListener('fullscreenchange',()=>{$('full').textContent=document.fullscreenElement?'退出全螢幕':'全螢幕';});
new ResizeObserver(()=>{if(!active)return;const old=minZ;measure();if(view.z<=old*1.01)fit();else constrain();}).observe(viewport);
function clearTarget(){document.querySelectorAll('.slot.target').forEach(e=>e.classList.remove('target'));}
function targetAt(x,y){return document.elementFromPoint(x,y)?.closest('[data-slot]')||null;}
// 用 Pointer Events 自行處理圖片上的橫向滑動，以免瀏覽器在長按後取消拖曳。
function clearCardGesture(keepCapture=false){
 const g=cardGesture;if(!g)return null;cardGesture=null;clearTimeout(g.timer);
 g.picture.classList.remove('holding');
 if(!keepCapture)try{if(document.body.hasPointerCapture(g.pointer))document.body.releasePointerCapture(g.pointer);}catch{}
 return g;
}
function beginCardGesture(e,id,used){
 if(drag||cardGesture||!library||e.button!==0||!e.isPrimary)return;
 if(e.pointerType==='mouse'){if(!used)startDrag(e,id,null);return;}
 if(e.cancelable)e.preventDefault();
 const g={id,used,pointer:e.pointerId,picture:e.currentTarget,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,scroll:$('cards').scrollLeft,scrolling:used,timer:null};
 cardGesture=g;
 try{document.body.setPointerCapture(e.pointerId);}catch{}
 if(!used){
  g.picture.classList.add('holding');
  g.timer=setTimeout(()=>{
   if(cardGesture!==g||g.scrolling||!library||!active||drag)return;
   clearCardGesture(true);
   startDrag({pointerId:g.pointer,clientX:g.lastX,clientY:g.lastY,cancelable:false,preventDefault(){}},id,null,true);
  },CARD_HOLD_MS);
 }
}
function moveCardGesture(e){
 const g=cardGesture;if(!g||g.pointer!==e.pointerId)return;
 if(e.cancelable)e.preventDefault();g.lastX=e.clientX;g.lastY=e.clientY;
 const dx=e.clientX-g.x,dy=e.clientY-g.y;
 if(!g.scrolling&&Math.hypot(dx,dy)>=CARD_MOVE_TOLERANCE){
  g.scrolling=true;clearTimeout(g.timer);g.picture.classList.remove('holding');
 }
 if(g.scrolling)$('cards').scrollLeft=g.scroll-dx;
}
function endCardGesture(e){if(cardGesture?.pointer===e.pointerId)clearCardGesture();}
window.addEventListener('pointermove',moveCardGesture,{passive:false});
window.addEventListener('pointerup',endCardGesture);
window.addEventListener('pointercancel',endCardGesture);
window.addEventListener('pointerdown',e=>{if(cardGesture&&cardGesture.pointer!==e.pointerId)clearCardGesture();},true);
document.body.addEventListener('lostpointercapture',e=>{if(e.target===document.body)endCardGesture(e);});
$('cards').addEventListener('contextmenu',e=>e.preventDefault());
// 防止遊戲進行時觸發原生文字選取
document.addEventListener('selectstart', e => {
    if (active) e.preventDefault();
});

// 清除 Safari 意外產生的文字選取範圍
document.addEventListener('selectionchange', () => {
    if (!active) return;

    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) {
        selection.removeAllRanges();
    }
});

// 防止長按時觸發瀏覽器原生選單
document.addEventListener('contextmenu', e => {
    if (active) e.preventDefault();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearCardGesture();});
function startDrag(e,id,from,requireMovement=false){if(drag||!cardIds.includes(id))return;e.preventDefault();try{document.body.setPointerCapture(e.pointerId);}catch{}drag={id,from,pointer:e.pointerId,wasLibrary:library,requireMovement,originX:e.clientX,originY:e.clientY,moved:!requireMovement};setLibrary(false);render();$('ghost').replaceChildren(pic(id));$('ghost').hidden=false;moveDrag(e);}
function moveDrag(e){if(!drag||drag.pointer!==e.pointerId)return;if(e.cancelable)e.preventDefault();if(Math.hypot(e.clientX-drag.originX,e.clientY-drag.originY)>=CARD_MOVE_TOLERANCE)drag.moved=true;$('ghost').style.left=e.clientX+'px';$('ghost').style.top=e.clientY+'px';clearTarget();if(drag.moved)targetAt(e.clientX,e.clientY)?.classList.add('target');}
function finishDrag(e,cancel=false){if(!drag||drag.pointer!==e.pointerId)return;const d=drag;cancel=cancel||!d.moved;const target=cancel?null:targetAt(e.clientX,e.clientY);const toggle=!cancel&&document.elementFromPoint(e.clientX,e.clientY)?.closest('#libraryToggle');drag=null;try{document.body.releasePointerCapture(e.pointerId);}catch{}$('ghost').hidden=true;clearTarget();if(target)put(d.id,target.dataset.slot);else if(toggle&&d.from)remove(d.from);else{if(d.wasLibrary)setLibrary(true);render();}}
window.addEventListener('pointermove',moveDrag,{passive:false});window.addEventListener('pointerup',e=>finishDrag(e));window.addEventListener('pointercancel',e=>finishDrag(e,true));window.addEventListener('blur',()=>{clearCardGesture();if(drag){const d=drag;drag=null;$('ghost').hidden=true;clearTarget();if(d.wasLibrary)setLibrary(true);}points.clear();gesture=null;});
$('libraryToggle').onclick=()=>setLibrary(true);$('closeLibrary').onclick=()=>setLibrary(false);$('help').onclick=help;$('undo').onclick=undo;$('reset').onclick=()=>confirmModal('重新開始？','將清除本次探索、對話、配對、撤銷紀錄及地圖位置，保留班級座號。',()=>{state=fresh();state.tutorial=true;setLibrary(false);libraryScroll=0;fit();save();render();});
$('switch').onclick=()=>confirmModal('返回身分選擇？','目前進度會保留在本機，已連線時也會同步至教師端。',()=>{save();sessionVersion++;active=false;identity=null;writeLocal(idKey,null);$('toolbar').hidden=true;$('game').hidden=true;$('login').hidden=false;chosenSeat=null;renderSeats();});
$('next').onclick=()=>{state.page=2;save();location.href='activity2.html';};
function renderSeats(){const c=$('classSelect').value;$('seats').replaceChildren();for(const s of rosterData[c]||[]){let b=makeButton(String(s).padStart(2,'0'),()=>{chosenSeat=s;renderSeats();},chosenSeat===s?'active':'');b.setAttribute('aria-pressed',String(chosenSeat===s));$('seats').append(b);}$('enter').disabled=chosenSeat===null;}
function enter(c,s){sessionVersion++;identity={class:String(c),seat:String(s)};state=sanitize(readLocal(stateKey(c,s)));state.page=1;active=true;setLibrary(false);libraryScroll=0;writeLocal(idKey,identity);$('identity').textContent=`${c} 班 ${s} 號`;$('login').hidden=true;$('toolbar').hidden=false;$('game').hidden=false;requestAnimationFrame(fit);save();render();if(!state.tutorial)help();}
$('classSelect').onchange=()=>{chosenSeat=null;renderSeats();};$('enter').onclick=()=>enter($('classSelect').value,chosenSeat);
const bg=$('classroom');bg.onload=()=>{if(!preview&&Math.abs(bg.naturalWidth/bg.naturalHeight-W/H)>.025){$('previewNote').textContent='正式底圖比例與原圖不同，請保留原圖尺寸比例以維持互動位置。';$('previewNote').hidden=false;}};bg.onerror=()=>{if(preview){$('previewNote').textContent='找不到底圖，請放入 assets/classroom.png';return;}preview=true;$('previewNote').hidden=false;bg.src='assets/classroom-preview.png';if(active)render();};bg.src='assets/classroom.png';
// 圖卡及 GIF 預載；缺檔時以介面文字替代，避免阻斷測試。
const preloads=[];for(const id of cardIds)for(const url of [cardPath(id),scenePath(id)]){const img=new Image();img.src=url;preloads.push(img);}
(async()=>{const r=await roster();rosterData=r.data;for(const c of Object.keys(rosterData).sort((a,b)=>Number(a)-Number(b))){const o=mk('option','',c+' 班');o.value=c;$('classSelect').append(o);}$('rosterNote').textContent=r.demo?'未讀取有效 CSV，暫用示範名單。':'已載入班級座號名單。';renderSeats();const old=readLocal(idKey);if(old&&rosterData[old.class]?.includes(Number(old.seat))){$('classSelect').value=old.class;chosenSeat=Number(old.seat);renderSeats();enter(old.class,old.seat);}startNetwork();})();
window.addEventListener('pagehide',()=>{if(active)save({cloud:false});});
