/* Standard ZIP, local pako inflater. Only bounded stored/deflated data entries are accepted. */
const PackageZip = (() => {
    const MiB = 1024 * 1024;
    const maxArchive = 192 * MiB;
    const maxEntry = 40 * MiB;
    const maxExpanded = 240 * MiB;
    const decoder = new TextDecoder('utf-8', { fatal: true });
    const crcTable = Array.from({ length: 256 }, (_, n) => {
        for (let bit = 0; bit < 8; bit++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
        return n;
    });
    function updateCrc(crc, bytes) {
        for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
        return crc;
    }
    function check(ok, message = 'Beschädigtes oder nicht unterstütztes ZIP.') {
        if (!ok) throw Error(message);
    }
    function validPath(name) {
        return name.length <= 512 && !/[:\\<>\u0000-\u001f\u007f]/.test(name) &&
            name.replace(/\/$/, '').split('/').every(part => part && part !== '.' && part !== '..');
    }

    async function read(file) {
        check(file && file.size >= 22 && file.size <= maxArchive, 'ZIP fehlt oder überschreitet 192 MiB.');
        const bytes = new Uint8Array(await file.arrayBuffer());
        const view = new DataView(bytes.buffer);
        const u16 = at => view.getUint16(at, true);
        const u32 = at => view.getUint32(at, true);
        let end = bytes.length - 22;
        const minimum = Math.max(0, end - 65535);
        while (end >= minimum && (u32(end) !== 0x06054b50 || end + 22 + u16(end + 20) !== bytes.length)) end--;
        check(end >= minimum);
        const count = u16(end + 10);
        const directory = u32(end + 16);
        check(!u32(end + 4) && count === u16(end + 8) && count > 0 && count <= 4000 &&
            directory + u32(end + 12) === end);
        const entries = new Map(), lowerNames = new Set(), ranges = [];
        let expanded = 0;
        let cursor = directory;
        for (let i = 0; i < count; i++) {
            check(cursor + 46 <= end && u32(cursor) === 0x02014b50);
            const flags = u16(cursor + 8), method = u16(cursor + 10);
            const crc = u32(cursor + 16), compressed = u32(cursor + 20), size = u32(cursor + 24);
            const nameLength = u16(cursor + 28);
            const next = cursor + 46 + nameLength + u16(cursor + 30) + u16(cursor + 32);
            const local = u32(cursor + 42), mode = u32(cursor + 38) >>> 16;
            check(next <= end && !(flags & ~0x080e) && (method === 0 || method === 8) &&
                !u16(cursor + 34) && (mode & 0xf000) !== 0xa000);
            const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
            check(validPath(name) && !lowerNames.has(name.toLowerCase()), 'Ungültiger oder doppelter ZIP-Pfad.');
            lowerNames.add(name.toLowerCase());
            expanded += size;
            check(size <= maxEntry && expanded <= maxExpanded, 'Entpackte Dateien überschreiten das Größenlimit.');
            check(local + 30 <= directory && u32(local) === 0x04034b50 &&
                u16(local + 6) === flags && u16(local + 8) === method && u16(local + 26) === nameLength);
            const data = local + 30 + nameLength + u16(local + 28);
            check(data + compressed <= directory &&
                name === decoder.decode(bytes.subarray(local + 30, local + 30 + nameLength)));
            if (!(flags & 8)) check(u32(local + 14) === crc && u32(local + 18) === compressed && u32(local + 22) === size);
            if (method === 0) check(compressed === size);
            ranges.push([local, data + compressed]);
            if (name.endsWith('/')) check(size === 0);
            else entries.set(name, { method, crc, size, data, compressed });
            cursor = next;
        }
        check(cursor === end);
        ranges.sort((a, b) => a[0] - b[0]);
        for (let i = 1; i < ranges.length; i++) check(ranges[i - 1][1] <= ranges[i][0]);

        function extract(name) {
            const entry = entries.get(name);
            check(entry, 'Referenzierte Datei fehlt: ' + name);
            const input = bytes.subarray(entry.data, entry.data + entry.compressed);
            let output = input;
            if (entry.method === 8) {
                output = new Uint8Array(entry.size);
                let offset = 0;
                const inflate = new pako.Inflate({ raw: true, chunkSize: 65536 });
                inflate.onData = chunk => {
                    check(offset + chunk.length <= output.length, 'Tatsächliche Dateigröße überschreitet ZIP-Angabe.');
                    output.set(chunk, offset);
                    offset += chunk.length;
                };
                for (let i = 0; i < input.length; i += 65536) {
                    const last = i + 65536 >= input.length;
                    check(inflate.push(input.subarray(i, i + 65536), last) && (!inflate.ended || last));
                }
                check(inflate.ended && offset === output.length);
            }
            check((~updateCrc(0xffffffff, output) >>> 0) === entry.crc, 'Datei im ZIP ist beschädigt: ' + name);
            return output;
        }
        return { entries, extract, archive: bytes };
    }
    function createStored(files) {
        const encoder=new TextEncoder(), chunks=[], directory=[];
        let cursor=0;
        for (const [name,data] of Object.entries(files)) {
            check(validPath(name));
            const nameBytes=encoder.encode(name);
            const bytes=typeof data==='string'?encoder.encode(data):data;
            const crc=~updateCrc(0xffffffff,bytes)>>>0;
            const make=(size,signature)=>{
                const raw=new Uint8Array(size);
                const view=new DataView(raw.buffer);
                view.setUint32(0,signature,true);
                return {raw,w:(i,v)=>view.setUint16(i,v,true),d:(i,v)=>view.setUint32(i,v,true)};
            };
            const local=make(30,0x04034b50);
            local.w(4,20);local.w(6,0x800);local.d(14,crc);local.d(18,bytes.length);local.d(22,bytes.length);local.w(26,nameBytes.length);
            const entry=make(46,0x02014b50);
            entry.w(4,20);entry.w(6,20);entry.w(8,0x800);entry.d(16,crc);entry.d(20,bytes.length);entry.d(24,bytes.length);
            entry.w(28,nameBytes.length);entry.d(42,cursor);
            chunks.push(local.raw,nameBytes,bytes);
            directory.push(entry.raw,nameBytes);
            cursor+=local.raw.length+nameBytes.length+bytes.length;
        }
        const end=new Uint8Array(22), view=new DataView(end.buffer);
        view.setUint32(0,0x06054b50,true);
        view.setUint16(8,directory.length/2,true);view.setUint16(10,directory.length/2,true);
        view.setUint32(12,directory.reduce((sum,b)=>sum+b.length,0),true);view.setUint32(16,cursor,true);
        return new File([...chunks,...directory,end],'FCM27_bisherige_Wappen.zip',{type:'application/zip'});
    }
    return { read, decoder, validPath, createStored };
})();
