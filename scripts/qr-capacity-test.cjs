// Limited synthetic capacity characterization. No user-visible flashing.
const fs=require('node:fs'), assert=require('node:assert/strict');
module.exports=async function capacityTest(page){
  const results=await page.evaluate(()=>{
    const cases=[];
    const makePayload=(length,seed)=>{let x=seed;return Uint8Array.from({length},()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return x&255})};
    const same=(a,b)=>a.length===b.length&&b.every((v,i)=>v===a[i]);
    for(const [w,h] of [[1280,720],[1920,1080]])for(const length of [256,1000,2000]){
      const bytes=[makePayload(length,12345),makePayload(length,98765)];
      const tiles=bytes.map(b=>{const qr=qrcode(0,'M');qr.addData(Array.from(b,c=>String.fromCharCode(c)).join(''),'Byte');qr.make();const n=qr.getModuleCount(),scale=Math.floor(Math.min(w*.46,h*.85)/(n+8));if(scale<1)throw Error('insufficient pixels');const tile=document.createElement('canvas');tile.width=tile.height=(n+8)*scale;const ctx=tile.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,tile.width,tile.height);ctx.fillStyle='#000';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale);return {tile,version:(n-17)/4,scale}});
      const frame=document.createElement('canvas');frame.width=w;frame.height=h;const ctx=frame.getContext('2d',{willReadFrequently:true});
      for(const [name,shift,angle,blur] of [['aligned',0,0,0],['shift-left',-.05,0,0],['shift-right',.05,0,0],['tilt',0,5,0],['blur',0,0,.7]]){
        ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(w/2+Math.round(w*shift),h/2);ctx.rotate(angle*Math.PI/180);ctx.filter=blur?'blur('+blur+'px)':'none';
        tiles.forEach(({tile},i)=>ctx.drawImage(tile,Math.round((i-.5)*w/2-tile.width/2),Math.round(-tile.height/2)));ctx.restore();
        const t=performance.now(),found=scan(ctx,w,h),ms=performance.now()-t;
        const sides=found.map((r,i)=>r.bytes===null?'missing':same(r.bytes,bytes[i])?'ok':'wrong');
        cases.push({w,h,length,version:tiles[0].version,modulePx:tiles[0].scale,condition:name,sides,ms});
      }
    }
    return cases;
  });
  fs.writeFileSync('artifacts/qr-capacity.json',JSON.stringify(results,null,2));
  console.log('QR_CAPACITY_RESULT '+JSON.stringify(results));
  assert.equal(results.length,30);
  assert.ok(results.every(r=>!r.sides.includes('wrong')),'no incorrectly attributed or corrupted decoded data');
  for(const r of results.filter(r=>r.condition==='aligned'))assert.deepEqual(r.sides,['ok','ok'],JSON.stringify(r));
  // Shift/tilt/blur outcomes are observations, not guarantees of optical tolerance.
};
