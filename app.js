import {connectStatistics,statisticsPage} from './statistics.js';
import {clubPage,clubRoutes,connectClub,negotiationAt} from './club.js';
import {matchOps} from './kernel.js';
import {matchPage,matchRoutes,connectMatch,liveScore} from './match.js';
import {teamPage, teamRoutes, filterRoster, view as teamView} from './team.js';
import {connectTeam} from './team-actions.js';
import {core,restOps} from './kernel.js';
import {careerPage,notification,clubbar} from './career.js';
import {connect} from './actions.js';
import {routes,direct,groups,tabs} from './routes.js';
import {icon,btn,link,escape,displayDate,formatVisibleDates} from './ui.js';

const app=document.querySelector('#app'), dialog=document.querySelector('#dialog');
const activeTabs={};
let route='home', modalTrigger;
const name=id=>routes[id]?.[0]||'Verein';
const symbol=id=>routes[id]?.[1]||'shield';
const primaryGroup={training:'squad',prep:'prep',live:'prep',report:'prep',league:'prep',statistics:'prep',calendar:'prep',academy:'club',finance:'club',sponsor:'club',office:'club',stadium:'club',settings:'club'};
const navItem=([id,label],active)=>`<a href="#${id}" ${active?'aria-current="page"':''}>${icon(symbol(id))}<span>${label}</span></a>`;
const menu=()=>groups.map(([label,ids])=>`<section class="menu-group"><h3>${label}</h3><div>${ids.map(id=>link(name(id),id,{icon:symbol(id)})).join('')}</div></section>`).join('');
const brand=`<a class="brand" href="#start">FC MANAGER <em>27</em><small>4.2.1</small></a>`;
function currentTab() {return tabs[route]?.[activeTabs[route]||0]||'';}
const integrated=['home','start','office','settings'];
function renderContent(snapshot) {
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
function render(scroll=false) {
  const snapshot=core.snapshot();
  const initial=!app.firstChild;
  const oldY=window.scrollY;
  const active=primaryGroup[route]||route;
  document.title=`${name(route)} · FC Manager 27`;
  document.documentElement.dataset.compact=String(core.profile().dashboard?.compact===true);
  app.dataset.route=route;
  app.innerHTML=`
    <aside class="rail">${brand}${groups.map(([label,ids])=>`<nav aria-label="${label}"><h2>${label}</h2>${ids.map(id=>navItem([id,name(id)],id===route)).join('')}</nav>`).join('')}</aside>
    <div class="frame"><div class="chrome"><header class="topbar">
      ${btn(icon('menu'),'menu',{className:'icon-button',attrs:'aria-label="Menü öffnen"'})}${brand}${notification(snapshot?.unread||0)}</header>
      ${route==='start'?'':clubbar(snapshot)}</div>
      <main id="main">${route==='start'?'':`<header class="page-title">${icon(symbol(route))}<h1>${name(route)}</h1></header>`}
       ${tabs[route]?`<nav class="tabs" aria-label="Unteransichten">${tabs[route].map((t,i)=>btn(t,'tab:'+i,{attrs:`aria-pressed="${t===currentTab()}"`})).join('')}</nav>`:''}
       <div id="game-status" role="status"></div><div id="content"></div></main>
       <nav class="dock" aria-label="Hauptnavigation">${direct.map(item=>navItem(item,item[0]===active)).join('')}</nav>
    </div>`;
  formatVisibleDates(document.querySelector('.chrome'));
  if(route==='club'){core.releaseStadiumPhoto();document.querySelector('#content').innerHTML=menu();}
  else renderContent(snapshot);
  if(scroll||initial)window.scrollTo(0,0);else window.scrollTo(0,oldY);
}
function show(title,contents) {
  if(!dialog.open)modalTrigger=document.activeElement;
  document.querySelector('#dialog-title').textContent=displayDate(title);
  document.querySelector('#dialog-body').innerHTML=contents;
  formatVisibleDates(document.querySelector('#dialog-body'));
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
dialog.addEventListener('close',()=>{if(modalTrigger?.isConnected)modalTrigger.focus()});
function go(target,tab){
  const [id]=target.split('/');
  const hash=tab===undefined?target:id+'/'+encodeURIComponent(tabs[id]?.[tab]||'');
  if(dialog.open)dialog.close();
  if(location.hash==='#'+hash){routeFromHash();return;}
  location.hash=hash;
}
function routeFromHash() {
  const [id,encodedTab='']=location.hash.substring(1).split('/');
  const index=tabs[id]?.findIndex(tab=>encodeURIComponent(tab)===encodedTab||tab===encodedTab);
  if(index>=0)activeTabs[id]=index;
  teamView.selected=null;teamView.editing=false;teamView.philosophy=null;
  const live=matchOps.livePhase();
  if(!core.current&&id==='live'){location.replace('#start');return}
  if(live&&id!=='live'){location.replace('#live');return}
  if(!live&&matchOps.nationalFixture()&&id!=='tactics'){location.replace('#tactics');return}
  if(matchOps.interview()&&id!=='interview'){location.replace('#interview');return}
  route=Object.hasOwn(routes,id)||id==='club'?id:'start';
  if(dialog.open)dialog.close();
  render(true);
}
function act(action) {
  const split=action.indexOf(':');
  const key=split<0?action:action.slice(0,split), value=split<0?'':action.slice(split+1);
  if(matchCommand(action)||teamCommand(action)||clubCommand(action)||command(key,value))return;
  if(key==='office'){
    const [action,choice]=value.split(':');
    try{if(restOps.officeAction(action,choice))render();}catch(err){show('Büro','<p>'+escape(err.message)+'</p>');}
    return;
  }
  if(key==='menu'){show('Menü',menu());return;}
  if(key==='go'){go(value);return;}
  if(key==='tab'){
    teamView.selected=null;teamView.editing=false;activeTabs[route]=Number(value);
    if(route==='live'&&currentTab()==='Aufstellungen')matchOps.pauseForTactics();
    render();return;
  }
}
document.addEventListener('click',event=>{
  const action=event.target.closest('[data-action]');
  if(action?.isConnected&&!action.disabled){act(action.dataset.action);return;}
  const link=event.target.closest('a[href^="#"]');
  if(link&&link.hash===location.hash&&link.hash.includes('/')&&
      event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.shiftKey){
    event.preventDefault();
    routeFromHash();
  }
});
const teamCommand=connectTeam({show,refresh:render});
const command=connect({show,go,render});
const matchCommand=connectMatch({show,refresh:renderContent});
const clubCommand=connectClub({show,go,refresh:renderContent,currentView:()=>[route,currentTab()]});
connectStatistics(renderContent);
for(const event of ['touchend','click','keydown'])document.addEventListener(event,()=>matchOps.unlock(),{passive:true,capture:true});
document.addEventListener('visibilitychange',()=>{
  matchOps.visibility();
  if(!document.hidden)void core.awake();
});
const coreRoutes={liveticker:'live',weekplan:'prep',matchprep:'prep',intl:'league',trainer:'career-block'};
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
  renderContent();
});
window.addEventListener('fcm-status',event=>{
  const node=document.querySelector('#game-status');
  if(node&&typeof event.detail==='string')node.textContent=displayDate(event.detail);
});
window.addEventListener('fcm-inbox',()=>{
  const snapshot=core.snapshot();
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
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(error=>console.warn(error));
