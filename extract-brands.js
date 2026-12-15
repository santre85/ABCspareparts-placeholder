const fs = require('fs');
const { assignUniqueSlugs } = require('./brand-slug.js');
const { FOOTER_CSS, FOOTER_I18N, buildFooterHtml } = require('./site-footer.js');
const { ICON_LINKS } = require('./seo-config.js');
const { marcheI18nFor } = require('./marche-i18n.js');

function footerI18nLiteral(lang) {
  return Object.entries(FOOTER_I18N[lang])
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join(', ');
}

function escHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildStaticBrandGroupsHtml(orderedKeys, groupsPayload) {
  let html = '';
  for (const key of orderedKeys) {
    const rows = groupsPayload[key];
    if (!rows || !rows.length) continue;
    html +=
      `<section class="brand-group" id="letter-${key}" data-letter="${key}">` +
      `<h3 class="brand-letter-heading">${key}</h3>` +
      `<ul class="brands-list">` +
      rows.map((r) => `<li><a href="marche/${r.slug}.html">${escHtml(r.brand)}</a></li>`).join('') +
      `</ul></section>`;
  }
  return html;
}

function patchIndexHtml(brandCount, slugByBrand) {
  let idx = fs.readFileSync('index.html', 'utf8');
  idx = idx.replace(/11976\+/g, `${brandCount}+`);
  idx = idx.replace(/11975\+/g, `${brandCount}+`);
  idx = idx.replace(/11976(?= marche)/g, String(brandCount));
  idx = idx.replace(/11975(?= marche)/g, String(brandCount));
  idx = idx.replace(/Oltre 11976/g, `Oltre ${brandCount}`);
  idx = idx.replace(/Oltre 11975/g, `Oltre ${brandCount}`);
  idx = idx.replace(/Más de 11976/g, `Más de ${brandCount}`);
  idx = idx.replace(/Más de 11975/g, `Más de ${brandCount}`);
  idx = idx.replace(/Plus de 11976/g, `Plus de ${brandCount}`);
  idx = idx.replace(/Plus de 11975/g, `Plus de ${brandCount}`);
  idx = idx.replace(/11976 brands/g, `${brandCount} brands`);
  idx = idx.replace(/11975 brands/g, `${brandCount} brands`);
  idx = idx.replace(/11976\+ Marken/g, `${brandCount}+ Marken`);
  idx = idx.replace(/11976\+ Hersteller/g, `${brandCount}+ Hersteller`);
  idx = idx.replace(/11976\+ marche/g, `${brandCount}+ marche`);
  idx = idx.replace(/11976\+ marcas/g, `${brandCount}+ marcas`);
  idx = idx.replace(/11976\+ marques/g, `${brandCount}+ marques`);
  idx = idx.replace(/11976\+ Manufacturers/g, `${brandCount}+ Manufacturers`);
  idx = idx.replace(/11976\+ Produttori/g, `${brandCount}+ Produttori`);
  idx = idx.replace(/11976\+ Fabricantes/g, `${brandCount}+ Fabricantes`);
  idx = idx.replace(/11976\+ Fabricants/g, `${brandCount}+ Fabricants`);
  idx = idx.replace(/Alle 11976 Marken/g, `Alle ${brandCount} Marken`);
  idx = idx.replace(/11976\+ brands/g, `${brandCount}+ brands`);
  idx = idx.replace(/über 11976/gi, `über ${brandCount}`);
  idx = idx.replace(/over 11976/gi, `over ${brandCount}`);
  idx = idx.replace(/\b11976\b/g, String(brandCount));

  const partsData = JSON.parse(fs.readFileSync('brand-order-parts.json', 'utf8'));
  const priorityLinks = (partsData.brands || [])
    .filter((row) => row.brand_slug && slugByBrand.get(row.brand) === row.brand_slug)
    .map((row) => `        <li><a href="marche/${row.brand_slug}.html">${escHtml(row.brand)}</a></li>`)
    .join('\n');

  const section = `<!-- SEO_STATIC_PRIORITY_BRANDS_START -->
<section class="section-priority-brands" id="priorityBrands" aria-labelledby="priorityBrandsHeading">
  <div class="container">
    <h2 id="priorityBrandsHeading">Ersatzteile nach Hersteller</h2>
    <ul class="priority-brands-grid">
${priorityLinks}
    </ul>
    <p class="priority-brands-all"><a href="marche.html">Alle ${brandCount} Marken anzeigen</a></p>
  </div>
</section>
<!-- SEO_STATIC_PRIORITY_BRANDS_END -->`;

  if (idx.includes('SEO_STATIC_PRIORITY_BRANDS_START')) {
    idx = idx.replace(
      /<!-- SEO_STATIC_PRIORITY_BRANDS_START -->[\s\S]*?<!-- SEO_STATIC_PRIORITY_BRANDS_END -->/,
      section
    );
  } else {
    idx = idx.replace('<!-- About / Profile Section -->', `${section}\n\n<!-- About / Profile Section -->`);
  }
  fs.writeFileSync('index.html', idx, 'utf8');
}
const s = fs.readFileSync('index.html', 'utf8');
// Match the brands array: from "const brands = [" until "];" followed by newline (so we don't stop at "[0];" elsewhere)
const match = s.match(/const brands = (\[[\s\S]*?\];\s*\n)/);
if (!match) throw new Error('brands not found');
const b = eval(match[1].replace(/\];\s*\n?$/, ']'));
const slugByBrand = new Map(assignUniqueSlugs(b).map((r) => [r.brand, r.slug]));
const groups = new Map();
for (const brand of b) {
  const normalized = String(brand)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  const first = normalized.charAt(0).toUpperCase();
  const key = /^[A-Z]$/.test(first) ? first : '#';
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(brand);
}
const orderedKeys = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
if (groups.has('#')) orderedKeys.push('#');
const letterNav = orderedKeys
  .map((k) => {
    if (!groups.has(k)) return '<span class="letter-link letter-disabled">' + k + '</span>';
    return '<a class="letter-link" href="#letter-' + k + '">' + k + '</a>';
  })
  .join('');
const groupsPayload = {};
for (const k of orderedKeys) {
  if (!groups.has(k)) continue;
  groupsPayload[k] = groups.get(k).map((x) => ({
    brand: x,
    slug: slugByBrand.get(x)
  }));
}
const groupsData = {
  orderedKeys,
  groups: groupsPayload
};
const staticBrandGroupsHtml = buildStaticBrandGroupsHtml(orderedKeys, groupsPayload);
const base = 'https://abcspareparts.eu';
const partsDataForLd = JSON.parse(fs.readFileSync('brand-order-parts.json', 'utf8'));
const itemListSample = (partsDataForLd.brands || [])
  .filter((row) => row.brand_slug && ((row.parts && row.parts.length) || row.listino?.count))
  .slice(0, 50)
  .map((row, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    url: `${base}/marche/${row.brand_slug}.html`,
    name: row.brand
  }));
const marcheDe = marcheI18nFor('de', b.length);
const itemListLd = {
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: marcheDe.jsonld_name,
  description: marcheDe.jsonld_description,
  numberOfItems: b.length,
  url: `${base}/marche.html`,
  itemListElement: itemListSample
};
const marcheHtml = `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escHtml(marcheDe.page_title)}</title>
  <meta name="description" content="${escHtml(marcheDe.page_description)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="${base}/marche.html">
  ${ICON_LINKS}
  <link rel="alternate" type="text/plain" href="${base}/llms.txt" title="Site summary for AI assistants">
  <link rel="alternate" hreflang="x-default" href="${base}/marche.html">
  <link rel="alternate" hreflang="de" href="${base}/marche.html">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${base}/marche.html">
  <meta property="og:locale" content="de_DE">
  <meta property="og:title" content="${escHtml(marcheDe.og_title)}">
  <meta property="og:description" content="${escHtml(marcheDe.og_description)}">
  <meta property="og:image" content="${base}/logo.png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escHtml(marcheDe.twitter_title)}">
  <meta name="twitter:description" content="${escHtml(marcheDe.twitter_description)}">
  <script type="application/ld+json">
  ${JSON.stringify(itemListLd)}
  </script>
  <script type="application/ld+json">
  {"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Home","item":"${base}/"},{"@type":"ListItem","position":2,"name":"Marken","item":"${base}/marche.html"}]}
  </script>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;line-height:1.5;color:#333;background:#fff}
    .container{max-width:900px;margin:0 auto;padding:0 1.5rem}
    .page-header{background:linear-gradient(135deg,#1e3a5f 0%,#2d5a87 100%);color:#fff;padding:2.5rem 1.5rem;text-align:center}
    .page-header h1{font-size:1.75rem;margin-bottom:0.5rem}
    .page-header p{opacity:0.95;font-size:1rem}
    .page-header a{color:#e67e22;text-decoration:none;font-weight:600}
    .page-header a:hover{text-decoration:underline}
    .brands-section{padding:2rem 1.5rem}
    .brands-section h2{font-size:1.35rem;color:#1e3a5f;margin-bottom:1.25rem}
    .letters-title{font-size:0.9rem;color:#1e3a5f;font-weight:600;margin-bottom:0.45rem}
    .letters-title-inline{margin:0;white-space:nowrap}
    .letters-nav{display:flex;flex-wrap:wrap;gap:0.35rem}
    .letter-link{display:inline-flex;align-items:center;justify-content:center;min-width:1.9rem;height:1.9rem;padding:0 0.35rem;border:1px solid #d7e1ec;border-radius:6px;background:#fff;color:#1e3a5f;text-decoration:none;font-weight:600;font-size:0.82rem}
    .letter-link:hover{border-color:#e67e22;color:#e67e22}
    .letter-disabled{opacity:0.35;cursor:not-allowed}
    .letters-sticky{position:sticky;top:0;z-index:900;background:#ffffffeb;backdrop-filter:saturate(140%) blur(2px);border-bottom:1px solid #e3eaf1;padding:0.55rem 0}
    .letters-sticky-inner{display:flex;gap:0.75rem;align-items:center}
    .letters-sticky .letters-nav{gap:0.3rem}
    .letters-sticky .letter-link{min-width:1.7rem;height:1.7rem;font-size:0.78rem}
    @media(max-width:768px){
      .letters-sticky-inner{align-items:flex-start;flex-direction:column}
      .letters-sticky .letters-nav{max-width:100%;overflow-x:auto;white-space:nowrap;flex-wrap:nowrap;padding-bottom:0.2rem}
    }
    .brand-group{margin-bottom:1.5rem;scroll-margin-top:4.5rem}
    .brand-letter-heading{font-size:1.05rem;color:#1e3a5f;margin:0 0 0.55rem 0;padding-bottom:0.25rem;border-bottom:1px solid #dfe7ef}
    .brands-list{list-style:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:0.35rem 1.5rem;column-fill:auto}
    .brands-list li{padding:0.2rem 0;font-size:0.9rem;color:#444;border-bottom:1px solid #eee}
    .brands-list a{color:#1e3a5f;text-decoration:none;font-weight:600;border-bottom:1px solid #c5d4e3}
    .brands-list a:hover{color:#e67e22;border-bottom-color:#e67e22}
    .back-to-top{position:fixed;right:1rem;bottom:1rem;z-index:1100;display:none;align-items:center;justify-content:center;padding:0.6rem 0.85rem;border:none;border-radius:999px;background:#1e3a5f;color:#fff;font-weight:700;font-size:0.82rem;box-shadow:0 10px 22px rgba(30,58,95,0.22);cursor:pointer}
    .back-to-top:hover{background:#2d5a87}
    .back-to-top.visible{display:inline-flex}
${FOOTER_CSS.replace(/\n/g, '\n    ')}
    .language-selector{position:fixed;top:1rem;right:1rem;z-index:1000}
    .language-selector select{padding:0.5rem 2rem 0.5rem 0.75rem;font-size:0.9rem;border:1px solid #ddd;border-radius:6px;background:#fff;cursor:pointer}
    .brand-search-wrap{margin-bottom:1.5rem;padding:1rem 0;border-bottom:1px solid #e9ecef}
    .brand-search-form{display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;margin-bottom:0.35rem}
    .brand-search-form label{font-weight:600;color:#1e3a5f;font-size:0.95rem;width:100%}
    @media(min-width:520px){.brand-search-form label{width:auto}}
    .brand-search-form input{flex:1;min-width:160px;padding:0.55rem 0.75rem;border:1px solid #ccc;border-radius:6px;font-size:1rem}
    .brand-search-form button{padding:0.55rem 1.1rem;background:#1e3a5f;color:#fff;border:none;border-radius:6px;font-weight:600;cursor:pointer;font-size:0.95rem}
    .brand-search-form button:hover{background:#2d5a87}
    .brand-search-meta{font-size:0.88rem;color:#555;min-height:1.35em}
    .brand-search-meta.brand-search-empty{color:#c0392b;font-weight:600}
  </style>
</head>
<body>
  <div id="top"></div>
  <div class="language-selector">
    <select id="languageSelect">
      <option value="de">🇩🇪 Deutsch</option>
      <option value="en">🇬🇧 English</option>
      <option value="it">🇮🇹 Italiano</option>
      <option value="es">🇪🇸 Español</option>
      <option value="fr">🇫🇷 Français</option>
    </select>
  </div>
  <header class="page-header">
    <div class="container">
      <h1 data-i18n="marche_h1">Marche e produttori</h1>
      <p data-i18n="marche_subtitle">Oltre ${b.length} marchi per ricambi industriali. <a href="/">Torna alla home</a></p>
    </div>
  </header>
  <main class="brands-section">
    <div class="container">
      <h2 data-i18n="marche_list_title">Elenco marchi distribuiti da ABCspareparts</h2>
      <div class="letters-sticky" role="region" aria-label="A-Z quick links">
        <div class="container letters-sticky-inner">
          <p class="letters-title letters-title-inline" data-i18n="marche_letters_title">Schnellnavigation A-Z</p>
          <nav class="letters-nav" aria-label="Sticky A-Z brand navigation">
            ${letterNav}
          </nav>
        </div>
      </div>
      <div class="brand-search-wrap" id="cerca-marca">
        <form class="brand-search-form" id="brandSearchForm" action="." method="get" autocomplete="off">
          <label for="brandSearchInput" data-i18n="marche_search_label">Marke suchen</label>
          <input type="search" id="brandSearchInput" name="q" data-i18n-placeholder="marche_search_placeholder" placeholder="z. B. Siemens" enterkeyhint="search" maxlength="120" />
          <button type="submit" data-i18n="marche_search_button">Suchen</button>
        </form>
        <p class="brand-search-meta" id="brandSearchMeta" aria-live="polite"></p>
      </div>
      <div class="brand-groups" id="brandGroups">${staticBrandGroupsHtml}</div>
    </div>
  </main>
  ${buildFooterHtml('')}
  <button type="button" class="back-to-top" id="backToTopBtn" aria-label="Back to top" data-i18n-aria-label="marche_back_top_aria" data-i18n="marche_back_top">Nach oben</button>
  <script>
  (function(){
    var BRAND_GROUPS_INIT = null;
    var ORDERED_KEYS_INIT = null;
    var STATIC_BRAND_GROUPS_HTML = '';
    var BRAND_GROUPS = null;
    var ORDERED_KEYS = null;
    var groupsReady = false;
    var pendingQuery = null;
    var translations = {
      de: { marche_h1: 'Marken und Hersteller', marche_subtitle: 'Über ${b.length} Marken für Industrieersatzteile. <a href="/">Zur Startseite</a>', marche_list_title: 'Liste der von ABCspareparts vertriebenen Marken', marche_search_label: 'Marke suchen', marche_search_placeholder: 'z. B. Siemens', marche_search_button: 'Suchen', marche_search_count: '{n} Marken passen zur Suche', marche_search_none: 'Keine Marke passt zur Suche. Schreibweise prüfen oder Feld leeren.', marche_letters_title: 'Schnellnavigation A-Z', marche_back_top: 'Nach oben', marche_back_top_aria: 'Zurück nach oben', ${footerI18nLiteral('de')} },
      en: { marche_h1: 'Brands and manufacturers', marche_subtitle: 'Over ${b.length} brands for industrial spare parts. <a href="/">Back to home</a>', marche_list_title: 'List of brands distributed by ABCspareparts', marche_search_label: 'Search brand', marche_search_placeholder: 'e.g. Siemens', marche_search_button: 'Search', marche_search_count: '{n} brands match', marche_search_none: 'No brand matches. Check spelling or clear the field.', marche_letters_title: 'A-Z quick navigation', marche_back_top: 'Back to top', marche_back_top_aria: 'Go back to top', ${footerI18nLiteral('en')} },
      it: { marche_h1: 'Marche e produttori', marche_subtitle: 'Oltre ${b.length} marchi per ricambi industriali. <a href="/">Torna alla home</a>', marche_list_title: 'Elenco marchi distribuiti da ABCspareparts', marche_search_label: 'Cerca marchio', marche_search_placeholder: 'es. Siemens', marche_search_button: 'Cerca', marche_search_count: '{n} marchi corrispondono', marche_search_none: 'Nessun marchio corrisponde. Controllare la scrittura o svuotare il campo.', marche_letters_title: 'Navigazione rapida A-Z', marche_back_top: 'Torna su', marche_back_top_aria: 'Torna all’inizio pagina', ${footerI18nLiteral('it')} },
      es: { marche_h1: 'Marcas y fabricantes', marche_subtitle: 'Más de ${b.length} marcas de recambios industriales. <a href="/">Volver al inicio</a>', marche_list_title: 'Listado de marcas distribuidas por ABCspareparts', marche_search_label: 'Buscar marca', marche_search_placeholder: 'ej. Siemens', marche_search_button: 'Buscar', marche_search_count: '{n} marcas coinciden', marche_search_none: 'Ninguna marca coincide. Revise la ortografía o vacíe el campo.', marche_letters_title: 'Navegación rápida A-Z', marche_back_top: 'Volver arriba', marche_back_top_aria: 'Volver al inicio', ${footerI18nLiteral('es')} },
      fr: { marche_h1: 'Marques et fabricants', marche_subtitle: 'Plus de ${b.length} marques de pièces industrielles. <a href="/">Retour à l\\'accueil</a>', marche_list_title: 'Liste des marques distribuées par ABCspareparts', marche_search_label: 'Rechercher une marque', marche_search_placeholder: 'ex. Siemens', marche_search_button: 'Rechercher', marche_search_count: '{n} marques correspondent', marche_search_none: 'Aucune marque ne correspond. Vérifiez l’orthographe ou videz le champ.', marche_letters_title: 'Navigation rapide A-Z', marche_back_top: 'Haut de page', marche_back_top_aria: 'Retour en haut de page', ${footerI18nLiteral('fr')} }
    };
    function getLangFromUrl(){ var p = new URLSearchParams(window.location.search); var l = p.get('lang'); return l && ['de','en','it','es','fr'].indexOf(l)!==-1 ? l : null; }
    function getQueryQ(){ try { return new URLSearchParams(window.location.search).get('q') || ''; } catch(e){ return ''; } }
    function getCurrentLang(){ return getLangFromUrl() || (typeof localStorage!=='undefined' && localStorage.getItem('lang')) || (navigator.language && navigator.language.split('-')[0]) || 'de'; }
    function updateLinksWithLang(lang){
      try { localStorage.setItem('lang', lang); } catch(e) {}
      var curQ = getQueryQ();
      if(!curQ){ var inp0 = document.getElementById('brandSearchInput'); if(inp0 && inp0.value) curQ = inp0.value.trim(); }
      var pages = ['index.html','marche.html','casi.html','impressum.html','datenschutz.html','agb.html','versand.html','cookies.html'];
      function internalPage(base){ if(pages.indexOf(base)!==-1) return true; return /^marche\\/[^/]+\\.html$/i.test(base); }
      document.querySelectorAll('a[href]').forEach(function(a){
        var h = a.getAttribute('href')||'';
        if(h.indexOf('#')===0||h.indexOf('mailto:')===0||h.indexOf('tel:')===0||h.indexOf('https://wa.me')===0||h.indexOf('http://')===0||h.indexOf('https://')===0) return;
        var parts = h.split('#');
        var base = parts[0].split('?')[0];
        if(base==='index.html') base='/';
        if(internalPage(base) || base==='' || base==='/') {
          var qs = '';
          if(base==='marche.html' && curQ) qs = '?q=' + encodeURIComponent(curQ);
          a.href = (base||'/') + qs + (parts[1] ? '#'+parts[1] : '');
        }
      });
    }
    var currentBrandQuery = null;
    var brandSearchDebounceTimer = null;
    function norm(s){ return String(s||'').toLowerCase().replace(/\\s+/g,' ').trim(); }
    function esc(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
    function getSelectedLang(){
      var sel = document.getElementById('languageSelect');
      var lang = sel && sel.value ? sel.value : 'de';
      return ['de','en','it','es','fr'].indexOf(lang)!==-1 ? lang : 'de';
    }
    function initGroupsData(done){
      fetch('/brand-groups.json')
        .then(function(r){ if(!r.ok) throw new Error('brand-groups ' + r.status); return r.json(); })
        .then(function(data){
          ORDERED_KEYS = data.orderedKeys || ORDERED_KEYS_INIT || [];
          BRAND_GROUPS = data.groups || BRAND_GROUPS_INIT || {};
          groupsReady = true;
          if(typeof done === 'function') done();
        })
        .catch(function(){
          groupsReady = false;
          if(typeof done === 'function') done();
        });
    }
    function renderSections(filterQuery){
      var container = document.getElementById('brandGroups');
      if(!container) return 0;
      if(!groupsReady || !ORDERED_KEYS || !BRAND_GROUPS){
        pendingQuery = filterQuery;
        return 0;
      }
      var q = norm(filterQuery);
      if(!q){
        currentBrandQuery = '';
        container.innerHTML = STATIC_BRAND_GROUPS_HTML;
        updateLinksWithLang(getSelectedLang());
        return countAllBrands();
      }
      currentBrandQuery = q;
      var total = 0;
      var htmlOut = '';
      for(var i=0;i<ORDERED_KEYS.length;i++){
        var letter = ORDERED_KEYS[i];
        var rowsL = BRAND_GROUPS[letter] || [];
        if(!rowsL.length) continue;
        var matches = [];
        for(var j=0;j<rowsL.length;j++){
          var name = rowsL[j].brand || '';
          if(norm(name).indexOf(q)!==-1) matches.push(rowsL[j]);
        }
        if(!matches.length) continue;
        total += matches.length;
        htmlOut += '<section class="brand-group" id="letter-' + letter + '" data-letter="' + letter + '">' +
          '<h3 class="brand-letter-heading">' + letter + '</h3>' +
          '<ul class="brands-list">' +
          matches.map(function(r){ return '<li><a href="marche/' + r.slug + '.html">' + esc(r.brand) + '</a></li>'; }).join('') +
          '</ul></section>';
      }
      container.innerHTML = htmlOut;
      updateLinksWithLang(getSelectedLang());
      return total;
    }
    function countAllBrands(){
      var n = 0;
      for(var i=0;i<ORDERED_KEYS.length;i++){
        var rows = BRAND_GROUPS[ORDERED_KEYS[i]] || [];
        n += rows.length;
      }
      return n;
    }
    function applyBrandFilterImmediate(){
      var sel = document.getElementById('languageSelect');
      var lang = sel && sel.value ? sel.value : 'de';
      if(['de','en','it','es','fr'].indexOf(lang)===-1) lang = 'de';
      var t = translations[lang] || translations.de;
      var inp = document.getElementById('brandSearchInput');
      var qRaw = inp ? inp.value : '';
      var q = norm(qRaw);
      var meta = document.getElementById('brandSearchMeta');
      var n = renderSections(q);
      if(!groupsReady){
        pendingQuery = qRaw;
      }
      if(meta){
        if(!groupsReady){ meta.textContent = 'Loading brand list...'; meta.className = 'brand-search-meta'; }
        else if(!q){ meta.textContent = ''; meta.className = 'brand-search-meta'; }
        else if(n===0){ meta.textContent = t.marche_search_none || ''; meta.className = 'brand-search-meta brand-search-empty'; }
        else { meta.textContent = (t.marche_search_count || '').replace('{n}', String(n)); meta.className = 'brand-search-meta'; }
      }
      try{
        var u = new URL(window.location.href);
        u.searchParams.delete('lang');
        if(qRaw && String(qRaw).trim()) u.searchParams.set('q', String(qRaw).trim()); else u.searchParams.delete('q');
        var qs = u.searchParams.toString();
        history.replaceState(null, '', u.pathname + (qs ? '?' + qs : ''));
      }catch(e){}
    }
    function applyBrandFilterDebounced(){
      clearTimeout(brandSearchDebounceTimer);
      brandSearchDebounceTimer = setTimeout(applyBrandFilterImmediate, 200);
    }
    function changeLanguage(lang){
      var t = translations[lang] || translations.de;
      document.querySelectorAll('[data-i18n]').forEach(function(el){ var k = el.getAttribute('data-i18n'); if(t[k]) el.innerHTML = t[k]; });
      document.querySelectorAll('[data-i18n-placeholder]').forEach(function(el){ var k = el.getAttribute('data-i18n-placeholder'); if(t[k]) el.placeholder = t[k]; });
      document.querySelectorAll('[data-i18n-aria-label]').forEach(function(el){ var k = el.getAttribute('data-i18n-aria-label'); if(t[k]) el.setAttribute('aria-label', t[k]); });
      document.documentElement.lang = lang;
      try{ localStorage.setItem('lang', lang); }catch(e){}
      updateLinksWithLang(lang);
      applyBrandFilterImmediate();
    }
    function toggleBackToTopButton(){
      var btn = document.getElementById('backToTopBtn');
      if(!btn) return;
      if(window.scrollY > 500) btn.classList.add('visible');
      else btn.classList.remove('visible');
    }
    document.addEventListener('DOMContentLoaded', function(){
      var groupsEl = document.getElementById('brandGroups');
      if(groupsEl) STATIC_BRAND_GROUPS_HTML = groupsEl.innerHTML;
      var raw = getCurrentLang();
      var lang = ['de','en','it','es','fr'].indexOf(raw)!==-1 ? raw : 'de';
      var sel = document.getElementById('languageSelect');
      var inp = document.getElementById('brandSearchInput');
      var backBtn = document.getElementById('backToTopBtn');
      var qsQ = getQueryQ();
      if(inp && qsQ) inp.value = qsQ;
      if(sel) sel.value = lang;
      changeLanguage(lang);
      if(inp){
        inp.addEventListener('input', applyBrandFilterDebounced);
        inp.addEventListener('search', function(){ if(!this.value) applyBrandFilterImmediate(); });
      }
      var form = document.getElementById('brandSearchForm');
      if(form) form.addEventListener('submit', function(e){ e.preventDefault(); applyBrandFilterImmediate(); });
      if(sel) sel.addEventListener('change', function(){ changeLanguage(this.value); });
      if(backBtn) backBtn.addEventListener('click', function(){ window.scrollTo({ top: 0, behavior: 'smooth' }); });
      window.addEventListener('scroll', toggleBackToTopButton, { passive: true });
      toggleBackToTopButton();
      initGroupsData(function(){
        applyBrandFilterImmediate();
      });
    });
  })();
  </script>
</body>
</html>`;
fs.writeFileSync('marche.html', marcheHtml);
fs.writeFileSync('brand-groups.json', JSON.stringify(groupsData), 'utf8');
patchIndexHtml(b.length, slugByBrand);
console.log('Count:', b.length, '- marche.html, brand-groups.json, and index.html priority brands written');
