// @ts-check
/** @param {number} width @param {number} height */
function regions(width, height) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 2 || height < 1) throw new RangeError('invalid image size');
  const split = Math.floor(width / 2);
  return [{position:'left',x:0,y:0,width:split,height},{position:'right',x:split,y:0,width:width-split,height}];
}
if (typeof module !== 'undefined') module.exports = {regions};
