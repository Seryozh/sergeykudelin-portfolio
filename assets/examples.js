(()=>{
 const dlg=document.querySelector('.example-viewer'), pic=dlg.querySelector('img');
 const wrap=dlg.querySelector('.example-body');
 document.querySelectorAll('[data-example]').forEach(link=>link.addEventListener('click',e=>{
   if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!dlg.showModal)return;
   e.preventDefault();
   const key=link.dataset.example, source=document.getElementById(key).querySelector('img');
   dlg.querySelector('strong').textContent=key==='creators-profile'?'Creators · A doctor’s speaking style and suggested topics':'FutureClinic · Personalized invitation';
   pic.src=source.src;pic.alt=source.alt;pic.classList.remove('fullsize');
   dlg.showModal();wrap.scrollTo(0,0);
 }));
 dlg.querySelector('button').onclick=()=>dlg.close();
 dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
 pic.onclick=e=>{
  const r=pic.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
  const zoom=pic.classList.toggle('fullsize');
  wrap.scrollTo(zoom?x*pic.clientWidth-wrap.clientWidth/2:0,zoom?y*pic.clientHeight-wrap.clientHeight/2:0);
 };
})();
