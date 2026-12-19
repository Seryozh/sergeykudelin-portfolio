// The Fyxed map: hover a dot to see the firm, and when nobody is hovering,
// a random firm from the CRM lights up every few seconds.
(() => {
  const box = document.querySelector("[data-firm-map]");
  if (!box) return;

  const NS = "http://www.w3.org/2000/svg";
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let firms = [], W = 1, H = 1, visible = false, timer = 0;

  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "map-layer");
  svg.setAttribute("aria-hidden", "true");
  const halo = document.createElementNS(NS, "circle");
  halo.setAttribute("class", "map-halo");
  halo.setAttribute("r", "9");
  const dot = document.createElementNS(NS, "circle");
  dot.setAttribute("class", "map-dot");
  dot.setAttribute("r", "3.4");
  svg.append(halo, dot);

  const tip = document.createElement("div");
  tip.className = "map-tip";
  tip.setAttribute("aria-hidden", "true");
  const tipName = document.createElement("b");
  const tipCity = document.createElement("span");
  tip.append(tipName, tipCity);


  const shot=document.createElement('img'), note=document.createElement('span'), link=document.createElement('a'), close=document.createElement('button');
  shot.className='firm-shot';shot.alt='';shot.referrerPolicy='no-referrer';shot.hidden=true;
  link.className='firm-domain';link.target='_blank';link.rel='noopener noreferrer';
  note.className='firm-status';close.textContent='×';close.type='button';close.setAttribute('aria-label','Close firm preview');
  const frame=document.createElement('div');
  frame.className='firm-frame';frame.hidden=true;note.setAttribute('role','status');
  frame.append(shot,note);tip.append(frame,link,close);
  let current=-1, manual=false, pinned=false, delay, token=0, last=-1;
  const seen=new Map(),pending=new Map();
  const unavailableSites=new Set(["3drealtypm.com", "capitalrentalagency.com", "blackpinepm.com", "onewaymanagement.net", "greaterbostonpm.com", "bhhspenfedrealty.com", "indianapolispropertymanagement.com"]);
  const service='https://image.thum.io';
  let disk, waiting;
  function setup(){
    try{disk=window.caches?.open('firm-previews-v1').catch(()=>null)}catch{}
    for(const [, , , ,host,preview] of firms){
      if(!preview)continue;
      const image=new Image();
      image.src=preview;
      seen.set(host,image.src);
      image.onerror=()=>seen.delete(host);
    }
    const hint=document.createElement('link');
    hint.rel='preconnect';hint.href=service;hint.crossOrigin='anonymous';document.head.append(hint);
  }
  async function lookup(url){
    const cache=await disk;
    if(!cache)return;
    const response=await cache.match(url);
    if(response && Date.now()-Number(response.headers.get('X-Stored'))<604800000)return response.blob();
  }
  async function save(url,blob){
    const cache=await disk;
    if(!cache)return;
    await cache.put(url,new Response(blob,{headers:{'Content-Type':blob.type,'X-Stored':String(Date.now())}}));
    const keys=await cache.keys();
    for(const key of keys.slice(0,Math.max(0,keys.length-100)))await cache.delete(key);
  }
  async function load(host,url){
    const ctl=new AbortController(),stop=setTimeout(()=>ctl.abort(),16000);
    try{
      const res=await fetch(url,{signal:ctl.signal,credentials:'omit',referrerPolicy:'no-referrer'});
      if(!res.ok)throw Error();
      const blob=await res.blob();
      if(!['image/jpeg','image/png'].includes(blob.type)||blob.size<4000)throw Error();
      const src=URL.createObjectURL(blob),probe=new Image();
      probe.src=src;
      try{
        await probe.decode();
        if(probe.naturalWidth<150||probe.naturalHeight<80)throw Error();
      }catch(err){URL.revokeObjectURL(src);throw err}
      remember(host,src);
      save(url,blob).catch(()=>{});
      return src;
    }finally{clearTimeout(stop)}
  }
  const recent=new Map();
  function remember(host,src){
    recent.set(host,src);seen.set(host,src);
    if(recent.size>100){
      const key=recent.keys().next().value;
      URL.revokeObjectURL(recent.get(key));recent.delete(key);seen.delete(key);
    }
  }
  function request(host,url,done,fail){
    if(seen.has(host)){done(seen.get(host));return}
    if(!pending.has(host)){
      if(pending.size>=3){waiting=()=>request(host,url,done,fail);return}
      const task=load(host,url);
      pending.set(host,task);
      const finish=()=>{pending.delete(host);const next=waiting;waiting=null;next?.()};
      task.then(finish,finish);
    }
    pending.get(host).then(done,fail);
  }
  function place(){
    if(current<0)return;
    const [x,y]=firms[current],w=box.clientWidth,h=box.clientHeight;
    const px=x/W*w, py=y/H*h,tw=tip.offsetWidth,th=tip.offsetHeight;
    const pos=box.getBoundingClientRect(),top=py+pos.top;
    const above=top>th+18||top>window.innerHeight-top;
    tip.style.left=Math.max(1,Math.min(w-tw-1,px-tw/2))+'px';
    tip.style.top=(above?py-th-15:py+15)+'px';
  }
  function cancel(){
    clearTimeout(delay);waiting=null;token++;shot.onload=shot.onerror=null;frame.classList.remove("loading");
  }
  function draw(i,active=false,fix=false){
    if(i<0||i>=firms.length)return;
    if(i===current&&manual===active&&pinned===fix)return;
    const [x,y,name,city,host]=firms[i];
    const same=i===current&&active&&manual;
    manual=active;pinned=fix;current=i;last=i;
    for(const c of [halo,dot]){c.setAttribute('cx',x);c.setAttribute('cy',y)}
    svg.classList.add('on');tip.classList.add('on');
    tip.classList.toggle('with-site',Boolean(active&&host));
    tip.classList.toggle('is-fixed',fix);close.hidden=!fix;
    tip.setAttribute('aria-hidden',String(!active));
    tipName.textContent=name;tipCity.textContent=city;
    link.tabIndex=fix?0:-1;
    if(same&&host)link.textContent=host+(fix?' ↗':'');
    if(same){place();return}
    cancel();frame.hidden=shot.hidden=link.hidden=note.hidden=true;
    link.removeAttribute('href');shot.removeAttribute('src');
    if(active&&host){
      link.href='https://'+host+'/';link.textContent=host+(fix?' ↗':'');link.hidden=false;
      const ticket=token;
      frame.hidden=false;frame.classList.add('loading');
      note.textContent='Loading preview…';note.hidden=false;
      const unavailable=()=>{
        if(ticket!==token)return;
        frame.classList.remove('loading');shot.hidden=true;
        note.textContent='Preview unavailable';note.hidden=false;
      };
      const showImage=url=>{
        if(ticket!==token)return;
        clearTimeout(delay);
        const reveal=()=>{
          if(ticket!==token)return;
          shot.hidden=false;note.hidden=true;frame.classList.remove('loading');
        };
        shot.onload=reveal;shot.onerror=unavailable;
        shot.alt='Homepage of '+name;shot.src=url;
        if(shot.complete&&shot.naturalWidth)reveal();
      };
      if(seen.has(host))showImage(seen.get(host));
      else if(unavailableSites.has(host))unavailable();
      else{
        const url=service+'/get/width/400/crop/675/allowJPG/noanimate/https://'+host+'/';
        const cached=lookup(url).catch(()=>null);
        if(pending.has(host))pending.get(host).then(showImage,unavailable);
        else{
          let requested=false;
          cached.then(blob=>{
            if(ticket!==token||requested||!blob)return;
            clearTimeout(delay);
            if(!seen.has(host))remember(host,URL.createObjectURL(blob));
            showImage(seen.get(host));
          });
          delay=setTimeout(async()=>{
            if(ticket!==token)return;
            if(fix)await Promise.race([cached,new Promise(r=>setTimeout(r,45))]);
            if(ticket!==token||shot.hasAttribute('src'))return;
            requested=true;
            request(host,url,showImage,unavailable);
          },fix?0:85);
        }
      }
    }
    place();
  }
  function hide(){
    cancel();manual=false;pinned=false;current=-1;
    tip.classList.remove('on','is-fixed');svg.classList.remove('on');
    tip.setAttribute('aria-hidden','true');
  }
  const nearest = (e, px) => {
    const r = box.getBoundingClientRect();
    const vx = (e.clientX - r.left) / r.width * W;
    const vy = (e.clientY - r.top) / r.height * H;
    const limit = (px * W / r.width) ** 2;
    let best = -1, bestD = limit;
    for (let i = 0; i < firms.length; i++) {
      const dx = firms[i][0] - vx, dy = firms[i][1] - vy;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  };


  const tick=()=>{if(!manual&&visible&&!still.matches&&!document.hidden&&firms.length)draw(Math.floor(Math.random()*firms.length))};
  function start(data){
    firms=data.f;W=data.w;H=data.h;
    svg.setAttribute('viewBox','0 0 '+W+' '+H);
    box.append(svg,tip);setup();
    box.addEventListener('pointermove',e=>{
      if(e.pointerType==='touch'||pinned)return;
      const i=nearest(e,10);box.style.cursor=i<0?'':'pointer';
      if(i>=0)draw(i,true);else if(current>=0)hide();
    });
    box.addEventListener('pointerleave',e=>{if(!pinned&&e.pointerType!=='touch')hide()});
    box.addEventListener('click',e=>{
      if(tip.contains(e.target))return;
      const i=nearest(e,e.pointerType==='touch'?18:11);
      if(i<0||(pinned&&i===current))hide();else draw(i,true,true);
    });
    close.onclick=()=>{hide();box.focus({preventScroll:true})};
    box.addEventListener('keydown',e=>{
      if(e.target!==box)return;
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();draw((last+(e.key==='ArrowRight'?1:-1)+firms.length)%firms.length,true);
      }else if(e.key==='Enter'&&last>=0){e.preventDefault();draw(last,true,true)}
    });
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&manual){if(tip.contains(document.activeElement))box.focus({preventScroll:true});hide()}});
    document.addEventListener('pointerdown',e=>{if(!box.contains(e.target)&&manual)hide()});
    box.addEventListener('focusout',e=>{if(!box.contains(e.relatedTarget)&&manual)hide()});
    new ResizeObserver(place).observe(box);
    tick();timer=setInterval(tick,2600);
  }

  let loading=false;
  const io=new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;
    if(!visible)hide();
  });
  const preload=new IntersectionObserver(entries=>{
    if(!entries[0].isIntersecting||loading||firms.length)return;
    loading=true;
    fetch('/assets/data/firms.json?v=2').then(response=>{
      if(!response.ok)throw Error();
      return response.json();
    }).then(data=>{
      start(data);
      preload.disconnect();
    }).catch(()=>{loading=false});
  },{rootMargin:'650px 0px'});
  preload.observe(box);
  io.observe(box);
})();
