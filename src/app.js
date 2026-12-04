/* global OQT, qrcode, jsQR, regions */
'use strict';
(() => {
const $=id=>document.getElementById(id), put=(id,s)=>{if($(id).textContent!==String(s))$(id).textContent=String(s)}, bytes=n=>n.toLocaleString('ja-JP')+' B';
const sourceKind=()=>document.querySelector('input[name=sourceKind]:checked').value;
$('source').onchange=()=>put('editSource',sourceKind()==='file'?'ファイル選択':'テキスト入力');
const mode=()=>document.querySelector('input[name=layout]:checked').value;
const encoder=new TextEncoder();
// Independent release gates; enable only after documented SC 2.3.1 assessments.
const STABLE_EVALUATED=false;
const STANDARD_EVALUATED=false;
const speedInterval=()=>STANDARD_EVALUATED&&$('speed').value==='67'?67:STABLE_EVALUATED&&$('speed').value==='200'?200:1000;
$('stableSpeed').disabled=!STABLE_EVALUATED;
$('standardSpeed').disabled=!STANDARD_EVALUATED;
if(STABLE_EVALUATED)put('stableSpeed','安定（目標5fps）');
if(STANDARD_EVALUATED)put('standardSpeed','標準（目標15fps）');
let lastInterval=1000;
let tx=null,schedule=null,running=false,timer=0,lastUpdate=-Infinity,currentPair=null,partial=false,preparing=false,prepareInFlight=false,txEpoch=0;
let rx=new OQT.Receiver(),stream=null,camEpoch=0,scanTimer=0,scanFrame=null,starting=false,activeSince=0,lastProgress=0,activeMs=0,foreignTransfer=false;
let stats=freshStats(),lastVideoTime=-1,videoFrameBase=0,videoFrames=0;
function freshStats(){return {left:0,right:0,unknown:0,lastLeft:0,lastRight:0,a:0,b:0,invalid:0,frames:0,ms:0,window:[]}}
function state(id,msg){put(id,msg)}
function error(id,msg){put(id,msg);$(id).classList.add('warning')}
function normal(id,msg){put(id,msg);$(id).classList.remove('warning')}
function stopTx(){running=false;clearTimeout(timer);timer=0;put('pause',tx?'送信再開':'送信開始');if(tx)state('sendState','一時停止');clearQR()}
function clearQR(){if(currentPair)lastUpdate=performance.now();currentPair=null;for(const id of ['leftQR','rightQR']){const c=$(id);c.style.width='';c.style.height='';c.width=c.height=1;const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height)}}
function resetTx(){txEpoch++;preparing=false;stopTx();tx=null;schedule=null;partial=false;document.querySelector('input[value=auto]').checked=true;syncMode();$('sendMap').replaceChildren();$('txProgress').value=0;put('txLabel','—');put('sourceInfo','未選択（最大100 MB）');$('sourceInfo').title=$('sourceInfo').textContent;put('sendState','待機中');put('pause','送信開始');$('pause').disabled=true;updateSelection()}
function syncMode(){if(schedule)schedule.setMode(mode());put('modeHint',mode()==='auto'?'周回ごとに左右を交換します。':'固定時は片側だけでは不足が残る場合があります。')}
$('mode').onchange=syncMode;
function boxes(){return [...$('sendMap').querySelectorAll('input')]}
function selected(){return new Set(boxes().filter(c=>c.checked).map(c=>Number(c.value)))}
function updateSelection(){const s=selected();let n=0;if(tx)OQT.zones(tx.total).forEach(([a,b],i)=>{if(s.has(i))n+=Math.min(tx.data.length,b*OQT.BLOCK)-a*OQT.BLOCK});put('capacity','選択 '+bytes(n));$('resend').disabled=!tx||!s.size;$('all').disabled=$('none').disabled=$('loop').disabled=!tx}
function makeMap(){const map=$('sendMap');map.replaceChildren();OQT.zones(tx.total).forEach((_,i)=>{const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.value=String(i);c.setAttribute('aria-label','区画 '+(i+1));l.append(c,String(i+1).padStart(2,'0'));map.append(l);c.onchange=updateSelection});updateSelection()}
$('all').onclick=()=>{boxes().forEach(c=>c.checked=true);updateSelection()};$('none').onclick=()=>{boxes().forEach(c=>c.checked=false);updateSelection()};
$('editSource').onclick=()=>{if(prepareInFlight)return;const file=sourceKind()==='file';$('fileField').hidden=!file;$('textField').hidden=file;$('file').value='';put('fileName','選択されていません。');$('textInput').value='';$('inputError').hidden=true;$('inputDialog').showModal()};
$('inputCancel').onclick=()=>$('inputDialog').close();
$('file').onchange=()=>{const f=$('file').files[0];put('fileName',f?'選択ファイル：'+f.name:'選択されていません。');$('inputError').hidden=!(f&&f.size>OQT.MAX);put('inputError','最大100 MB（100,000,000バイト）を超えています。');$('inputApply').disabled=!!(f&&f.size>OQT.MAX)};
$('inputDialog').addEventListener('close',()=>{$('file').value='';put('fileName','選択されていません。');$('textInput').value='';$('inputApply').disabled=false});
function utf8Length(s){let n=0;for(const c of s){const p=c.codePointAt(0);n+=p<128?1:p<2048?2:p<65536?3:4;if(n>OQT.MAX)break}return n}
$('inputApply').onclick=async()=>{
 if(prepareInFlight)return;
 const kind=sourceKind()==='file'?0:1,file=$('file').files[0],text=$('textInput').value;
 try{if(kind===0&&!file)throw Error('ファイルを選択してください');OQT.validateSize(kind===0?file.size:utf8Length(text));if(tx&&!confirm('現在の送信データを破棄しますか？'))return;
 resetTx();const epoch=++txEpoch;preparing=true;prepareInFlight=true;$('inputDialog').close();state('sendState','準備中');
 const data=kind===0?new Uint8Array(await file.arrayBuffer()):encoder.encode(text);
 const candidate=await OQT.sender(data,kind,kind===0?file.name:'');
 if(epoch!==txEpoch)return;tx=candidate;schedule=new OQT.Schedule(tx.total);syncMode();preparing=false;makeMap();put('sourceInfo',(kind===0?tx.name:'UTF-8テキスト')+' · '+bytes(data.length));$('sourceInfo').title=$('sourceInfo').textContent;state('sendState','準備完了');$('pause').disabled=false;put('pause','送信開始')
 }catch(e){preparing=false;if($('inputDialog').open){$('inputError').hidden=false;put('inputError',e.message)}else error('sendState','準備できません。容量・ブラウザの設定を確認してください。')}finally{prepareInFlight=false}
};
$('reset').onclick=()=>{if((tx||preparing)&&!confirm('送信データを破棄しますか？'))return;resetTx()};
qrcode.stringToBytes=s=>Array.from(s,c=>c.charCodeAt(0)&255);
function matrix(frame){const qr=qrcode(26,'M');qr.addData(Array.from(frame,b=>String.fromCharCode(b)).join(''),'Byte');qr.make();return qr}
function paint(canvas,qr){
 const n=qr.getModuleCount(),w=canvas.getBoundingClientRect().width,dpr=devicePixelRatio||1,scale=Math.max(1,Math.floor(w*dpr/(n+8))),size=(n+8)*scale;
 canvas.width=canvas.height=size;const c=canvas.getContext('2d');c.fillStyle='white';c.fillRect(0,0,size,size);c.fillStyle='black';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))c.fillRect((x+4)*scale,(y+4)*scale,scale,scale);
 // Integer device pixels, with CSS dimensions capped by available layout.
 canvas.style.height=(size/dpr)+'px';canvas.style.width=(size/dpr)+'px';
}
function drawCurrent(){if(!currentPair)return;for(const id of ['leftQR','rightQR']){$(id).style.width='';$(id).style.height=''}paint($('leftQR'),currentPair[0]);paint($('rightQR'),currentPair[1])}
function step(){
 if(!running||!tx)return;
 try{const p=schedule.next(),t=performance.now();currentPair=[matrix(tx.make(p.left.index,p.left.series)),matrix(tx.make(p.right.index,p.right.series))];drawCurrent();lastUpdate=performance.now();put('leftSeries',p.left.series?'B':'A');put('rightSeries',p.right.series?'B':'A');
 const pct=schedule.round!==p.round?100:Math.floor(100*schedule.cursor/schedule.indices.length);$('txProgress').value=pct;put('txLabel','周回 '+(p.round+1)+' · '+pct+'%');lastInterval=speedInterval();put('txDiag','生成・描画 '+(performance.now()-t).toFixed(1)+' ms / 有効ブロック '+OQT.BLOCK+' B / 更新待機 '+lastInterval+' ms');
 timer=setTimeout(step,lastInterval)
 }catch{stopTx();error('sendState','QR生成に失敗しました。再開またはリセットしてください。')}
}
// Never shorten the previous interval on resume, resend or speed changes.
function scheduleStep(){clearTimeout(timer);timer=setTimeout(step,Math.max(0,Math.max(lastInterval,speedInterval())-(performance.now()-lastUpdate)))}
function startTx(){if(!tx||running)return;running=true;state('sendState',partial?'部分再送中':'送信中');put('pause','一時停止');scheduleStep()}
$('speed').onchange=()=>{if(running)scheduleStep()};
$('pause').onclick=()=>running?stopTx():startTx();
function changeTarget(s){if(!tx)return;clearTimeout(timer);running=false;schedule.select(s);partial=s!==null;startTx()}
$('resend').onclick=()=>{const s=selected();if(s.size)changeTarget(s)};$('loop').onclick=()=>changeTarget(null);
$('qrSize').onchange=()=>{$('qrPair').dataset.size=$('qrSize').value;drawCurrent()};
window.addEventListener('resize',drawCurrent);
let origin=null;
async function full(e){if(!$('overlay').hidden){await closeFull();return}origin=e.currentTarget;$('overlay').hidden=false;$('pairFull').append($('qrPair'));$('modeFull').append($('mode'));$('hintFull').append($('modeHint'));$('pauseFull').append($('pause'));$('send').inert=true;document.querySelector('header').inert=true;try{await $('overlay').requestFullscreen()}catch{}drawCurrent();$('exit').focus()}
async function closeFull(){if($('overlay').hidden)return;$('overlay').hidden=true;$('pairHome').append($('qrPair'));$('modeHome').append($('mode'));$('hintHome').append($('modeHint'));$('sendActions').prepend($('pause'));$('send').inert=false;document.querySelector('header').inert=false;if(document.fullscreenElement)try{await document.exitFullscreen()}catch{}drawCurrent();origin?.focus()}
$('full').onclick=full;$('qrPair').onclick=full;$('exit').onclick=closeFull;document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&!$('overlay').hidden)void closeFull()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('overlay').hidden){e.preventDefault();void closeFull()}});
function updateRx(){
 const m=rx.meta,done=rx.state==='verified';$('save').disabled=!done;$('save').textContent=m?.kind===1?'テキストコピー':'保存';
 if(!m){$('receiveMap').replaceChildren();put('received','0 B');$('rxProgress').value=0;put('missing','メタデータ待ち');return}
 put('received',bytes(rx.bytes)+' / '+bytes(m.size));$('rxProgress').value=100*rx.received/m.total;
 const map=$('receiveMap');if(map.children.length!==rx.remaining.length){map.replaceChildren();rx.remaining.forEach(()=>{const c=document.createElement('span');map.append(c)})}
 const missing=[];rx.remaining.forEach((n,i)=>{const c=map.children[i],no=String(i+1).padStart(2,'0'),label=no+' '+(n?'不足':'完了');c.className='cell '+(n?'missing':'complete');if(c.textContent!==label)c.textContent=label;if(n)missing.push(no)});
 put('missing',missing.length?'不足区画：'+missing.join('、'):'不足区画なし');
}
function resetRx(){stopCamera();rx=new OQT.Receiver();stats=freshStats();activeMs=0;videoFrames=0;lastProgress=0;foreignTransfer=false;updateRx();updateDiag();state('receiveState','待機中');normal('rxNotice','カメラを開始してください。')}
$('rxReset').onclick=()=>{if(rx.meta&&!confirm('受信済みデータを破棄しますか？'))return;resetRx()};
async function listCameras(){try{const list=await navigator.mediaDevices.enumerateDevices(),old=$('camera').value;const sel=$('camera');sel.replaceChildren(new Option('既定のカメラ',''));list.filter(d=>d.kind==='videoinput'&&d.deviceId).forEach((d,i)=>sel.add(new Option(d.label||'カメラ '+(i+1),d.deviceId)));if([...sel.options].some(o=>o.value===old))sel.value=old}catch{}}
function stopCamera(msg='停止'){
 camEpoch++;clearTimeout(scanTimer);scanTimer=0;if(scanFrame!==null){$('video').cancelVideoFrameCallback?.(scanFrame);scanFrame=null}starting=false;
 if(activeSince){videoFrames+=Math.max(0,($('video').getVideoPlaybackQuality?.().totalVideoFrames??videoFrameBase)-videoFrameBase);activeMs+=performance.now()-activeSince;activeSince=0}
 if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;$('video').srcObject=null;$('cameraStart').disabled=false;$('cameraStop').disabled=true;$('camera').disabled=false;state('cameraState',msg);normal('bias','カメラ停止中');
}
async function startCamera(){
 if(starting||stream||['verified','verifying','failed'].includes(rx.state))return;
 stopCamera();const epoch=camEpoch;starting=true;$('cameraStart').disabled=true;$('cameraStop').disabled=false;$('camera').disabled=true;state('cameraState','起動中');normal('bias','カメラ起動中');
 try{if(!navigator.mediaDevices?.getUserMedia)throw Error('API');const chosen=$('camera').value;
 const candidate=await navigator.mediaDevices.getUserMedia({audio:false,video:{width:{ideal:1280,max:1920},height:{ideal:720,max:1080},...(chosen?{deviceId:{exact:chosen}}:{})}});
 if(epoch!==camEpoch){candidate.getTracks().forEach(t=>t.stop());return}stream=candidate;
 for(const t of stream.getTracks())t.addEventListener('ended',()=>{if(epoch===camEpoch){stopCamera('切断');error('rxNotice','カメラが切断されました。受信データは保持しています。再接続して開始してください。')}});
 $('video').srcObject=stream;await $('video').play();if(epoch!==camEpoch)return;starting=false;activeSince=performance.now();lastProgress=activeSince;stats.window=[];lastVideoTime=-1;videoFrameBase=$('video').getVideoPlaybackQuality?.().totalVideoFrames??0;state('cameraState','稼働中');normal('bias','認識待ち。QR全体を映してください。');state('receiveState','受信中');normal('rxNotice','メタデータまたはデータを受信しています。');void listCameras();scan(epoch)
 }catch{if(epoch!==camEpoch)return;stopCamera('起動失敗');error('rxNotice','カメラを起動できません。接続・権限・管理ポリシーを確認してください。')}
}
$('cameraStart').onclick=startCamera;$('cameraStop').onclick=()=>{stopCamera();state('receiveState','停止（データ保持）')};
const capture=document.createElement('canvas'),cx=capture.getContext('2d',{willReadFrequently:true});
function note(pos,f,now){if(pos==='left'){stats.left++;stats.lastLeft=now}else if(pos==='right'){stats.right++;stats.lastRight=now}else stats.unknown++;if(f.series)stats.b++;else stats.a++;stats.window.push([now,pos]);if(stats.window.length>200)stats.window.shift()}
function scan(epoch){
 if(epoch!==camEpoch||!stream)return;const v=$('video'),now=performance.now();
 try{if(v.videoWidth&&v.videoHeight&&v.currentTime!==lastVideoTime){
 lastVideoTime=v.currentTime;const w=Math.min(v.videoWidth,1920),h=Math.min(v.videoHeight,1080);if(capture.width!==w||capture.height!==h){capture.width=w;capture.height=h}cx.drawImage(v,0,0,capture.width,capture.height);const t=performance.now();
 const frames=[];
 for(const region of regions(capture.width,capture.height)){const image=cx.getImageData(region.x,region.y,region.width,region.height),found=jsQR(image.data,region.width,region.height,{inversionAttempts:'dontInvert'});if(!found)continue;
 // Fixed ROI establishes physical position only if all reported corners lie inside its bounds.
 const corners=Object.entries(found.location||{}).filter(([k])=>k.endsWith('Corner')).map(([,p])=>p);
 const pos=corners.length===4&&corners.every(p=>p.x>=0&&p.x<region.width&&p.y>=0&&p.y<region.height)?region.position:'unknown';
 try{const b=Uint8Array.from(found.binaryData);frames.push({b,pos,f:OQT.parse(b)})}catch{stats.invalid++}
 }
 stats.frames++;stats.ms=performance.now()-t;frames.sort((a,b)=>a.f.type-b.f.type);
 for(const {b,pos,f} of frames){try{if(rx.id&&f.type===0&&f.id.some((v,i)=>v!==rx.id[i])){OQT.metadata(f.payload);foreignTransfer=true;stats.invalid++;continue}const result=rx.ingest(b);if(foreignTransfer){foreignTransfer=false;normal('rxNotice','メタデータまたはデータを受信しています。')}note(pos,result.f,now);if(result.status==='data'||result.status==='ready'){lastProgress=now}if(result.status==='ready'){void finish(rx);break}}catch{stats.invalid++}}
 updateRx();updateDiag();if(rx.meta&&rx.state==='receiving'){if(foreignTransfer)error('rxNotice','別の転送データを検出しました。現在の受信を継続する場合は元のデータを再送してください。新しいデータを受信する場合は受信をリセットしてください。');else if(now-lastProgress>15000)normal('rxNotice','進捗が停止しています。不足区画を送信側で選択し再送してください。')}
 }}catch{stopCamera('読取失敗');error('rxNotice','読み取りに失敗しました。再接続してください。')}
 if(epoch===camEpoch&&stream){if(typeof v.requestVideoFrameCallback==='function'){scanFrame=v.requestVideoFrameCallback(()=>{scanFrame=null;scan(epoch)})}else{scanTimer=setTimeout(()=>scan(epoch),16)}}
}
async function finish(session){stopCamera('完了');$('cameraStart').disabled=true;state('receiveState','照合中');normal('rxNotice','SHA-256を照合しています。');const ok=await session.verify();if(rx!==session)return;updateRx();state('receiveState',ok?'照合成功':'照合失敗');if(ok)normal('rxNotice','SHA-256照合成功。明示操作で保存・コピーできます。');else error('rxNotice','完全性照合失敗。保存できません。リセットして再受信してください。')}
function updateDiag(){
 const now=performance.now(),sec=(activeMs+(activeSince?now-activeSince:0))/1000,stamp=t=>t?Math.max(0,Math.floor((now-t)/1000))+'秒前':'—';
 put('leftCount',stats.left+' / '+stamp(stats.lastLeft));put('rightCount',stats.right+' / '+stamp(stats.lastRight));put('unknownCount',stats.unknown);put('seriesCount',stats.a+' / '+stats.b);put('rate',sec?(rx.bytes/sec).toFixed(0)+' B/s':'—');put('duplicateRate',rx.accepted+rx.duplicates?(100*rx.duplicates/(rx.accepted+rx.duplicates)).toFixed(1)+'%':'—');put('cameraDiag',capture.width+'×'+capture.height+' / 映像 '+(sec?(videoFrames+(activeSince?Math.max(0,($('video').getVideoPlaybackQuality?.().totalVideoFrames??videoFrameBase)-videoFrameBase):0))/sec:0).toFixed(1)+' fps / 認識 '+(sec?stats.frames/sec:0).toFixed(1)+' fps');put('decodeDiag',stats.ms.toFixed(1)+' ms');put('rejected',stats.invalid);
 if(!stream)return;stats.window=stats.window.filter(([t])=>now-t<8000);
 const l=stats.window.filter(x=>x[1]==='left').length,r=stats.window.filter(x=>x[1]==='right').length,u=stats.window.filter(x=>x[1]==='unknown').length;
 if(now-activeSince<3000)return;
 if(!l&&!r)normal('bias',u?'位置不明。QR全体を映してください。':'両側未認識。ピント・反射・距離を調整してください。');
 else if(now-activeSince>8000&&l+r>=8&&Math.min(l,r)/(l+r)<.15)error('bias',(l>r?'左':'右')+'側に認識が偏っています。送信側を自動反転にし、カメラを調整してください。');
 else normal('bias',l&&r?'両側認識。中央ガイドに合わせてください。':'片側認識を観測中。カメラを調整してください。');
}
async function copy(text){try{await navigator.clipboard.writeText(text)}catch{const d=document.createElement('dialog'),p=document.createElement('p'),a=document.createElement('textarea'),b=document.createElement('button');p.textContent='自動コピーできません。内容を選択して Ctrl+C でコピーしてください。';a.value=text;a.setAttribute('aria-label','コピーする内容');a.readOnly=true;a.rows=5;b.textContent='閉じる';b.onclick=()=>d.close();d.append(p,a,b);document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal();a.focus();a.select()}}
$('copyDiag').onclick=()=>{updateDiag();void copy(['leftCount','rightCount','unknownCount','seriesCount','rate','duplicateRate','cameraDiag','decodeDiag','rejected'].map(id=>id+': '+$(id).textContent).join('\n'))};
let urls=new Set();
$('save').onclick=()=>{try{const output=rx.output();if(typeof output==='string'){void copy(output);return}if(urls.size){error('rxNotice','保存処理中です。しばらくして再度操作してください。');return}const url=URL.createObjectURL(new Blob([output],{type:'application/octet-stream'})),a=document.createElement('a');urls.add(url);a.href=url;a.download=OQT.safeName(rx.meta.name);a.click();setTimeout(()=>{URL.revokeObjectURL(url);urls.delete(url)},30000)}catch{error('rxNotice','保存できません。ブラウザの設定を確認してください。')}};
function tab(send){
 if(send===$('receive').hidden)return;
 if(send){if(rx.meta&&!confirm('受信済みデータを破棄して送信画面に切り替えますか？'))return;resetRx()}
 else{if((tx||preparing)&&!confirm('送信データを破棄して受信画面に切り替えますか？'))return;resetTx()}
 $('send').hidden=!send;$('receive').hidden=send;$('sendTab').setAttribute('aria-pressed',String(send));$('receiveTab').setAttribute('aria-pressed',String(!send));if(!send)void listCameras()
}
$('sendTab').onclick=()=>tab(true);$('receiveTab').onclick=()=>tab(false);$('guide').onclick=()=>$('guideDialog').showModal();
window.addEventListener('pagehide',()=>{stopTx();stopCamera();for(const u of urls)URL.revokeObjectURL(u);urls.clear()});
navigator.mediaDevices?.addEventListener('devicechange',()=>{void listCameras()});
resetTx();updateRx();
})();
