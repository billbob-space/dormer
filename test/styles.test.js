const test=require('node:test'),A=require('node:assert'),fs=require('fs'),path=require('path'),S=path.join(__dirname,'../src');
test('styles: every class of the style sheet is named in the code',()=>{
 const css=fs.readFileSync(path.join(S,'dormer.css'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/\{[^}]*\}/g,'{}'),code=fs.readdirSync(S).filter(f=>f.endsWith('.ts')).map(f=>fs.readFileSync(path.join(S,f),'utf8')).join('\n');
 const words=new Set((code.match(/'[^'\n]*'/g)||[]).flatMap(s=>s.slice(1,-1).split(/[\s.]+/)));
 /* Built from a number: 't' + size. */
 const missing=[...new Set([...css.matchAll(/\.([a-zA-Z][\w-]*)/g)].map(m=>m[1]))].filter(c=>!words.has(c)&&!/^t\d$/.test(c));
 A.deepEqual(missing,[]);
});
