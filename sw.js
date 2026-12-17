/* FC MANAGER 27 – versionierter, integritätsgeprüfter Offline-Cache.
 * Eine neue Version wird vollständig vorbereitet, bevor sie aktiv werden kann.
 * Keine Spielstände im Cache: IndexedDB bleibt unverändert. */
const VERSION = '1.57.0';
const ASSET_VERSION = '60.0';
const SCOPE = self.registration.scope;
const CACHE_PREFIX = 'fcm-shell-' + SCOPE + '-';
const CACHE = CACHE_PREFIX + '1570-4e290d779aac';
const FILES = {
  "Data/packs.json": "40d3d55ebfac2fabef90e98efbf47a6d0870d58427f496f434bc28f473b55c2a",
  "Data/update_at_at1_at2.json": "a0452a4a782cbbac4cb15afebd1582bbb0b18edafa49585550b961665ede5d8e",
  "Data/update_be_be1.json": "d4cc298ab9d272c2961a8b0479d8b38475b4126022ca682cc54b76af5a805f8e",
  "Data/update_br_br1_br2.json": "8ed13ca0481a17786e7218095309f4650e3d3c63c2337463f0cb4368eee1147f",
  "Data/update_ch_ch1.json": "66e62af98d4ff75a6cbef76f61939bc85a2eb8598cb496db260c9041d6f4b41e",
  "Data/update_cz_cz1.json": "3eb0615cb1fb927c29204493bee24b5b364618b92f31d101060da8880695dc5c",
  "Data/update_de_bl1_bl2_bl3.json": "095d963b98f237825d4bfad798e37a59ff29d2c025713be715dca5be732fcf4d",
  "Data/update_en_en1_en2_en3.json": "3faaa4f5042a296bb3c332b8ee69caed129cbc22fd1e3becfa6742e1f431898a",
  "Data/update_es_es1_es2_es3.json": "f58a21efabf3749097d5b133533df23141a2e57bc0285c712676ae39cd06b509",
  "Data/update_fr_fr1_fr2.json": "adf4f3654d86d2f9cd7f15afc14a4f05780ce97354e901f9ca3c0b664bb1d840",
  "Data/update_gr_gr1.json": "8696f5c58032ea3b7b318f7e27c8aa08f4c81f5a02cb0856f2abac3830276802",
  "Data/update_it_it1_it2_it3.json": "a98f02eacd9bacc09cb0dddeddb5dd2001285688178023b3652e85ef7ba5aa35",
  "Data/update_nl_nl1_nl2.json": "28e5f045f64bf6b221af05174de609a583066cc71d6bf8f4f37b3e851bf45c76",
  "Data/update_no_no1.json": "4efa59aabd9de0e92379c72c6fa35a4b352d0fc56676d82bc81e59b33013c6dc",
  "Data/update_pt_pt1_pt2.json": "a9baf4867f1b92a9a523c3f202faceab709675e4238ce1c52db3ff3d9ce54334",
  "Data/update_ru_ru1.json": "deb7840251a576b5c9f86c59fda51d3b3d9a16d7d4f8f66d3773b8a5a7619b35",
  "Data/update_sa_sa1.json": "141185dbf141fabb927a5019d16b0a73ecb8920208034b8cecd9606c96e72c02",
  "Data/update_sk_sk1.json": "bf84466a491153723474574fcc2b33f658edb5cf594fc68cbb4929cb0d5e226a",
  "Data/update_tr_tr1.json": "dbf3542ebf983aaa4464eec7f84f7c012baffad925b09e0fbfb74a7ddcb0dfb3",
  "Data/update_ua_ua1.json": "2299b8138ea8b2dac47694f92028f6fac2294d2888afce97bce2bf75e6020714",
  "Data/update_us_us1.json": "e12e0adf37486d8f7b425c3decf61c4d90c283b084f1456ce2c6dfd2cece1311",
  "academy.js": "dd86baef2e67372b62613a06deeb079b091c78c6d9227b5408e8e3b20507a8c0",
  "agenda.js": "092389a2b7cc511fd03e174a60c439df9cca61766c435609dad93389d6057051",
  "app-icon-180.png": "4119a695c24bcc5b3c362b432104d2d16bfdc8a9aff479b838a3186e033f57f9",
  "app-icon-192.png": "289a9e72a32b940f7911b08433064c8e2d0be416e94d2b98f68967c0500f17e5",
  "app-icon-512.png": "48ccdb08c2de227a92a574e9d96fb689a831b656763c0ccf089d9b21c9a040c2",
  "app-icon-maskable-512.png": "a8b2428f3886d56d241b6068d1d7f1cc32ca371813871fbc37f70994f7acd134",
  "appearance.js": "2e9a54f94225cfabf8512c5bd79671164aea97b2ab3ca08cd72d5d2656025102",
  "audio/card-red.mp3": "02ae7f3e3fecdb45d71d9d53235f8fb44f78456a26612919320781c42f585d22",
  "audio/card-yellow.mp3": "eeee12765fedaf85fce101e877d0afdc036ae23a26adf5d403ebfdf3198d330f",
  "audio/chance.mp3": "8a99a13e3d6c7734032bf468617947235d8525ed9f062980ec56948e1d721719",
  "audio/conceded-goal.mp3": "c3617d1e33f4c4d406215e5c5049f05eb8dd136d103d0f43974f9e4e7629d31a",
  "audio/home-goal.mp3": "2420994549c717d02ae3c4bba2e2419696d3dc832489ae0f2c6a98a7ebacb57c",
  "audio/reaction.mp3": "756980311133b5d5837cbd681f7b0497d65161268b8d76fa851528182da05796",
  "audio/stadium.mp3": "53dac10eabe35b61be7dc09acee1fb4ee909b86563e128859d34ba129aa07e4b",
  "audio/whistle-long.mp3": "f709f0ea3f2d088cbf6332d111ebd14f99b08a9b75d6c2fc89c9fc3ff35fcbd4",
  "audio/whistle-short.mp3": "fdfa7299065b37292493842aa159ad20ea135790ec42ecbf83e9088e1bf04eb9",
  "calendar.js": "744571ad354dc98a9af3da9a7fb8bb58193b0ae0f87227168b451b4d795279f6",
  "captain.js": "dec96580119e4fd93c8a6d0cc5c6cc2b4c3c2115f2216c44a5ccf4775ccf9521",
  "chronicle.js": "24c4d5f19ba61276ce3d96a638ef6fbac5fb3897e58db1a83ef209b3a1628888",
  "clean.css": "926bf503dc9dc097c4c0fb0403d6fc38dd4f463d2c66668e2a25445c7b2273e6",
  "club.js": "80b56ba2a848184c368d066661c638b5f1c420612729b130a6b52b7b5b8db94d",
  "coach.js": "f09cbeb07205e03a88d0ba64fd7864bde8bfcf8c82fe38bd4c8a40e7037994a1",
  "crowd.js": "1e824c3c114c3e92a69d25b93a2ff43f33ad9fc2950dfa8a750444d0e4f94063",
  "cups.js": "492e50be6263e850a7f24c490adeea0aae20ea30a10b88eee7fb99a0699f6173",
  "data.js": "18733f34d33992ff53e3e3f34af43add874dd25ce9baffc10443796009e18df4",
  "engine.js": "4575b3e695edd83c31c764e6eb3d8ef2e6a8ddc530ec426e6badb2986b2ae632",
  "finance.js": "3ef91a1432975494135a519dfa2243f07e8434c5546f81fd49ca7a984b20be00",
  "gameflow.js": "a3aa915e8d66b7f1dc2cec98b4c9d8375246d8055ddb54b417dd43afd71363e7",
  "grades.js": "78a974c5ae1de1cc098f3c226c7288aacd3a2f8914bc1aacde78a7fe6aed39d5",
  "index.html": "0c393b60cb6e1dca55c50e71208346d6f6120a3e613764b92e9092f55b4a6bd4",
  "interface.css": "ef2ebdb7b19e725cad9b90bbd55f3da81ce6d250304b8f08174324617680fe36",
  "international.js": "c0f9951d2c2a19c339a138587a18e149a3e8de83f69472fb42647fdc8a4df42f",
  "interview.js": "c9b9e73569fda620caa274790dd94a694339727b0cc7022232bacbfbf5eaffd0",
  "intl.js": "a017d99da33db42c55778b0468eb774fbb6aa93ab26900521f05c9bf26abf561",
  "intl_data.js": "88b1b72442582e49aa9f95d2abb6b71af75b029e7d73d9a022bdee5f7fa3ec02",
  "league.js": "a3dcde1c7cbb37e8948760328f817b351242ac76969586d357f31db15061612b",
  "life.js": "35633158721128c9de74743e6f4ad5312f1474b072f805d4bd0f0cb131150ff2",
  "liveticker_engine.js": "f1f5aaa21bd5409b6bd18e6bb29cfd140a5a4c873596ecdc53f7286213ea6b76",
  "liveticker_ui.js": "997142fe1a9e0b7d4be7f2c0ae5876cf58c239b5c610b3ff7c9450e9b94e133e",
  "loans.js": "b09058a5a02e70ae553f4595f10240f134dfc4819cf085f04f9ed313414ee107",
  "logo.png": "b103528b8c7a7f482b37427f79a1a6273951e86d4c85e434dece2f625bc86841",
  "manifest.webmanifest": "af6baadc8f96270bd92ed64c653824e8c8063577da6f5450f0867e93a9ef1381",
  "matchmetrics.js": "d83f51d8e7e5e2d75eef10837c3c48eec9b26bec868be0a7e326f45c50f978fe",
  "matchplan.js": "effcf45fc8ab24026b0d8f783b07dd3ee0ab6775a29a3ca99aedff7e40b02202",
  "menu.js": "80f9906f322b28a88e5000161a38fcf57f9d70a68d3bc51f0de40a3fec83d221",
  "motivation.js": "9597879f899ac64f8026cfb5ea4da90638b47cbe2c308de85c9b756a6793281d",
  "natlive.js": "67632d527c3228ac87a05cfeb9846901f356f650e99d7429e2a47b197b8d89eb",
  "navigation.js": "49b24cb472a9b8df725ef98280306f6ed2b48e1ad46b458a974b975ab4e9c0fd",
  "negotiation.js": "f771528fbb90a502abcf6ad1a5b0506c7a48c9a56decd6704c05050a531b0e41",
  "pwa.css": "9387b5df4d4ff562532aa1180fc1cbfcc4c98edfeaf0b0b3bcabbe643a8aa550",
  "pwa.js": "cf9d811b8a8be2cf838439864ffa2b6e0410ba131bc42785eafe64c7c79b9e82",
  "setpieces.js": "c140c40cfeb34b89f7d32448d7a7397e551570e7c8678da58bef89a352c3f3a0",
  "settings.js": "7dc9a64f7fb69a264696f2992be6f0b8bf2ff586ac2ae28f3ce6383c7065be53",
  "setup.js": "da13bee866d4d0bdb4d10e4c2c0709353d68833310e06394241026dabd19489b",
  "skills.js": "3dfa6b05c28228d5e4a70e6a639b69d562c5dd8f90fecb228e6d45c76d9d0743",
  "sound.js": "ec188e3613c06c04414e0436099e2856bda52698cbadc5f49e624e52489a9c7c",
  "sponsors.js": "4f110a3d2fe85a35b31edbc653f6a3e43d266102ada0a5d1719dc8b86c021da5",
  "squad.js": "525b44be116f6a57c453824c9544dc3d96cfe85e19758d2c9d490e6769c66249",
  "stadium.js": "9988e80388e034d531ed7e1fc53f57b94d99ba88a0807c49f315fb23378b5263",
  "stadium3d.js": "99509b95ceba85c67692937cce3ec36c62d8c883dca2d1f84ae06102e4a66f00",
  "staff.js": "18c286d3af3a749bcb22cc90597ca015c2b8231f329e169d108f489a24ca2dc5",
  "start.html": "5177d038b30c3c5e80f926067fee0662437da12d9ac0ebc1a72e4e02a50901d2",
  "statistics.js": "706f50afcf0f96ca4e7f795cbd9d4c7db8ccb234ff7b8191226454f27f52b362",
  "storage.js": "7398ea75cbb9b31702ffac68dadfc9b23d6a1613603a5c94105e6a9319c13179",
  "style.css": "c8de7e39d226063c78b5d618f21ad71d5b1484dd4b3399a48055418be7af4eb3",
  "tactical.js": "84e925a786bb490a5b4f30ab67f6e6c2c14be38927ab32b4805ec30ad82217f0",
  "tactics.js": "0438c74b1c9b6ab329a8bfc86b2ce6d2a42c4abce2a3d18fe3e6b8e47ef79982",
  "texts.js": "c8a5964f01c46ec4a2d86c41388aca907492aa133b9ecd95c392611cd40ebe3d",
  "trainer.js": "d7c0ae2acaa61a8afc7bcb2141fb9cc0092ee2162c7fc3a3ce45aaf0667f7c9d",
  "training.js": "a52f47172c1e1e409658eec85bc20705c4110a31e10392005bc22d6718c1e572",
  "transfers.js": "9dd0e9f472803da05a1466b6049d18b81599046a3ec8e8573e19f01faf0002b4",
  "utils.js": "c94ad289ae1b5f0e9454981028900e60c477d16a5a1087154da84ea0bbc30cfd",
  "world.js": "e5a140a1d285c293ee1fcf3a614bec56a2c4baf6b95128d48080a0c6aecde680"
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
