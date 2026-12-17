// Real app entry points. External services are disabled for repeatable failure and offline tests.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=process.cwd(),key='roamCampervanV01';
const types={'.css':'text/css','.woff':'font/woff','.js':'application/javascript','.html':'text/html','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp'};
let failNavigation=false,disconnected=false;
const server=http.createServer((req,res)=>{
 if(disconnected){req.socket.destroy();return;}
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(failNavigation&&pathname==='/'){res.writeHead(503);res.end();return;}
 const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
 fs.createReadStream(file).pipe(res);
});

async function exercise(type,base){
 const browser=await type.launch(type===chromium&&process.env.ROAM_CHROME?{executablePath:process.env.ROAM_CHROME}:{}),errors=[];
 try{
  const c=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
  await c.route(/^https:/,r=>r.fulfill({status:503,headers:{'access-control-allow-origin':'*'},body:'Service unavailable'}));
  // WebKit may send controlled-page requests outside Playwright's route hooks.
  // Give app fetches a deterministic 503 while real same-origin requests use the actual worker.
  await c.addInitScript(()=>{
   const original=window.fetch.bind(window);
   window.fetch=(input,init)=>new URL(input.url||input,location.href).origin===location.origin?original(input,init):Promise.resolve(new Response('',{status:503}));
  });
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base);await p.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:60000});

  const manifest=await p.evaluate(async()=>{const m=await (await fetch(document.querySelector('link[rel=manifest]').href)).json();return {display:m.display,icons:await Promise.all(m.icons.map(async icon=>{const img=new Image();img.src=icon.src;await img.decode();return img.naturalWidth;}))};});
  assert.deepEqual(manifest,{display:'standalone',icons:[192,512]});
  failNavigation=true;try{await p.reload();assert.match(await p.title(),/Campervan Planner/);}finally{failNavigation=false;}
  disconnected=true;await p.reload();await p.getByRole('button',{name:'⚙ Settings',exact:true}).click();
  await p.evaluate(()=>document.fonts.ready.then(()=>true));
  assert.ok(await p.evaluate(()=>getComputedStyle(document.body).fontFamily.includes('Inter')&&Array.from(document.fonts).some(font=>font.family.includes('Inter')&&font.status==='loaded')));
  disconnected=false;
  const raw=await p.evaluate(()=>{state.saved=['d0'];save();return localStorage.getItem(KEY);});
  const backup={app:'Roam Campervan Planner',schema:1,data:{...JSON.parse(raw),saved:['d1']}};
  let confirmations=0;
  p.on('dialog',d=>{confirmations++;return d.accept();});
  // Open the system chooser from the visible label each time, as on a phone.
  const upload=async(name,body=backup)=>{
   const menu=p.locator('#backupPrefs');
   if(!await menu.evaluate(el=>el.open))await menu.locator(':scope > summary').click();
   const chooser=p.waitForEvent('filechooser');
   await menu.getByText('Import backup',{exact:true}).click();
   await (await chooser).setFiles({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(body))});
  };
  const restored=async id=>{
   try{
    // Confirm the new document loaded its records and persisted the same records.
    await p.waitForFunction(id=>typeof state==='object'&&state.saved[0]===id&&JSON.parse(localStorage.getItem(KEY)).saved[0]===id,id);
   }catch(err){
    console.error(type.name(),'Restore did not finish',confirmations,await p.locator('[role=status]').allTextContents(),errors);
    throw err;
   }
   assert.deepEqual(await p.evaluate(()=>state.saved),[id]);
  };
  await upload('unsupported.json',{...backup,schema:99});
  await p.getByText(/Import failed: Unsupported ROAM backup/).waitFor();
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),raw);
  await p.evaluate(k=>{
   const write=Storage.prototype.setItem;window.restoreWrites=()=>Storage.prototype.setItem=write;
   Storage.prototype.setItem=function(name,value){if(name===k)throw new DOMException('Full','QuotaExceededError');return write.call(this,name,value);};
  },key);
  await upload('quota.json');await p.getByText(/Import failed: Full/).waitFor();
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),raw);
  assert.deepEqual(await p.evaluate(()=>state.saved),['d0']);await p.evaluate(()=>restoreWrites());
  await upload('roam.json');
  await restored('d1');
  assert.equal(confirmations,2);
  assert.deepEqual(await p.evaluate(k=>JSON.parse(localStorage.getItem(k+'-before-restore')).saved,key),['d0']);
  await p.getByRole('button',{name:'⚙ Settings',exact:true}).click();
  await p.locator('#backupPrefs > summary').click();
  await p.getByRole('button',{name:'Recover data from before restore'}).click();
  await restored('d0');
  assert.equal(confirmations,3);
  const second=await c.newPage();await second.goto(base);await second.evaluate(()=>{state.saved.push('d2');save();});
  await p.locator('#storageConflict').waitFor();
  assert.equal(await p.evaluate(()=>{state.supplies.push({name:'stale change',done:false});return save();}),false);
  await Promise.all([p.waitForEvent('domcontentloaded'),p.getByRole('button',{name:'Reopen latest data'}).click()]);
  await p.waitForFunction(()=>state.saved.includes('d2'));await second.close();
  await p.evaluate(()=>{Object.assign(state.settings,{home:'Barnstaple',lat:51.08,lon:-4.06,mpg:30,fuel:1.5});const today=RoamFeedback.today();Object.assign(state.filters,{start:today,end:today,query:'within 100 miles',budget:500,strictBudget:false});save();go('explore');});
  await p.getByRole('button',{name:'Find my trips →',exact:true}).click();
  await p.waitForFunction(()=>state.search&&!state.search.loading);
  const paging=await p.evaluate(async()=>{
   const before=JSON.stringify(state.search),pending=state.search.cataloguePending.length;
   const expansion=roamPlanMoreCatalogue();go('explore');await expansion;go('results');
   const restored=JSON.stringify(state.search)===before&&roamUnplannedDestinations.length===pending;
   const list=()=>[...document.querySelectorAll('article[data-destination]')].map(e=>e.dataset.destination);
   const pages=[list()];for(let i=0;i<4;i++){await roamMoreDestinations();pages.push(list());}
   return {restored,pending,pages};
  });
  assert.ok(paging.pending>0);assert.ok(paging.restored);
  for(let i=1;i<paging.pages.length;i++){
   const before=paging.pages[i-1],after=paging.pages[i];
   assert.deepEqual(after.slice(0,before.length),before);assert.equal(new Set(after).size,after.length);
  }
  assert.equal(paging.pages.at(-1).length,50);
  const weather=await p.evaluate(()=>{
   const q=state.search,ids=roamPresentation().map(r=>r.id),best=ids.at(-1),date=q.filters.start;
   for(const id of ids)state.weatherCache[id]={expiry:Date.now()+60000,days:[{date,temp:15,rain:id===best?0:100,wind:id===best?0:40,precip:0,sun:0}]};
   q.filters.mode='weather';q.presentationOrder=[];return {best,first:roamPresentation()[0].id};
  });
  assert.equal(weather.first,weather.best);
  const result=p.locator('article.result').first();await result.focus();await p.keyboard.press('Space');
  await p.getByRole('button',{name:'Commit to trip',exact:true}).click();
  await p.locator('dialog button[type=submit]').click();
  await p.getByRole('button',{name:'⌕ Explore',exact:true}).click();
  await p.getByRole('heading',{name:'Today’s stops'}).waitFor();
  assert.match(await p.getByRole('link',{name:'Navigate home'}).getAttribute('href'),/^https:\/\/www.google.com\/maps\/dir\//);
  disconnected=true;await p.reload();await p.getByRole('button',{name:'⌕ Explore',exact:true}).click();
  await p.getByRole('heading',{name:'Today’s stops'}).waitFor();
  assert.deepEqual(errors,[]);console.log('PASS',type.name(),'Home Screen icons, 503 and offline start, invalid backup, quota failure, recovery, stale tab, keyboard, today’s navigation and offline journey');
 }finally{disconnected=false;await browser.close();}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));try{for(const type of [chromium,webkit])await exercise(type,'http://127.0.0.1:'+server.address().port);}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
