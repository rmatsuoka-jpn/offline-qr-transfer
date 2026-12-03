const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
  const fake=path.resolve('artifacts/qr-camera.y4m');fs.mkdirSync('artifacts',{recursive:true});
  const qrcode=require('qrcode-generator');qrcode.stringToBytes=s=>Array.from(s,c=>c.charCodeAt(0)&255);
  const w=960,h=480,luma=Buffer.alloc(w*h,235);for(let side=0;side<2;side++){const qr=qrcode(0,'M');qr.addData(Array.from({length:256},(_,i)=>String.fromCharCode((i+side*91)&255)).join(''),'Byte');qr.make();const n=qr.getModuleCount(),s=Math.floor(440/(n+8)),size=(n+8)*s,x=side*480+Math.floor((480-size)/2)+4*s,y=Math.floor((480-size)/2)+4*s;for(let a=0;a<n;a++)for(let c=0;c<n;c++)if(qr.isDark(a,c))for(let dy=0;dy<s;dy++)luma.fill(16,(y+a*s+dy)*w+x+c*s,(y+a*s+dy)*w+x+(c+1)*s);}
  const frame=Buffer.concat([Buffer.from('FRAME\n'),luma,Buffer.alloc(w*h/2,128)]);
  fs.writeFileSync(fake,Buffer.concat([Buffer.from('YUV4MPEG2 W960 H480 F10:1 Ip A1:1 C420jpeg\n'),...Array(10).fill(frame)]));
  assert.ok(process.env.BROWSER_BIN,'Set BROWSER_BIN');
  const browser=await chromium.launch({executablePath:process.env.BROWSER_BIN,headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-video-capture='+fake]});
  fs.mkdirSync('artifacts',{recursive:true});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:1366,height:768}});
    const requests=[],errors=[];page.on('request',r=>{if(/^https?:/i.test(r.url()))requests.push(r.url())});page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve('dist/qr-probe.html')).href);
    await page.click('#run');await page.waitForFunction(()=>window.probeResult!==undefined);
    const result=await page.evaluate(()=>window.probeResult);fs.writeFileSync('artifacts/qr-result.json',JSON.stringify(result,null,2));console.log('QR_RESULT',JSON.stringify(result));assert.equal(result.ok,true);assert.equal(result.cases,40);
    await page.click('#start');await page.waitForFunction(()=>window.cameraResult!==undefined);const camera=await page.evaluate(()=>window.cameraResult);console.log('CAMERA_RESULT',JSON.stringify(camera));assert.equal(camera.ok,true);assert.ok(camera.width>0);
    const seen=await page.evaluate(()=>window.scanCameraFrame());for(let i=0;i<2;i++)assert.deepEqual(seen[i].bytes,Array.from({length:256},(_,k)=>(k+i*91)&255));console.log('CAMERA_QR_PAIR_PASS',camera.width,camera.height);
    await page.click('#stop');assert.equal(await page.locator('#camera').evaluate(v=>v.srcObject),null);
    await page.evaluate(()=>{Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:()=>Promise.reject(new DOMException('Test denial','NotAllowedError'))})});
    await page.click('#start');await page.waitForFunction(()=>window.cameraResult!==undefined);assert.equal(await page.evaluate(()=>window.cameraResult.ok),false);assert.match(await page.locator('#status').innerText(),/権限/);
    assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
    await page.close();
    const ui=await browser.newPage({offline:true,viewport:{width:1366,height:768}});const uiErrors=[],uiRequests=[];ui.on('pageerror',e=>uiErrors.push(e.message));ui.on('request',r=>{if(/^https?:/i.test(r.url()))uiRequests.push(r.url())});
    await ui.goto(pathToFileURL(path.resolve('docs/design-system.html')).href);
    const radio=v=>ui.locator('input[name=layout][value='+v+']');
    assert.equal(await radio('auto').isChecked(),true);
    await ui.locator('#all').click();assert.equal(await ui.locator('#capacity').innerText(),'選択 100 MB');await ui.locator('#none').click();assert.equal(await ui.locator('#resend').isDisabled(),true);
    await radio('normal').check();await ui.locator('#send details summary').click();await ui.locator('#nextRound').click();assert.equal(await ui.locator('#leftSeries').innerText(),'A');await radio('reverse').check();await ui.locator('#nextRound').click();assert.equal(await ui.locator('#leftSeries').innerText(),'B');await radio('auto').check();await ui.locator('#nextRound').click();assert.equal(await ui.locator('#leftSeries').innerText(),'B');await ui.locator('#nextRound').click();assert.equal(await ui.locator('#leftSeries').innerText(),'A');await ui.locator('#send details summary').click();
    await ui.locator('#pause').click();await ui.locator('#full').click();await ui.locator('#overlay').waitFor({state:'visible'});await radio('reverse').check();await ui.screenshot({path:'artifacts/fullscreen.png'});await ui.locator('#exit').click();await ui.locator('#overlay').waitFor({state:'hidden'});assert.equal(await radio('reverse').isChecked(),true);assert.equal(await ui.locator('#pause').innerText(),'一時停止');
    for(const [width,height] of [[1366,768],[1920,1080],[1280,640],[911,512]]){
      await ui.setViewportSize({width,height});await ui.locator('#sendTab').click();const a=await ui.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.querySelector('#send').getBoundingClientRect().bottom,viewport:innerHeight}));assert.ok(a.width<=width,'horizontal overflow send '+width);console.log('UI_LAYOUT_SEND',width,height,JSON.stringify(a));await ui.screenshot({path:'artifacts/send-'+width+'.png',fullPage:true});
      await ui.locator('#receiveTab').click();const z=await ui.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.querySelector('#receive').getBoundingClientRect().bottom,viewport:innerHeight}));assert.ok(z.width<=width,'horizontal overflow receive '+width);console.log('UI_LAYOUT_RECEIVE',width,height,JSON.stringify(z));await ui.screenshot({path:'artifacts/receive-'+width+'.png',fullPage:true});
    }
    await ui.locator('#scenario').selectOption('left');assert.match(await ui.locator('#bias').innerText(),/自動反転/);await ui.locator('#scenario').selectOption('right');assert.match(await ui.locator('#bias').innerText(),/右側/);await ui.locator('#scenario').selectOption('unknown');assert.match(await ui.locator('#bias').innerText(),/位置不明/);await ui.locator('#scenario').selectOption('none');assert.match(await ui.locator('#bias').innerText(),/両側未認識/);await ui.locator('#scenario').selectOption('complete');assert.equal(await ui.locator('#save').isEnabled(),true);await ui.locator('#scenario').selectOption('badHash');assert.equal(await ui.locator('#save').isDisabled(),true);
    await ui.locator('#guide').click();assert.equal(await ui.locator('#dialog').isVisible(),true);await ui.keyboard.press('Escape');assert.equal(await ui.locator('#dialog').isVisible(),false);
    assert.deepEqual(uiErrors,[]);assert.deepEqual(uiRequests,[]);console.log('UI_MOCK_PASS');
    await ui.close();
  }finally{await browser.close();fs.rmSync(fake,{force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
