/* Амур Атлас: approved visual kept as a draft. Activation requires verified
   advertiser/offer information, issued ERID and compliant marking. Disabled
   state adds no ad markup or analytics. Source image is a generated illustration;
   only its right-hand picture region is shown by CSS, main text is live HTML. */
(function () {
  'use strict';
  const CAMPAIGN = Object.freeze({enabled:false,erid:'',creative:Object.freeze({
    verified:false, advertiser:'',
    headline:'Лечение зубов в Хэйхэ',
    offer:'Весь спектр стоматологических услуг',
    cta:'Узнать подробности',
    warning:'Имеются противопоказания. Необходима консультация специалиста.',
    image:'/assets/enomed-heihe-approved.webp',
    imageAlt:'ИИ-иллюстрация: улыбающаяся женщина на китайской улице, не фотография пациентки'
  })});
  const ID = 111773809, VIEW = 'enomed_banner_view', CLICK = 'enomed_banner_click';
  const HOST = 'https://eno-med.ru/';
  const CSS = ".atlas-enomed{box-sizing:border-box;width:min(calc(100% - 32px),1100px);margin:28px auto;border:1px solid #d7e3db;border-radius:22px;overflow:hidden;background:#f4f1df;color:#153b31;font:15px/1.5 system-ui,-apple-system,\"Segoe UI\",sans-serif}.atlas-enomed *{box-sizing:border-box}.atlas-enomed__link{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);text-decoration:none!important;color:inherit!important;background:linear-gradient(115deg,#fdf5e4,#e2eddf)}.atlas-enomed__link:focus-visible{outline:3px solid #076a68;outline-offset:-5px}.atlas-enomed__content{padding:clamp(20px,3.5vw,40px);display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:12px}.atlas-enomed__title{font-family:Georgia,serif;font-size:clamp(27px,4.1vw,48px);font-weight:700;line-height:1.08;letter-spacing:-.035em;color:#153b31;margin:0}.atlas-enomed__offer{font-size:clamp(17px,2.05vw,22px);line-height:1.35;color:#153b31;margin:0}.atlas-enomed__cta{margin-top:5px;padding:11px 20px;background:#07584f;color:white;border-radius:999px;font-weight:750;line-height:1.4}.atlas-enomed__link:hover .atlas-enomed__cta{background:#00463f}.atlas-enomed__art{position:relative;overflow:hidden;aspect-ratio:1.65;min-width:0;min-height:100%;background:#e0e9da}.atlas-enomed__art img{position:absolute;display:block;max-width:none;width:200%;height:114.4%;right:0;top:0;object-fit:fill}.atlas-enomed__foot{background:#f7f7ef;border-top:1px solid #d7e3db;color:#153b31;padding:12px 19px;font-size:13px;line-height:1.4}.atlas-enomed__warning{display:block;font-weight:600;margin-bottom:7px;min-height:28px;font-size:14px}.atlas-enomed__mark{display:block;overflow-wrap:anywhere;font-size:12px;line-height:1.5;font-weight:600;color:#284d43}@media(max-width:620px){.atlas-enomed{width:100%;margin:20px auto;border-radius:14px}.atlas-enomed__link{grid-template-columns:1fr}.atlas-enomed__content{padding:20px;gap:9px}.atlas-enomed__art{grid-row:1;min-height:0;aspect-ratio:1.65}.atlas-enomed__title{font-size:30px}.atlas-enomed__offer{font-size:18px}.atlas-enomed__foot{padding:12px 14px}}";
  // A shorter card exclusively for the homepage; article styling stays unchanged.
  const HOME_CSS = ".atlas-enomed--home{margin:18px auto 30px;border-radius:16px}.atlas-enomed--home .atlas-enomed__link{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);min-height:144px}.atlas-enomed--home .atlas-enomed__content{padding:15px clamp(18px,3vw,30px);gap:5px}.atlas-enomed--home .atlas-enomed__title{font-size:clamp(24px,2.8vw,34px);line-height:1.12}.atlas-enomed--home .atlas-enomed__offer{font-size:clamp(15px,1.7vw,19px);line-height:1.3}.atlas-enomed--home .atlas-enomed__cta{margin-top:5px;padding:8px 16px;font-size:14px}.atlas-enomed--home .atlas-enomed__art{aspect-ratio:auto;min-height:144px}.atlas-enomed--home .atlas-enomed__art img{width:200%;height:114.4%;object-fit:cover;object-position:65% 38%}.atlas-enomed--home .atlas-enomed__foot{padding:9px 16px 10px}.atlas-enomed--home .atlas-enomed__warning{font-size:13px;line-height:1.4;margin-bottom:4px;min-height:22px}.atlas-enomed--home .atlas-enomed__mark{font-size:12px}@media(max-width:620px){.atlas-enomed--home{width:calc(100% - 24px);margin:14px auto 24px}.atlas-enomed--home .atlas-enomed__link{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);min-height:140px}.atlas-enomed--home .atlas-enomed__art{grid-row:1;grid-column:2;min-height:140px}.atlas-enomed--home .atlas-enomed__content{grid-row:1;grid-column:1;padding:12px;gap:6px}.atlas-enomed--home .atlas-enomed__title{font-size:clamp(20px,4.9vw,26px)}.atlas-enomed--home .atlas-enomed__offer{font-size:14px}.atlas-enomed--home .atlas-enomed__cta{padding:8px 11px;font-size:13px}.atlas-enomed--home .atlas-enomed__foot{padding:9px 12px}.atlas-enomed--home .atlas-enomed__art img{object-position:65% top}}";

  function valid(camp) {
    if(camp?.enabled!==true || !/^[A-Za-z0-9_-]{5,100}$/.test(camp.erid||'')) return false;
    const c=camp.creative;
    return !!c && c.verified===true && ['advertiser','headline','offer','cta','warning','image','imageAlt'].every(key=>typeof c[key]==='string'&&c[key].trim()) &&
      /^\/assets\/[A-Za-z0-9_./-]+\.(jpeg|jpg|webp|png)$/i.test(c.image)&&!c.image.includes('..');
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
      const root=el('aside','atlas-enomed'+(meta.placement==='home'?' atlas-enomed--home':''));root.setAttribute('aria-label','Партнёрское предложение');
      const a=el('a','atlas-enomed__link');a.href=destination(camp.erid,meta.placement,meta.page);a.target='_blank';a.rel='sponsored noopener';
      const content=el('div','atlas-enomed__content');
      content.append(el('p','atlas-enomed__title',c.headline),el('p','atlas-enomed__offer',c.offer),
        el('span','atlas-enomed__cta',c.cta+' →'));
      const art=el('div','atlas-enomed__art');
      if(c.image){art.textContent='';const img=doc.createElement('img');img.src=c.image;img.alt=c.imageAlt;img.loading='lazy';img.decoding='async';art.append(img)}
      a.append(content,art);
      const foot=el('div','atlas-enomed__foot');foot.append(el('span','atlas-enomed__warning',c.warning),el('span','atlas-enomed__mark','Реклама · '+c.advertiser+' · erid: '+camp.erid));
      root.append(a,foot);
      if(count===0){const style=doc.createElement('style');style.textContent=CSS+HOME_CSS;doc.head.append(style);metrika(win,doc)}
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
