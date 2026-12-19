/* FC MANAGER 27 – versionierter, integritätsgeprüfter Offline-Cache.
 * Eine neue Version wird vollständig vorbereitet, bevor sie aktiv werden kann.
 * Keine Spielstände im Cache: IndexedDB bleibt unverändert. */
const VERSION = '2.2.1';
const ASSET_VERSION = '65.1';
const SCOPE = self.registration.scope;
const CACHE_PREFIX = 'fcm-shell-' + SCOPE + '-';
const CACHE = CACHE_PREFIX + '2210-99d3f43d1e09';
const FILES = {
  "academy.js": "7b24e5ad5d2fd18fe658094b24d76d155bd3ff3e0ba80920eb0984dae77b6cf0",
  "agenda.js": "c0dff7d6ffe8a8597de360460475a9c0f8825ef18e36a816afc7102fe67a14dd",
  "app-icon-180.png": "4119a695c24bcc5b3c362b432104d2d16bfdc8a9aff479b838a3186e033f57f9",
  "app-icon-192.png": "289a9e72a32b940f7911b08433064c8e2d0be416e94d2b98f68967c0500f17e5",
  "app-icon-512.png": "48ccdb08c2de227a92a574e9d96fb689a831b656763c0ccf089d9b21c9a040c2",
  "app-icon-maskable-512.png": "a8b2428f3886d56d241b6068d1d7f1cc32ca371813871fbc37f70994f7acd134",
  "appearance.js": "f1b6bd40c40e2b2102611f87375f46ab14ddc91092adccfbf53ad01df8683db1",
  "calendar.js": "0884552ce82a00871de536a624ad58f37b43be7a54d6390bdf5a9ed560657703",
  "captain.js": "9a85f75e9bf59fa94c6d0e11860679f6cf41fadce0ce164cd23a47a0f8f27bfd",
  "chronicle.js": "51819df9ca66ffafb1f47ca90bcf4e7fc15d2cbc86565bcf58981814ad5aa504",
  "club.js": "5235fbc10cd73685e35fb8c13024d5ad8b1b0a1618d544d6593e8fc6089102ad",
  "coach.js": "864f86d238e0a78ec81fa436d952bda5c05f8da1b2bc261cc8b8a4e8a445d26f",
  "components.css": "1a7ef1675b72026b73fbeaefc5cd016828c85cab411d0be4fe66759183d9e8cf",
  "crowd.js": "1e824c3c114c3e92a69d25b93a2ff43f33ad9fc2950dfa8a750444d0e4f94063",
  "cups.js": "e14d2bcfd6da1691a467f441929ff3f0cf595dd5cd83d419a990cfdfd0b3c434",
  "data.js": "f064bebe9377068ff354f4c8a6e335ae31f9f47f74f5b01a0d7e090785ec90b7",
  "engine.js": "4fc72ab2a93decedf65f9b11adc55fd66d17714fd9456ccefacafd3d0ccaeb74",
  "fictional.js": "d01c549f50e5dafa4f91ca2b3f8e08b8cd3f81de560b9325dfa884395a7d4bda",
  "finance.js": "3ef91a1432975494135a519dfa2243f07e8434c5546f81fd49ca7a984b20be00",
  "gameflow.js": "a40c70b58ce5e1cdd3b0c6be080250811750f478db6a3554bd39e26c9024f34f",
  "geometry.css": "38b92c73c78c1d674c8aba8c918d0e6d510d7ac780ba98dc5f5782d49fbc7464",
  "grades.js": "ce3197ef802dfeda4281bf42b71cdb27134cc116a0d6c3b9839c0cef24e50c6f",
  "index.html": "0d59333eaf728b4e2c392f89a45be7c226cdc876fad238ce1dfca795d71a3811",
  "international.js": "c0f9951d2c2a19c339a138587a18e149a3e8de83f69472fb42647fdc8a4df42f",
  "interview.js": "c855358bffe64f790f99d8532576344f0dbeb588297f8d45a7b03d97f686abb2",
  "intl.js": "ad9e0374c89bf4b583034ad71eb7eeb84ed69aa51753edeed746905e4186def9",
  "intl_data.js": "232e1d62e3f71472a5ac294fc80b8c275e4fa5f520f72dce1fdee134d6e1b413",
  "layout.js": "baa6dcb58c36cf2b9c1f2fa7a40df1fbabe896486300a663241fb606d1501f75",
  "league.js": "cfaa31830e5bca59e2b7be237bc914be6b326b22418b055886343a71b539f1b5",
  "life.js": "5f1ea83ed160cf4374b61797e8220bf386f21de77eeec6837b3c2d2cdb2d5e05",
  "liveticker_engine.js": "454720f8d7996eb13c8862205b21ae11f431bb07244566629a09ac43398ba061",
  "liveticker_ui.js": "4f5ab3ff3341a68d806c3520c0933d41d353e2875b3264d8f4385c3ce5460dbe",
  "loans.js": "d563b1d9c53f6924d9f794a1165c0363b6ed93e6727b161257241939965eea76",
  "logo.png": "b103528b8c7a7f482b37427f79a1a6273951e86d4c85e434dece2f625bc86841",
  "manifest.webmanifest": "af6baadc8f96270bd92ed64c653824e8c8063577da6f5450f0867e93a9ef1381",
  "matchmetrics.js": "86593291f1ab228af3c9f30ad720b7d81e0f0c9da82f61aaad1de2f96cc5c150",
  "matchplan.js": "bec2dc077d7bb9f7475c46268c730e382b869e0094d6062a3031701bd7a57bcb",
  "matchreport.js": "85dd52b0d12cfdbaa8ce8c2b291ba5c92b0cd8a74c293776f9b19ecf26eb8d04",
  "menu.js": "8e53ef687c8946e999e5db4629057747a0a9e909a22c0d83eec18939d8512c1e",
  "motivation.js": "9550ff415d5ee12bea923ca6df466764eff6056aa1f162a04d3f66b29113beaf",
  "natlive.js": "df10ec0ed0181d908790fdc8fe572e7f3fb74c7241b115d57d16d60f2182b64e",
  "navigation.js": "cf5bcf5abe8f3526c433c96fc35e71cfc82d21bba5e46e0a96453965e5cf0ae7",
  "negotiation.js": "10adb50caae8aac473a435d898230095b79bf2130b460d07fc908710e4d02312",
  "next.css": "00e50aee62a4367a60aa473e9bed611bfa1896b448800edd30ccabcf18e1e15f",
  "package_audio.js": "ded097bf2eb29ad43ebd622acfbc3d87b5e1f87d2ec11f3ac0edecab4fd20c3c",
  "packages.js": "b14624921b923532e55de661b7e1c395a40723e88db14c52caad670ac68fdd21",
  "pwa.js": "cf9d811b8a8be2cf838439864ffa2b6e0410ba131bc42785eafe64c7c79b9e82",
  "setpieces.js": "549d54a62dc65aac8d899bfab5ac6b49b014aee3ca57d0336ba5d2e3757c1ee5",
  "settings.js": "95a70735d17f20b1195f672c6db40fbd0dbb0bcc7aa7306837b69a9529b097e8",
  "setup.js": "f8fabb2fd34ab338509d58e65fde219f41ee8e54bb8047a0fb51d79d92b99465",
  "skills.js": "1dc77e40501e3bc5f141cb788aff3266748e4984e7d97bd6e7679a56b8b648f5",
  "sound.js": "d48afe595fe299ed03e67ec80168b041f357b047cb2b90c472e0c7920294a362",
  "sponsors.js": "473f5aea69736548af63c6687e2a204ab76807648f779ac56b2396df05e28b2f",
  "squad.js": "0b5f6ad9c3c95de19a999b789e8b52a2069213976331eabefd9a74a3bb85dfa0",
  "stadium-neutral.svg": "2a7f29778467219ad5fab62be6c5e26a77c4d1fe4248b7f06c670e5b3528d549",
  "stadium.js": "b19b1ef5fccdbeb64e0f7ec930bbe26635bf98c737f5ef56e5da56601d9da2c2",
  "stadium3d.js": "069e232fa1c3c6e69342d3e990ef54e4d13cbd3033ce331b6d233b9abf64bb59",
  "staff.js": "79afa7ab8edb9ddccc623aeaa49157d0ff51d45f1c3cceb767dbbaf8830a0a88",
  "standard.js": "3178e661ec8390ea84d70f8027e0e70df64d80f9407621dbf5060ca9e40e5a01",
  "start.html": "c89a7aa71e99b024dfbb29b01b4807a701189fcdafc906521cacdc09f24a5b9a",
  "statistics.js": "5df72f109f999be0c41a59c0c1b477ecb4c3bac9ceac4944ba3a50e01233da0a",
  "storage.js": "3b13e6cbc455c48141658f95345cfc295b62060dad8d50c88604082153b57719",
  "tactical.js": "bf63313b49854f70e10f5aecec59dc348312c21547a6aed0f37f252d98e473d8",
  "tactics.js": "8bd63d47785ba3367c9a66086c3138bc49ecd0bd634f7d8193dc84a2d27095b1",
  "texts.js": "c8a5964f01c46ec4a2d86c41388aca907492aa133b9ecd95c392611cd40ebe3d",
  "trainer.js": "d73801cc30b23c71e3084d87e4d203efc9e379a8a214ab61a8b9c3038796e5be",
  "training.js": "d2654cfc05e39b7f95f3d7c9b39e2f59b4294698f3c5fa7b477b636a3c6dd052",
  "transfers.js": "a2c7a62ccd9e9d4e6957b1e5ad32772451ee2bd0d10ef5cbab93f394daea0c40",
  "utils.js": "c94ad289ae1b5f0e9454981028900e60c477d16a5a1087154da84ea0bbc30cfd",
  "vendor/pako-LICENSE.txt": "a04665b3b2de56c66730c1f720f528175739e4104f79073614aa611da1e85539",
  "vendor/pako-inflate.js": "2ca27e9a8dae569cdeac42752ed1aed1afeff7f19282d3cc12c0aaa54a08bc04",
  "visual.js": "d2e8d65cd73c4234f6dce3b63e998b3cbacce9e37bfc9a0f7ec9af5ba7f3e1c8",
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
