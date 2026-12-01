// Prototype: the real app in a browser, on-screen remote, fake server, silent video. node bench/prototype.js [port]
// This computer only (127.0.0.1): no TV, no real Jellyfin server.
const http=require('http'),fs=require('fs'),path=require('path'),{spawn,execFileSync}=require('child_process');
const R=path.join(__dirname,'..'),P=path.join(__dirname,'prototype'),A=path.join(R,'build/prototype'),M=path.join(__dirname,'media'),port=+process.argv[2]||18950,FAKE=port+1,film=M+'/prototype.mp4';
execFileSync(R+'/node_modules/.bin/tsc',['-p',R],{stdio:'inherit'});
execFileSync(process.execPath,[R+'/tools/assemble.js',A,JSON.stringify({mode:'test'})]);
if(!fs.existsSync(film)){
 console.log('Making the test video (once)…');
 execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc=size=960x540:rate=8:duration=1200','-c:v','libx264','-preset','veryfast','-crf','30','-g','16','-pix_fmt','yuv420p','-movflags','+faststart',film]);
}
if(!fs.existsSync(M+'/prototype-0.jpg'))execFileSync('ffmpeg',['-v','error','-y','-i',film,'-vf','fps=1/10,scale=320:180,tile=10x10','-q:v','5','-start_number','0',M+'/prototype-%d.jpg']);
const T={'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.png':'image/png'};
function render(s,f){if(!fs.existsSync(f)||!fs.statSync(f).isFile()){s.writeHead(404);return s.end()}s.writeHead(200,{'Content-Type':T[path.extname(f)]||'text/plain','Cache-Control':'no-store'});s.end(fs.readFileSync(f))}
http.createServer((q,s)=>{const u=new URL(q.url,'http://x'),p=u.pathname;
 if(p=='/')return render(s,P+'/index.html');
 if(/^\/prototype\/[a-z]+\.(js|css)$/.test(p))return render(s,P+p.slice(10));
 if(p=='/film.mp4'){const n=fs.statSync(film).size,r=/bytes=(\d+)-(\d*)/.exec(q.headers.range||''),a=r?+r[1]:0,b=r&&r[2]?Math.min(+r[2],n-1):n-1;if(a>b){s.writeHead(416);return s.end()}s.writeHead(r?206:200,{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Length':b-a+1,...(r&&{'Content-Range':'bytes '+a+'-'+b+'/'+n})});const t=fs.createReadStream(film,{start:a,end:b});t.pipe(s);return s.on('close',()=>t.destroy())}
 if(p=='/app/'){const first=u.searchParams.has('first'),fr=u.searchParams.get('language')=='fr';
  const c={version:require('../package.json').version,mode:'test',server:'http://127.0.0.1:'+FAKE,account:first?null:{token:'x',user:'u'},traces:'',scenario:'',language:fr?'fr':'en'};
  s.writeHead(200,{'Content-Type':T['.html'],'Cache-Control':'no-store'});
  return s.end(fs.readFileSync(A+'/index.html','utf8').replace('<script src="config.js"></script>',()=>'<script>var DORMER='+JSON.stringify(c)+'</script><script src="/prototype/avplay.js"></script>'))}
 if(/^\/app\/[a-z.]+$/.test(p))return render(s,A+p.slice(4));
 s.writeHead(404);s.end();
}).on('error',e=>{console.log(e.code=='EADDRINUSE'?'Already running, or port in use: open http://127.0.0.1:'+port+' (or: node bench/prototype.js 18960)':e.message);process.exit(1)}).listen(port,'127.0.0.1',()=>{
 const fake=spawn(process.execPath,[__dirname+'/fake-server.js',String(FAKE)],{stdio:'inherit',env:{...process.env,HOST:'127.0.0.1',PROTO:'1'}});
 process.on('exit',()=>fake.kill());for(const x of['SIGINT','SIGTERM'])process.on(x,()=>process.exit());
 console.log('Prototype: http://127.0.0.1:'+port);});
