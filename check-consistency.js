/* Offline prepublication cross-page checks. Run from any directory: node build/check-consistency.js */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8');
const plain=s=>s.replace(/<[^>]+>/g,'').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/\s+/g,' ').trim();
// Baseline verified 19–20 December 2026. Update only with source evidence.
const expectedVisaYear='2028', fares={bus:5250,svp:6300,svpBus:6405,busSvp:5145};
const pages=['index.html','en/index.html','cn/index.html'];
for(const page of pages){
 const html=read(page),blocks=[];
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
 console.log(`PASS ${page}: JS, schema, FAQ, visa, fares, map, medical links`);
}
for(const f of ['lang-en.js','lang-zh.js','build/build-lang.js'])new vm.Script(read(f),{filename:f});
const sitemap=read('sitemap.xml');for(const suffix of ['','en/','cn/']) assert(sitemap.includes(`<loc>https://visitblg.ru/${suffix}</loc>`));
assert(read('llms.txt').includes(`31.12.${expectedVisaYear}`));
console.log('PASS dictionaries, language builder, sitemap, llms.txt');
