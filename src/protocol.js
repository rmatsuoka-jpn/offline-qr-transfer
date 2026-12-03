/* Independent OQT v1 wire format. */
'use strict';
const OQT = (() => {
  const MAX=100000000, BLOCK=960, MAX_COUNT=Math.ceil(MAX/BLOCK), enc=new TextEncoder(), dec=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
  const count=size=>Math.max(1,Math.ceil(size/BLOCK));
  const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
  const ensure=(ok,msg)=>{if(!ok)throw new Error(msg)};
  const view=a=>new DataView(a.buffer,a.byteOffset,a.byteLength);
  const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);return i>>>0});
  function crc(a){let c=0xffffffff;for(const b of a)c=(c>>>8)^crcTable[(c^b)&255];return (c^0xffffffff)>>>0}
  const digest=async a=>new Uint8Array(await crypto.subtle.digest('SHA-256',a));
  function validateSize(size){ensure(Number.isSafeInteger(size)&&size>=0&&size<=MAX,'容量は100 MB以下です')}
  function safeName(s){let n=s.replace(/[<>:"/\\|?*\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'_').replace(/^[ .]+|[ .]+$/g,'');if(!n)n='received.bin';if(/^(con|prn|aux|nul|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³]) *(\.|$)/i.test(n))n='_'+n;return n}
  function frame(id,type,series,index,payload){
    ensure(id.length===16&&payload.length<=BLOCK&&(type===0||type===1)&&(series===0||series===1)&&Number.isInteger(index)&&index>=0&&index<MAX_COUNT&&(type!==0||index===0),'不正フレーム');
    const a=new Uint8Array(32+payload.length),v=view(a);a.set([79,81,84,49,type,series]);a.set(id,6);v.setUint32(22,index);v.setUint16(26,payload.length);a.set(payload,28);v.setUint32(a.length-4,crc(a.subarray(0,-4)));return a
  }
  function parse(a){
    ensure(a instanceof Uint8Array&&a.length>=32&&a.length<=992,'フレーム長');
    const v=view(a),type=a[4],series=a[5],index=v.getUint32(22),n=v.getUint16(26);
    ensure(a[0]===79&&a[1]===81&&a[2]===84&&a[3]===49&&(type===0||type===1)&&series<=1&&index<MAX_COUNT&&(type!==0||index===0)&&n===a.length-32,'ヘッダ');
    ensure(v.getUint32(a.length-4)===crc(a.subarray(0,-4)),'CRC');
    return {type,series,index,id:a.slice(6,22),payload:a.subarray(28,-4)}
  }
  function metadata(a){
    ensure(a.length>=43,'メタデータ長');const v=view(a),size=v.getUint32(0),total=v.getUint32(4),kind=a[8],n=v.getUint16(41);
    validateSize(size);ensure(total===count(size)&&kind<=1&&n<=255&&a.length===43+n&&(kind===0?n>0:n===0),'メタデータ値');
    return {size,total,kind,hash:a.slice(9,41),name:dec.decode(a.subarray(43))}
  }
  function makeMeta(size,kind,name,hash){
    validateSize(size);ensure((kind===0||kind===1)&&hash.length===32,'メタデータ値');const b=enc.encode(name),a=new Uint8Array(43+b.length),v=view(a);
    v.setUint32(0,size);v.setUint32(4,count(size));a[8]=kind;a.set(hash,9);v.setUint16(41,b.length);a.set(b,43);metadata(a);return a
  }
  async function sender(data,kind,name){
    validateSize(data.length);ensure(data instanceof Uint8Array,'データ型');
    if(kind===0){name=safeName(name);while(enc.encode(name).length>255)name=Array.from(name).slice(0,-1).join('');name=safeName(name)}
    else name='';
    const id=crypto.getRandomValues(new Uint8Array(16)),meta=makeMeta(data.length,kind,name,await digest(data));
    return {data,id,meta,total:count(data.length),kind,name,make(index,series){return index===-1?frame(id,0,series,0,meta):frame(id,1,series,index,data.subarray(index*BLOCK,(index+1)*BLOCK))}}
  }
  function zones(total){ensure(Number.isInteger(total)&&total>=1&&total<=MAX_COUNT,'区画数');const k=Math.min(20,total);return Array.from({length:k},(_,j)=>[Math.floor(j*total/k),Math.floor((j+1)*total/k)])}
  function targets(total,selected=null){const z=zones(total),out=[];for(let j=0;j<z.length;j++)if(selected===null||selected.has(j))for(let i=z[j][0];i<z[j][1];i++)out.push(i);ensure(out.length,'区画を選択してください');return out}
  class Schedule{
    constructor(total){this.total=total;this.mode='auto';this.flip=false;this.select(null)}
    select(selected){this.indices=targets(this.total,selected);this.cursor=0;this.round=0;this.metaNext=true}
    setMode(mode){ensure(['auto','normal','reverse'].includes(mode),'配置');this.mode=mode}
    next(){
      const reverse=this.mode==='reverse'||(this.mode==='auto'&&this.flip),round=this.round;
      let a,b;
      if(this.metaNext){a=b=-1;this.metaNext=false}
      else{a=this.indices[this.cursor];b=this.indices[this.cursor+1]??a;this.cursor=Math.min(this.indices.length,this.cursor+2);
        if(this.cursor===this.indices.length){this.cursor=0;this.round++;if(this.mode==='auto')this.flip=!this.flip;this.metaNext=true}
        else if(this.cursor%32===0)this.metaNext=true
      }
      return {round,left:reverse?{index:b,series:1}:{index:a,series:0},right:reverse?{index:a,series:0}:{index:b,series:1}}
    }
  }
  class Receiver{
    constructor(){this.meta=null;this.id=null;this.state='waiting';this.received=0;this.bytes=0;this.duplicates=0;this.accepted=0}
    ingest(a){
      const f=parse(a);
      if(this.id)ensure(eq(f.id,this.id),'別転送ID');
      if(f.type===0){
        const m=metadata(f.payload);
        if(this.meta){ensure(eq(f.payload,this.rawMeta),'矛盾メタデータ');return {f,status:'meta'}}
        const data=new Uint8Array(m.size),seen=new Uint8Array(m.total);
        this.meta=m;this.id=f.id;this.rawMeta=f.payload.slice();this.data=data;this.seen=seen;
        this.ranges=zones(m.total);this.remaining=this.ranges.map(([a,b])=>b-a);this.state='receiving';return {f,status:'meta'}
      }
      if(!this.meta)return {f,status:'waiting'};
      const m=this.meta,offset=f.index*BLOCK;
      ensure(f.index<m.total&&f.payload.length===Math.min(BLOCK,m.size-offset),'ブロック長・番号');
      if(this.seen[f.index]){ensure(eq(f.payload,this.data.subarray(offset,offset+f.payload.length)),'矛盾重複');this.duplicates++;return {f,status:'duplicate'}}
      ensure(this.state==='receiving','受信終了');
      this.data.set(f.payload,offset);this.seen[f.index]=1;this.received++;this.bytes+=f.payload.length;this.accepted++;
      const j=this.ranges.findIndex(([a,b])=>f.index>=a&&f.index<b);this.remaining[j]--;
      return {f,status:this.received===m.total?'ready':'data'}
    }
    async verify(){
      ensure(this.meta&&this.received===this.meta.total&&this.state==='receiving','照合不可');
      this.state='verifying';
      try{ensure(eq(await digest(this.data),this.meta.hash),'SHA-256不一致');if(this.meta.kind===1)dec.decode(this.data);this.state='verified'}catch{this.state='failed'}
      return this.state==='verified'
    }
    output(){ensure(this.state==='verified','保存不可');return this.meta.kind===1?dec.decode(this.data):this.data}
  }
  return {MAX,BLOCK,MAX_COUNT,count,crc,frame,parse,metadata,makeMeta,sender,safeName,zones,targets,Schedule,Receiver,validateSize,digest};
})();
if(typeof module!=='undefined')module.exports=OQT;
