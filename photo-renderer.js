/* Reviewed local photos only. Shared between result, saved and trip cards. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.RoamPhotography=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const ESSENTIAL={beach:'d13',coast:'d18',waterfall:'d6',forest:'d59',mountain:'d53',moor:'d76',lake:'d43',countryside:'d89',gorge:'d34',wildlife:'d73',viewpoint:'d24',walk:'d81'};
  const PATH=/^photos\/[0-9a-f]{24}-(card|detail)\.webp$/;
  const escape=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const creditURL=(s,host)=>{try{const u=new URL(s);return u.protocol==='https:'&&u.hostname===host&&!u.username&&!u.password?s:null}catch{return null}};
  const validAsset=a=>a&&PATH.test(a.path)&&Number.isInteger(a.width)&&a.width>0&&Number.isInteger(a.height)&&a.height>0;
  const validRecord=p=>p&&typeof p.subject==='string'&&p.subject.trim()&&typeof p.author==='string'&&p.author.trim()&&p.licence&&creditURL(p.source,'commons.wikimedia.org')&&creditURL(p.licenceUrl,'creativecommons.org')&&['approved','approved-representative'].includes(p.reviewStatus)&&['place','locality','representative'].includes(p.precision)&&validAsset(p.card)&&validAsset(p.detail);
  const scenicTags=s=>Array.isArray(s)?s:String(s||'').split(/\s+/);
  // Embedded emergency artwork, not a destination photo.
  const illustration='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 270"><rect width="360" height="270" fill="#142333"/><circle cx="282" cy="64" r="26" fill="#96aec2"/><path d="M0 206 98 86 190 206 266 131 360 213V270H0Z" fill="#304d65"/><path d="M0 229 100 179 195 233 360 170V270H0Z" fill="#203b51"/><path d="M0 248Q80 219 160 249T360 246V270H0Z" fill="#537b96"/></svg>');
  function chain(d,records,cover=false){
    const choices=[],seen=new Set();
    function add(p,kind,precision){
      if(!validRecord(p))return;
      const a=p[kind];
      if(seen.has(a.path))return;
      seen.add(a.path);
      choices.push({src:'./'+a.path,width:a.width,height:a.height,subject:p.subject,
        author:p.author,licence:p.licence,source:p.source,licenceUrl:p.licenceUrl,
        changes:p.changes||'Resized and re-encoded',precision:precision||p.precision,illustration:false});
    }
    const direct=records[d.id];
    if(validRecord(direct)&&direct.place===d.name&&direct.county===d.county){
      add(direct,cover?'detail':'card');
      if(cover)add(direct,'card');
    }
    const tags=scenicTags(d.tags), candidates=Object.entries(ESSENTIAL)
      .map(([tag,id])=>({tag,p:records[id]}))
      .filter(x=>validRecord(x.p)&&x.p.precision!=='representative')
      .sort((a,b)=>Number(tags.includes(b.tag))-Number(tags.includes(a.tag))||
       Number(b.p.county===d.county)-Number(a.p.county===d.county)||
       ((Number(a.p.lat)-Number(d.lat))**2+(Number(a.p.lon)-Number(d.lon))**2)-
       ((Number(b.p.lat)-Number(d.lat))**2+(Number(b.p.lon)-Number(d.lon))**2)||
       a.tag.localeCompare(b.tag));
    // Try a related pre-cached photo first, then a generic scenic photograph.
    for(const item of candidates.slice(0,3))add(item.p,'card','representative');
    choices.push({src:illustration,width:360,height:270,subject:'Illustration of a scenic landscape',precision:'illustration',illustration:true});
    return choices;
  }
  function label(choice){
    return choice.illustration?'Illustration':choice.precision==='representative'?'Representative image':choice.precision==='locality'?'Nearby view':'';
  }
  function credits(choice){
    if(choice.illustration)return 'Illustration · no photograph available';
    const l=label(choice);
    const summary=choice.precision==='representative'?'Example photo':l||'Photo credits';
    return '<details class="photo-attribution" onclick="event.stopPropagation()" onkeydown="event.stopPropagation()"><summary>'+escape(summary)+'</summary><div class="photo-credit-detail">'+(l?escape(l)+' · ':'')+escape(choice.subject)+'<br><a href="'+escape(choice.source)+'" onclick="event.stopPropagation()" onkeydown="event.stopPropagation()" target="_blank" rel="noopener">'+escape(choice.author)+'</a> · <a href="'+escape(choice.licenceUrl)+'" onclick="event.stopPropagation()" onkeydown="event.stopPropagation()" target="_blank" rel="noopener">'+escape(choice.licence)+'</a> · '+escape(choice.changes)+'</div></details>';
  }
  function markup(d,records,cover=false){
    const options=chain(d,records,cover), first=options[0];
    return '<figure class="place-photo '+(cover?'wide':'')+'" data-photo-chain="'+escape(JSON.stringify(options))+'" data-photo-index="0">'+
      '<img class="'+(cover?'cover':'')+'" src="'+escape(first.src)+'" alt="'+escape(first.subject)+'" width="'+first.width+'" height="'+first.height+'" loading="'+(cover?'eager':'lazy')+'" decoding="async" onerror="RoamPhotography.fail(this)">'+
      '<figcaption>'+credits(first)+'</figcaption></figure>';
  }
  // Some WebKit builds fail a cached image request after an origin outage.
  // Recover the same approved local bytes directly from Cache Storage once,
  // without changing the depicted subject or making a network request.
  async function recoverCached(img,parent,index,choice){
    if(!choice||choice.illustration||!PATH.test(choice.src.replace(/^\.\//,'')))return false;
    try{
      const target=new URL(choice.src,document.baseURI);
      const names=(await caches.keys()).filter(n=>n.startsWith('roam-photographs-'));
      for(const name of names){
        const response=await (await caches.open(name)).match(target.href);
        if(!response||!response.ok||!(response.headers.get('content-type')||'').toLowerCase().startsWith('image/webp'))continue;
        const bytes=await response.arrayBuffer();
        if(bytes.byteLength<12||bytes.byteLength>140*1024)continue;
        const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
        if(!hash.startsWith(choice.src.split('/').pop().slice(0,24)))continue;
        if(!img.isConnected||img.closest('figure[data-photo-chain]')!==parent||Number(parent.dataset.photoIndex)!==index)return false;
        const url=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
        const clean=()=>{URL.revokeObjectURL(url);img.removeEventListener('load',clean);img.removeEventListener('error',clean);};
        img.addEventListener('load',clean,{once:true});img.addEventListener('error',clean,{once:true});
        img.src=url;return true;
      }
    }catch{}
    return false;
  }
  function fail(img){
    const parent=img&&img.closest&&img.closest('figure[data-photo-chain]');
    if(!parent||!img.isConnected)return;
    let choices;try{choices=JSON.parse(parent.dataset.photoChain)}catch{return}
    const index=Number(parent.dataset.photoIndex);
    if(!Array.isArray(choices)||!choices[index])return;
    if(parent.dataset.photoCachePending===String(index))return;
    // The shell includes only the twelve small reviewed emergency photographs.
    // This remains usable if WebKit's separate photo cache becomes unavailable.
    if(index>0&&typeof ROAM_PHOTO_FALLBACKS!=='undefined'&&parent.dataset.photoEmbeddedTried!==String(index)){
      const embedded=ROAM_PHOTO_FALLBACKS[choices[index].src.replace(/^\.\//,'')];
      if(typeof embedded==='string'&&embedded.startsWith('data:image/webp;base64,')){
        parent.dataset.photoEmbeddedTried=String(index);img.src=embedded;return;
      }
    }
    if(typeof navigator!=='undefined'&&navigator.serviceWorker?.controller&&typeof caches!=='undefined'&&parent.dataset.photoCacheTried!==String(index)&&!choices[index].illustration){
      parent.dataset.photoCacheTried=String(index);
      parent.dataset.photoCachePending=String(index);
      recoverCached(img,parent,index,choices[index]).then(ok=>{
        delete parent.dataset.photoCachePending;
        if(!ok&&img.isConnected&&Number(parent.dataset.photoIndex)===index)advance(img,parent,choices,index+1);
      });return;
    }
    advance(img,parent,choices,index+1);
  }
  function advance(img,parent,choices,i){
    if(!choices[i]||!img.isConnected)return;
    const choice=choices[i];
    parent.dataset.photoIndex=String(i);
    img.alt=choice.subject;
    img.width=choice.width;img.height=choice.height;
    const credit=parent.querySelector('figcaption');
    if(credit)credit.innerHTML=credits(choice);
    if(choice.illustration)img.onerror=null;
    img.src=choice.src;
  }
  return {chain,markup,fail,credits,validRecord,ESSENTIAL};
});
