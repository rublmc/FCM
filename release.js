// Fixed installation channel. Network data cannot choose a script, URL or store.
export const installed={version:'4.9.1',build:'4901',channel:'LIVE'};
const versionPattern=/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
const buildPattern=/^([1-9]\d{0,8})([a-z]?)$/;
export function newer(a,b=installed){
 if(!a||a.channel!==b.channel||typeof a.version!=='string'||typeof a.build!=='string'||
    !versionPattern.test(a.version)||!buildPattern.test(a.build))return false;
 const key=r=>{
  const [,number,revision]=r.build.match(buildPattern);
  return [...r.version.split('.').map(Number),+number,revision.charCodeAt(0)||0];
 };
 const left=key(a),right=key(b);
 const i=left.findIndex((v,j)=>v!==right[j]);
 return i>=0&&left[i]>right[i];
}
export function validOffer(m){
 return newer(m)&&m.complete===true&&typeof m.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(m.date)&&
  Number.isFinite(Date.parse(m.date))&&new Date(m.date).toISOString().slice(0,10)===m.date&&
  Array.isArray(m.changes)&&m.changes.length>0&&m.changes.length<=6&&
  m.changes.every(t=>typeof t==='string'&&t.trim()&&t.length<=180);
}
