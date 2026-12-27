/* Амур Атлас: one shared campaign; deliberately inactive until an issued ERID
   and the approved creative are supplied. No ad markup or extra analytics
   requests are produced in the disabled state. */
(function () {
  'use strict';
  const CAMPAIGN = Object.freeze({enabled:false,erid:'',creative:null});
  const ID = 111773809, VIEW = 'enomed_banner_view', CLICK = 'enomed_banner_click';
  const HOST = 'https://eno-med.ru/';
  const CSS = '.atlas-enomed{box-sizing:border-box;width:min(calc(100% - 32px),1100px);margin:28px auto;border:1px solid #d7e3e7;border-radius:20px;overflow:hidden;background:#eef6f6;color:#163e42;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 12px 32px #193e4714}.atlas-enomed *{box-sizing:border-box}.atlas-enomed__link{display:grid;grid-template-columns:minmax(0,1.18fr) minmax(0,1fr);min-height:260px;text-decoration:none!important;color:inherit!important}.atlas-enomed__link:focus-visible{outline:3px solid #076a68;outline-offset:-5px}.atlas-enomed__content{padding:27px 28px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:9px}.atlas-enomed__mark{font-size:12px;font-weight:600;color:#466d71;overflow-wrap:anywhere}.atlas-enomed__title{font-size:clamp(26px,3.4vw,40px);font-weight:800;line-height:1.13;letter-spacing:-.034em;color:#103c40;margin:0}.atlas-enomed__offer{font-size:clamp(17px,2.05vw,24px);font-weight:750;line-height:1.25;color:#096664;margin:0}.atlas-enomed__details{font-size:14px;line-height:1.5;color:#385b60;margin:0}.atlas-enomed__cta{margin-top:7px;padding:12px 18px;background:#076a68;color:white;border-radius:10px;font-weight:750}.atlas-enomed__link:hover .atlas-enomed__cta{background:#004b49}.atlas-enomed__art{min-height:100%;position:relative;overflow:hidden;display:grid;place-items:center;text-align:center;padding:24px;background:linear-gradient(140deg,#dceceb,#bcd9d6);color:#145a59;font-size:clamp(38px,5vw,64px);font-weight:750;letter-spacing:-.065em;line-height:1.08}.atlas-enomed__art img{width:100%;height:100%;object-fit:cover;position:absolute;inset:0;object-position:center 46%}.atlas-enomed__foot{background:#fff;border-top:1px solid #d7e3e7;color:#395659;padding:10px 19px 13px;font-size:12px;line-height:1.5}.atlas-enomed__warning{display:block;font-weight:700;color:#233f43;margin-bottom:3px;min-height:25px}@media(max-width:620px){.atlas-enomed{width:100%;margin:20px auto;border-radius:14px}.atlas-enomed__link{min-height:0;grid-template-columns:1fr}.atlas-enomed__content{padding:18px;gap:8px}.atlas-enomed__art{height:152px;min-height:0;grid-row:1}.atlas-enomed__title{font-size:28px}.atlas-enomed__offer{font-size:19px}.atlas-enomed__foot{padding:10px 13px;font-size:12px}}';

  function valid(camp) {
    if(camp?.enabled!==true || !/^[A-Za-z0-9_-]{5,100}$/.test(camp.erid||'')) return false;
    const c=camp.creative;
    return !!c && ['advertiser','headline','offer','details','cta','warning','qualification'].every(key=>typeof c[key]==='string'&&c[key].trim()) &&
      (!c.image || /^\/assets\/[A-Za-z0-9_./-]+\.(jpeg|jpg|webp|png)$/i.test(c.image)&&!c.image.includes('..')&&typeof c.imageAlt==='string');
  }
  function destination(erid,placement,page) {
    const u=new URL(HOST);
    for(const [k,v] of Object.entries({utm_source:'visitblg',utm_medium:'banner',utm_campaign:'enomed',utm_content:placement==='home'?'homepage':'article_'+page,erid})) u.searchParams.set(k,v);
    return u.href;
  }
  function metadata(slot) {
    const {enomedSlot:placement,enomedPage:page}=slot.dataset;
    if(!/^[a-z0-9-]+$/.test(page||'')||!['home','article_end'].includes(placement))return null;
    return {placement,page};
  }
  function metrika(win,doc) {
    // Most pages already have the site's own initialized counter.
    // Only initialize missing counters, and only on enabled campaign pages.
    if(typeof win.ym==='function')return;
    win.ym=function(){(win.ym.a=win.ym.a||[]).push(arguments)};win.ym.l=Date.now();
    const tag=doc.createElement('script');tag.async=true;tag.src='https://mc.yandex.ru/metrika/tag.js?id='+ID;doc.head.appendChild(tag);
    win.ym(ID,'init',{ssr:true,webvisor:false,clickmap:false,trackLinks:false,accurateTrackBounce:true,referrer:doc.referrer,url:win.location.href});
  }
  function track(root,a,win,doc,send) {
    let ratio=0,timer=null,counted=false,observer;
    const stop=()=>{if(timer!==null)win.clearTimeout(timer);timer=null};
    const visible=()=>ratio>=0.5&&doc.visibilityState==='visible';
    const check=()=>{
      if(counted||!visible())return stop();
      if(timer!==null)return;
      timer=win.setTimeout(()=>{timer=null;if(counted||!visible())return;counted=true;send(VIEW);observer?.disconnect()},1000);
    };
    if('IntersectionObserver' in win){
      observer=new win.IntersectionObserver(entries=>{for(const e of entries)if(e.target===root){ratio=e.isIntersecting?e.intersectionRatio:0;check()}},{threshold:[0,0.5,1]});
      observer.observe(root);
      doc.addEventListener('visibilitychange',()=>{stop();if(!counted&&doc.visibilityState==='visible'){ratio=0;observer.unobserve(root);observer.observe(root)}});
    }
    a.addEventListener('click',()=>send(CLICK));
    a.addEventListener('auxclick',e=>{if(e.button===1)send(CLICK)});
  }
  function launch(win,doc,camp=CAMPAIGN) {
    // Fail closed before adding any DOM, styles, URL, or analytics.
    if(!valid(camp))return 0;
    let count=0;
    for(const slot of doc.querySelectorAll('[data-enomed-slot]')){
      const meta=metadata(slot);if(!meta||slot.dataset.enomedMounted==='yes')continue;
      const expected=meta.placement==='home'?['/','/index.html']:[`/stati/${meta.page}/`,`/stati/${meta.page}/index.html`,`/stati/${meta.page}.html`];
      if(!expected.includes(win.location.pathname))continue;
      const c=camp.creative;
      const el=(tag,cls,text)=>{const e=doc.createElement(tag);e.className=cls;if(text)e.textContent=text;return e};
      const root=el('aside','atlas-enomed');root.setAttribute('aria-label','Партнёрское предложение');
      const a=el('a','atlas-enomed__link');a.href=destination(camp.erid,meta.placement,meta.page);a.target='_blank';a.rel='sponsored noopener';
      const content=el('div','atlas-enomed__content');
      content.append(el('span','atlas-enomed__mark','Реклама · '+c.advertiser+' · erid: '+camp.erid),
        el('p','atlas-enomed__title',c.headline),el('p','atlas-enomed__offer',c.offer),
        el('p','atlas-enomed__details',c.details),el('span','atlas-enomed__cta',c.cta+' →'));
      const art=el('div','atlas-enomed__art',c.brand||c.advertiser);
      if(c.image){art.textContent='';const img=doc.createElement('img');img.src=c.image;img.alt=c.imageAlt;img.loading='lazy';img.decoding='async';art.append(img)}
      a.append(content,art);
      const foot=el('div','atlas-enomed__foot');foot.append(el('span','atlas-enomed__warning',c.warning),doc.createTextNode(c.qualification));
      root.append(a,foot);
      if(count===0){const style=doc.createElement('style');style.textContent=CSS;doc.head.append(style);metrika(win,doc)}
      slot.append(root);slot.hidden=false;slot.removeAttribute('aria-hidden');slot.dataset.enomedMounted='yes';
      if(meta.page==='medical-tourism-heihe'){
        for(const note of doc.querySelectorAll('.a-meta span')) if(note.textContent.trim()==='Без рекламы клиник и посредников')note.textContent='Редакционный материал; реклама обозначена отдельно';
      }
      const send=goal=>{try{win.ym(ID,'reachGoal',goal,{enomed:{event:goal===VIEW?'view':'click',placement:meta.placement,page:meta.page}})}catch(e){/* analytics must not interrupt navigation */}};
      track(root,a,win,doc,send);count++;
    }
    return count;
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={valid,destination,metadata,track,launch,CAMPAIGN};
  else launch(window,document);
})();
