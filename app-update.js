/* Device-local updates using the established Live service-worker protocol. */
let registrationTask;

export function registerAppWorker() {
  if (!('serviceWorker' in navigator)) return Promise.resolve(null);
  return registrationTask ??= navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
    .catch(error=>{registrationTask=null;throw error;});
}

function requestWorker(worker,type,timeout=5000) {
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
    try{worker.postMessage({type},[channel.port2]);}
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

export async function inspectApp() {
  const registration=await registerAppWorker();
  const controller=navigator.serviceWorker?.controller;
  const state=controller?await requestWorker(controller,'FCM_OFFLINE_STATUS'):null;
  return {supported:!!registration,ready:state?.complete===true,waiting:!!registration?.waiting};
}

export async function checkAppUpdate() {
  requireNetwork();
  const registration=await workerRegistration();
  try{await registration.update();}
  catch{throw Error('Updates konnten nicht geprüft werden. Prüfe die Internetverbindung und versuche es erneut.');}
  await waitForInstallation(registration.installing);
  return !!registration.waiting;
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
  const waiting=registration.waiting;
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
    const reply=await requestWorker(waiting,'FCM_ACTIVATE_UPDATE');
    if(!reply?.accepted){
      const messages={
        'other-clients':'Bitte schließe andere geöffnete FC-Manager-Fenster und versuche es erneut.',
        incomplete:'Die Update-Dateien sind unvollständig. Bitte erneut nach Updates suchen.',
        'unknown-client':'Das Spielfenster konnte dem Update nicht zugeordnet werden. Bitte öffne die App erneut.',
      };
      throw Error(messages[reply?.reason]||'Das Update wurde nicht aktiviert. Bitte erneut nach Updates suchen.');
    }
    timer=setTimeout(()=>changed(false),15000);
    onChange();
    if(!(await ready))throw Error('Das Update wurde vorbereitet. Bitte öffne die App vollständig neu.');
    location.reload();
  }finally{
    clearTimeout(timer);
    serviceWorker.removeEventListener('controllerchange',onChange);
  }
}
