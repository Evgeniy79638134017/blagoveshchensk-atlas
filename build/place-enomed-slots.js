'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const HUB = 'stati/medical-tourism-heihe.html';
// Mixed-city seasonal guide includes substantial actual China trip planning.
const MIXED_GUIDES = new Set(['stati/kogda-ehat-v-blagoveshchensk/index.html']);
const START = '<!-- ENOMED:SLOT:START -->', END = '<!-- ENOMED:SLOT:END -->';
const HOME_ANCHOR = '<!-- MEDICAL:END -->';
const SCRIPT = '/assets/enomed-banner.js';
const slotRE = /\n?<!-- ENOMED:SLOT:START -->[\s\S]*?<!-- ENOMED:SLOT:END -->\n?/g;
const pageList = sitemap => [...sitemap.matchAll(/<loc>https:\/\/visitblg\.ru\/(stati\/[a-z0-9-]+(?:\/|\.html))<\/loc>/g)].map(m=>m[1].endsWith('/')?m[1]+'index.html':m[1]);

function classify(file, html) {
  if (file === 'index.html') return 'home';
  if (file === 'stati/index.html') return null;
  if (!/^stati\/[a-z0-9-]+(?:\/index\.html|\.html)$/.test(file)) return null;
  const eyebrow = html.match(/<span\s+class=["']eyebrow["'][^>]*>\s*([^<]+)/i)?.[1] || '';
  const title = html.match(/<title[^>]*>([^<]+)/i)?.[1] || '';
  const h1 = (html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ');
  const explicitlyHeihe = /<meta\s+name=["']atlas-topic["']\s+content=["'](?:medical-tourism-heihe|heihe-travel|china-travel)["']\s*\/?\s*>/i.test(html);
  const mainTopic = /(?:Х[эе]йх[эе]|\bHeihe\b|(?:поездк[а-яё]*|путешеств[а-яё]*|границ[а-яё]*|виз[а-яё]*|документ[а-яё]*|маршрут[а-яё]*|китайск[а-яё]* Новый год)[^.!?]{0,60}(?:Кита[йяюем]|КНР))/i;
  return file === HUB || MIXED_GUIDES.has(file) || explicitlyHeihe ||
    mainTopic.test(title) || mainTopic.test(h1) || /медицинский туризм|медицинск[а-яё]* поездк/i.test(eyebrow) ? 'article_end' : null;
}

function slug(file) {
  if (file === 'index.html') return 'homepage';
  const match=file.match(/^stati\/([a-z0-9-]+)(?:\/index\.html|\.html)$/);
  if(!match) throw new Error('Invalid article path: '+file);
  return match[1];
}

// For the five earlier articles, prepare only the same Metrika CSP allowlist
// already used in all new articles. No tag or external requests until activation.
function analyticsPolicy(html) {
  if (html.includes('111773809')) return html;
  const csp=html.match(/<meta\b[^>]*http-equiv="Content-Security-Policy"[^>]*content="([^"]*)"[^>]*>/i);
  assert(csp,'Missing existing Content-Security-Policy');
  const rules=new Map(csp[1].split(';').map(x=>x.trim()).filter(Boolean).map(x=>{const [k,...v]=x.split(/\s+/);return [k,v]}));
  for(const [key,values] of Object.entries({
    'script-src':['https://mc.yandex.ru','https://yastatic.net'],
    'img-src':['https://mc.yandex.ru'],
    'connect-src':["'self'",'https://mc.yandex.ru','https://yastatic.net','wss://mc.yandex.ru'],
    'frame-src':['https://mc.yandex.ru']
  })) {
    const old=rules.get(key)||[];
    rules.set(key,[...new Set([...old,...values])]);
  }
  const next=[...rules].map(([k,v])=>[k,...v].join(' ')).join('; ');
  return html.replace(csp[0],csp[0].replace(csp[1],next));
}
function patch(file,html) {
  const placement=classify(file,html);
  if(!placement) { assert(!html.includes(START),file+': unexpected Heihe banner slot'); return html; }
  const starts=html.split(START).length-1, ends=html.split(END).length-1;
  assert.equal(starts,ends,file+': broken markers');
  assert(starts<=1,file+': duplicate slots');
  const clean=html.replace(slotRE,'\n');
  const anchor=placement==='home'?HOME_ANCHOR:'</article>';
  assert.equal(clean.split(anchor).length,2,file+': exactly one insertion anchor is required');
  const slot=START+'\n<div hidden aria-hidden="true" data-enomed-slot="'+placement+'" data-enomed-page="'+slug(file)+'"></div>\n<script src="'+SCRIPT+'" defer></script>\n'+END;
  const result=clean.replace(anchor,anchor+'\n'+slot+'\n');
  // Use a stable insertion layout on second runs, with original whitespace retained.
  const normalized=result.replace(END+'\n\n',END+'\n');
  return placement==='article_end'?analyticsPolicy(normalized):normalized;
}
function run(root,write=false) {
  const sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
  const files=['index.html',...pageList(sitemap)], results=[];
  for(const file of files) {
    const abs=path.join(root,file), before=fs.readFileSync(abs,'utf8'), after=patch(file,before);
    if(classify(file,before)) {
      results.push({file,placement:classify(file,before),changed:before!==after});
      if(write&&before!==after) fs.writeFileSync(abs,after,'utf8');
    }
  }
  if(!write) assert(!results.some(x=>x.changed),'Missing/outdated Enomed slots: '+results.filter(x=>x.changed).map(x=>x.file).join(', ')+'; run node build/place-enomed-slots.js --write');
  return results;
}
if(require.main===module) {
  const results=run(path.resolve(__dirname,'..'),process.argv.includes('--write'));
  console.log('Enomed slots: '+results.length+' (home + '+(results.length-1)+' Heihe-related articles)');for(const r of results) console.log(r.placement+' '+r.file);
}
module.exports={pageList,classify,slug,patch,run};
