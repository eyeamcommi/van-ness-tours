
(function(){
 const T=window.TOUR, $=id=>document.getElementById(id);
 const byId=Object.fromEntries(T.scenes.map(s=>[s.id,s]));
 const floorNames={down:'Downstairs',up:'Upstairs',main:'Main floor'};
 let viewer=null,current=null,busy=false,rotating=false,first=true;
 const mobile=matchMedia('(max-width:700px), (pointer:coarse)').matches;
 let quality=mobile?'4k':'8k';
 try{
   const c=document.createElement('canvas'),gl=c.getContext('webgl')||c.getContext('experimental-webgl');
   if(gl && gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096)quality='4k';
   const lose=gl&&gl.getExtension('WEBGL_lose_context');if(lose)lose.loseContext();
 }catch(e){quality='4k';}
 $('quality').value=quality;
 document.title=T.title+' — 360° Walkthrough';
 $('title').textContent=T.title;
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const asset=(s,suffix)=>'/__cursor/assets/601/assets/'+s.id+'_'+suffix+'.jpg?v=leveled1';
 function preload(url){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(new Error('Unable to load '+url));im.src=url;});}
 function setRotation(on){
   rotating=on;$('rotate').classList.toggle('active',on);$('rotate').setAttribute('aria-pressed',String(on));
   if(viewer){if(on)viewer.startAutoRotate();else viewer.stopAutoRotate();}
 }
 function hotspots(s){
  return s.links.map(l=>({
   yaw:l.yaw,pitch:l.pitch,type:'custom',cssClass:'',
   createTooltipFunc:function(el){
    el.classList.add('nav-hotspot');el.setAttribute('role','button');el.tabIndex=0;
    const target=byId[l.to];el.setAttribute('aria-label','Go to '+target.name);
    const stairs=s.floor!==target.floor;
    const up=target.floor==='up';
    el.innerHTML='<span class="nav-ring"><svg viewBox="0 0 24 24"><path d="'+(stairs?(up?'M12 19V5m-6 6 6-6 6 6':'M12 5v14m-6-6 6 6 6-6'):'M12 19V5m-6 6 6-6 6 6')+'"/></svg></span><span class="nav-label"></span>';
    el.querySelector('.nav-label').textContent=stairs?(up?'Go upstairs':'Go downstairs'):target.name;
   },
   createTooltipArgs:null,
   clickHandlerFunc:function(){go(l.to);},
   id:l.to
  }));
 }
 function sceneConfig(s,q){
  return {type:'equirectangular',panorama:asset(s,q||quality),preview:asset(s,'preview'),
   yaw:s.yaw,pitch:-3,hfov:mobile?80:100,minHfov:35,maxHfov:110,
   minPitch:-75,maxPitch:85,hotSpots:hotspots(s),autoRotate:rotating?-2:0};
 }
 function renderUI(s){
  $('room').textContent=s.name;
  $('floorLabel').textContent=T.floors.length>1?floorNames[s.floor].toUpperCase():'ONE-LEVEL HOME';
  $('floors').style.display=T.floors.length>1?'flex':'none';
  $('floors').replaceChildren();
  for(const f of T.floors){
   const b=document.createElement('button');b.textContent=floorNames[f];b.className=f===s.floor?'active':'';
   b.setAttribute('aria-pressed',String(f===s.floor));
   b.onclick=()=>{if(f!==byId[current].floor)go(T.floorStarts[f]);else closeMobileRooms();};
   $('floors').appendChild(b);
  }
  $('thumbs').replaceChildren();
  for(const item of T.scenes.filter(x=>x.floor===s.floor)){
   const b=document.createElement('button');b.className='thumb'+(item.id===s.id?' active':'');b.title=item.name;b.setAttribute('role','listitem');
   b.innerHTML='<img alt="" loading="lazy"><span></span>';
   b.querySelector('img').src='/__cursor/assets/601/assets/'+item.id+'_thumb.jpg?v=leveled1';b.querySelector('span').textContent=item.name;
   b.onclick=()=>go(item.id);$('thumbs').appendChild(b);
  }
  const active=$('thumbs').querySelector('.active');
  if(active){const strip=$('thumbs');strip.scrollLeft=active.offsetLeft-strip.clientWidth/2+active.clientWidth/2;}
  $('roomlist').replaceChildren();
  for(const f of T.floors){
   if(T.floors.length>1){const h=document.createElement('div');h.className='roomgroup';h.textContent=floorNames[f];$('roomlist').appendChild(h);}
   for(const item of T.scenes.filter(x=>x.floor===f)){
    const b=document.createElement('button');b.className='roomitem'+(item.id===s.id?' active':'');
    b.innerHTML='<img alt="" loading="lazy"><span></span>';b.querySelector('img').src='/__cursor/assets/601/assets/'+item.id+'_thumb.jpg?v=leveled1';
    b.querySelector('span').textContent=item.name;b.onclick=()=>{closeMobileRooms();go(item.id)};
    $('roomlist').appendChild(b);
   }
  }
  $('count').textContent=T.scenes.length+' views';
 }
 function closeMobileRooms(){$('rooms').classList.remove('user-open','open');$('roomsToggle').setAttribute('aria-expanded','false');}
 async function go(id,force=false){
  if(busy||!byId[id]||(id===current&&!force))return;
  busy=true;
  const s=byId[id];
  try{
   let used=quality;
   try{await preload(asset(s,used));}
   catch(e){if(used==='8k'){used='4k';await preload(asset(s,used));}else throw e;}
   if(!first){$('fade').style.backgroundColor='#101820';$('fade').style.opacity='1';await sleep(260);}
   const preserve=force&&viewer?{yaw:viewer.getYaw(),pitch:viewer.getPitch(),hfov:viewer.getHfov()}:null;
   if(!first&&!force)rotating=false;
   const cfg=sceneConfig(s,used);
   if(preserve)Object.assign(cfg,preserve);
   const scenes={};scenes[id]=cfg;
   if(!viewer){
    viewer=pannellum.viewer('panorama',{
     default:{firstScene:id,sceneFadeDuration:0,autoLoad:true,autoRotateInactivityDuration:0,
      autoRotateStopDelay:0,showFullscreenCtrl:false,showZoomCtrl:true,showControls:true,
      keyboardZoom:true,mouseZoom:true,draggable:true,friction:0.12,escapeHTML:true},
     scenes:scenes
    });
   }else{
    viewer.removeScene(id);viewer.addScene(id,cfg);viewer.loadScene(id,cfg.pitch,cfg.yaw,cfg.hfov);
   }
   await new Promise((resolve)=>{
     let done=false;
     const finish=()=>{if(!done){done=true;viewer.off('load',finish);resolve();}};
     viewer.on('load',finish);setTimeout(finish,5000);
   });
   current=id;renderUI(s);
   try{history.replaceState(null,'','#'+id);}catch(e){}
   setRotation(rotating);
   await sleep(80);
   $('fade').style.opacity='0';$('loading').classList.add('done');
   first=false;
   for(const l of s.links.slice(0,2)){const target=byId[l.to];preload(asset(target,'preview')).catch(()=>{});}
  }catch(e){
   console.error(e);$('fade').style.opacity='0';$('loading').classList.remove('done');
   $('loadingText').textContent='Could not open this panorama. Check that the tour was fully extracted.';
  }finally{busy=false;}
 }
 function step(delta){
  if(!current||busy)return;
  const s=byId[current],list=T.scenes.filter(x=>x.floor===s.floor);
  const i=list.findIndex(x=>x.id===current);
  go(list[(i+delta+list.length)%list.length].id);
 }
 $('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
 $('rotate').onclick=()=>setRotation(!rotating);
 $('quality').onchange=e=>{if(busy){e.target.value=quality;return;}quality=e.target.value;go(current,true);};
 $('fullscreen').onclick=()=>{
  if(document.fullscreenElement)document.exitFullscreen();
  else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{});
 };
 $('hide').onclick=()=>document.body.classList.add('clean');
 $('restore').onclick=()=>document.body.classList.remove('clean');
 $('roomsToggle').onclick=()=>{const open=$('rooms').classList.toggle('user-open');$('rooms').classList.toggle('open',open);$('roomsToggle').setAttribute('aria-expanded',String(open));};
 $('panorama').addEventListener('pointerdown',()=>{if(rotating)setRotation(false);});
 $('panorama').addEventListener('wheel',()=>{if(rotating)setRotation(false);},{passive:true});
 document.addEventListener('keydown',e=>{
  if(e.target.matches('select,input'))return;
  if(e.key==='PageDown'||e.key===']')step(1);
  if(e.key==='PageUp'||e.key==='[')step(-1);
  if(e.key==='Enter'&&e.target.classList.contains('nav-hotspot'))e.target.click();
 });
 window.addEventListener('hashchange',()=>{const id=location.hash.slice(1);if(byId[id])go(id);});
 const initial=location.hash.slice(1);
 rotating=!matchMedia('(prefers-reduced-motion: reduce)').matches;

 document.querySelector('.rooms-head').addEventListener('click',()=>{
   closeMobileRooms();$('rooms').classList.add('desktop-closed');
   $('reopenRooms').style.display='block';
 });
 const reopen=document.createElement('button');reopen.id='reopenRooms';reopen.className='rooms-toggle';reopen.textContent='Rooms';
 reopen.style.display='none';document.body.appendChild(reopen);
 reopen.addEventListener('click',()=>{$('rooms').classList.remove('desktop-closed');reopen.style.display='none';});

 window.tourApp={go,get current(){return current},get viewer(){return viewer},get busy(){return busy},setRotation};
 go(byId[initial]?initial:T.start);
})();
