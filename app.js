import {personalPage,connectPersonal} from './personal-view.js';
import {registerAppWorker} from './app-update.js';
import {statView,connectStatistics,statisticsPage} from './statistics.js';
import {marketView,clubPage,clubRoutes,connectClub,negotiationAt} from './club.js';
import {matchOps} from './kernel.js';
import {matchView,matchPage,matchRoutes,connectMatch,liveScore} from './match.js';
import {teamPage, teamRoutes, filterRoster, view as teamView} from './team.js';
import {connectTeam} from './team-actions.js';
import {core,restOps} from './kernel.js';
import {inboxGroup,selectInbox,careerPage,notification,clubbar} from './career.js';
import {connect} from './actions.js';
import {quickRegistry,routes,direct,groups,tabs} from './routes.js';
import {panel,icon,btn,link,escape,displayDate,formatVisibleDates} from './ui.js';

const app=document.querySelector('#app'), dialog=document.querySelector('#dialog');
const activeTabs={};
let route='home', modalTrigger;
const name=id=>routes[id]?.[0]||'Verein';
const symbol=id=>routes[id]?.[1]||'shield';
const primaryGroup={training:'squad',prep:'prep',live:'prep',report:'prep',league:'prep',statistics:'prep',calendar:'prep',academy:'club',finance:'club',manager:'club',wealth:'club',sponsor:'club',office:'club',stadium:'club',settings:'club'};
const navItem=([id,label],active)=>`<a href="#${id}" ${active?'aria-current="page"':''}>${icon(symbol(id))}<span>${label}</span></a>`;
const menu=()=>groups.map(([label,ids])=>`<section class="menu-group"><h3>${label}</h3><div>${ids.map(id=>link(name(id),id,{icon:symbol(id)})).join('')}</div></section>`).join('');
const brand=`<a class="brand" href="#start">FC MANAGER <em>27</em><small>4.9.0</small></a>`;
const defaults=['squad','tactics','training','market','academy/Scouting','stadium'];
function shortcuts(edit=false,settings=core.profile()){
  const choices=quickRegistry(),saved=Array.isArray(settings.shortcuts)?settings.shortcuts:[],ids=[];
  for(let i=0;i<6;i++){
    const v=saved?.[i];
    ids.push(Object.hasOwn(choices,v)&&!ids.includes(v)?v:defaults.find(k=>!ids.includes(k)&&!saved?.slice?.(i+1).includes(k))||defaults.find(k=>!ids.includes(k)));
  }
  if(edit){
    const options=Object.values(choices),groups=[...new Set(options.map(x=>x.category))];
    return ids.map((id,i)=>`<label class="field">Platz ${i+1}<select data-shortcut>${groups.map(g=>`<optgroup label="${escape(g)}">${options.filter(o=>o.category===g).map(o=>`<option value="${escape(o.target)}" ${o.target===id?'selected':''}>${escape(o.label)}</option>`).join('')}</optgroup>`).join('')}</select></label>`).join('')+btn('Speichern','save-shortcuts');
  }
  return panel('Schnellaktionen','<div class="shortcuts">'+ids.map(id=>link(choices[id].label,id,{icon:symbol(id.split('/')[0])})).join('')+'</div>'+btn('Bearbeiten','shortcuts'),{symbol:'bolt'});
}
history.scrollRestoration='manual';
const trail=new Map();
let entry,serial=0;
function remember(){
  if(!entry)return;
  const {query,group,sort,direction}=teamView;
  Object.assign(entry,{y:scrollY,tab:activeTabs[route]||0,team:{query,group,sort,direction},
    market:structuredClone(marketView),inboxGroup,stats:structuredClone(statView),
    match:structuredClone({...matchView,pick:null}),expanded:Array.from(document.querySelectorAll('#content details'),d=>d.open)});
}
function visit(){

  const prior=trail.get(history.state?.fcm);
  const context=core.header();
  const scope=JSON.stringify([core.current,context?.season,context?.name]);
  if(entry?.scope!==scope||!core.current||route==='start'||entry?.slot!==core.current||route==='live')trail.clear();
  if(prior&&trail.has(prior.key)){
    entry=prior;
    activeTabs[route]=entry.tab;
    Object.assign(teamView,entry.team);
    Object.assign(marketView,entry.market);
    Object.assign(statView,entry.stats);
    Object.assign(matchView,entry.match);
    selectInbox(entry.inboxGroup);
  }else{
    entry={scope,key:++serial,slot:core.current,back:trail.has(entry?.key)?entry.key:null};
    trail.set(serial,entry);
    if(trail.size>50)trail.delete(trail.keys().next().value);
    history.replaceState({fcm:serial},'');
  }
  render(true,context);
  if(entry.expanded){
    document.querySelectorAll('#content details:not(.prefs)').forEach((d,i)=>{if(i<entry.expanded.length)d.open=entry.expanded[i]});
    scrollTo(0,entry.y);
  }
}
window.addEventListener('popstate',()=>{
  if(dialog.open)dialog.close();
  if(history.state?.modal)history.replaceState({fcm:entry?.key},'');
});
function currentTab() {return tabs[route]?.[activeTabs[route]||0]||'';}
const integrated=['home','start','office','settings'];
function renderContent(snapshot) {
  if(core.retired&&route!=='start')return render();
  matchOps.resumeAudio();
  document.querySelector('#content').innerHTML=integrated.includes(route)
    ?careerPage(route,currentTab(),snapshot??core.snapshot())
    :route==='statistics'?statisticsPage(currentTab())
    :matchRoutes.includes(route)?negotiationAt(route,currentTab())+matchPage(route,currentTab())
    :teamRoutes.includes(route)?teamPage(route,currentTab())
    :clubRoutes.includes(route)?clubPage(route,currentTab())
    :menu();
  if(!document.querySelector('.individual-stadium'))core.releaseStadiumPhoto();
  formatVisibleDates(document.querySelector('#content'));
  if(route==='squad')filterRoster();
  if(['home','office','calendar'].includes(route)){
    const title=matchOps.celebration();
    if(title)document.querySelector('#content').insertAdjacentHTML('afterbegin','<section class="panel panel-body"><p>'+escape(title.name)+'</p>'+btn('Weiter','match-celebrate')+'</section>');
  }
}
function render(scroll=false,header) {
  if(core.retired&&route!=='start'){
    app.innerHTML='<main class="frame" style="grid-column:1/-1" id="main"><div id="content">'+personalPage('Trainerprofil')+'</div></main>';
    if(scroll)scrollTo(0,0);
    return;
  }
  const snapshot=['home','office'].includes(route)?core.snapshot():(header??core.header());
  const initial=!app.firstChild;
  const oldY=window.scrollY;
  const active=primaryGroup[route]||route;
  document.title=`${name(route)} · FC Manager 27`;
  const settings=core.profile();
  document.documentElement.dataset.compact=String(settings.dashboard?.compact===true);
  app.dataset.route=route;
  app.innerHTML=`
    <aside class="rail">${brand}${groups.map(([label,ids])=>`<nav aria-label="${label}"><h2>${label}</h2>${ids.map(id=>navItem([id,name(id)],id===route)).join('')}</nav>`).join('')}</aside>
    <div class="frame"><div class="chrome"><header class="topbar">
      ${btn(icon('menu'),'menu',{className:'icon-button',attrs:'aria-label="Menü öffnen"'})}${brand}${notification(snapshot?.unread||0)}</header>
      ${route==='start'?'':clubbar(snapshot)}</div>
      <main id="main">${route==='start'?'':`<header class="page-title">${trail.has(entry?.back)&&!matchOps.livePhase()&&!matchOps.interview()&&!matchOps.nationalFixture()?btn('←','back',{className:'icon-button',attrs:'aria-label="Zurück"'}):icon(symbol(route))}<h1>${name(route)}</h1></header>`}
       ${tabs[route]?`<nav class="tabs" aria-label="Unteransichten">${tabs[route].map((t,i)=>btn(route==="calendar"&&t==="Termine"?"Liste":t,'tab:'+i,{attrs:`aria-pressed="${t===currentTab()}"`})).join('')}</nav>`:''}
       <div id="game-status" role="status"></div><div id="content"></div></main>
       <nav class="dock" aria-label="Hauptnavigation">${direct.map(item=>navItem(item,item[0]===active)).join('')}</nav>
    </div>`;
  formatVisibleDates(document.querySelector('.chrome'));
  if(route==='club'){core.releaseStadiumPhoto();document.querySelector('#content').innerHTML=menu();}
  else renderContent(snapshot);
  if(core.current&&!['start','live','interview','career-block'].includes(route)&&!matchOps.livePhase()&&!matchOps.nationalFixture())
    document.querySelector('#content').insertAdjacentHTML('afterend',shortcuts(false,settings));
  if(scroll||initial)window.scrollTo(0,0);else window.scrollTo(0,oldY);
}
function show(title,contents) {
  if(!dialog.open)modalTrigger=document.activeElement;
  document.querySelector('#dialog-title').textContent=displayDate(title);
  document.querySelector('#dialog-body').innerHTML=contents;
  formatVisibleDates(document.querySelector('#dialog-body'));
  if(!dialog.open){
    if(core.current&&!matchOps.livePhase())history.pushState({fcm:entry?.key,modal:true},'');
    dialog.showModal();
  }
  dialog.scrollTop=0;
}
dialog.addEventListener('close',()=>{if(!dialog.open&&history.state?.modal)history.back();
  if(modalTrigger?.isConnected)modalTrigger.focus({preventScroll:true})});
function go(target,tab){
  const [id]=target.split('/');
  const hash=tab===undefined?target:id+'/'+encodeURIComponent(tabs[id]?.[tab]||'');
  if(dialog.open){
    dialog.close();
    if(history.state?.modal&&location.hash!=='#'+hash){location.replace('#'+hash);return;}
  }
  if(location.hash==='#'+hash){routeFromHash();return;}
  location.hash=hash;
}
function routeFromHash() {
  remember();
  const [id,encodedTab='']=location.hash.substring(1).split('/');
  const index=tabs[id]?.findIndex(tab=>encodeURIComponent(tab)===encodedTab||tab===encodedTab);
  if(id==='calendar'){
    const saved=core.profile().calendarTab;
    activeTabs.calendar=index>=0?index:Math.max(0,tabs.calendar.indexOf(saved));
    if(index>=0&&saved!==tabs.calendar[index])core.preference('calendarTab',tabs.calendar[index]).catch(err=>show('Kalender',escape(err.message)));
  }else if(index>=0)activeTabs[id]=index;
  teamView.selected=null;teamView.editing=false;teamView.philosophy=null;
  const live=matchOps.livePhase();
  if(!core.current&&id==='live'){location.replace('#start');return}
  if(live&&id!=='live'){location.replace('#live');return}
  if(!live&&matchOps.nationalFixture()&&id!=='tactics'){location.replace('#tactics');return}
  if(matchOps.interview()&&id!=='interview'){location.replace('#interview');return}
  route=Object.hasOwn(routes,id)||id==='club'?id:'start';
  if(dialog.open)dialog.close();
  visit();
}
function saveSections(){
 const open=Array.from(document.querySelectorAll('details.prefs[open]'),el=>el.dataset.pref);
 if(JSON.stringify(core.profile().settingsOpen||[])!==JSON.stringify(open))
  core.preference('settingsOpen',open).catch(err=>show('Speichern fehlgeschlagen',escape(err.message)));
}
document.addEventListener('toggle',event=>{
 if(event.target.matches?.('details.prefs')&&event.target.isConnected)saveSections();
},true);
function act(action) {
  if(action==='settings-open'||action==='settings-close'){
    document.querySelectorAll('details.prefs').forEach(el=>el.open=action==='settings-open');
    saveSections();return;
  }
  const split=action.indexOf(':');
  const key=split<0?action:action.slice(0,split), value=split<0?'':action.slice(split+1);
  if(key==='back'){if(!matchOps.livePhase()&&trail.has(entry?.back))history.back();return;}
  if(key==='shortcuts'){show('Schnellaktionen',shortcuts(true));return;}
  if(key==='save-shortcuts'){
    const values=Array.from(dialog.querySelectorAll('[data-shortcut]'),s=>s.value);
    const choices=quickRegistry();
    if(values.length!==6||values.some(v=>!Object.hasOwn(choices,v))){show('Schnellaktionen',shortcuts(true));return;}
    dialog.querySelectorAll('select').forEach(el=>el.setCustomValidity(''));
    if(new Set(values).size!==6){dialog.querySelector('select').setCustomValidity('Bitte sechs unterschiedliche Ziele auswählen.');dialog.querySelector('select').reportValidity();return;}
    core.preference('shortcuts',values).then(()=>{dialog.close();render()}).catch(err=>show('Speichern fehlgeschlagen',escape(err.message)));return;
  }
  if(personalCommand(action)||matchCommand(action)||teamCommand(action)||clubCommand(action)||command(key,value))return;
  if(key==='office'){
    const [action,choice]=value.split(':');
    try{if(restOps.officeAction(action,choice))render();}catch(err){show('Büro','<p>'+escape(err.message)+'</p>');}
    return;
  }
  if(key==='menu'){show('Menü',menu());return;}
  if(key==='go'){go(value);return;}
  if(key==='tab'){
    if(route!=='live'&&Number(value)!==(activeTabs[route]||0)){go(route,Number(value));return;}
    teamView.selected=null;teamView.editing=false;activeTabs[route]=Number(value);
    if(route==='live'&&currentTab()==='Aufstellungen')matchOps.pauseForTactics();
    render();return;
  }
}
document.addEventListener('click',event=>{
  const action=event.target.closest('[data-action]');
  if(action?.isConnected&&!action.disabled){act(action.dataset.action);return;}
  const link=event.target.closest('a[href^="#"]');
  if(link&&dialog.open&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey){event.preventDefault();go(link.hash.slice(1));return;}
  if(link&&link.hash===location.hash&&link.hash.includes('/')&&
      event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.shiftKey){
    event.preventDefault();
    routeFromHash();
  }
});
const teamCommand=connectTeam({show,refresh:render});
const command=connect({show,go,render});
const matchCommand=connectMatch({show,refresh:renderContent});
const personalCommand=connectPersonal({show,refresh:renderContent,render,dialog});
const clubCommand=connectClub({show,go,refresh:renderContent,currentView:()=>[route,currentTab()]});
connectStatistics(renderContent);
for(const event of ['touchend','click','keydown'])document.addEventListener(event,()=>matchOps.unlock(),{passive:true,capture:true});
document.addEventListener('visibilitychange',()=>{
  matchOps.visibility();
  if(!document.hidden)void core.awake();
});
const coreRoutes={liveticker:'live',weekplan:'prep',matchprep:'prep',intl:'league',trainer:'career-block'};
let goalTimer;
window.addEventListener('fcm-goal',({detail:{side,own}})=>{
  if(route!=='live')return;
  clearTimeout(goalTimer);
  app.dataset.goal=own?'TOOOOR!':'GEGENTOR!';
  app.dataset.scoring=side;
  goalTimer=setTimeout(()=>{delete app.dataset.goal;delete app.dataset.scoring},3000);
  if(document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches||app.querySelector('.duel')?.getBoundingClientRect().bottom<0)return;
  for(const node of app.querySelectorAll('[data-live-score] .duel > strong,[data-live-score] .duel > div:'+(side==='home'?'first':'last')+'-child')){
    node.getAnimations().forEach(a=>a.cancel());
    node.animate([{filter:'brightness(1)'},{filter:'brightness(1.7)',scale:'1.06'},{filter:'brightness(1)'}],{duration:570,iterations:3});
  }
});
// Keep unchanged subtrees (in particular the active controls) in place.
function syncLive(node,next){
  if(node.isEqualNode(next))return;
  if(node.nodeType!==1||node.nodeName!==next.nodeName){node.replaceWith(next);return;}
  if(node===document.activeElement&&node.matches('input,select,textarea'))return;
  for(const a of [...node.attributes])if(!next.hasAttribute(a.name))node.removeAttribute(a.name);
  for(const a of next.attributes)if(node.getAttribute(a.name)!==a.value)node.setAttribute(a.name,a.value);
  const old=[...node.childNodes],fresh=[...next.childNodes];
  fresh.forEach((child,i)=>old[i]?syncLive(old[i],child):node.append(child));
  old.slice(fresh.length).forEach(n=>n.remove());
}
function updateLive(){
  const root=document.querySelector('#content');
  const marker=[...root.querySelectorAll('.live-section h2')].reverse().find(h=>h.getBoundingClientRect().top<innerHeight);
  const top=marker?.getBoundingClientRect().top,y=scrollY;
  const next=root.cloneNode(false);
  next.innerHTML=matchPage(route,currentTab());
  formatVisibleDates(next);
  syncLive(root,next);
  if(marker?.isConnected)scrollBy(0,marker.getBoundingClientRect().top-top);
  else if(scrollY!==y)scrollTo(0,y);
}
let shownLivePhase, shownLiveAlert;
window.addEventListener('fcm-match',event=>{
  const target=event.detail.route;
  if(target){go(coreRoutes[target]||target,target==='intl'?tabs.league.indexOf('Nationalteams'):target==='tactics'?0:undefined);return;}
  const phase=route==='live'?matchOps.livePhase():null;
  const alert=phase?matchOps.liveAlert():null;
  const samePhase=phase===shownLivePhase&&alert===shownLiveAlert;
  shownLivePhase=phase;
  shownLiveAlert=alert;
  if(route==='live'&&samePhase&&document.activeElement?.matches('[data-match-change]')){
    const next=document.createElement('template');
    next.innerHTML=liveScore(matchOps.live('score'));
    const score=next.content.querySelector('[data-live-score]');
    if(score){formatVisibleDates(score);document.querySelector('[data-live-score]')?.replaceWith(score);}
    return;
  }
  if(route==='live'&&phase)updateLive();else renderContent();
});
window.addEventListener('fcm-status',event=>{
  const node=document.querySelector('#game-status');
  if(node&&typeof event.detail==='string')node.textContent=displayDate(event.detail);
});
window.addEventListener('fcm-inbox',()=>{
  const snapshot=['home','office'].includes(route)?core.snapshot():core.header();
  if(!snapshot)return;
  document.querySelector('.notification')?.replaceWith(
    document.createRange().createContextualFragment(notification(snapshot.unread)));
  if(['home','office'].includes(route))renderContent(snapshot);
});
try{
  await core.initialize();
  window.addEventListener('hashchange',routeFromHash);
  routeFromHash();
}catch(err){
  console.error(err);
  show('Start fehlgeschlagen','<p>'+escape(err.message)+'</p><a class="button" href="./">Erneut versuchen</a>');
}
registerAppWorker().catch(error=>console.warn(error));
document.addEventListener('error',ev=>{if(ev.target.matches?.('img.object-preview'))ev.target.remove()},true);
