// Bundles build/js into a single ES5 file. node tools/assemble.js <folder> '<json config>'
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..');const release=process.argv[2]||path.join(R,'build/app'),cfg=JSON.parse(process.argv[3]||'{}');
const C=Object.assign({version:require('../package.json').version,mode:'prod',server:'',account:null,traces:'',scenario:'',language:''},cfg);
fs.mkdirSync(release,{recursive:true});const J=path.join(R,'build/js');
const mods=fs.readdirSync(J).filter(f=>f.endsWith('.js')).map(f=>JSON.stringify('./'+f.slice(0,-3))+':function(require,exports){'+fs.readFileSync(path.join(J,f),'utf8')+'}').join(',\n');
fs.writeFileSync(path.join(release,'dormer.js'),'(function(){var M={'+mods+'},K={};function r(n){if(!K[n]){K[n]={};M[n](r,K[n]);}return K[n];}r("./app").start();})();');
fs.writeFileSync(path.join(release,'config.js'),'var DORMER='+JSON.stringify(C)+';');
const[,head,body]=/^(\/\*[\s\S]*?\*\/)\n([\s\S]*)$/.exec(fs.readFileSync(path.join(R,'src/dormer.css'),'utf8')),colors={};head.replace(/^@(\w+): (.+);$/gm,(_,n,v)=>{colors[n]=v});
fs.writeFileSync(path.join(release,'dormer.css'),body.replace(/@(\w+)/g,(_,n)=>{if(!colors[n])throw Error('unknown colour @'+n);return colors[n]}));
fs.writeFileSync(path.join(release,'index.html'),'<!DOCTYPE html><html><head><meta charset="utf-8"><title>Dormer</title><link rel="stylesheet" href="dormer.css"></head><body><div id="scene"></div><script src="config.js"></script><script src="dormer.js"></script></body></html>');
for(const f of ['icon.png'])if(fs.existsSync(path.join(R,'resources',f)))fs.copyFileSync(path.join(R,'resources',f),path.join(release,f));
fs.writeFileSync(path.join(release,'config.xml'),fs.readFileSync(path.join(R,'resources/config.xml'),'utf8').replace('@VERSION@',require('../package.json').version));
console.log('dormer.js',fs.statSync(path.join(release,'dormer.js')).size,'bytes');
