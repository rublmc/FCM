/* FC MANAGER 27 – versionierter, integritätsgeprüfter Offline-Cache.
 * Eine neue Version wird vollständig vorbereitet, bevor sie aktiv werden kann.
 * Keine Spielstände im Cache: IndexedDB bleibt unverändert. */
const VERSION = '2.3.3';
const ASSET_VERSION = '66.5';
const SCOPE = self.registration.scope;
const CACHE_PREFIX = 'fcm-shell-' + SCOPE + '-';
const CACHE = CACHE_PREFIX + '2303-22e6b215ab7a';
const FILES = {
  "academy.js": "c180449256f66f9cb905ce7b01547e88b5c0ab7e74ea23101b3d6cfe32d68df3",
  "agenda.js": "98f8954f614cea36799f4525a3af2b585619e7f41d985bee90338638458550bf",
  "app-icon-180.png": "4119a695c24bcc5b3c362b432104d2d16bfdc8a9aff479b838a3186e033f57f9",
  "app-icon-192.png": "289a9e72a32b940f7911b08433064c8e2d0be416e94d2b98f68967c0500f17e5",
  "app-icon-512.png": "48ccdb08c2de227a92a574e9d96fb689a831b656763c0ccf089d9b21c9a040c2",
  "app-icon-maskable-512.png": "a8b2428f3886d56d241b6068d1d7f1cc32ca371813871fbc37f70994f7acd134",
  "appearance.js": "e5cfb1d961b8955f7f4cc398181ef4c9405ab0298062ccf913a6da86efd827cf",
  "arena.webp": "f63dd3b2665392d271fbdee60e3afde5f014b94d8e24e15ceb612a1416fc2b72",
  "bindings.css": "d665d767ef43c99b4fc6c87e33c7df8644dbec06ffa442306acff1be7fa38391",
  "calendar.js": "d5b3f3390c8c54d6425c1ba29bceabdac362238eba673ba7472e8d22384fa0e8",
  "captain.js": "d13b65be12ca0215dfe7bf865cdb6551d575d1fefa4949149c8fef8200312fc1",
  "chronicle.js": "28bea4e0b6a89fb8a623bf20764ff7ab965dfccacffe6e6d3b6a0dcc7543ff1a",
  "club.js": "c2b4ccda79a4e20edf34659efa20a819d9941775a2689a3fa91a724927a507e7",
  "coach.js": "086e5955f23a7a4312897bb7f68a9cd57ea5a04e0eefc67c82cdb8a6269d95b4",
  "cups.js": "b4dc28a8d3dfdc0c6bf82e750973d5d1e48e25f58ce7df6678d4fd911c70d7d4",
  "data.js": "a308194c6608066b88d65ddbc70cefd9124b8c593fba86849ecf2aea629db28f",
  "engine.js": "8233a1907e5749da8a1a3d584e3e7e83f311c28f4b7e5c7f09424a889f845bf7",
  "fictional.js": "d01c549f50e5dafa4f91ca2b3f8e08b8cd3f81de560b9325dfa884395a7d4bda",
  "finance.js": "3ef91a1432975494135a519dfa2243f07e8434c5546f81fd49ca7a984b20be00",
  "fonts/CondBold.woff": "2957318ea20dc5c1686a49118caea7b019ebb44428bdd35f86603f19f836e3bd",
  "fonts/ExtraBoldItalic.woff": "02e1c9ccac1d8bbc6c4dc77cc0c50afed8361cfae8bbe353697390963511c2bb",
  "fonts/LICENSE.txt": "f80fe4ae92b3121c26e720dacd631316960a3d28ce3550d38fee934884e9ab84",
  "gameflow.js": "7aecd3a284ecf580a0e5d99aaaddde09074cb2b1d0d9c573d96fff783f7db824",
  "grades.js": "fb7d30a1a98fb73c1496deec60d7401c3c4f4e2835b43ee2cbaaba7546e9fdda",
  "index.html": "45488fa35a5182f2d4e333a3ea80a2d09c8ec8d465e676ebf145072e29740581",
  "international.js": "c0f9951d2c2a19c339a138587a18e149a3e8de83f69472fb42647fdc8a4df42f",
  "interview.js": "967d0ee0fc2d1199ad133c49c75e08ed61ab0f0e57611566e28587209cb907f7",
  "intl.js": "2553413c2e646c0b33cb6b6caaf9897203b325410a2bcacee014f9907406db3f",
  "intl_data.js": "232e1d62e3f71472a5ac294fc80b8c275e4fa5f520f72dce1fdee134d6e1b413",
  "layout.js": "014b1923542c76c2e062bd058d3c04507fc5837a3f10f03cceb016ed2ceadce2",
  "league.js": "2d22d1a8db442a767dd0b3c535785ca8e69158910ad3663096831946d9c4b761",
  "life.js": "c93fd12750745ddbf06bc7085abce7f70f2d89de334879d3c2f4fe7fdbbd2c22",
  "liveticker_engine.js": "454720f8d7996eb13c8862205b21ae11f431bb07244566629a09ac43398ba061",
  "liveticker_ui.js": "dad28de7bc144141841a204720fdf7f3e856d605b898a0865e7fabd317ac8b9c",
  "loans.js": "bf85f3d70d2207543699e3bb20e9713b0a77615a9febcd8ba2c74e25da0ff749",
  "logo.png": "b103528b8c7a7f482b37427f79a1a6273951e86d4c85e434dece2f625bc86841",
  "manifest.webmanifest": "af6baadc8f96270bd92ed64c653824e8c8063577da6f5450f0867e93a9ef1381",
  "matchmetrics.js": "86593291f1ab228af3c9f30ad720b7d81e0f0c9da82f61aaad1de2f96cc5c150",
  "matchplan.js": "83a2bc6f6b4038caed1e5af693cb99f70f7aa50351798f7626723e3662f0bb7a",
  "matchreport.js": "5440beb1d540e8082bfd1849e0bad43b167b461f1ab81108036adc87a8d0026f",
  "menu.js": "a4d870c5cef12a69f35ffa3881b67e25cd37f3e2522ec5babf042929feff84b6",
  "motivation.js": "44fbb9a0c0d550330a47297da972f785920a48c2dc2d1032bd1b8e6d5487eaa1",
  "natlive.js": "a17cc15670b8d4b3ed5ff03b495aea385818b5db2ffe7f425e232e4de7e0f2e6",
  "navigation.js": "b9b49c4503bbea3d97a324f70a1b4f7117177f16391595cfe5139ca33a907d53",
  "negotiation.js": "bb72f73a7cbbaa1da3307761f211cf5168146a7f2d7660eb007b981502fbc8e2",
  "package_audio.js": "ded097bf2eb29ad43ebd622acfbc3d87b5e1f87d2ec11f3ac0edecab4fd20c3c",
  "packages.js": "bce2df8ba989e2ddbe00f6c22fa3cb19acb78000e011a30c761aeb0598eada6f",
  "pwa.js": "56b5db93bd2316cc6552a0ff0a4a71f0c1e83d7adfe048d90b3a6acbc476e820",
  "setpieces.js": "5c1b9f714379f38cbf20dcd2dade900d32e6c2e4b2c5aaace8250c94965bdb87",
  "settings.js": "32bf736044d9752ff71f16ef05b3b3e439465387e163f2298b650dbb3433d3c8",
  "setup.js": "a8347bcf6f3416c0c0a666c168138bbef53a3600ef536d73271d0043eb33d474",
  "skills.js": "64860a0d117685d874a6c438589467d5d83578e6a2d83a25401e3eb85194e9f3",
  "sound.js": "d48afe595fe299ed03e67ec80168b041f357b047cb2b90c472e0c7920294a362",
  "sponsors.js": "83b56998d91f5c857f414ff7d6ca4c8c98d3013d649702c571f0be1763e79266",
  "squad.js": "092bc71c6e9844c4658731b201d9c50d3c98d9f787423a407e06f121a45c3f02",
  "stadium-neutral.svg": "2a7f29778467219ad5fab62be6c5e26a77c4d1fe4248b7f06c670e5b3528d549",
  "stadium.js": "4bff332f37fd49b30a2c4ae1f26ef05d2d4d31f8b552e55ce67b9ba494ff2bbd",
  "stadium3d.js": "084000343e68bc21e1bc69249113bfb5089de284eb836ad9cc7a1e695370540c",
  "staff.js": "48a6088cd0bcb51e901a93fab2fd1506e3e9e2d78a69a89d763a3e16a947b282",
  "standard.js": "59772bfa9c1f706f37f577fcfb97a1bced3ae38e490ba145547484af5423395d",
  "start.html": "d457f993a6a5e1f58d75d15b13ee7eac13f525666f2e031c1a35916344c3cf1b",
  "statistics.js": "b22be08b213e78b9c8300e8f84ee262d8defa08d73f7f99620672752ff225538",
  "storage.js": "a75d7b399e3b8c80f9cccaa9336cccb949c38ee0d3f0c19ac7223f98669827da",
  "symbols.svg": "1653715703eb955ad7d35759813bbb7b64bec39ecd689359d2e042fb9c0e048a",
  "tactical.js": "bf63313b49854f70e10f5aecec59dc348312c21547a6aed0f37f252d98e473d8",
  "tactics.js": "08f07842abeb710b36848810ea3a8c90f7ace01bf6f706449510920eb973b43d",
  "texts.js": "c8a5964f01c46ec4a2d86c41388aca907492aa133b9ecd95c392611cd40ebe3d",
  "trainer.js": "941959a4af7ee49d0a3aec69c3a9ff302506ac62c87fe7b958fde0eefe77f4fb",
  "training.js": "7a7e6792d8f8774429932b390b7bfdc271b9451921cdb515d9674c04c79cdde5",
  "transfers.js": "85c3ec2d3aba87cd4d24ca1b7c7b650ded9410a88bb85f8cbbe30b961e2af9be",
  "tribune.css": "14876e33ca5c7b564fd9e130bee42dff63b1e17d49a25d250941a3737a68586d",
  "utils.js": "c94ad289ae1b5f0e9454981028900e60c477d16a5a1087154da84ea0bbc30cfd",
  "vendor/pako-LICENSE.txt": "a04665b3b2de56c66730c1f720f528175739e4104f79073614aa611da1e85539",
  "vendor/pako-inflate.js": "2ca27e9a8dae569cdeac42752ed1aed1afeff7f19282d3cc12c0aaa54a08bc04",
  "visual.js": "dad21360648be53c7b58eac9b8067f2bb0a79390ae3f1b84a851fd3ffca5d472",
  "world.js": "1ec2fb43b70b4309be3e8b80adb48ed0dac86bef32e5b7e9a3a25deb05eb2f1d",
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
