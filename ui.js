import {nationality} from './kernel.js';
const paths = {
  home:'M2 11l10-9 10 9M5 10v11h5v-6h4v6h5V10',
  team:'M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3m20 0v-3a4 4 0 0 0-3-4M14 6a4 4 0 1 1-8 0 4 4 0 1 1 8 0m3-4a4 4 0 0 1 0 8',
  pitch:'M2 4h20v16H2zM12 4v16M2 8h4v8H2m20-8h-4v8h4M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  calendar:'M3 5h18v16H3zM7 2v6m10-6v6M3 10h18m-14 4h2m3 0h2m3 0h2',
  arrows:'M3 7h17l-4-4m4 14H3l4 4',
  cup:'M7 3h10v7a5 5 0 0 1-10 0zm0 2H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 4v6m-5 0h10',
  mail:'M3 5h18v14H3zm0 1 9 7 9-7',
  stadium:'M2 10a10 4 0 1 0 20 0 10 4 0 1 0-20 0m0 0v7a10 4 0 0 0 20 0v-7m-15 4v6m10-6v6',
  chart:'M3 21h18M6 17v-6m6 6V7m6 10V3',
  coins:'M3 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0m0 0v5a8 3 0 0 0 16 0V6M3 11v5a8 3 0 0 0 16 0v-5',
  search:'M16 10a6 6 0 1 1-12 0 6 6 0 1 1 12 0m-1 5 6 6',
  hand:'M2 9l5-5 4 3 4-2 7 6-7 8-4 1-9-8zM9 10l3-3m-2 8 4 4m-1-7 5 4',
  play:'M7 3l14 9-14 9z', training:'M9 3h6l6 18H3zM7 14h10M8 9h8',
  gear:'M10 2h4l1 3 3 1 3 3-2 3 1 3-3 3h-3l-2 4-3-2-2-2H4l-2-3 2-3-1-3 3-3h3zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  power:'M12 2v9M7 5a9 9 0 1 0 10 0', menu:'M3 5h18M3 12h18M3 19h18',
  shield:'M3 4l9-2 9 2v8c0 5-4 8-9 10-5-2-9-5-9-10z', check:'M4 13l5 5L20 6',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
  file:'M5 2h9l5 5v15H5zM14 2v6h5M8 12h8m-8 5h8',
  bolt:'M13 1L4 13h7l-1 10 10-13h-7z',
  star:'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'
};
export const escape = value => String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
export const displayDate = value => String(value ?? '').replace(
  /\b(\d{4})-(\d{2})-(\d{2})(?=\b|T\d)/g, (_, year, month, day) => `${day}.${month}.${year}`
);
export function formatVisibleDates(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const formatted = displayDate(node.data);
    if (formatted !== node.data) node.data = formatted;
  }
}
export function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.file}"/></svg>`;
}
function fallbackCrest(away, identity) {
  if(identity&&Number.isInteger(identity.hue)&&identity.hue>=0&&identity.hue<360){
    return `<svg viewBox="0 0 56 65" aria-hidden="true"><path d="M3 11Q28-2 53 11l-4 24Q45 53 28 62 10 53 7 35z" fill="#132736" stroke="hsl(${identity.hue} 52% 68%)" stroke-width="3"/><path d="M9 42h38" stroke="hsl(${identity.hue} 52% 68%)" stroke-width="2"/><text x="28" y="33" text-anchor="middle" fill="#fff" font-size="16" font-family="sans-serif" font-weight="bold">${escape(identity.initials)}</text></svg>`;
  }
  const color=away?'#16a6f5':'#63ef00';
  return `<svg viewBox="0 0 56 65" aria-hidden="true"><path d="M3 11Q28-2 53 11l-4 24Q45 53 28 62 10 53 7 35z" fill="#061525" stroke="#fff" stroke-width="2"/><path d="M12 10l7-2v44l-7-9zm12-3h8v49l-4 3-4-3zm13 1 7 2v33l-7 9z" fill="${color}" opacity=".79"/><circle cx="28" cy="31" r="13" fill="#fff"/><path d="m23 24 10 0 5 9-10 7-10-7z" fill="#061525"/><path d="M28 18v6m-12 4 5 2m18-2-5 2M21 42l2-7m12 7-2-7" stroke="#061525" stroke-width="2"/></svg>`;
}
export function crest(source = null, name = "") {
  const away = source === true;
  const image = typeof source === 'string' && source
    ? `<img alt="" data-crest-image src="${escape(source)}">`
    : '';
  return `<span class="crest" ${name ? `role="img" aria-label="${escape(name)}" title="${escape(name)}"` : 'aria-hidden="true"'}>${image}${fallbackCrest(away, source)}</span>`;
}

document.addEventListener('error', event => {
  if (event.target.matches?.('[data-crest-image]')) event.target.remove();
}, true);

export const clubLabel=(name,source)=>`<span class="standings-club">${crest(source)}<span>${escape(name??'–')}</span></span>`;

export const btn=(label,action,options={})=>`<button type="button" class="${options.primary?'primary':''} ${options.className||''}" data-action="${action}" ${options.attrs||''}>${options.icon?icon(options.icon):''}${label}</button>`;
export const link=(label,route,options={})=>`<a class="button ${options.primary?'primary':''}" href="#${route}">${options.icon?icon(options.icon):''}${label}</a>`;
export const panel=(name,body,{symbol='file',side='',classes=''}={})=>`<section class="panel ${classes}"><header class="panel-heading">${icon(symbol)}<h2>${name}</h2>${side}</header><div class="panel-body">${body}</div></section>`;
export const grid=(...children)=>`<div class="grid">${children.join('')}</div>`;
export const tile=(label,value,symbol,route)=>`<a class="tile" href="#${route}">${icon(symbol)}<span>${label}<strong>${value}</strong></span></a>`;
export const row=(title,desc,action,symbol='file',detail='')=>btn(`<span><b>${title}</b><small>${desc}</small></span><i>${detail||'›'}</i>`,action,{icon:symbol,className:'list-row'});
export function flag(code) {
  const {name,flag:graphic,emoji}=nationality(code);
  if(emoji)return `<span class="nat-flag" role="img" aria-label="${escape(name)}" title="${escape(name)}">${emoji}</span>`;
  return graphic||`<span class="nat-placeholder" role="img" aria-label="${escape(name)}" title="${escape(name)}">–</span>`;
}
const strengthFormats=[1,2].map(n=>new Intl.NumberFormat('de-DE',{minimumFractionDigits:n,maximumFractionDigits:n}));
export const strength=(value,digits=1)=>Number.isFinite(Number(value))&&value!=null&&value!==''?
  strengthFormats[digits-1].format(Number(value)):'–';
const euro=new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:0});
export const exactEuro=value=>Number.isFinite(value)?euro.format(value):'–';
export function compactEuro(value){
  if(!Number.isFinite(value)||Math.abs(value)<1000)return exactEuro(value);
  const magnitude=Math.abs(value);
  const [scale,unit,precision]=magnitude>=999995000?[1e9,'Mrd.',2]:
    magnitude>=999500?[1e6,'Mio.',2]:[1000,'Tsd.',0];
  return (value/scale).toLocaleString('de-DE',{minimumFractionDigits:0,maximumFractionDigits:precision})+' '+unit+' €';
}
export const moneyCell=value=>`<span class="amount" title="${escape(exactEuro(value))}" aria-label="${escape(exactEuro(value))}">${escape(compactEuro(value))}</span>`;
export function table(headers,rows,emphasis=-1,options={}) {
  const title=h=>Array.isArray(h)?h[1]:h;
  const heading=h=>Array.isArray(h)?`<abbr title="${escape(h[1])}">${escape(h[0])}</abbr>`:h;
  const cellClass=h=>/^(#|Sp\.?|S|U|N|St\.|Alter|Min\.|Tore|Pkt.*|Saison|Datum|Ablöse|Vertragsrestlaufzeit|Vertrag bis|Leihe bis|Marktwert|Gehalt|Ländersp\.|Ergebnis|Kontostand|Veränderung)$/.test(title(h))?'fixed-value':'';
  const renderRow=(entry,i)=>{
    const {cells=entry,attrs=''}=entry;
    return `<tr role="row" ${attrs} ${i===emphasis?'class="highlight"':''}>${cells.map((c,index)=>
      `<td role="cell" class="${cellClass(headers[index])}"><span class="cell-label" aria-hidden="true">${escape(title(headers[index]))}</span><div class="cell-value">${c}</div></td>`
    ).join('')}</tr>`;
  };
  return `<div class="data-table ${options.compact?'data-table-compact':''} ${options.playerList?'player-list':''} ${options.layout?'table-'+escape(options.layout):''}"><table role="table"><thead role="rowgroup">
    <tr role="row">${headers.map(h=>`<th class="${cellClass(h)}" role="columnheader" scope="col">${heading(h)}</th>`).join('')}</tr></thead>
    <tbody role="rowgroup">${rows.map(renderRow).join('')}</tbody></table></div>`;
}
export const select=(label,key,items,value)=>`<label class="field">${label}<select data-setting="${key}">${items.map(x=>`<option value="${escape(Array.isArray(x)?x[0]:x)}" ${String(Array.isArray(x)?x[0]:x)===String(value)?'selected':''}>${escape(Array.isArray(x)?x[1]:x)}</option>`).join('')}</select></label>`;
export const meter=(label,value,extra='%',max=100)=>`<div class="meter"><span>${label}</span><b>${value}${extra}</b><progress value="${value}" max="${max}">${value}</progress></div>`;
export function stadiumGraphic(stage, hero=false) {
  const scale=Math.min(1.2,Math.sqrt(stage.capacity/75000));
  const depth=14+46*scale;
  const colors=['#23465c','#4b7f9b'];
  const stands=Array.from({length:stage.rings},(_,i)=>{
    const step=depth/stage.rings,d=step*(i+.5);
    const fill=colors[i%2];
    return stage.sides===4?
      `<rect x="${250-d}" y="${62-d}" width="${220+2*d}" height="${150+2*d}" rx="${d+6}" stroke="${fill}" stroke-width="${step-1}" fill="none"/>`:
      `<path d="M250 ${62-d}h220 ${stage.sides===2?'M250 '+(212+d)+'h220':''}" stroke="${fill}" stroke-width="${step-1}"/>`;
  }).join('');
  const roof=!stage.roof?'':stage.sides===4?
    `<rect x="${250-depth/2}" y="${62-depth/2}" width="${220+depth}" height="${150+depth}" rx="${depth/2+6}" fill="none" stroke="#adc4cd" stroke-width="${depth*.82}" stroke-dasharray="15 1"/>`:
    `<path d="M250 ${62-depth/2}h220 ${stage.sides===2?'M250 '+(212+depth/2)+'h220':''}" stroke="#adc4cd" stroke-width="${depth*.82}" stroke-dasharray="15 1"/>`;
  return `<figure class="stadium-art ${hero?'panorama':''}">${hero && stage.capacity>=30000?'<div class="arena-sky"></div>':''}
    <svg viewBox="0 0 720 274" role="img" aria-label="${stage.name}, ${stage.capacity} Plätze">
    <g transform="translate(0 26) scale(1 .82)">
    <rect x="${239-depth}" y="${51-depth}" width="${242+2*depth}" height="${172+2*depth}" rx="${depth}" fill="#0c2530" stroke="#387485"/>
    ${stands}${roof}
    <rect x="255" y="69" width="210" height="136" fill="#2b771e"/>
    ${Array.from({length:5},(_,i)=>`<rect x="${255+i*42}" y="69" width="21" height="136" fill="#3c9127"/>`).join('')}
    <path d="M256 70h208v134H256zM360 70v134M256 97h33v80h-33m208-80h-33v80h33" fill="none" stroke="#dcffc2" stroke-width="2"/><circle cx="360" cy="137" r="18" fill="none" stroke="#dcffc2" stroke-width="2"/>
    </g></svg></figure>`;
}
