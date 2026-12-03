const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(p,'utf8');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const pkgs=['qrcode-generator','jsqr'];
const notices=[read('LICENSE')];
for(const name of pkgs){
  const dir=path.join('node_modules',name),meta=JSON.parse(read(path.join(dir,'package.json')));
  const files=fs.readdirSync(dir).filter(n=>/^(licen[cs]e|notice|copying)(\.|$)/i.test(n));
  const fallback=name==='qrcode-generator'&&meta.version==='1.4.4'?'licenses/qrcode-generator-1.4.4.txt':null;
  if(!files.some(n=>/^(licen[cs]e|copying)/i.test(n))&&!fallback)throw new Error('License missing: '+name+' '+meta.version);
  notices.push(name+' '+meta.version+' ('+meta.license+')\n'+[...(fallback?[read(fallback)]:[]),...files.map(n=>read(path.join(dir,n)))].join('\n'));
}
const parts=['node_modules/qrcode-generator/qrcode.js','node_modules/jsqr/dist/jsQR.js','src/roi.js','src/probe.js'];
const scripts=parts.map(read).join('\n;\n');
if(/<\/script/i.test(scripts))throw new Error('Unexpected inline script delimiter');
const html=read('src/probe.html').replace('__LICENSES__',()=>escape(notices.join('\n\n'))).replace('__SCRIPTS__',()=>scripts);
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/qr-probe.html',html);
console.log(JSON.stringify({bundledBytes:Object.fromEntries(parts.map(p=>[p,fs.statSync(p).size])),htmlBytes:Buffer.byteLength(html)}));
