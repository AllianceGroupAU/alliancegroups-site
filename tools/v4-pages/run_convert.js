const {convertLive}=require('./convert_live.js');
const fs=require('fs'),path=require('path');
const src=process.argv[2], dst=process.argv[3]; // usage: node run_convert.js <live snapshot dir> <out dir>
const shell=fs.readFileSync(src+'/about/index.html','utf8');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const res={ok:[],skip:[],fail:[]};
for (const f of walk(src).filter(f=>f.endsWith('/index.html'))) {
  const key=f.slice(src.length); const live=fs.readFileSync(f,'utf8');
  if (/assets\/css\/v4/.test(live)||key==='/index.html'||/^\/(compliance-shield|preview-layout|thanks|privacy)\//.test(key)) {res.skip.push(key);continue;}
  try { const r=convertLive(shell,live,key); const o=dst+key; fs.mkdirSync(path.dirname(o),{recursive:true}); fs.writeFileSync(o,r.html); res.ok.push(key+(r.warnings.length?' ['+r.warnings+']':'')); }
  catch(e){res.fail.push(key+': '+e.message);}
}
console.log('ok',res.ok.length,'skip',res.skip.length,'fail',res.fail.length); console.log(res.fail.join('\n')); console.log(res.ok.filter(x=>x.includes('[')).join('\n'));
