/* FC MANAGER 27 – versionierter, integritätsgeprüfter Offline-Cache.
 * Eine neue Version wird vollständig vorbereitet, bevor sie aktiv werden kann.
 * Keine Spielstände im Cache: IndexedDB bleibt unverändert. */
const VERSION = '2.1.0';
const ASSET_VERSION = '64.0';
const SCOPE = self.registration.scope;
const CACHE_PREFIX = 'fcm-shell-' + SCOPE + '-';
const CACHE = CACHE_PREFIX + '2100-c022a0eae4c4';
const FILES = {
  "academy.js": "fde0d520dd21dc915b0c940cfe322b1aa77b6aeec4815267351223a9fdad851d",
  "agenda.js": "092389a2b7cc511fd03e174a60c439df9cca61766c435609dad93389d6057051",
  "app-icon-180.png": "4119a695c24bcc5b3c362b432104d2d16bfdc8a9aff479b838a3186e033f57f9",
  "app-icon-192.png": "289a9e72a32b940f7911b08433064c8e2d0be416e94d2b98f68967c0500f17e5",
  "app-icon-512.png": "48ccdb08c2de227a92a574e9d96fb689a831b656763c0ccf089d9b21c9a040c2",
  "app-icon-maskable-512.png": "a8b2428f3886d56d241b6068d1d7f1cc32ca371813871fbc37f70994f7acd134",
  "appearance.js": "489ab752f940f50a8cddc13859308800b516424fc0c4ea008c4ec38005a5bd4b",
  "calendar.js": "372f4131fd056816c5b9428a9791a7d64a531b94002178ecda502606a15d341f",
  "captain.js": "dec96580119e4fd93c8a6d0cc5c6cc2b4c3c2115f2216c44a5ccf4775ccf9521",
  "chronicle.js": "91d2a5b68b79223bb83c4b9ea1f4ad05840bed5032dbc674b92e36553a573c27",
  "clean.css": "e364d21c9224b854d4b9985abfafee8ee65888eaa8015fff7d3897fdd1228dd6",
  "club.js": "b7e6e036b2f26a2e39b9a69d7ade52a7009c0c1b20420fef8e76a1924b1a0f23",
  "coach.js": "f09cbeb07205e03a88d0ba64fd7864bde8bfcf8c82fe38bd4c8a40e7037994a1",
  "crowd.js": "1e824c3c114c3e92a69d25b93a2ff43f33ad9fc2950dfa8a750444d0e4f94063",
  "cups.js": "ae108028be131f51a795c2d6cb07bfa2fa353add4d2c79e25cfa2f2aa3b314fd",
  "data.js": "79b9198d0f738a2f9efb77251a3e94de6f38fa47d44d9b8ece99a2e8c1bd7733",
  "engine.js": "9a159142135f3ca3597a40748f18c9993c171ab9a5cfee150de4cb0ce446915a",
  "fictional.js": "d01c549f50e5dafa4f91ca2b3f8e08b8cd3f81de560b9325dfa884395a7d4bda",
  "finance.js": "3ef91a1432975494135a519dfa2243f07e8434c5546f81fd49ca7a984b20be00",
  "fresh.css": "d92e7f4d7a5c376f36a294485b1d4d299169875266383d1aa641e4b9718e2c95",
  "gameflow.js": "a3aa915e8d66b7f1dc2cec98b4c9d8375246d8055ddb54b417dd43afd71363e7",
  "grades.js": "78a974c5ae1de1cc098f3c226c7288aacd3a2f8914bc1aacde78a7fe6aed39d5",
  "index.html": "87f8a08e7f7c2631f54037178056e3af0f18495d0b706cf3047b7e3b861bd439",
  "interface.css": "ef2ebdb7b19e725cad9b90bbd55f3da81ce6d250304b8f08174324617680fe36",
  "international.js": "c0f9951d2c2a19c339a138587a18e149a3e8de83f69472fb42647fdc8a4df42f",
  "interview.js": "c9b9e73569fda620caa274790dd94a694339727b0cc7022232bacbfbf5eaffd0",
  "intl.js": "6e3196508df08129d219bc6b2101c693faf9e99f9b64ac22aca557a37fefbc61",
  "intl_data.js": "232e1d62e3f71472a5ac294fc80b8c275e4fa5f520f72dce1fdee134d6e1b413",
  "layout.css": "b1705524de2db2cfd360e7d5ab92027a2f79f251742eeef7baf0fe6238fd25ee",
  "layout.js": "baa6dcb58c36cf2b9c1f2fa7a40df1fbabe896486300a663241fb606d1501f75",
  "league.js": "a3dcde1c7cbb37e8948760328f817b351242ac76969586d357f31db15061612b",
  "life.js": "35633158721128c9de74743e6f4ad5312f1474b072f805d4bd0f0cb131150ff2",
  "liveticker_engine.js": "b96827deea99071471c0028ae1ba08151e0140365d86d71043fc3aaa0bde540d",
  "liveticker_ui.js": "39ed88bb35a48eeff49f2b03088371334362f5e12ed610f9d922fe7d615f7418",
  "loans.js": "b09058a5a02e70ae553f4595f10240f134dfc4819cf085f04f9ed313414ee107",
  "logo.png": "b103528b8c7a7f482b37427f79a1a6273951e86d4c85e434dece2f625bc86841",
  "manifest.webmanifest": "af6baadc8f96270bd92ed64c653824e8c8063577da6f5450f0867e93a9ef1381",
  "matchmetrics.js": "86593291f1ab228af3c9f30ad720b7d81e0f0c9da82f61aaad1de2f96cc5c150",
  "matchplan.js": "c1d875eb843225213fbc9cc0aa4ccc286b1ff986867d13dcbf8bd8ff296f7fe8",
  "matchreport.css": "a138cb1840194679d380b5a8ddac0be13db0d934e2c4dbd852adcdd8b63d997d",
  "matchreport.js": "85dd52b0d12cfdbaa8ce8c2b291ba5c92b0cd8a74c293776f9b19ecf26eb8d04",
  "menu.js": "afffb0347caa2e44290f54d75053e46db3db410b218a69998f678f927c921b98",
  "motivation.js": "c0557d408b419b6dfad49ac40faed65ec7594b1ad7002b9bc0ba783654571d6d",
  "natlive.js": "4c45349ac0c82cd24abfb3f8fae384c823f2cb4104bfad49a800d16b4bba12c0",
  "navigation.js": "8bf0bf71b67a51537330dce6516d78df3792ecee2ad583021704554649294d01",
  "negotiation.js": "25e9f12dff29d46509e8f5ade7eebd336f6336c43df8105335086c40a1a48be8",
  "package_audio.js": "5f841f154d9c9833797f4f3e03d28823157980555155af63f9c76129d6b0706d",
  "packages.js": "0b67957576acd392ec39546605d954bec4788339629c1a7e3298f8b4ba71ae49",
  "pwa.css": "9387b5df4d4ff562532aa1180fc1cbfcc4c98edfeaf0b0b3bcabbe643a8aa550",
  "pwa.js": "cf9d811b8a8be2cf838439864ffa2b6e0410ba131bc42785eafe64c7c79b9e82",
  "setpieces.js": "65cd8ed12c48c2ab0871807b3c77e241a7acbbe82414859e7b10bc422389e329",
  "settings.js": "0bb08a36ad3027f494840c7c3ffc9bb29f7de91d6ae2476c39510b0fdcbdf66c",
  "setup.js": "16e8f424ee4caa8c68090394c88125a88b6f432a5f07638585007ec1dec830df",
  "skills.js": "9ddead3fc4f56bfefb0d7023a360116f0e03eb248c265333fb39547b5c647598",
  "sound.js": "46045b040c1c6f3b06f81857d1c3ccaf8ff72b48fefb5400768fe9950f2be128",
  "sponsors.js": "434fc12b9c88c00f9a755d717136e29458f9c1cc9b25c5279a73013b435a8166",
  "squad.js": "3c7c14b67e93788a5eb06b180496e293bec04e5e8748f24100d89f372f34f85e",
  "stadium.js": "aad05f28e0ba79bb9605e68674866775e9901e792e8a179f73a180417789453b",
  "stadium3d.js": "99509b95ceba85c67692937cce3ec36c62d8c883dca2d1f84ae06102e4a66f00",
  "staff.js": "18c286d3af3a749bcb22cc90597ca015c2b8231f329e169d108f489a24ca2dc5",
  "standard.js": "ec1f3172c1fd7e6220b9ce6d9f119772eef3ebec8787159344f6e8e2e043c0e8",
  "start.html": "408c35972e6c51eaf9279365a9ba6f37ec63defff99b120efd8944e8db8b6803",
  "statistics.js": "cd8973a679648d99efa27dec54cbb4be5eda6a0276d96c94f7cb6915bf31a695",
  "storage.js": "3b13e6cbc455c48141658f95345cfc295b62060dad8d50c88604082153b57719",
  "style.css": "c8de7e39d226063c78b5d618f21ad71d5b1484dd4b3399a48055418be7af4eb3",
  "tactical.js": "bf63313b49854f70e10f5aecec59dc348312c21547a6aed0f37f252d98e473d8",
  "tactics.js": "3741a34b2d656f36b016f15f85ec05c2314c93f1d8c45f1c73172ee78f964cfc",
  "texts.js": "c8a5964f01c46ec4a2d86c41388aca907492aa133b9ecd95c392611cd40ebe3d",
  "trainer.js": "1c705984596e303a321d6385d33247bc1d35ed3761badad078f5b28c25030d22",
  "training.js": "3490defaa0d5df04b1e21cfdd0feb261c9082f708d783fd746aed979b433204d",
  "transfers.js": "613be499f7b8e31e0d303de810fadaa461072711e20259217e54891b30768879",
  "utils.js": "c94ad289ae1b5f0e9454981028900e60c477d16a5a1087154da84ea0bbc30cfd",
  "vendor/pako-LICENSE.txt": "a04665b3b2de56c66730c1f720f528175739e4104f79073614aa611da1e85539",
  "vendor/pako-inflate.js": "2ca27e9a8dae569cdeac42752ed1aed1afeff7f19282d3cc12c0aaa54a08bc04",
  "world.js": "e5a140a1d285c293ee1fcf3a614bec56a2c4baf6b95128d48080a0c6aecde680",
  "zipdata.js": "568d685a51d3e3f5b6d5d15aa6780bd9fad69793a7c6cc0e58de500eae340bef"
};
const urls = new Map(Object.entries(FILES).map(([name, hash]) => {
    const url = new URL(name, SCOPE);
    if (/\.(js|css)$/.test(name) || name === 'logo.png') url.searchParams.set('v', ASSET_VERSION);
    return [name, { url: url.href, hash }];
}));

const hex = buffer => [...new Uint8Array(buffer)].map(n => n.toString(16).padStart(2, '0')).join('');
async function fetchVerified(entry) {
    const response = await fetch(entry.url, {cache:'no-store', credentials:'same-origin'});
    if (!response.ok || response.status !== 200 || response.redirected) throw new Error('HTTP '+response.status+' – '+entry.url);
    const digest = hex(await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer()));
    if (digest !== entry.hash) throw new Error('Datei passt nicht zu Version '+VERSION+': '+entry.url);
    return response;
}
async function status() {
    const cache = await caches.open(CACHE);
    const entries = new Set((await cache.keys()).map(req => req.url));
    const missing = [...urls.values()].filter(entry => !entries.has(entry.url)).length;
    return {version:VERSION, complete:missing===0, missing, total:urls.size};
}
let preparePromise;
function prepare() {
    if (preparePromise) return preparePromise;
    preparePromise = (async () => {
        const cache = await caches.open(CACHE);
        const existing = new Set((await cache.keys()).map(req => req.url));
        const needed = [...urls.values()].filter(entry => !existing.has(entry.url));
        for (let i=0; i<needed.length; i+=4) {
            await Promise.all(needed.slice(i,i+4).map(async entry => {
                await cache.put(entry.url, await fetchVerified(entry));
            }));
        }
        const result = await status();
        if (!result.complete) throw new Error('Offline-Cache unvollständig');
        return result;
    })().finally(() => {preparePromise = null;});
    return preparePromise;
}
self.addEventListener('install', event => {
    // skipWaiting absichtlich NICHT: keine Aktualisierung mitten im Spiel.
    event.waitUntil(prepare());
});
self.addEventListener('activate', event => event.waitUntil((async () => {
    for (const key of await caches.keys()) {
        if (key.startsWith(CACHE_PREFIX) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
})()));

async function rangeResponse(response, range) {
    const bytes = await response.arrayBuffer();
    const length = bytes.byteLength;
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    const fail = () => new Response(null,{status:416,headers:{'Content-Range':'bytes */'+length,'Accept-Ranges':'bytes'}});
    if (!match || (!match[1] && !match[2]) || length===0) return fail();
    let start, end;
    if (!match[1]) {
        const count = Number(match[2]);
        if (!Number.isSafeInteger(count) || count<=0) return fail();
        start = Math.max(0,length-count); end=length-1;
    } else {
        start=Number(match[1]); end=match[2] ? Math.min(Number(match[2]),length-1) : length-1;
    }
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start>=length || end<start) return fail();
    return new Response(bytes.slice(start,end+1),{status:206,headers:{
        'Content-Type':response.headers.get('Content-Type') || 'audio/mpeg',
        'Content-Length':String(end-start+1), 'Content-Range':`bytes ${start}-${end}/${length}`, 'Accept-Ranges':'bytes'
    }});
}
self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET' || !request.url.startsWith(SCOPE)) return;
    const url = new URL(request.url);
    let name = url.pathname.substring(new URL(SCOPE).pathname.length);
    if (!name) name='index.html';
    const entry = urls.get(name);
    if (!entry) return; // fremde oder nicht freigegebene Dateien werden nie gecacht.
    event.respondWith((async () => {
        // Verhindert das Vermischen alter JS/CSS-Dateien mit dem neuen Cache.
        if (/\.(js|css)$/.test(name) && url.searchParams.has('v') && url.searchParams.get('v') !== ASSET_VERSION) {
            return new Response('Bitte FC MANAGER neu öffnen.', {status:409});
        }
        const cache=await caches.open(CACHE);
        let hit=await cache.match(entry.url);
        if (!hit) {
            try { hit=await fetchVerified(entry); await cache.put(entry.url,hit.clone()); }
            catch (_) { return new Response('Die Datei dieser Spielversion ist offline nicht verfügbar.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}}); }
        }
        const range = request.headers.get('Range');
        return range && name.endsWith('.mp3') ? rangeResponse(hit,range) : hit;
    })());
});
self.addEventListener('message', event => {
    const reply = result => { if (event.ports[0]) event.ports[0].postMessage(result); };
    if (event.data?.type === 'FCM_OFFLINE_STATUS') {
        event.waitUntil(status().then(reply,() => reply({version:VERSION,complete:false})));
    } else if (event.data?.type === 'FCM_PREPARE_OFFLINE') {
        event.waitUntil(prepare().then(reply,() => reply({version:VERSION,complete:false})));
    } else if (event.data?.type === 'FCM_ACTIVATE_UPDATE') {
        event.waitUntil((async () => {
            if (!event.source?.id) return reply({accepted:false,reason:'unknown-client'});
            const windows = await self.clients.matchAll({type:'window', includeUncontrolled:true});
            if (windows.some(client => client.url.startsWith(SCOPE) && client.id !== event.source.id)) {
                return reply({accepted:false,reason:'other-clients'});
            }
            if (!(await status()).complete) return reply({accepted:false,reason:'incomplete'});
            reply({accepted:true});
            await self.skipWaiting();
        })());
    }
});
