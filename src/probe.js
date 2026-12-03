/* global qrcode, jsQR, regions */
'use strict';
const canvas=document.querySelector('#pair'),ctx=canvas.getContext('2d',{willReadFrequently:true}),video=document.querySelector('#camera'),status=document.querySelector('#status');
const eq=(a,b)=>a&&a.length===b.length&&b.every((v,i)=>v===a[i]);
function payload(seed){return Uint8Array.from({length:256},(_,i)=>(i+seed)&255)}
// Explicit one-code-unit per byte conversion; no Unicode transcoding.
qrcode.stringToBytes=s=>Array.from(s,c=>c.charCodeAt(0)&255);
function draw(bytes,side){
  const qr=qrcode(0,'M');qr.addData(Array.from(bytes,b=>String.fromCharCode(b)).join(''),'Byte');qr.make();
  const n=qr.getModuleCount(),scale=Math.floor(440/(n+8)),size=(n+8)*scale,x=side*480+Math.floor((480-size)/2)+4*scale,y=Math.floor((480-size)/2)+4*scale;
  ctx.fillStyle='#000';for(let row=0;row<n;row++)for(let col=0;col<n;col++)if(qr.isDark(row,col))ctx.fillRect(x+col*scale,y+row*scale,scale,scale);
}
function scan(imageCtx,width,height){
  return regions(width,height).map(r=>{const data=imageCtx.getImageData(r.x,r.y,r.width,r.height);const found=jsQR(data.data,r.width,r.height,{inversionAttempts:'dontInvert'});return {position:r.position,bytes:found?found.binaryData:null};});
}
function run(){
  const results=[];
  for(let i=0;i<8;i++){
    const a=payload(i),b=payload(i+91);
    for(const [mode,left,right] of [['both',a,b],['left',a,null],['right',null,b],['swapped',b,a],['blank',null,null]]){
      let t=performance.now();ctx.fillStyle='#fff';ctx.fillRect(0,0,960,480);if(left)draw(left,0);if(right)draw(right,1);const encodeMs=performance.now()-t;
      t=performance.now();const actual=scan(ctx,960,480);const decodeMs=performance.now()-t;
      const ok=(left?eq(actual[0].bytes,left):actual[0].bytes===null)&&(right?eq(actual[1].bytes,right):actual[1].bytes===null);
      results.push({frame:i,mode,ok,encodeMs,decodeMs});
    }
  }
  const both=results.filter(r=>r.mode==='both'||r.mode==='swapped');
  const average=(rows,key)=>rows.reduce((s,r)=>s+r[key],0)/rows.length;
  const result={ok:results.every(r=>r.ok),cases:results.length,meanPairEncodeMs:average(both,'encodeMs'),meanPairDecodeMs:average(both,'decodeMs'),warmMeanPairDecodeMs:average(both.slice(1),'decodeMs'),maxPairDecodeMs:Math.max(...both.map(r=>r.decodeMs)),results};
  document.querySelector('#result').textContent=JSON.stringify(result,null,2);status.textContent=result.ok?'生成画像試験成功':'生成画像試験失敗';return result;
}
let stream=null,epoch=0;
function stop(){epoch++;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;status.textContent='カメラ停止';}
async function start(){
  stop();const current=epoch;
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('Camera API unavailable');
    const candidate=await navigator.mediaDevices.getUserMedia({video:true,audio:false});
    if(current!==epoch){candidate.getTracks().forEach(t=>t.stop());return;}
    stream=candidate;video.srcObject=stream;await video.play();if(current!==epoch)return;
    status.textContent='カメラ起動';window.cameraResult={ok:true,width:video.videoWidth,height:video.videoHeight};
  }catch(e){if(current!==epoch)return;stop();status.textContent='カメラを起動できません。権限・接続・管理ポリシーを確認してください。';window.cameraResult={ok:false,error:String(e)};}
}
document.querySelector('#run').addEventListener('click',()=>{try{window.probeResult=run()}catch(e){window.probeResult={ok:false,error:String(e)};status.textContent='試験失敗';}});
document.querySelector('#start').addEventListener('click',()=>{window.cameraResult=undefined;void start()});
document.querySelector('#stop').addEventListener('click',stop);window.addEventListener('pagehide',stop);

// Capture one real video frame from the explicit camera session, for SET 1 only.
window.scanCameraFrame=()=>{if(!stream||!video.videoWidth)throw new Error('camera unavailable');const c=document.createElement('canvas');c.width=video.videoWidth;c.height=video.videoHeight;const cctx=c.getContext('2d',{willReadFrequently:true});cctx.drawImage(video,0,0);return scan(cctx,c.width,c.height).map(r=>({position:r.position,bytes:r.bytes?Array.from(r.bytes):null}));};
