/* Offline prepublication cross-page checks. Run from any directory: node build/check-consistency.js */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const base=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8');
const plain=s=>s.replace(/<[^>]+>/g,'').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/\s+/g,' ').trim();
// Baseline verified 19–20 December 2026. Update only with source evidence.
const expectedVisaYear='2028', fares={bus:5250,svp:6300,svpBus:6405,busSvp:5145};
const pages=['index.html','en/index.html','cn/index.html'];
for(const page of pages){
 const html=read(page),blocks=[];
 const languageNav=html.match(/<div class="language-switch"[^>]*>([\s\S]*?)<\/div>/)?.[1];
 assert(languageNav, page+': visible language navigation');
 const languageLinks=[...languageNav.matchAll(/<a href="([^"]+)" lang="([^"]+)" hreflang="([^"]+)"[^>]*>([^<]+)<\/a>/g)];
 assert.deepEqual(languageLinks.map(m=>[m[1],m[2],m[3],m[4]]),[['/','ru','ru','RU'],['/en/','en','en','EN'],['/cn/','zh-Hans','zh-Hans','中文']],page+': all three direct links');
 const own=page==='index.html'?'/':page==='en/index.html'?'/en/':'/cn/';
 assert.equal(languageLinks.filter(m=>m[0].includes('aria-current="page"')).length,1,page+': exactly one current language');
 assert(languageLinks.find(m=>m[1]===own)[0].includes('aria-current="page"'),page+': correct current locale');
 assert(!html.includes('id="lang-btn"')&&!html.includes("localStorage.getItem('atlas-lang')"),page+': no two-language toggle or saved-language override');
 assert(!/<form\b[^>]*coop|coop-form|formEndpoint|ilab-form\.79638134017z\.workers\.dev|Заявка идёт через сервисы за пределами России|俄罗斯境外的服务|services outside Russia/i.test(html),page+': contact-only feedback');
 assert(/<a class="btn btn-primary coop-contact-link" href="https:\/\/t\.me\/evgen_isch"/.test(html),page+': personal Telegram link');
 assert(html.includes("form-action 'none'"),page+': no form submission');
 for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){
  if(m[1].includes('application/ld+json'))blocks.push(JSON.parse(m[2]));else if(!m[1].includes('src='))new vm.Script(m[2],{filename:page});
 }
 const find=t=>blocks.find(b=>b['@type']===t);
 const faq=find('FAQPage');assert(faq,`${page}: FAQ schema`);
 const visible=[...html.matchAll(/<details class="faq"><summary>([\s\S]*?)<\/summary>\s*<div class="faq-a">([\s\S]*?)<\/div>/g)];
 assert.equal(visible.length,faq.mainEntity.length,`${page}: FAQ count`);
 visible.forEach((m,i)=>{assert.equal(plain(m[1]),faq.mainEntity[i].name,`${page}: question ${i}`);assert.equal(plain(m[2]),faq.mainEntity[i].acceptedAnswer.text,`${page}: answer ${i}`);});
 const visa=html.match(/<div class="hh-visa">([\s\S]*?)<\/p>/)?.[1];assert(visa&&visa.includes(expectedVisaYear)&&!visa.includes('2027'),`${page}: visa block`);
 assert(visible[0][2].includes(expectedVisaYear)&&!visible[0][2].includes('2027'),`${page}: visa FAQ`);
 const how=find('HowTo');assert(how?.step[0].text.includes(expectedVisaYear)&&!how.step[0].text.includes('2027'),`${page}: visa HowTo`);assert(!how.estimatedCost,`${page}: stale HowTo cost`);
 for(const [key,amount] of Object.entries(fares))assert(new RegExp(`${key}:\\{label:'[^']+',cost:${amount}\\}`).test(html),`${page}: ${key} fare`);
 assert(html.includes('setView([50.266,127.535],13)')&&html.includes('map-fit-all'),`${page}: map zoom/control`);
 const mapLead=html.match(/<section[^>]*id="map-s"[^>]*>[\s\S]*?<p class="section-lead" style="margin:0">([^<]+)/)?.[1];
 const goLead=html.match(/<section[^>]*id="go"[^>]*>[\s\S]*?<p class="section-lead">([^<]+)/)?.[1];
 assert(mapLead&&/крупный масштаб|closer zoom|放大市中心/.test(mapLead)&&goLead&&/5 595|5,595|5595/.test(goLead),`${page}: section leads`);
 assert(html.includes('>${i+1}</text>')&&!html.includes(">'+(i+1)+'</text>"),`${page}: story marker`);
 for(const link of ['/stati/medical-tourism-heihe.html','/stati/checklist-lechenie-zubov-v-heihe.html'])assert(html.includes(`href="${link}"`)&&fs.existsSync(path.join(base,link.slice(1))),`${page}: medical link ${link}`);
 assert.equal((html.match(/id="medical-tourism"/g)||[]).length,1,`${page}: medical section`);
 const events=JSON.parse(html.match(/const FALLBACK_EVENTS = (\[[\s\S]*?\n\s*\]);/)[1]);
 const eventHashes=new Set(),eventImages=new Set();
 for(const e of events){assert(e.img&&e.ialt&&e.local?.en?.ialt&&e.local?.zh?.ialt,`${page}: event photo and localized alt: ${e.title}`);const image=path.join(base,'assets/photo',e.img+'.jpg');assert(fs.existsSync(image),`${page}: missing event image ${e.img}`);assert(!eventImages.has(e.img),`${page}: repeated event image ${e.img}`);eventImages.add(e.img);eventHashes.add(crypto.createHash('sha256').update(fs.readFileSync(image)).digest('hex'));if(e.imageKind==='ai')assert(html.includes("e.imageKind==='ai'?labels.illustration:labels.archive"));}
 assert.equal(eventHashes.size,events.length,`${page}: event photo file hashes unique`);
 const dishes=[...html.matchAll(/<img class="dish-photo" src="([^"]+)" alt="([^"]+)"/g)];
 assert.equal(dishes.length,8,`${page}: eight static dish photos`);
 const hashes=new Set();for(const m of dishes){assert(m[2].length>=(page.startsWith('cn/')?5:9),`${page}: descriptive food alt`);const file=path.join(base,m[1].slice(1));assert(fs.existsSync(file),`${page}: food photo ${m[1]}`);hashes.add(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'));}
 assert.equal(hashes.size,8,`${page}: distinct dish photos`);
 assert.equal((html.match(/class="ba(?: ba-landscape)?" id="ba(?:-[^"]+)?"/g)||[]).length,10,`${page}: ten historical sliders`);
 for(const b of ['vokzal','mavritaniya','sud','churin','gimnaziya-m','larin','gimnaziya','1812','seminariya'])for(const era of ['old','now'])assert(html.includes(`src="/assets/photo/bldg-${b}-${era}.jpg"`)&&fs.existsSync(path.join(base,`assets/photo/bldg-${b}-${era}.jpg`)),`${page}: historical ${b}-${era}`);
 assert.equal((html.match(/<details class="ba-card">/g)||[]).length,9,`${page}: nine collapsed comparisons`);
 const pointSource=html.match(/const POINTS = \[([\s\S]*?)\];/);assert(pointSource,`${page}: map points`);
 const points=vm.runInNewContext('['+pointSource[1]+']');assert.equal(points.length,24);assert(points.some(p=>p.id===15&&p.name==='Амурский динопарк'));assert(points.some(p=>p.id===24&&p.name==='Дом российско-китайской дружбы'));
 assert.equal(new Set(points.map(p=>p.id)).size,24,`${page}: unique map IDs`);
 assert.equal((html.match(/class="factc-photo"/g)||[]).length,14,`${page}: 14 facts photos`);
 // Exercise ten independent sliders.
 const slider=html.match(/\/\* ---------- СЛАЙДЕР ДО\/ПОСЛЕ ---------- \*\/\s*([\s\S]*?)(?=\/\* ---------- LIGHTBOX)/)?.[1];assert(slider,`${page}: slider code`);
 const mock=()=>{const data={'.ba-top':{style:{}},'.ba-line':{style:{}},'.ba-knob':{style:{}},'input[type=range]':{value:50,addEventListener(t,f){this.onInput=f;}}};return {data,querySelector:k=>data[k]};};
 const sliders=Array.from({length:10},mock);vm.runInNewContext(slider,{document:{querySelectorAll:()=>sliders}});sliders[2].data['input[type=range]'].value=73;sliders[2].data['input[type=range]'].onInput();assert.equal(sliders[2].data['.ba-line'].style.left,'73%');assert.equal(sliders[0].data['.ba-line'].style.left,'50%');
 assert(html.includes('medical-heihe-illustration.jpg'),`${page}: relevant medical picture`);
 console.log(`PASS ${page}: JS, schema, FAQ, visa, fares, map, medical links`);
}
for(const f of ['lang-en.js','lang-zh.js','build/build-lang.js'])new vm.Script(read(f),{filename:f});
const sitemap=read('sitemap.xml');for(const suffix of ['','en/','cn/']) assert(sitemap.includes(`<loc>https://visitblg.ru/${suffix}</loc>`));
for(const [slug,img] of [['medical-tourism-heihe','medical-heihe-illustration'],['medicinskiy-turizm-v-heihe','medical-heihe-reception'],['stomatologiya-v-heihe','medical-heihe-dental-consult'],['skolko-stoit-lechenie-zubov-v-heihe','medical-heihe-price-plan'],['checklist-lechenie-zubov-v-heihe','medical-heihe-checklist']]){
 const file=`stati/${slug}.html`,imgUrl=`https://visitblg.ru/assets/photo/${img}.jpg`,html=read(file);
 assert(sitemap.includes(`<loc>https://visitblg.ru/${file}</loc>`),`${file}: sitemap entry`);
 assert(html.includes(`content="${imgUrl}"`)&&html.includes(`src="/assets/photo/${img}.jpg"`)&&sitemap.includes(`<image:loc>${imgUrl}</image:loc>`),`${file}: cover, OG and sitemap`);
 assert(fs.existsSync(path.join(base,'assets/photo',img+'.jpg')),`${file}: image file`);
}
assert(read('llms.txt').includes(`31.12.${expectedVisaYear}`));
assert(!/за пределами России|Cloudflare Workers|Форма отправляет заявку/.test(read('privacy.html')));assert(read('privacy.html').includes('https://t.me/evgen_isch'));assert(!/На странице есть форма «Сотрудничество»/.test(read('llms.txt')));
console.log('PASS dictionaries, language builder, sitemap, llms.txt, contact-only feedback');
