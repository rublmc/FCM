const files={
  "actions.js": "3bfbc4990dff3735177a18beb3e8d1a05a4eaba89b29c13b9e494501475db422",
  "app-icon-180.png": "4119a695c24bcc5b3c362b432104d2d16bfdc8a9aff479b838a3186e033f57f9",
  "app-icon-192.png": "289a9e72a32b940f7911b08433064c8e2d0be416e94d2b98f68967c0500f17e5",
  "app-icon-512.png": "48ccdb08c2de227a92a574e9d96fb689a831b656763c0ccf089d9b21c9a040c2",
  "app-icon-maskable-512.png": "a8b2428f3886d56d241b6068d1d7f1cc32ca371813871fbc37f70994f7acd134",
  "app.js": "dce735198204248bab1d331639c66f27c9c162edcd6fb318a366b08b22b00040",
  "assets/CondBold.woff": "2957318ea20dc5c1686a49118caea7b019ebb44428bdd35f86603f19f836e3bd",
  "assets/ExtraBoldItalic.woff": "02e1c9ccac1d8bbc6c4dc77cc0c50afed8361cfae8bbe353697390963511c2bb",
  "assets/LICENSE.txt": "f80fe4ae92b3121c26e720dacd631316960a3d28ce3550d38fee934884e9ab84",
  "assets/arena.webp": "ed902fc45353b7e8cf4dba62f87bc05f354a00cbe75d82407a920b5e0e9504b9",
  "career.js": "b39a8f6557032068e79daa4366af22becfc9319b47b803e805639da3d935f868",
  "club.js": "010a3aea7bb9ab30023cb80a405719a4c9383b1b8ae8b206d6f38881400f222c",
  "contracts-display.js": "4153ff9a30b8d549b3927d8960857a349b29091cb8326b28b1fd62c43d5c9574",
  "design.css": "04cff18a29d28e3f0adbe1453be0731bf2ab4407a3838be80295eec6af2bd653",
  "formation-editor.js": "78169e6c78181d3904400548b1fc0a4f3a5204b00b56251c247c115d1df4c5a3",
  "index.html": "3eb6b18a13072a9d4c7265ed0dca42d50340e456082a8dc9d2b6893e8006669a",
  "kernel.js": "c6adbea07d14b4609661e32f5a257ac3b4aea5c81d703c554b005c789bd61c2c",
  "live-migration.js": "c8703b068d26089056af255ff38bd2422befde04e96c2b59062f3b38855fdf34",
  "manifest.webmanifest": "95e071f09eb5d4f859126d8906e5b716f23171e09dcf59d11447cb9b36b6553f",
  "match.js": "60c654efacd4a5885bee031532f8d2fe30e6c9aa8e727a31d47a21e59c6dfb6f",
  "office.js": "f1902ffd05e2fd1c49c2f54be2d3cdc0e10506d3ace59501326843666eefdce4",
  "routes.js": "9d8583bc3c672fd1f8ead236f44b9dc10daaa361fb5ac6bd113cceaaedda4cc7",
  "stadium-scene.js": "e92696fd98586801cfbe4d9c72ec2f892ca7697ddc8559c4493878eb42dad279",
  "stadium-viewer.js": "574191fe230a7b9c6bc52d614a3d0f3587fb09a7b1dd7df7ca7eaa8a026bad89",
  "start.html": "3eb6b18a13072a9d4c7265ed0dca42d50340e456082a8dc9d2b6893e8006669a",
  "statistics.js": "56d614aaa4784703c6e5c2c6ecc606b96a422f7d15b5ff2e19b8afbcd0ffa322",
  "team-actions.js": "90fb22ca7893f66a167c8ddac09fab82f471efbdfe6088fbab7830cd4abaab46",
  "team.js": "d6c077eae6a98de7c1e0f5090672a239d993c4656630884684f68afdbef4499e",
  "ui.js": "48349f596f0c1f68d52a5bb5055fa0fdaf3fc9d893f0e763fc86d3957a27961b",
  "vendor/pako-LICENSE.txt": "a04665b3b2de56c66730c1f720f528175739e4104f79073614aa611da1e85539",
  "vendor/pako-inflate.js": "2ca27e9a8dae569cdeac42752ed1aed1afeff7f19282d3cc12c0aaa54a08bc04",
  "world-catalog.js": "d73041f77ad857167ef828e58ecc4a69723a6ba7307a6e3b03d9094464376b57",
  "world-clubs.js": "422b8b661c542bf45839f292dfd36c02d327cdae46450e814b05b40951097145"
};
const prefix="fcm-live-4:"+self.registration.scope+":";
const version=prefix+"000c316c86cec843";
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(version);
  await Promise.all(Object.entries(files).map(async ([path,digest])=>{
    const url=new URL(path,self.registration.scope);
    const res=await fetch(url,{cache:'no-store'});
    if(!res.ok)throw Error(path);
    const hash=await crypto.subtle.digest('SHA-256',await res.clone().arrayBuffer());
    if(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')!==digest)throw Error('Integrität: '+path);
    await cache.put(url,res);
  }));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||!url.href.startsWith(self.registration.scope))return;
  const path=url.pathname.slice(new URL(self.registration.scope).pathname.length)||'index.html';
  if(Object.hasOwn(files,path))event.respondWith(caches.open(version).then(cache=>cache.match(new URL(path,self.registration.scope))).then(r=>r||fetch(event.request)));
});
self.addEventListener('message', event => {
  const reply=result=>event.ports[0]?.postMessage(result);
  const scope=self.registration.scope;
  const status=async()=>{
    const cache=await caches.open(version);
    const entries=await Promise.all(Object.keys(files).map(path=>cache.match(new URL(path,scope))));
    return {version:'4.2.0',complete:entries.every(Boolean)};
  };
  if(event.data?.type==='FCM_OFFLINE_STATUS'||event.data?.type==='FCM_PREPARE_OFFLINE'){
    event.waitUntil(status().then(reply));
  } else if(event.data?.type==='FCM_ACTIVATE_UPDATE'){
    event.waitUntil((async()=>{
      if(!event.source?.id)return reply({accepted:false,reason:'unknown-client'});
      const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
      if(windows.some(client=>client.url.startsWith(scope)&&client.id!==event.source.id))
        return reply({accepted:false,reason:'other-clients'});
      if(!(await status()).complete)return reply({accepted:false,reason:'incomplete'});
      reply({accepted:true});
      await self.skipWaiting();
    })());
  }
});
