/* Device-local ZIP packages, separate from the career database. */
const PackageStore = (() => {
    const positions = new Set(['TW','IV','LV','RV','DM','ZM','OM','LM','RM','LA','RA','ST']);
    const types = { database: 'Fußballdatenbank', sound: 'Soundpaket', graphics: 'Grafikpaket' };
    const entries = { database: 'database.json', sound: 'soundmap.json', graphics: 'graphicsmap.json' };
    const idPattern = /^[A-Za-z0-9_.:-]{1,120}$/;
    const reservedKeys = new Set(['__proto__', 'constructor', 'prototype']);
    const mime = { mp3:'audio/mpeg', wav:'audio/wav', png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', webp:'image/webp' };
    const forbiddenAudio = /^(radio_eigenwerbung|werbung_lokalwerbung_hair|trixi|oma|quiz03)\.mp3$/i;
    const records = new Map(), urls = new Map();
    let database;
    let opening;
    let busy = false;

    const record = value => Boolean(value && typeof value === 'object' && !Array.isArray(value));
    const validId = value => typeof value === 'string' && idPattern.test(value) && !reservedKeys.has(value);
    function requireValue(ok, message) { if (!ok) throw Error(message); }

    function init() {
        if (opening) return opening;
        opening = new Promise((resolve, reject) => {
            const req = indexedDB.open(FCM_IDB_NAME + '-packages', 1);
            let blocked = false;
        req.onblocked = () => {
            blocked = true;
            reject(Object.assign(Error('Lokaler Speicher blockiert. Schließe weitere Spielfenster und versuche es erneut.'),{name:'StorageBusy'}));
        };
        req.onupgradeneeded = () => req.result.createObjectStore('packages', { keyPath: 'key' });
            req.onerror = () => reject(req.error);
            req.onsuccess = async () => {
                if (blocked) return req.result.close();
                database = req.result;
                database.onversionchange = () => req.result.close();
                try {
                    const saved = await idbRequest(database.transaction('packages').objectStore('packages').getAll());
                    saved.forEach(item => records.set(item.key, item));
                    resolve(true);
                } catch (error) { reject(error); }
            };
        }).catch(error => { if (error?.name === 'StorageBusy') throw error; return false; });
        return opening;
    }

    function transaction(change) {
        return new Promise((resolve, reject) => {
            requireValue(database, 'Für Datenpakete wird IndexedDB benötigt.');
            const tx = database.transaction('packages', 'readwrite');
            tx.oncomplete = resolve;
            tx.onabort = () => reject(tx.error || Error('Speichervorgang abgebrochen.'));
            change(tx.objectStore('packages'));
        });
    }

    function cleanTree(root) {
        const pending = [[root, 0]];
        let count = 0;
        while (pending.length) {
            const [node, depth] = pending.pop();
            requireValue(++count <= 2000000 && depth <= 24, 'JSON-Struktur zu umfangreich.');
            if (node && typeof node === 'object') {
                for (const [k, child] of Object.entries(node)) {
                    requireValue(!reservedKeys.has(k) && !/[<>]/.test(k), 'Ungültiger JSON-Schlüssel.');
                    pending.push([child, depth + 1]);
                }
            } else if (typeof node === 'string') requireValue(!/[<>\u0000]/.test(node) && node.length <= 32000, 'Ungültiger Text im Paket.');
            else if (typeof node === 'number') requireValue(Number.isFinite(node), 'Ungültige Zahl im Paket.');
        }
    }

    function uniqueJsonKeys(text) {
        const scopes=[];
        for (const token of text.matchAll(/"(?:\\.|[^"\\])*"|[{}\[\]]/g)) {
            const value=token[0];
            if (value==='{') scopes.push(new Set());
            else if (value==='[') scopes.push(null);
            else if (value==='}' || value===']') scopes.pop();
            else if (scopes[scopes.length-1]) {
                let i=token.index+value.length;
                while (i<text.length && /\s/.test(text[i])) i++;
                if (text[i]!==':') continue;
                const keys=scopes[scopes.length-1], key=JSON.parse(value);
                requireValue(!keys.has(key),'Doppelter JSON-Schlüssel: '+key);
                keys.add(key);
            }
        }
    }

    function validateDatabase(data) {
        requireValue(record(data) && record(data.leagues) && record(data.clubs) && Array.isArray(data.players), 'Ligen, Vereine und Spielerliste fehlen.');
        const leagues = Object.entries(data.leagues), clubs = Object.entries(data.clubs);
        requireValue(leagues.length && leagues.length <= 250 && clubs.length && clubs.length <= 5000 && data.players.length && data.players.length <= 90000, 'Ungültige Anzahl an Ligen, Vereinen oder Spielern.');
        leagues.forEach(([id, league]) => requireValue(validId(id) && record(league) && league.id === id && typeof league.name === 'string' && league.name.length && /^[A-Z]{2}$/.test(league.country) && Number.isInteger(league.tier) && league.tier > 0, 'Ungültige Liga: ' + id));
        clubs.forEach(([id, club]) => requireValue(validId(id) && record(club) && club.id === id && Object.hasOwn(data.leagues, club.leagueId) && typeof club.name === 'string' && club.name.length && (club.budget === undefined || Number.isFinite(club.budget)), 'Ungültiger Verein: ' + id));
        const ids = new Set();
        for (const player of data.players) {
            requireValue(record(player) && validId(player.id) && !ids.has(player.id) && (player.clubId === 'free' || Object.hasOwn(data.clubs, player.clubId)) &&
                typeof player.name === 'string' && player.name.length && positions.has(player.pos) &&
                Number.isFinite(player.rating) && player.rating >= 0 && player.rating <= 10 &&
                (player.age === undefined || Number.isFinite(player.age) && player.age >= 14 && player.age <= 60), 'Ungültiger Spieler oder doppelte ID: ' + (player?.id || '–'));
            ids.add(player.id);
        }
        const report = validateDataPackage(data);
        requireValue(!report.length, report[0]);
        if (data.referenceData !== undefined) validateReference(data.referenceData);
        return leagues.length + clubs.length + data.players.length;
    }

    function validateReference(data) {
        requireValue(record(data), 'Ungültige Referenzdaten.');
        const strings = x => Array.isArray(x) && x.every(n => typeof n === 'string');
        const finite = n => typeof n === 'number' && Number.isFinite(n);
        const rules = {
            NAT_STAR_LIST: v => record(v) && Object.values(v).every(x=>typeof x==='string'),
            NAT_SUPERSTARS: v => record(v) && Object.values(v).every(x=>Array.isArray(x) && x.length===5 && typeof x[0]==='string' && positions.has(x[1]) && finite(x[2]) && finite(x[3]) && typeof x[4]==='string'),
            STAR_SECOND_POS: v => record(v) && Object.values(v).every(x=>strings(x) && x.every(p=>positions.has(p))),
            EURO_CLUB_POOL: v => Array.isArray(v) && v.every(x=>Array.isArray(x) && typeof x[0]==='string' && typeof x[1]==='string' && finite(x[2])),
            AMATEUR_CLUBS: v => record(v) && Object.values(v).every(strings),
            FREE_AGENT_POOL: v => Array.isArray(v) && v.every(p=>record(p) && validId(p.id) && p.clubId==='free' && typeof p.name==='string' && positions.has(p.pos) && finite(p.rating)),
            REGIONAL_FRIENDLY_CLUBS: v => Array.isArray(v) && v.every(x=>record(x) && typeof x.name==='string' && finite(x.strength)),
            INTERNATIONAL_TOP_CLUBS: v => Array.isArray(v) && v.every(x=>record(x) && typeof x.name==='string' && finite(x.strength))
        };
        for (const [key, value] of Object.entries(data)) requireValue(!Object.hasOwn(rules,key) || rules[key](value), 'Ungültige Referenzdaten: ' + key);
    }

    function compatible(range, version = GAME_VERSION) {
        const current = version.split('.').map(Number);
        const terms = Array.isArray(range) ? range : [range];
        return terms.some(text => {
            if (typeof text !== 'string' || !text.trim()) return false;
            return text.trim().split(/\s+/).every(term => {
                const m = /^(>=|<=|>|<|=|\^|~)?(\d+)\.(\d+|x|\*)(?:\.(\d+|x|\*))?$/.exec(term);
                if (!m) return false;
                const [, op, mj, mn, pt] = m;
                const expected = [+mj, Number(mn) || 0, Number(pt) || 0];
                const cmp = current.findIndex((n,i)=>n!==expected[i]);
                const diff = cmp < 0 ? 0 : current[cmp]-expected[cmp];
                if (op === '^' || op === '~') return diff >= 0 && current[0] === expected[0] && (op !== '~' || current[1] === expected[1]);
                if (op === '>=') return diff >= 0;
                if (op === '<=') return diff <= 0;
                if (op === '>') return diff > 0;
                if (op === '<') return diff < 0;
                return current[0] === +mj && (!/^\d+$/.test(mn) || current[1] === +mn) && (!/^\d+$/.test(pt) || current[2] === +pt);
            });
        });
    }

    function mediaSignature(ext, bytes) {
        const ascii = (i,n) => String.fromCharCode(...bytes.subarray(i,i+n));
        if (ext==='wav') return ascii(0,4)==='RIFF' && ascii(8,4)==='WAVE';
        if (ext==='mp3') return ascii(0,3)==='ID3' || (bytes[0]===255 && (bytes[1] & 224)===224);
        if (ext==='png') {
            if (!(bytes[0]===137 && ascii(1,3)==='PNG' && ascii(12,4)==='IHDR') || bytes.length < 24) return false;
            const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
            return [view.getUint32(16),view.getUint32(20)].every(n=>n>0&&n<=4096);
        }
        if (ext==='webp') return ascii(0,4)==='RIFF' && ascii(8,4)==='WEBP' && bytes.length>=20;
        return bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
    }

    function stadiumDimensions(media) {
        const {bytes,type} = media;
        const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
        if (type === 'image/png') return [view.getUint32(16),view.getUint32(20)];
        if (type === 'image/webp') {
            for (let offset=12;offset+8<=bytes.length;) {
                const tag = String.fromCharCode(...bytes.subarray(offset,offset+4));
                const length = view.getUint32(offset+4,true);
                const start = offset+8;
                if (start+length>bytes.length) break;
                if (tag==='VP8X' && length>=10) {
                    const read24 = at => bytes[at] | bytes[at+1]<<8 | bytes[at+2]<<16;
                    return [1+read24(start+4),1+read24(start+7)];
                }
                if (tag==='VP8L' && length>=5 && bytes[start]===0x2f) {
                    const size = view.getUint32(start+1,true);
                    return [1+(size&0x3fff),1+((size>>>14)&0x3fff)];
                }
                if (tag==='VP8 ' && length>=10 && bytes[start+3]===0x9d && bytes[start+4]===1 && bytes[start+5]===0x2a) {
                    return [view.getUint16(start+6,true)&0x3fff,view.getUint16(start+8,true)&0x3fff];
                }
                offset = start+length+(length%2);
            }
        }
        if (type === 'image/jpeg') {
            const frame = new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
            let i=2;
            while (i+3<bytes.length && bytes[i++]===0xff) {
                while (bytes[i]===0xff) i++;
                const marker = bytes[i++];
                if (marker===0xda || marker===0xd9 || i+2>bytes.length) break;
                const length = view.getUint16(i);
                if (length<2 || i+length>bytes.length) break;
                if (frame.has(marker) && length>=7) return [view.getUint16(i+5),view.getUint16(i+3)];
                i += length;
            }
        }
        return [];
    }

    async function validateStadiumImage(media) {
        const [width,height] = stadiumDimensions(media);
        requireValue(width > 0 && width <= 4096 && height > 0 && height <= 4096,
            'Stadionbild ist beschädigt oder größer als 4096 × 4096 Pixel.');
        const url = URL.createObjectURL(new Blob([media.bytes], {type:media.type}));
        try {
            const image = new Image();
            image.src = url;
            try { await image.decode(); }
            catch { throw Error('Ein Stadionbild konnte nicht gelesen werden.'); }
            requireValue(image.naturalWidth > 0 && image.naturalWidth <= 4096 &&
                image.naturalHeight > 0 && image.naturalHeight <= 4096, 'Stadionbild darf höchstens 4096 × 4096 Pixel groß sein.');
        } finally { URL.revokeObjectURL(url); }
    }

    async function inspect(file, expected) {
        const zip = await PackageZip.read(file);
        function readJson(path, limit) {
            requireValue(zip.entries.has(path) && zip.entries.get(path).size <= limit, 'JSON-Datei fehlt oder ist zu groß: ' + path);
            let value;
            try {
                const text=PackageZip.decoder.decode(zip.extract(path));
                value=JSON.parse(text);
                uniqueJsonKeys(text);
            }
            catch (e) { throw Error('Ungültige JSON-Datei: ' + path + ' · ' + e.message); }
            cleanTree(path==='manifest.json' && record(value) ? { ...value, compatibleGameVersions: undefined } : value);
            return value;
        }
        const manifest = readJson('manifest.json', 65536);
        requireValue(record(manifest) && manifest.schemaVersion === 1 && Object.hasOwn(types, manifest.packageType) &&
            validId(manifest.packageId) && typeof manifest.name === 'string' && manifest.name.length > 0 && manifest.name.length <= 150 &&
            typeof manifest.version === 'string' && /^\d+(?:\.\d+){0,2}(?:[-+][\w.-]+)?$/.test(manifest.version),
            'Manifest fehlt oder ist ungültig.');
        const type = manifest.packageType;
        requireValue(!expected || expected === type, 'Dieser Pakettyp passt hier nicht.');
        requireValue(compatible(manifest.compatibleGameVersions) || compatible(manifest.compatibleGameVersions,'2.3.2') || compatible(manifest.compatibleGameVersions,'2.3.1') || compatible(manifest.compatibleGameVersions,'2.3.0') || compatible(manifest.compatibleGameVersions,'2.2.1') || compatible(manifest.compatibleGameVersions,'2.2.0') || compatible(manifest.compatibleGameVersions,'2.1.0'), 'Paket ist mit dieser Spielversion nicht kompatibel.');
        requireValue(manifest.entryPoint === entries[type], 'Unbekannter Einstiegspunkt für dieses Paket.');
        const data = readJson(manifest.entryPoint, type === 'database' ? 40*1024*1024 : 4*1024*1024);
        const files = Object.create(null), warnings = [];
        const seen = new Set();
        const allowed = new Set(['manifest.json',manifest.entryPoint]);
        const loadMedia = (path, dir, extensions) => {
            requireValue(typeof path==='string' && path.startsWith(dir) && PackageZip.validPath(path), 'Ungültiger Medienpfad.');
            const ext = path.split('.').pop().toLowerCase();
            requireValue(extensions.includes(ext), 'Nicht unterstützter Medientyp: ' + path);
            allowed.add(path);
            if (!Object.hasOwn(files,path)) {
                if (dir.startsWith('graphics/')) requireValue(zip.entries.get(path)?.size <= 2*1024*1024, 'Grafik fehlt oder ist größer als 2 MiB.');
                const bytes=zip.extract(path);
                requireValue(mediaSignature(ext,bytes), 'Datei hat kein gültiges Medienformat: ' + path);
                files[path]={bytes,type:mime[ext]};
            }
        };
        let count;
        if (type==='database') count=validateDatabase(data);
        else if (type==='graphics') {
            requireValue(record(data) && (data.clubs || data.players || data.stadiums || data.clubColors), 'Grafikzuordnungen fehlen.');
            count=0;
            const stadiumFiles = new Set();
            for (const [group, dir] of [['clubs','graphics/clubs/'],['players','graphics/players/'],['stadiums','graphics/stadiums/']]) {
                const mapping=data[group] || {};
                requireValue(record(mapping), 'Ungültige Grafikzuordnung.');
                for (const [id,path] of Object.entries(mapping)) {
                    requireValue(validId(id), 'Ungültige Grafik-ID: ' + id);
                    loadMedia(path,dir,['png','jpg','jpeg','webp']);
                    if (group === 'stadiums') stadiumFiles.add(path);
                    count++;
                }
            }
            const colors = data.clubColors ?? {};
            requireValue(record(colors), 'Ungültige Vereinsfarben.');
            for (const [id, values] of Object.entries(colors)) {
                requireValue(validId(id) && record(values) && Object.hasOwn(values,'primary') &&
                    Object.entries(values).every(([key, value]) => ['primary','secondary','away','goalkeeper'].includes(key) &&
                        typeof value === 'string' && /^#[a-f\d]{6}$/i.test(value)), 'Ungültige Vereinsfarben: '+id);
                count++;
            }
            if (data.sources !== undefined) {
                requireValue(record(data.sources), 'Ungültige Bildquellen.');
                for (const [path, metadata] of Object.entries(data.sources)) {
                    requireValue(Object.hasOwn(files,path) && record(metadata) && Object.entries(metadata).every(([key, value]) =>
                        ['author','license','url'].includes(key) && typeof value === 'string' && value.length <= 2048),
                        'Ungültige Bildquelle: '+path);
                }
            }
            for (const path of stadiumFiles) await validateStadiumImage(files[path]);
        } else {
            const list=Array.isArray(data) ? data : data?.sounds;
            requireValue(Array.isArray(list) && list.length <= 2000, 'Soundliste fehlt oder ist zu groß.');
            for (const sound of list) {
                requireValue(record(sound) && validId(sound.id) && !seen.has(sound.id) && typeof sound.name==='string' &&
                    typeof sound.category==='string' && typeof sound.event==='string' &&
                    typeof sound.enabled==='boolean' && typeof sound.pauseTicker==='boolean', 'Ungültige oder doppelte Sound-ID: ' + (sound?.id || '–'));
                seen.add(sound.id);
                for (const [key,min,max] of [['volume',0,1],['priority',0,100],['cooldownMs',0,600000]]) {
                    requireValue(sound[key] === undefined || (Number.isFinite(sound[key]) && sound[key]>=min && sound[key]<=max), 'Ungültiger Soundwert: '+key);
                }
                loadMedia(sound.file,'audio/',['mp3','wav']);
                const filename=sound.file.split('/').pop();
                if (forbiddenAudio.test(filename) || (/^trainer\.mp3$/i.test(filename) && sound.reviewed!==true)) warnings.push(sound.id+': ausgeschlossen');
                else if (typeof isSupportedPackageSound === 'function' && !isSupportedPackageSound(sound)) warnings.push(sound.id+': Ereignis oder Kategorie wird nicht unterstützt');
            }
            count=list.length;
        }
        for (const path of zip.entries.keys()) {
            if (allowed.has(path)) continue;
            const extraAudio=type==='sound' && path.startsWith('audio/') && /\.(mp3|wav)$/i.test(path);
            const original=type==='sound' && path.startsWith('original/') && /\.(txt|csv|json|xml|md)$/i.test(path);
            requireValue(extraAudio || original, 'Nicht zugelassene Datei: ' + path);
            zip.extract(path);
        }
        return { key:type==='database'?type+':'+manifest.packageId:type, manifest, data, files, count, warnings,
            archive:zip.archive, archiveName:file.name || manifest.packageId+'.zip', size:file.size, importedAt:new Date().toISOString() };
    }

    async function migrateLegacyCrests(crests) {
        const key='graphics:legacy-crests';
        if (!Object.keys(crests).length) return true;
        await init();
        if (records.has(key)) return true;
        const manifest={schemaVersion:1,packageType:'graphics',packageId:'legacy-crests',
            name:'Bisherige Vereinswappen',version:'1.0.0',compatibleGameVersions:['2.1.x','2.2.x'],entryPoint:'graphicsmap.json'};
        const data={clubs:{}}, entries={'manifest.json':JSON.stringify(manifest)};
        for (const [id,uri] of Object.entries(crests)) {
            const match=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(uri);
            requireValue(validId(id) && match,'Altes Wappen konnte nicht sicher gelesen werden.');
            const file='graphics/clubs/'+Object.keys(data.clubs).length+'.'+match[1];
            data.clubs[id]=file;
            entries[file]=Uint8Array.from(atob(match[2]),char=>char.charCodeAt(0));
        }
        entries['graphicsmap.json']=JSON.stringify(data);
        const item=await inspect(PackageZip.createStored(entries),'graphics');
        item.key=key;
        await transaction(store=>store.put(item));
        records.set(key,item);
        return true;
    }

    function clearUrls(key) {
        for (const [id,url] of urls) if (id.startsWith(key+'|')) { URL.revokeObjectURL(url); urls.delete(id); }
    }

    async function keepMissingCrests(item, previous) {
        const prior = previous?.data.clubs || {};
        const missing = Object.entries(prior).filter(([id]) => !Object.hasOwn(item.data.clubs || {},id));
        if (!missing.length) return item;
        const data = {...item.data, clubs:{...item.data.clubs}};
        const entries = {'manifest.json':JSON.stringify(item.manifest)};
        for (const [path, media] of Object.entries(item.files)) entries[path] = media.bytes;
        const relocated = new Map();
        for (const [id, original] of missing) {
            if (!relocated.has(original)) {
                let index = relocated.size;
                const ext = original.split('.').pop().toLowerCase();
                let path;
                do {
                    path = 'graphics/clubs/retained-'+index+'.'+ext;
                    index++;
                } while (Object.hasOwn(entries,path));
                entries[path] = previous.files[original].bytes;
                relocated.set(original,path);
                if (previous.data.sources?.[original]) data.sources = {...data.sources,[path]:previous.data.sources[original]};
            }
            data.clubs[id] = relocated.get(original);
        }
        entries['graphicsmap.json'] = JSON.stringify(data);
        const merged = await inspect(PackageZip.createStored(entries),'graphics');
        merged.archiveName = item.archiveName;
        return merged;
    }

    async function install(file, expected) {
        requireValue(!busy, 'Ein Paket wird bereits verarbeitet.');
        busy = true;
        try {
            requireValue(await init(), 'Lokaler Paketspeicher ist nicht verfügbar.');
            let item = await inspect(file, expected);
            if (item.key === 'graphics') item = await keepMissingCrests(item, records.get('graphics'));
            const storage = await navigator.storage?.estimate?.().catch(()=>null);
            const required = item.size + Object.values(item.files).reduce((sum,media)=>sum+media.bytes.byteLength,0);
            requireValue(!storage?.quota || storage.quota-storage.usage>=required, 'Zu wenig Browserspeicher für dieses Paket.');
            await transaction(store=>store.put(item));
            clearUrls(item.key);
            records.set(item.key,item);
            if (item.key==='sound' && typeof PackageAudio !== 'undefined') PackageAudio.resetPackage();
            return item;
        } catch (e) {
            throw Error(e.name==='QuotaExceededError' ? 'Zu wenig Browserspeicher. Das bisherige Paket bleibt erhalten.' : e.message);
        } finally { busy = false; }
    }

    async function remove(key) {
        requireValue(!busy, 'Ein Paket wird bereits verarbeitet.');
        busy = true;
        try {
            await transaction(store=>store.delete(key));
            records.delete(key);
            clearUrls(key);
            if (key==='sound' && typeof PackageAudio !== 'undefined') PackageAudio.resetPackage();
        } finally { busy = false; }
    }

    function url(key,path) {
        const blob=records.get(key)?.files[path];
        if (!blob) return '';
        const id=key+'|'+path;
        if (!urls.has(id)) urls.set(id,URL.createObjectURL(new Blob([blob.bytes],{type:blob.type})));
        return urls.get(id);
    }
    function image(group,id) {
        for (const key of ['graphics','graphics:legacy-crests']) {
            const map=records.get(key)?.data[group];
            if (map && Object.hasOwn(map,id)) return url(key,map[id]);
        }
        return '';
    }
    function download(blob,name) {
        const href=URL.createObjectURL(blob);
        const a=document.createElement('a');
        a.href=href;
        a.download=name;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(()=>URL.revokeObjectURL(href),30000);
    }
    return { init, install, remove, inspect, image, url, download, types, migrateLegacyCrests,
        clubColors:id=>records.get('graphics')?.data.clubColors?.[id] || null,
        all:()=>[...records.values()], get:key=>records.get(key) };
})();

function packageManagerHtml(typeFilter) {
    const list=PackageStore.all().filter(item=>!typeFilter || item.manifest.packageType===typeFilter);
    return `<div class="bmh-box" data-package-manager>
        <header class="panel-heading"><h3>Datenverwaltung</h3></header>
        ${Object.entries(PackageStore.types).filter(([type])=>!typeFilter || type===typeFilter).map(([type,label])=>
            `<label class="setting-row"><span>${label} importieren oder ersetzen</span><input type="file" class="bmh-input" accept=".zip,application/zip" data-package-import="${type}"></label>`).join('')}
        <p data-package-status role="status" aria-live="polite"></p>
        ${list.map(item=>`<section class="bmh-box">
            <h4>${escHtml(item.manifest.name)} · ${escHtml(item.manifest.version)}</h4>
            <p>${PackageStore.types[item.manifest.packageType]} · ${new Date(item.importedAt).toLocaleDateString('de-DE')} · ${(item.size/1024/1024).toFixed(2)} MiB · ${item.count} Elemente<br>${item.manifest.packageType==='database'?'Für neue Karrieren auswählbar':'Aktiv'}</p>
            ${item.warnings.length?`<details><summary>${item.warnings.length} nicht automatisch verwendete Zuordnungen</summary><ul>${item.warnings.map(x=>`<li>${escHtml(x)}</li>`).join('')}</ul></details>`:''}
            <button type="button" class="bmh-btn" data-package-export="${escAttr(item.key)}">ZIP exportieren</button>
            <button type="button" class="bmh-btn" data-package-remove="${escAttr(item.key)}">Entfernen${item.manifest.packageType==='sound'?' und Standardsounds verwenden':''}</button>
        </section>`).join('')}
        ${list.length?'':'<p>Standarddaten und Standardsounds verfügbar. Keine Zusatzpakete installiert.</p>'}
    </div>`;
}

function bindPackageManager(root, rerender) {
    const box=root.querySelector('[data-package-manager]');
    if (!box) return;
    const status=box.querySelector('[data-package-status]');
    const perform=async action=>{
        box.setAttribute('aria-busy','true');
        status.textContent='Paket wird verarbeitet …';
        try { const message=await action(); rerender(); root.querySelector('[data-package-status]').textContent=message; }
        catch(e) { status.textContent=e.message; }
        finally { box.removeAttribute('aria-busy'); }
    };
    box.querySelectorAll('[data-package-import]').forEach(input=>input.onchange=()=>{
        const file=input.files[0];
        input.value='';
        if (file) perform(async ()=>{ const item=await PackageStore.install(file,input.dataset.packageImport); return item.manifest.name+' installiert.'; });
    });
    box.querySelectorAll('[data-package-export]').forEach(button=>button.onclick=()=>{
        const item=PackageStore.get(button.dataset.packageExport);
        PackageStore.download(new Blob([item.archive],{type:'application/zip'}),item.archiveName);
    });
    box.querySelectorAll('[data-package-remove]').forEach(button=>button.onclick=()=>{
        if (confirm('Paket entfernen? Spielstände bleiben erhalten.')) perform(async ()=>{ await PackageStore.remove(button.dataset.packageRemove); return 'Paket entfernt.'; });
    });
}

