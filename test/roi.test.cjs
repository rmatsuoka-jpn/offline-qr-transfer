const test=require('node:test'), assert=require('node:assert/strict');
const {regions}=require('../src/roi.js');
test('even split',()=>assert.deepEqual(regions(640,480).map(r=>[r.position,r.x,r.width]),[['left',0,320],['right',320,320]]));
test('odd width covers every pixel',()=>assert.deepEqual(regions(641,480).map(r=>[r.x,r.width]),[[0,320],[320,321]]));
test('invalid sizes',()=>{for(const [w,h] of [[1,1],[2,0],[NaN,1],[2.1,2],[-2,2]])assert.throws(()=>regions(w,h),RangeError)});
