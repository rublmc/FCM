import {validOffer} from './release.js';
/* Device-local updates using the established Live service-worker protocol. */
let registrationTask;

export function registerAppWorker() {
  if (!('serviceWorker' in navigator)) return Promise.resolve(null);
  return registrationTask ??= navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
    .catch(error=>{registrationTask=null;throw error;});
}

function requestWorker(worker,type,timeout=5000,target) {
  return new Promise((resolve,reject)=>{
    const channel=new MessageChannel();
    const finish=(error,value)=>{
      clearTimeout(timer);
      channel.port1.close();
      if(error)reject(error);
      else resolve(value);
    };
    const timer=setTimeout(()=>finish(Error('Der App-Speicher antwortet nicht. Bitte versuche es erneut.')),timeout);
    channel.port1.onmessage=event=>finish(null,event.data);
    try{worker.postMessage({type,target},[channel.port2]);}
    catch(error){finish(error);}
  });
}

function waitForInstallation(worker) {
  if(!worker||['installed','activating','activated'].includes(worker.state))return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const finish=error=>{
      clearTimeout(timer);
      worker.removeEventListener('statechange',readState);
      if(error)reject(error);
      else resolve();
    };
    function readState(){
      if(worker.state==='redundant')finish(Error('Das Update konnte nicht vollständig geladen werden.'));
      else if(['installed','activating','activated'].includes(worker.state))finish();
    }
    const timer=setTimeout(()=>finish(Error('Das Update wird noch geladen. Bitte prüfe später erneut.')),20000);
    worker.addEventListener('statechange',readState);
    readState();
  });
}

async function workerRegistration() {
  const registration=await registerAppWorker();
  if(!registration)throw Error('Dieser Browser unterstützt keine App-Updates.');
  return registration;
}

function requireNetwork() {
  if(!navigator.onLine)throw Error('Derzeit offline. Bitte verbinde dich mit dem Internet.');
}

let offer=null,checking;
const laterKey='fcm-live-4:deferred';
const target=m=>m.version+'-'+m.build;
export function updateNotice(){
 if(!offer)return null;
 let later=false;
 try{later=localStorage.getItem(laterKey)===target(offer)}catch{/* storage disabled */}
 return {...offer,later};
}
function refresh(){window.dispatchEvent(new Event('fcm-inbox'))}
export function deferUpdate(){
 if(!offer)return;
 try{localStorage.setItem(laterKey,target(offer))}catch{throw Error('Einstellung konnte nicht gespeichert werden.')}
 refresh();
}
function publish(next){
 const changed=targetOrNull(next)!==targetOrNull(offer);
 offer=next;
 if(changed)refresh();
 return !!offer;
}
const targetOrNull=m=>m?target(m):null;
async function discover(registration){
 const worker=registration.waiting||registration.active;
 if(!worker)return publish(null);
 const m=await requestWorker(worker,'FCM_RELEASE',15000);
 if(m===null)return publish(null);
 if(!validOffer(m)){
  publish(null);
  throw Error('Versionsangaben ungültig oder Update unvollständig.');
 }
 return publish(m);
}
export async function inspectApp(){
 const registration=await registerAppWorker();
 const controller=navigator.serviceWorker?.controller;
 const state=controller?await requestWorker(controller,'FCM_OFFLINE_STATUS',15000):null;
 return {supported:!!registration,ready:state?.complete===true,waiting:!!offer};
}
let lastCheck=0;
export function checkAppUpdate(){
 return checking??=(async()=>{
  requireNetwork();
  lastCheck=Date.now();
  const registration=await workerRegistration();
  try{await registration.update();}
  catch{throw Error('Updates konnten nicht geprüft werden. Prüfe die Internetverbindung und versuche es erneut.');}
  await waitForInstallation(registration.installing);
  return discover(registration);
 })().finally(()=>{checking=null});
}
export function monitorUpdates(){
 if(!('serviceWorker' in navigator))return;
 const check=()=>{
  if(!navigator.onLine||document.hidden||Date.now()-lastCheck<3600000)return;
  checkAppUpdate().catch(()=>{/* Manual check reports errors, startup stays usable offline. */});
 };
 window.addEventListener('storage',event=>{if(event.key===laterKey)refresh()});
 window.addEventListener('online',check);
 document.addEventListener('visibilitychange',check);
 setInterval(check,3600000);
 registerAppWorker().then(async r=>{
  if(!r)return;
  await navigator.serviceWorker.ready;
  if(navigator.onLine)check();else await discover(r);
 }).catch(()=>{});
}

export async function prepareOffline() {
  requireNetwork();
  const registration=await workerRegistration();
  const worker=navigator.serviceWorker.controller||registration.active;
  if(!worker)throw Error('Der App-Speicher wird noch eingerichtet. Bitte versuche es erneut.');
  const result=await requestWorker(worker,'FCM_PREPARE_OFFLINE',25000);
  if(!result?.complete)throw Error('Die Offline-Dateien sind unvollständig. Bitte online erneut versuchen.');
}

export async function installAppUpdate(save) {
  const registration=await workerRegistration();
  const expected=targetOrNull(offer);
  if(!expected||!await checkAppUpdate()||expected!==targetOrNull(offer))throw Error('Das Angebot hat sich geändert. Bitte erneut prüfen.');
  const waiting=registration.waiting||registration.active;
  if(!waiting)throw Error('Kein Update zur Installation bereit. Bitte erneut nach Updates suchen.');
  await save();
  const serviceWorker=navigator.serviceWorker;
  const before=serviceWorker.controller;
  let changed;
  const ready=new Promise(resolve=>{changed=resolve;});
  let timer;
  const onChange=()=>{
    if(serviceWorker.controller&&serviceWorker.controller!==before)changed(true);
  };
  serviceWorker.addEventListener('controllerchange',onChange);
  try{
    const reply=await requestWorker(waiting,'FCM_ACTIVATE_UPDATE',60000,expected);
    if(!reply?.accepted){
      const messages={
        'other-clients':'Bitte schließe andere geöffnete FC-Manager-Fenster und versuche es erneut.',
        incomplete:'Die Update-Dateien sind unvollständig. Bitte erneut nach Updates suchen.',
        'unknown-client':'Das Spielfenster konnte dem Update nicht zugeordnet werden. Bitte öffne die App erneut.',
      };
      throw Error(messages[reply?.reason]||'Das Update wurde nicht aktiviert. Bitte erneut nach Updates suchen.');
    }
    if(reply.active)changed(true);
    timer=setTimeout(()=>changed(false),15000);
    onChange();
    if(!(await ready))throw Error('Das Update wurde vorbereitet. Bitte öffne die App vollständig neu.');
    history.replaceState(null,'','#start');
    location.reload();
  }finally{
    clearTimeout(timer);
    serviceWorker.removeEventListener('controllerchange',onChange);
  }
}
