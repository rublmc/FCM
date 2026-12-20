/* FC MANAGER 27 – versionierter, integritätsgeprüfter Offline-Cache.
 * Eine neue Version wird vollständig vorbereitet, bevor sie aktiv werden kann.
 * Keine Spielstände im Cache: IndexedDB bleibt unverändert. */
const VERSION = '2.3.2';
const ASSET_VERSION = '66.4';
const SCOPE = self.registration.scope;
const CACHE_PREFIX = 'fcm-shell-' + SCOPE + '-';
const CACHE = CACHE_PREFIX + '2302-f8f86f5f57a1';
const FILES = {
  "academy.js": "cb80e965c39ccedcba362fa4d7dc32b171f28788e84d98dbb51dd63a3ec43ae9",
  "agenda.js": "03212027a69231bdf1f206ad1064f470cb9f22c0e4b11c03e06474829d10dc56",
  "app-icon-180.png": "4119a695c24bcc5b3c362b432104d2d16bfdc8a9aff479b838a3186e033f57f9",
  "app-icon-192.png": "289a9e72a32b940f7911b08433064c8e2d0be416e94d2b98f68967c0500f17e5",
  "app-icon-512.png": "48ccdb08c2de227a92a574e9d96fb689a831b656763c0ccf089d9b21c9a040c2",
  "app-icon-maskable-512.png": "a8b2428f3886d56d241b6068d1d7f1cc32ca371813871fbc37f70994f7acd134",
  "appearance.js": "099ad87ca99510d976df6e4171f7c92db4ec2bd0a8aba0e96e2167a592b5b904",
  "arena.webp": "f63dd3b2665392d271fbdee60e3afde5f014b94d8e24e15ceb612a1416fc2b72",
  "calendar.js": "40e6fe39dec38516aa939f863dbf8ca73cd3ec6c0c073a3a6752a7fcacc89305",
  "captain.js": "d13b65be12ca0215dfe7bf865cdb6551d575d1fefa4949149c8fef8200312fc1",
  "chronicle.js": "620e35c6500a9d9cc95b06ea77b4853d7764dd0838a8f854247b132e3d40e45e",
  "classic.css": "c2ccd4e49726ab0e43975dd0dee5c4c5f66b12014cee6a1689d074fef2f6d74b",
  "club.js": "bd5a9249f11ad4a5e66a78234b9feac74065f569bdfcfb1c9ff27110f210de4b",
  "coach.js": "683fa85cc6626a2916aa34e94474795d7d4ca79edca25cd2a87c18d6ff555ede",
  "cups.js": "d4af633aa4e29a5c5f21f3f8e92fb9309aee90b982d246ce570046895450acb1",
  "data.js": "6f2f5751a4b38dcada3c8a8eba64d8a5220a151942c9b4dbd48a387a6f88acce",
  "engine.js": "8233a1907e5749da8a1a3d584e3e7e83f311c28f4b7e5c7f09424a889f845bf7",
  "fictional.js": "d01c549f50e5dafa4f91ca2b3f8e08b8cd3f81de560b9325dfa884395a7d4bda",
  "finance.js": "3ef91a1432975494135a519dfa2243f07e8434c5546f81fd49ca7a984b20be00",
  "fonts/CondBold.woff": "2957318ea20dc5c1686a49118caea7b019ebb44428bdd35f86603f19f836e3bd",
  "fonts/ExtraBoldItalic.woff": "02e1c9ccac1d8bbc6c4dc77cc0c50afed8361cfae8bbe353697390963511c2bb",
  "fonts/LICENSE.txt": "f80fe4ae92b3121c26e720dacd631316960a3d28ce3550d38fee934884e9ab84",
  "gameflow.js": "7fdc1638b692e42a97dbfb7cf720bc2fecbf6d17d25a0ba8aaf452bf3a129842",
  "grades.js": "fb7d30a1a98fb73c1496deec60d7401c3c4f4e2835b43ee2cbaaba7546e9fdda",
  "index.html": "23342a7fe98ebb5ac96feac98b4169a8d45eac1805d997699b37673345ccf064",
  "international.js": "c0f9951d2c2a19c339a138587a18e149a3e8de83f69472fb42647fdc8a4df42f",
  "interview.js": "97e6d8f42913e7f54f1750f02aa78726021b17b9029b278590a8957914641288",
  "intl.js": "3249c8b1cdf3cef906f040c18c510a920c3faf9b20cc5d846ef9446a8f15282f",
  "intl_data.js": "232e1d62e3f71472a5ac294fc80b8c275e4fa5f520f72dce1fdee134d6e1b413",
  "layout.js": "6067943a8cbc4c721a0135072af04ca7e227873c7fe43e823328a512e1c8062c",
  "league.js": "d405e3a81dabf9af2dcf6da91be8adddddddf5c231d506c0bc16b17c8adb7e1c",
  "life.js": "41d2edc3def7be7965c19e3cdf0bdc28f7700da289ab87e7009bba97bac9c56c",
  "liveticker_engine.js": "454720f8d7996eb13c8862205b21ae11f431bb07244566629a09ac43398ba061",
  "liveticker_ui.js": "e46b2f1ba961ecc861df6e7d94d28ea141fb523d694dba44723a095351ad25e6",
  "loans.js": "9ef11a54adde1b108fa166101dc873bc900d07f2d45c19166c273ed7199a2292",
  "logo.png": "b103528b8c7a7f482b37427f79a1a6273951e86d4c85e434dece2f625bc86841",
  "manifest.webmanifest": "af6baadc8f96270bd92ed64c653824e8c8063577da6f5450f0867e93a9ef1381",
  "matchmetrics.js": "86593291f1ab228af3c9f30ad720b7d81e0f0c9da82f61aaad1de2f96cc5c150",
  "matchplan.js": "1738e9b183f8e1585698240e7b1fd6ffef5c5cfc680572ac1b2e23952302c52e",
  "matchreport.js": "5440beb1d540e8082bfd1849e0bad43b167b461f1ab81108036adc87a8d0026f",
  "menu.js": "a4d870c5cef12a69f35ffa3881b67e25cd37f3e2522ec5babf042929feff84b6",
  "motivation.js": "dd6ff26c20acf08579acee1406cb2b48fdd650e32ade0f91a3e9b9c96dc9fcac",
  "natlive.js": "98098e4cb4859056518117174959057698b420f8d29e16dbadf184d9eb374810",
  "navigation.js": "bc104d9498a2a6e45bba09c887ab43f1584ca1b2ad79e367b02ad51869a9e2ae",
  "negotiation.js": "245569bf0227e5fe06953a0be70f59afdb6fe9cefbdddb3a92c261bdc4b746b0",
  "package_audio.js": "ded097bf2eb29ad43ebd622acfbc3d87b5e1f87d2ec11f3ac0edecab4fd20c3c",
  "packages.js": "ac0b73e9b2731a5d899d2bb9276807abb6dd4fa1b35ec2d0e5ac3808981e9dc1",
  "pwa.js": "7071246226dd05ea7027d560bd51bb6f51938766ddc747d42389c286d78d4960",
  "setpieces.js": "10b1b664efba9548ec71be1a0cbcaac5353ee4693ae8b27460c38cba362f8e47",
  "settings.js": "92a66934eee37b95c7de9e8cf6e6441ef011e0476b4600fd6de2929b8f0b4e0f",
  "setup.js": "a607593945114657d9336ea19f17c5a7f456e31b41e83d4e85634f1e27a7ddb0",
  "skills.js": "64860a0d117685d874a6c438589467d5d83578e6a2d83a25401e3eb85194e9f3",
  "sound.js": "d48afe595fe299ed03e67ec80168b041f357b047cb2b90c472e0c7920294a362",
  "sponsors.js": "d718cb2ba76613a9ca943c16653669941bc63fc5c5ff6424bac98705bab7de63",
  "squad.js": "83d7295640d66f0b99491ec8184e944b0729b42397b6f24bdabd2714f1e11eee",
  "stadium-neutral.svg": "2a7f29778467219ad5fab62be6c5e26a77c4d1fe4248b7f06c670e5b3528d549",
  "stadium.js": "2af7f602c7eecfa5cecf0a9c835d44521b01a87306273397e4a70509997a00c9",
  "stadium3d.js": "9fa963ec61f7e96d7868c19537c45d2de947dc063ec77ead7f376b4cd2899671",
  "staff.js": "1e8e7489a5953487f1fa3ae6b6792c557bf8582cbb0c2caacfd076e8e2ccfbf8",
  "standard.js": "5b79d1fe13654c515ed0baa5229dbda7fdd430348c0d6b8f41375c1a057b2f7b",
  "start.html": "5fcb10eec7cc393f3b45dfa98f8b8a9d871a39cea131104259f2b2a5602403a9",
  "statistics.js": "3575892f4ebab45131b1ea51e025fe5fd3b99e9ce9ec23515be230b8a79e1453",
  "storage.js": "a75d7b399e3b8c80f9cccaa9336cccb949c38ee0d3f0c19ac7223f98669827da",
  "symbols.svg": "1653715703eb955ad7d35759813bbb7b64bec39ecd689359d2e042fb9c0e048a",
  "tactical.js": "bf63313b49854f70e10f5aecec59dc348312c21547a6aed0f37f252d98e473d8",
  "tactics.js": "ef06c8b44da321546416278b6e3192bfd2451051168ab16771bc7539b1aa7a90",
  "texts.js": "c8a5964f01c46ec4a2d86c41388aca907492aa133b9ecd95c392611cd40ebe3d",
  "trainer.js": "c08d6b06e17aa81b0d0bc24f4c6015e4e3678698f55972f6d0422f290e9602bd",
  "training.js": "2c2465c1c5e8170cbdf08e6341477378317ca40ed3348d716da235a181ae8ecc",
  "transfers.js": "25b99c2d550ad781ae527105a6dbd89164645e90feae08a17a0687706a76bbf4",
  "utils.js": "c94ad289ae1b5f0e9454981028900e60c477d16a5a1087154da84ea0bbc30cfd",
  "vendor/pako-LICENSE.txt": "a04665b3b2de56c66730c1f720f528175739e4104f79073614aa611da1e85539",
  "vendor/pako-inflate.js": "2ca27e9a8dae569cdeac42752ed1aed1afeff7f19282d3cc12c0aaa54a08bc04",
  "visual.js": "dad21360648be53c7b58eac9b8067f2bb0a79390ae3f1b84a851fd3ffca5d472",
  "world.js": "c0999852b9f3f7ba77c2ddc56430b97f162129f04e7fd0d51d99df53bf91d818",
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
