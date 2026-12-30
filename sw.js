const files={
  "actions.js": "fe0aae7451414cdd668caf6f54a074e067dd31daa38771c593aab89d0dabb809",
  "app-icon-180.png": "4119a695c24bcc5b3c362b432104d2d16bfdc8a9aff479b838a3186e033f57f9",
  "app-icon-192.png": "289a9e72a32b940f7911b08433064c8e2d0be416e94d2b98f68967c0500f17e5",
  "app-icon-512.png": "48ccdb08c2de227a92a574e9d96fb689a831b656763c0ccf089d9b21c9a040c2",
  "app-icon-maskable-512.png": "a8b2428f3886d56d241b6068d1d7f1cc32ca371813871fbc37f70994f7acd134",
  "app-update.js": "ba37e85d87b0a3a0c9b3fa9280ac481ace7190c025ce3dcba21f59687c7e4bac",
  "app.js": "d20e9a27a76788c0d8a6df63df71227dcc912ff9b89d95f7f0051fc5c2db9a22",
  "assets/CondBold.woff": "2957318ea20dc5c1686a49118caea7b019ebb44428bdd35f86603f19f836e3bd",
  "assets/ExtraBoldItalic.woff": "02e1c9ccac1d8bbc6c4dc77cc0c50afed8361cfae8bbe353697390963511c2bb",
  "assets/LICENSE.txt": "f80fe4ae92b3121c26e720dacd631316960a3d28ce3550d38fee934884e9ab84",
  "assets/arena.webp": "ed902fc45353b7e8cf4dba62f87bc05f354a00cbe75d82407a920b5e0e9504b9",
  "career.js": "cbb4319fa1463ea970b0c3e0dd8a573acfb4128cf9bcb74736ff062930697b7e",
  "club.js": "2063b2d0b7f87c384604372760f6f4123834d0cc751d59dffeb01451b8d246e7",
  "contracts-display.js": "13de6c5f3dfeee532e397cb5976ff9956be1f7ae637035d04498630959ee2526",
  "design.css": "3512d6816372fb6b9274e851f250e8af0a3aab018d17e23d35965557c4c2019d",
  "fan-funding.js": "f9151023f5da9a6a32da28551eb91a76c56a7439892827a1ab7160cc14fc0cfd",
  "formation-editor.js": "78169e6c78181d3904400548b1fc0a4f3a5204b00b56251c247c115d1df4c5a3",
  "index.html": "bf75a9b121e3a243d37e8416ef2ab8a9e6b5bafd51b4d13d00ab03bdbdd2346c",
  "kernel.js": "4fd05dc02c2620180bce60f8fa1641a968fd54bdc0b1b6adabebcd9866064038",
  "live-migration.js": "c8703b068d26089056af255ff38bd2422befde04e96c2b59062f3b38855fdf34",
  "manager-reminders.js": "2a9aae0b315cf557210c5cc7f9eaaafe7c1c39fff844c02cec86d41bbb92525f",
  "manifest.webmanifest": "95e071f09eb5d4f859126d8906e5b716f23171e09dcf59d11447cb9b36b6553f",
  "match.js": "7c248c79b7d8f6863d390668caee227606a6a848327b096f55ad0aad31caa1fc",
  "office.js": "9e404fa1f5ae8038763aaad45975c7750395bca9d206dbf12421ff8811f55289",
  "routes.js": "9d8583bc3c672fd1f8ead236f44b9dc10daaa361fb5ac6bd113cceaaedda4cc7",
  "stadium-scene.js": "e92696fd98586801cfbe4d9c72ec2f892ca7697ddc8559c4493878eb42dad279",
  "stadium-viewer.js": "574191fe230a7b9c6bc52d614a3d0f3587fb09a7b1dd7df7ca7eaa8a026bad89",
  "start.html": "bf75a9b121e3a243d37e8416ef2ab8a9e6b5bafd51b4d13d00ab03bdbdd2346c",
  "statistics.js": "56d614aaa4784703c6e5c2c6ecc606b96a422f7d15b5ff2e19b8afbcd0ffa322",
  "team-actions.js": "90fb22ca7893f66a167c8ddac09fab82f471efbdfe6088fbab7830cd4abaab46",
  "team.js": "72dcf769672b6c23989435db4af326790de25b04843d5e310adc8a81d2e97c72",
  "ui.js": "48349f596f0c1f68d52a5bb5055fa0fdaf3fc9d893f0e763fc86d3957a27961b",
  "vendor/pako-LICENSE.txt": "a04665b3b2de56c66730c1f720f528175739e4104f79073614aa611da1e85539",
  "vendor/pako-inflate.js": "2ca27e9a8dae569cdeac42752ed1aed1afeff7f19282d3cc12c0aaa54a08bc04",
  "world-catalog.js": "d73041f77ad857167ef828e58ecc4a69723a6ba7307a6e3b03d9094464376b57",
  "world-clubs.js": "422b8b661c542bf45839f292dfd36c02d327cdae46450e814b05b40951097145"
};
const prefix="fcm-live-4:"+self.registration.scope+":";
const version=prefix+"d720ed8c1e271008";
const APP_VERSION='4.5.3';
const scope=self.registration.scope;

async function cacheStatus() {
  const cache=await caches.open(version);
  const entries=await Promise.all(Object.keys(files).map(path=>cache.match(new URL(path,scope))));
  return {version:APP_VERSION,complete:entries.every(Boolean)};
}

let preparation;
function prepareOffline() {
  return preparation ??= (async()=>{
    const cache=await caches.open(version);
    const entries=Object.entries(files);
    for(let i=0;i<entries.length;i+=4){
      await Promise.all(entries.slice(i,i+4).map(async([path,digest])=>{
        const url=new URL(path,scope);
        if(await cache.match(url))return;
        const response=await fetch(url,{cache:'no-store'});
        if(!response.ok||response.redirected)throw Error(path);
        const hash=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
        if(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')!==digest)
          throw Error('Integrität: '+path);
        await cache.put(url,response);
      }));
    }
    const result=await cacheStatus();
    if(!result.complete)throw Error('Offline-Cache unvollständig.');
    return result;
  })().finally(()=>{preparation=null;});
}

self.addEventListener('install',event=>event.waitUntil(prepareOffline()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||!url.href.startsWith(scope))return;
  const path=url.pathname.slice(new URL(scope).pathname.length)||'index.html';
  if(Object.hasOwn(files,path))
    event.respondWith(caches.open(version).then(cache=>cache.match(new URL(path,scope))).then(hit=>hit||fetch(event.request)));
});
self.addEventListener('message',event=>{
  const reply=result=>event.ports[0]?.postMessage(result);
  const unavailable=()=>reply({version:APP_VERSION,complete:false});
  if(event.data?.type==='FCM_OFFLINE_STATUS'){
    event.waitUntil(cacheStatus().then(reply,unavailable));
  } else if(event.data?.type==='FCM_PREPARE_OFFLINE'){
    event.waitUntil(prepareOffline().then(reply,unavailable));
  } else if(event.data?.type==='FCM_ACTIVATE_UPDATE'){
    event.waitUntil((async()=>{
      if(!(await cacheStatus()).complete)return reply({accepted:false,reason:'incomplete'});
      const windows=(await self.clients.matchAll({type:'window',includeUncontrolled:true}))
        .filter(client=>client.url.startsWith(scope));
      if(windows.length>1)return reply({accepted:false,reason:'other-clients'});
      // Some WebKit releases omit the sender on a waiting worker message.
      // Activation still requires exactly one window in this registration's scope.
      if(windows.length!==1||(event.source?.id&&windows[0].id!==event.source.id))
        return reply({accepted:false,reason:'unknown-client'});
      reply({accepted:true});
      await self.skipWaiting();
    })().catch(()=>reply({accepted:false,reason:'unavailable'})));
  }
});
