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
    return (l?'<span class="photo-label">'+escape(l)+' · '+escape(choice.subject)+'</span>':'')+
      '<details class="photo-attribution" onclick="event.stopPropagation()" onkeydown="event.stopPropagation()"><summary>Photo credits</summary><div class="photo-credit-detail">'+escape(choice.subject)+'<br><a href="'+escape(choice.source)+'" onclick="event.stopPropagation()" onkeydown="event.stopPropagation()" target="_blank" rel="noopener">'+escape(choice.author)+'</a> · <a href="'+escape(choice.licenceUrl)+'" onclick="event.stopPropagation()" onkeydown="event.stopPropagation()" target="_blank" rel="noopener">'+escape(choice.licence)+'</a> · '+escape(choice.changes)+'</div></details>';
  }
  function markup(d,records,cover=false){
    const options=chain(d,records,cover), first=options[0];
    return '<figure class="place-photo '+(cover?'wide':'')+'" data-photo-chain="'+escape(JSON.stringify(options))+'" data-photo-index="0">'+
      '<img class="'+(cover?'cover':'')+'" src="'+escape(first.src)+'" alt="'+escape(first.subject)+'" width="'+first.width+'" height="'+first.height+'" loading="'+(cover?'eager':'lazy')+'" decoding="async" onerror="RoamPhotography.fail(this)">'+
      '<figcaption>'+credits(first)+'</figcaption></figure>';
  }
  function fail(img){
    const parent=img&&img.closest&&img.closest('figure[data-photo-chain]');
    if(!parent||!img.isConnected)return;
    let choices;try{choices=JSON.parse(parent.dataset.photoChain)}catch{return}
    const i=Number(parent.dataset.photoIndex)+1;
    if(!Array.isArray(choices)||!choices[i])return;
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
