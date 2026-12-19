/* FC MANAGER 27 – versionierter, integritätsgeprüfter Offline-Cache.
 * Eine neue Version wird vollständig vorbereitet, bevor sie aktiv werden kann.
 * Keine Spielstände im Cache: IndexedDB bleibt unverändert. */
const VERSION = '2.3.0';
const ASSET_VERSION = '66.2';
const SCOPE = self.registration.scope;
const CACHE_PREFIX = 'fcm-shell-' + SCOPE + '-';
const CACHE = CACHE_PREFIX + '2300-b23bb06f4e7a';
const FILES = {
  "academy.js": "7b24e5ad5d2fd18fe658094b24d76d155bd3ff3e0ba80920eb0984dae77b6cf0",
  "agenda.js": "c0dff7d6ffe8a8597de360460475a9c0f8825ef18e36a816afc7102fe67a14dd",
  "app-icon-180.png": "4119a695c24bcc5b3c362b432104d2d16bfdc8a9aff479b838a3186e033f57f9",
  "app-icon-192.png": "289a9e72a32b940f7911b08433064c8e2d0be416e94d2b98f68967c0500f17e5",
  "app-icon-512.png": "48ccdb08c2de227a92a574e9d96fb689a831b656763c0ccf089d9b21c9a040c2",
  "app-icon-maskable-512.png": "a8b2428f3886d56d241b6068d1d7f1cc32ca371813871fbc37f70994f7acd134",
  "appearance.js": "1a44dbb0bd4d836b0a545564cce79e85f3cef3870ebcb029ba1c9f4c50c619ef",
  "arena.webp": "f63dd3b2665392d271fbdee60e3afde5f014b94d8e24e15ceb612a1416fc2b72",
  "calendar.js": "0884552ce82a00871de536a624ad58f37b43be7a54d6390bdf5a9ed560657703",
  "captain.js": "9a85f75e9bf59fa94c6d0e11860679f6cf41fadce0ce164cd23a47a0f8f27bfd",
  "chronicle.js": "51819df9ca66ffafb1f47ca90bcf4e7fc15d2cbc86565bcf58981814ad5aa504",
  "club.js": "4b282116863f6db28dd20ec2fcb25788088bf89d7c58d49df661f058731a2429",
  "coach.js": "864f86d238e0a78ec81fa436d952bda5c05f8da1b2bc261cc8b8a4e8a445d26f",
  "components.css": "1a7ef1675b72026b73fbeaefc5cd016828c85cab411d0be4fe66759183d9e8cf",
  "crowd.js": "1e824c3c114c3e92a69d25b93a2ff43f33ad9fc2950dfa8a750444d0e4f94063",
  "cups.js": "e14d2bcfd6da1691a467f441929ff3f0cf595dd5cd83d419a990cfdfd0b3c434",
  "data.js": "da7297d0649c3675f6b4b7668c3e87de7342965f18e445912269635505877be7",
  "engine.js": "2e780cf4be2ddc0169175eb520d1707e1cedfd9d156363e1ecf60e97d99ae54c",
  "fictional.js": "d01c549f50e5dafa4f91ca2b3f8e08b8cd3f81de560b9325dfa884395a7d4bda",
  "finance.js": "3ef91a1432975494135a519dfa2243f07e8434c5546f81fd49ca7a984b20be00",
  "fonts/CondBold.woff": "2957318ea20dc5c1686a49118caea7b019ebb44428bdd35f86603f19f836e3bd",
  "fonts/ExtraBoldItalic.woff": "02e1c9ccac1d8bbc6c4dc77cc0c50afed8361cfae8bbe353697390963511c2bb",
  "fonts/LICENSE.txt": "f80fe4ae92b3121c26e720dacd631316960a3d28ce3550d38fee934884e9ab84",
  "gameflow.js": "a40c70b58ce5e1cdd3b0c6be080250811750f478db6a3554bd39e26c9024f34f",
  "geometry.css": "38b92c73c78c1d674c8aba8c918d0e6d510d7ac780ba98dc5f5782d49fbc7464",
  "grades.js": "ce3197ef802dfeda4281bf42b71cdb27134cc116a0d6c3b9839c0cef24e50c6f",
  "index.html": "df17578bbde6d3f504d37e164b213d95f73f8f53e98192ed9c06c552ae441664",
  "international.js": "c0f9951d2c2a19c339a138587a18e149a3e8de83f69472fb42647fdc8a4df42f",
  "interview.js": "c855358bffe64f790f99d8532576344f0dbeb588297f8d45a7b03d97f686abb2",
  "intl.js": "ad9e0374c89bf4b583034ad71eb7eeb84ed69aa51753edeed746905e4186def9",
  "intl_data.js": "232e1d62e3f71472a5ac294fc80b8c275e4fa5f520f72dce1fdee134d6e1b413",
  "layout.js": "6067943a8cbc4c721a0135072af04ca7e227873c7fe43e823328a512e1c8062c",
  "league.js": "cfaa31830e5bca59e2b7be237bc914be6b326b22418b055886343a71b539f1b5",
  "life.js": "5f1ea83ed160cf4374b61797e8220bf386f21de77eeec6837b3c2d2cdb2d5e05",
  "liveticker_engine.js": "454720f8d7996eb13c8862205b21ae11f431bb07244566629a09ac43398ba061",
  "liveticker_ui.js": "0ac2c3a78ba23ac38a2f37c9dbcb816740fe20ae693d9a5b9c24d6e849f22100",
  "loans.js": "d563b1d9c53f6924d9f794a1165c0363b6ed93e6727b161257241939965eea76",
  "logo.png": "b103528b8c7a7f482b37427f79a1a6273951e86d4c85e434dece2f625bc86841",
  "manifest.webmanifest": "af6baadc8f96270bd92ed64c653824e8c8063577da6f5450f0867e93a9ef1381",
  "matchmetrics.js": "86593291f1ab228af3c9f30ad720b7d81e0f0c9da82f61aaad1de2f96cc5c150",
  "matchplan.js": "bec2dc077d7bb9f7475c46268c730e382b869e0094d6062a3031701bd7a57bcb",
  "matchreport.js": "5440beb1d540e8082bfd1849e0bad43b167b461f1ab81108036adc87a8d0026f",
  "menu.js": "8e53ef687c8946e999e5db4629057747a0a9e909a22c0d83eec18939d8512c1e",
  "motivation.js": "9550ff415d5ee12bea923ca6df466764eff6056aa1f162a04d3f66b29113beaf",
  "natlive.js": "df10ec0ed0181d908790fdc8fe572e7f3fb74c7241b115d57d16d60f2182b64e",
  "navigation.js": "26a7c8dd5a1726cba539862f556878b18883af51d3a92fcdc44857c53e0b45e2",
  "negotiation.js": "10adb50caae8aac473a435d898230095b79bf2130b460d07fc908710e4d02312",
  "next.css": "7c51a4ad6a7a79e4d023535394bba5cad93e1e0d134fe07bdb34b65489d3f19f",
  "package_audio.js": "ded097bf2eb29ad43ebd622acfbc3d87b5e1f87d2ec11f3ac0edecab4fd20c3c",
  "packages.js": "de3e4558ce2d32633e8ad464c833596ffe19712cf1a787d45097e1e27ac9f1c0",
  "pwa.js": "6daa501d68cefac8771e92e044630830729b88413c6052be476d96b0420acfa7",
  "setpieces.js": "549d54a62dc65aac8d899bfab5ac6b49b014aee3ca57d0336ba5d2e3757c1ee5",
  "settings.js": "d9cf12a0b6cbaea38ae980df288ebf2a9562ca5e67b1d372e3eedafc702295df",
  "setup.js": "9b3ad0c4b72c391779f874dd2dd16f930058467c983e8004fd1703ae819c1032",
  "skills.js": "1dc77e40501e3bc5f141cb788aff3266748e4984e7d97bd6e7679a56b8b648f5",
  "sound.js": "d48afe595fe299ed03e67ec80168b041f357b047cb2b90c472e0c7920294a362",
  "sponsors.js": "473f5aea69736548af63c6687e2a204ab76807648f779ac56b2396df05e28b2f",
  "squad.js": "6c0a9ee565e45db25775b7833168b5c4479761b64f7cf1964b2367021a0b3103",
  "stadium-neutral.svg": "2a7f29778467219ad5fab62be6c5e26a77c4d1fe4248b7f06c670e5b3528d549",
  "stadium.js": "b19b1ef5fccdbeb64e0f7ec930bbe26635bf98c737f5ef56e5da56601d9da2c2",
  "stadium3d.js": "069e232fa1c3c6e69342d3e990ef54e4d13cbd3033ce331b6d233b9abf64bb59",
  "staff.js": "79afa7ab8edb9ddccc623aeaa49157d0ff51d45f1c3cceb767dbbaf8830a0a88",
  "standard.js": "4b9bd787b845d6c0386a061dd7d6a68736b4cbbfc5939fc4fff0f41b7b5b3dd4",
  "start.html": "e24f51d339c4417b3561ee761483533d0f322a05a0facad5a61d2eaab40af32b",
  "statistics.js": "5df72f109f999be0c41a59c0c1b477ecb4c3bac9ceac4944ba3a50e01233da0a",
  "storage.js": "a75d7b399e3b8c80f9cccaa9336cccb949c38ee0d3f0c19ac7223f98669827da",
  "tactical.js": "bf63313b49854f70e10f5aecec59dc348312c21547a6aed0f37f252d98e473d8",
  "tactics.js": "f512eb92fed14d6860573fa439639c4ab94a1779c4af1396a34e01881392f158",
  "texts.js": "c8a5964f01c46ec4a2d86c41388aca907492aa133b9ecd95c392611cd40ebe3d",
  "trainer.js": "d73801cc30b23c71e3084d87e4d203efc9e379a8a214ab61a8b9c3038796e5be",
  "training.js": "3a67eb906f6f5fd399cfa84ed6f3caa59c1a26097e7ef467da74eae1b5b1c45a",
  "transfers.js": "a2c7a62ccd9e9d4e6957b1e5ad32772451ee2bd0d10ef5cbab93f394daea0c40",
  "utils.js": "c94ad289ae1b5f0e9454981028900e60c477d16a5a1087154da84ea0bbc30cfd",
  "vendor/pako-LICENSE.txt": "a04665b3b2de56c66730c1f720f528175739e4104f79073614aa611da1e85539",
  "vendor/pako-inflate.js": "2ca27e9a8dae569cdeac42752ed1aed1afeff7f19282d3cc12c0aaa54a08bc04",
  "visual.js": "dad21360648be53c7b58eac9b8067f2bb0a79390ae3f1b84a851fd3ffca5d472",
  "world.js": "f7dea7cd1b3ec1b60f78d37a96a90744114616140a1d7259dc3837eb93ec6b17",
  "zipdata.js": "8cb825477d764f2907e297693050a64b0b17746011e463dd8a1f80ac65191325"
};
const urls = new Map(Object.entries(FILES).map(([name, hash]) => {
    const url = new URL(name, SCOPE);
    if (/\.(js|css)$/.test(name) || name === 'logo.png') url.searchParams.set('v', ASSET_VERSION);
    return [name, { url: url.href, hash }];
}));

const hex = buffer => [...new Uint8Array(buffer)].map(n => n.toString(16).padStart(2, '0')).join('');
async function fetchVerified(entry) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
    const response = await fetch(entry.url, {cache:'no-store', credentials:'same-origin',signal:controller.signal});
    if (!response.ok || response.status !== 200 || response.redirected) throw new Error('HTTP '+response.status+' – '+entry.url);
    const digest = hex(await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer()));
    if (digest !== entry.hash) throw new Error('Datei passt nicht zu Version '+VERSION+': '+entry.url);
    return response;
    } finally { clearTimeout(timer); }
}
async function verifiedHit(cache,entry) {
    const hit = await cache.match(entry.url);
    if (!hit || hit.status !== 200 || hex(await crypto.subtle.digest('SHA-256',await hit.clone().arrayBuffer())) !== entry.hash) return null;
    return hit;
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
        const needed = [...urls.values()];
        for (let i=0; i<needed.length; i+=4) {
            await Promise.all(needed.slice(i,i+4).map(async entry => {
                if (!await verifiedHit(cache,entry)) await cache.put(entry.url, await fetchVerified(entry));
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
        if (key.startsWith(CACHE_PREFIX) && /^\d{3,5}-[0-9a-f]{12}$/.test(key.slice(CACHE_PREFIX.length)) && key !== CACHE) await caches.delete(key);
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
        let hit=await verifiedHit(cache,entry);
        if (!hit) {
            try { hit=await fetchVerified(entry); await cache.put(entry.url,hit.clone()); }
            catch (_) {
                if (request.mode === 'navigate') return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>FC MANAGER 27</title><p>Startdatei fehlt. Bitte online gehen und erneut öffnen.</p><button style="min-height:44px" onclick="location.reload()">Erneut versuchen</button>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}});
                return new Response('Die Datei dieser Spielversion ist offline nicht verfügbar.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}}); }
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
