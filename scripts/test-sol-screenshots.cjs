const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process'),assert=require('node:assert/strict'),{chromium,webkit}=require('playwright');
const oldFiles=new Map(),root=process.cwd(),summary=[];
const seed={settings:{home:'Barnstaple',lat:51.08,lon:-4.06,mpg:30,fuel:1.5,tank:70,height:2.8,width:1.9,length:5,weight:3000,selfContained:true,parkingBays:1,stopRadius:30},filters:{start:'2026-12-04',end:'2026-12-06',maxDistance:200,fridayMax:120,budget:250,accommodation:'free'},saved:['d0'],visited:[],stops:[],supplies:[],history:[]};
(async()=>{
 fs.mkdirSync('evidence',{recursive:true});
 const server=http.createServer((req,res)=>{let name=new URL(req.url,'http://localhost').pathname.slice(1),old=name.startsWith('before/');if(old)name=name.slice(7);name=name||'index.html';const absolute=path.resolve(root,name);if(!absolute.startsWith(root+path.sep)){res.writeHead(404);return res.end();}try{let bytes;if(old){if(!oldFiles.has(name))oldFiles.set(name,execFileSync('git',['show','5414c98156cc4c34376b5dbc102ef2aa6bcdf472:'+name],{maxBuffer:20*1024*1024,stdio:['ignore','pipe','ignore']}));bytes=oldFiles.get(name);}else bytes=fs.readFileSync(absolute);res.setHeader('content-type',name.endsWith('.webp')?'image/webp':name.endsWith('.js')?'application/javascript':name.endsWith('.json')?'application/json':name.endsWith('.css')?'text/css':'text/html');res.end(bytes);}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{for(const [name,type] of (process.env.ROAM_BROWSER==='chromium'?[['Chromium',chromium]]:[['Chromium',chromium],['WebKit',webkit]])){
  const b=await type.launch(name==='Chromium'&&process.env.ROAM_CHROME?{executablePath:process.env.ROAM_CHROME,args:['--no-sandbox']}:{});
  try{for(const revision of ['before','after']){const c=await b.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});await c.route(/^https:/,r=>r.abort());await c.addInitScript(data=>{if(!localStorage.getItem('roamCampervanV01'))localStorage.setItem('roamCampervanV01',JSON.stringify(data));},seed);const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+server.address().port+(revision==='before'?'/before/':'/'));
   for(const screen of ['explore','stops','saved','settings']){
    await p.evaluate(s=>go(s),screen);
    if(screen==='stops'){await p.locator('#quickParkQuery').evaluate(e=>e.closest('details').open=true);await p.locator('#quickParkQuery').fill('51.08,-4.06');await p.getByRole('button',{name:'Find possible park-ups',exact:true}).click();await p.locator('#quickParkResults').getByText(/nearby possibilities/).first().waitFor();await p.waitForFunction(()=>document.querySelector('#quickParkResults').innerText.includes('Possible park-ups'));}
    for(const width of [320,375,393,430,768]){
     await p.setViewportSize({width,height:852});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),revision+' '+screen+' '+width);
     const file='sol-'+revision+'-'+name.toLowerCase()+'-'+screen+'-'+width+'.png';await p.screenshot({path:'evidence/'+file,fullPage:true});summary.push({revision,browser:name,screen,width,height:852,file});
    }
   }assert.deepEqual(errors,[]);await c.close();
  }}finally{await b.close();}
 }}finally{server.close();fs.writeFileSync('evidence/sol-screenshots.json',JSON.stringify(summary,null,2));}
 console.log('PASS '+summary.length+' actual before/after screen captures with overflow and console checks');
})().catch(e=>{console.error(e);process.exit(1);});
