const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.BROWSER_BIN,headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  fs.mkdirSync('artifacts',{recursive:true});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:1366,height:768}});
    const requests=[],errors=[];page.on('request',r=>{if(/^https?:/i.test(r.url()))requests.push(r.url())});page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve('dist/qr-probe.html')).href);
    await page.click('#run');await page.waitForFunction(()=>window.probeResult!==undefined);
    const result=await page.evaluate(()=>window.probeResult);fs.writeFileSync('artifacts/qr-result.json',JSON.stringify(result,null,2));console.log('QR_RESULT',JSON.stringify(result));assert.equal(result.ok,true);assert.equal(result.cases,40);
    await page.click('#start');await page.waitForFunction(()=>window.cameraResult!==undefined);const camera=await page.evaluate(()=>window.cameraResult);console.log('CAMERA_RESULT',JSON.stringify(camera));assert.equal(camera.ok,true);assert.ok(camera.width>0);
    await page.click('#stop');assert.equal(await page.locator('#camera').evaluate(v=>v.srcObject),null);
    await page.evaluate(()=>{Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:()=>Promise.reject(new DOMException('Test denial','NotAllowedError'))})});
    await page.click('#start');await page.waitForFunction(()=>window.cameraResult!==undefined);assert.equal(await page.evaluate(()=>window.cameraResult.ok),false);assert.match(await page.locator('#status').innerText(),/権限/);
    assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
    await page.close();
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
