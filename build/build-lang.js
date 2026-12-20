/**
 * Сборщик языковых версий «Амур Атласа».
 *
 * Зачем он есть. Английская версия на сайте была только в браузере: движок
 * applyLang подменяет тексты по словарю, но включается по отметке в
 * localStorage. У поискового робота такой отметки нет — он всегда получает
 * русскую страницу. То есть для Яндекса, Google и ответов нейросетей
 * английской версии не существовало. Статические /en/ и /cn/ эту дыру
 * закрывают: отдельный URL, свой title, hreflang, обычная индексация.
 *
 * Что делает. Берёт index.html как единственный источник, применяет к нему тот
 * же словарь и по тем же селекторам (I18N_SEL), что и движок в браузере, —
 * поэтому расхождения между статикой и runtime-переводом быть не может.
 * Разметку schema.org для FAQ пересобирает из уже переведённого DOM: требование
 * поисковиков — микроразметка обязана дословно повторять видимый текст.
 *
 * Запуск из папки сайта:
 *     node build/build-lang.js
 *
 * После любой правки index.html языковые версии надо пересобрать, иначе они
 * отстанут. Сборка не нужна для деплоя — на Pages уезжает готовая статика.
 */

const fs = require('fs');
const path = require('path');
const { parse } = require('node-html-parser');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://visitblg.ru';

/* ─── языки, которые собираем ────────────────────────────────────────────── */
const LANGS = [
  {
    code: 'en', dir: 'en', htmlLang: 'en', ogLocale: 'en_US', hreflang: 'en',
    dict: 'lang-en.js', dictVar: 'EN',
    ldName: 'Blagoveshchensk: what to see, routes, a trip to Heihe',
    supply: [
      "Valid passport", "Payment method accepted in China"
    ],
    howto: {
      name: 'How to get from Blagoveshchensk to Heihe in China',
      description: "Heihe is across roughly 750 metres of water. Visa-free entry applies to Russian citizens travelling for eligible purposes, including tourism. Choose an operating crossing, and check both tickets and your budget in advance.",
      steps: [
        ["Check passport and entry conditions","Russian citizens with ordinary passports may enter China visa-free for up to 30 days for tourism, business, family or friend visits, exchanges and transit. The arrangement is extended through 31 December 2028 (Chinese Consulate General, 4 December 2026). For other purposes, including a trip specifically for planned medical treatment, ask the consulate about visa requirements in advance. Check passport validity and entry conditions."],
        ["Pick an operating crossing","On 19 December, 2,625 ₽ one way; roughly 2 h 20 min including controls. The ticket office lists six departures in each direction, with different booking windows. Check the specific service and the time zone shown on the ticket. Fares observed on 19 December: 3,780 ₽ outbound and 2,520 ₽ return per passenger, before the online fee. Summer riverboats are a separate season and fare; check when navigation opens. The pontoon is being prepared for winter operation, expected in late December or early January after safety checks. A 15 December update described construction of the cable-car checkpoint; passenger opening and fares are not confirmed."],
        ["Prepare payment","Confirm accepted payment methods before departure."],
        ["Mind the time difference","Heihe uses Beijing time, one hour behind Blagoveshchensk. Check the time zone for each departure on your ticket; do not assume all times use the same zone."]
      ]
    }
  },
  {
    code: 'zh', dir: 'cn', htmlLang: 'zh-Hans', ogLocale: 'zh_CN', hreflang: 'zh-Hans',
    dict: 'lang-zh.js', dictVar: 'ZH',
    ldName: '布拉戈维申斯克：看什么、怎么玩、如何去黑河',
    supply: [
      "有效护照", "在中国可使用的付款方式"
    ],
    howto: {
      name: '如何从布拉戈维申斯克前往中国黑河',
      description: "黑河就在约750米宽的江面彼岸。俄罗斯公民符合规定目的（包括旅游）可免签入境。请选择已运营的过境方式，提前确认往返车票和预算。",
      steps: [
        ["确认护照及入境条件","持俄罗斯普通护照人员可因旅游、商务、探亲访友、交流和过境免签入境中国，停留不超过30天；政策延长至2028年12月31日（中国总领事馆2026年12月4日公告）。其他目的，包括专程计划性就医，请提前向领事部门确认签证要求及护照有效性、入境条件。"],
        ["选择正在运营的过境方式","12月19日单程2625卢布，含边检预计约2小时20分。售票系统两方向各有六个班次，预售期限不同。请核实实际班次及车票时区。 12月19日票价页面显示：每人去程3780卢布、回程2520卢布，未含网络手续费。夏季游船为另一个运营季和票价，请在通航时确认。 浮桥正在为冬季运营做准备，预计通过安全检查后于12月底至1月初开通。12月15日索道消息涉及口岸建设，客运开通及票价均未确认。"],
        ["提前准备付款","出发前确认可用的付款方式。"],
        ["注意时差","黑河使用北京时间，比布拉戈维申斯克晚一小时。请确认车票上每一班次的时区，不要自行假定所有时刻均用同一时区。"]
      ]
    }
  }
];

/* ─── вспомогательное ────────────────────────────────────────────────────── */

/* Ключи словаря собирались в браузере, где innerHTML отдаёт уже раскрытые
   сущности: «14 — сотрудничество». Парсер на сервере возвращает исходное
   «14 &mdash; сотрудничество» — без раскрытия ни один такой ключ не совпадёт. */
const ENTITIES = {
  '&mdash;': '—', '&ndash;': '–', '&nbsp;': ' ',
  '&laquo;': '«', '&raquo;': '»', '&rarr;': '→', '&larr;': '←',
  '&times;': '×', '&hellip;': '…', '&deg;': '°',
  '&quot;': '"', '&#39;': "'", '&lt;': '<', '&gt;': '>', '&amp;': '&'
};
function decodeEntities(s) {
  return String(s).replace(/&(?:mdash|ndash|nbsp|laquo|raquo|rarr|larr|times|hellip|deg|quot|#39|lt|gt|amp);/g,
    m => ENTITIES[m] !== undefined ? ENTITIES[m] : m);
}
const norm = s => decodeEntities(String(s)).replace(/\s+/g, ' ').trim();

function loadDict(file, varName) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const w = {};
  new Function('window', '"use strict";' + src)(w);
  const d = w[varName];
  if (!d) throw new Error('в ' + file + ' не найден window.' + varName);
  return d;
}

function extractSelectors(html) {
  const start = html.indexOf('const I18N_SEL=[');
  if (start < 0) throw new Error('не найден I18N_SEL');
  const open = html.indexOf('[', start);
  const close = html.indexOf('];', open);
  return eval(html.slice(open, close + 1));
}

/* ─── сборка одной версии ────────────────────────────────────────────────── */
function build(lang) {
  const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const dict = loadDict(lang.dict, lang.dictVar);
  const sels = extractSelectors(src);

  const root = parse(src, {
    blockTextElements: { script: true, style: true, pre: true, textarea: true }
  });

  /* 1. перевод по тем же селекторам, что у движка в браузере */
  let hit = 0, miss = 0;
  const missed = [];
  for (const sel of sels) {
    let els;
    try { els = root.querySelectorAll(sel); } catch (e) { continue; }
    for (const el of els) {
      const key = norm(el.innerHTML);
      if (!key) continue;
      const val = dict[key];
      if (val !== undefined) { el.set_content(val); hit++; }
      else { miss++; if (missed.length < 12) missed.push(key.slice(0, 60)); }
    }
  }

  /* 1б. подписи картинок. Атрибут alt движок в браузере не трогает — он ходит
     по текстовым узлам. А для поиска по картинкам и для читалок это основной
     текст, так что на языковой версии он обязан быть переведён. */
  let altHit = 0;
  for (const img of root.querySelectorAll('img[alt]')) {
    const val = dict[norm(img.getAttribute('alt'))];
    if (val !== undefined) { img.setAttribute('alt', val); altHit++; }
  }

  for (const el of root.querySelectorAll('[data-i18n-aria]')) {
    const val = dict[norm(el.getAttribute('data-i18n-aria'))];
    if (val !== undefined) el.setAttribute('aria-label', val);
  }

  /* 1в. калькулятор поездки в Хэйхэ снимается с языковых версий.
     Он считает, во что обойдётся русскому съездить в Китай: переправа,
     ночёвка в Хэйхэ, траты в юанях. Гостю из самого Хэйхэ считать нечего,
     а англоязычному туристу этот расчёт тоже не про его поездку. Остальное
     в секции — виза, три переправы с ценами, памятки — остаётся. */
  let calcDropped = false;
  const grid = root.querySelector('.hh-grid');
  if (grid) { grid.remove(); calcDropped = true; }

  /* 1г. блоки с классом .ru-only — только для русской версии. Сейчас это
     статьи: они написаны по-русски, переводить их пока нечем, а карточка
     с русским текстом на китайской странице читается как недоделка.
     Помечать классом, а не вписывать сюда селектор каждого нового блока. */
  let ruOnly = 0;
  for (const el of root.querySelectorAll('.ru-only')) { el.remove(); ruOnly++; }

  /* 2. голова страницы */
  const html = root.querySelector('html');
  html.setAttribute('lang', lang.htmlLang);

  // The three language destinations are real links; highlight the generated locale.
  const languageSwitch = root.querySelector('.language-switch');
  if (!languageSwitch) throw new Error('Language navigation missing');
  languageSwitch.setAttribute('aria-label', lang.code === 'zh' ? '选择语言' : 'Choose language');
  for (const link of languageSwitch.querySelectorAll('a[hreflang]')) {
    link.removeAttribute('aria-current');
    if (link.getAttribute('hreflang') === lang.htmlLang) link.setAttribute('aria-current', 'page');
  }

  const setMeta = (attr, name, content) => {
    const el = root.querySelector(`meta[${attr}="${name}"]`);
    if (el) el.setAttribute('content', content);
  };
  const title = root.querySelector('title');
  if (dict['@title']) title.set_content(dict['@title']);
  if (dict['@desc']) setMeta('name', 'description', dict['@desc']);
  if (dict['@title']) setMeta('property', 'og:title', dict['@title']);
  if (dict['@desc']) setMeta('property', 'og:description', dict['@desc']);
  if (dict['@title']) setMeta('name', 'twitter:title', dict['@title']);
  if (dict['@desc']) setMeta('name', 'twitter:description', dict['@desc']);
  setMeta('property', 'og:url', `${SITE}/${lang.dir}/`);
  setMeta('property', 'og:locale', lang.ogLocale);
  setMeta('property', 'og:locale:alternate', 'ru_RU');

  const canon = root.querySelector('link[rel="canonical"]');
  if (canon) canon.setAttribute('href', `${SITE}/${lang.dir}/`);

  /* 3. язык страницы задан самой страницей — движок не должен его переопределять */
  const head = root.querySelector('head');
  head.insertAdjacentHTML('afterbegin',
    `\n<script>window.ATLAS_STATIC="${lang.code}";</script>\n`);

  /* 4. hreflang. Русскую страницу мы уже пропатчили, а языковая версия
     строится из неё — если не снять её блок, ссылки удвоятся. */
  for (const a of root.querySelectorAll('link[rel="alternate"]')) a.remove();
  head.insertAdjacentHTML('beforeend', hreflangBlock());

  /* 5. пути от корня: страница лежит в подпапке.
     Заодно подменяется файл словаря — динамику (попапы карты, план, афишу)
     страница переводит уже в браузере, и ей нужен словарь своего языка. */
  let out = root.toString();
  out = out.replace(/(href|src)="assets\//g, '$1="/assets/');
  out = out.replace(/(href|src)="lang-en\.js"/g, '$1="/' + lang.dict + '"');
  out = out.replace(/href="privacy\.html"/g, 'href="/privacy.html"');
  out = out.replace(/url\('assets\//g, "url('/assets/");
  out = out.replace(/"assets\/([a-z0-9._-]+)"/gi, '"/assets/$1"');

  /* 6. FAQ-разметка пересобирается из переведённого текста */
  out = rebuildFaq(out, root, lang);

  /* 7. HowTo на языке страницы */
  out = rebuildHowto(out, lang);

  /* 8. язык в разметке страницы */
  out = out.replace(/"inLanguage": "ru"/g, `"inLanguage": "${lang.htmlLang}"`);
  out = out.replace(new RegExp(`"${SITE}/#webpage"`, 'g'), `"${SITE}/${lang.dir}/#webpage"`);

  const dir = path.join(ROOT, lang.dir);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), out, 'utf8');

  return { hit, miss, missed, altHit, calcDropped, ruOnly, bytes: out.length };
}

function hreflangBlock() {
  const rows = [`<link rel="alternate" hreflang="ru" href="${SITE}/">`];
  for (const l of LANGS) rows.push(`<link rel="alternate" hreflang="${l.hreflang}" href="${SITE}/${l.dir}/">`);
  rows.push(`<link rel="alternate" hreflang="x-default" href="${SITE}/">`);
  return '\n' + rows.join('\n') + '\n';
}

function rebuildFaq(out, root, lang) {
  const items = [];
  for (const faq of root.querySelectorAll('.faq')) {
    const q = faq.querySelector('summary');
    const a = faq.querySelector('.faq-a');
    if (!q || !a) continue;
    items.push({
      '@type': 'Question',
      name: norm(q.textContent),
      acceptedAnswer: { '@type': 'Answer', text: norm(a.textContent) }
    });
  }
  if (!items.length) return out;
  const target = ldBlocks(out).find(b => b.body.includes('"@type": "FAQPage"'));
  if (!target) return out;
  const block = JSON.stringify(
    { '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: lang.htmlLang, mainEntity: items },
    null, 2);
  return out.replace(target.full,
    '<script type="application/ld+json">\n' + block + '\n</script>');
}

/* блоки ld+json ищем поштучно: одна общая регулярка перехлёстывает соседние
   блоки и склеивает их в один невалидный JSON */
function ldBlocks(html) {
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  const list = [];
  let m;
  while ((m = re.exec(html)) !== null) list.push({ full: m[0], body: m[1] });
  return list;
}

function rebuildHowto(out, lang) {
  const m = ldBlocks(out).find(b => b.body.includes('"@type": "HowTo"'));
  if (!m) return out;
  const json = JSON.parse(m.body);
  json.name = lang.howto.name;
  json.description = lang.howto.description;
  json.inLanguage = lang.htmlLang;
  json.step = lang.howto.steps.map(([name, text]) => ({
    '@type': 'HowToStep', name, text, url: `${SITE}/${lang.dir}/#heihe`
  }));
  json.supply = lang.supply.map(name => ({ '@type': 'HowToSupply', name }));
  return out.replace(m.full,
    '<script type="application/ld+json">\n' + JSON.stringify(json, null, 2) + '\n</script>');
}

/* ─── hreflang в русскую версию и в политику ─────────────────────────────── */
function patchRussian() {
  const p = path.join(ROOT, 'index.html');
  let s = fs.readFileSync(p, 'utf8');
  s = s.replace(/\n<link rel="alternate"[^>]*>/g, '');
  const anchor = '<link rel="canonical" href="https://visitblg.ru/">';
  if (!s.includes(anchor)) throw new Error('не найден canonical в index.html');
  s = s.replace(anchor, anchor + hreflangBlock().replace(/\n$/, ''));
  fs.writeFileSync(p, s, 'utf8');
  return s.match(/rel="alternate"/g).length;
}

/* ─── карта сайта ────────────────────────────────────────────────────────
   Сборка вынесена в build/build-sitemap.js: карту пишут двое — этот скрипт
   и сборщик статей, и при двух копиях кода она бы разъезжалась. */
const { buildSitemap } = require('./build-sitemap.js');

/* ─── запуск ─────────────────────────────────────────────────────────────── */
const LASTMOD = process.argv[2] || '2026-08-20';

const alts = patchRussian();
console.log('index.html: hreflang-ссылок ' + alts);
for (const lang of LANGS) {
  const r = build(lang);
  console.log(`/${lang.dir}/index.html: ${r.bytes} байт, переведено ${r.hit} элементов и ${r.altHit} подписей к картинкам, без ключа ${r.miss}${r.calcDropped ? ", калькулятор Хэйхэ снят" : ""}${r.ruOnly ? ", русских блоков снято " + r.ruOnly : ""}`);
  if (r.missed.length) {
    console.log('  первые непереведённые:');
    for (const m of r.missed) console.log('    · ' + m);
  }
}
console.log('sitemap.xml: адресов ' + buildSitemap(LASTMOD) + ', lastmod ' + LASTMOD);
