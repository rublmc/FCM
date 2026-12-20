/* Personalisation belongs to the device. It is never included in a career save. */
const ManagerLayout = (() => {
    const key = FCM_TEST_MODE ? `fcm-test-${FCM_TEST_BUILD}-layout-v1` : 'fcm-manager-layout-v1';
    const views = {
        menu:'Hauptmenü', office:'Manager-Büro', tactics:'Taktik', roster:'Kader',
        market:'Transfers', deals:'Meine Deals', training:'Training', finance:'Finanzen',
        stadium:'Stadion', administration:'Vereinsverwaltung', statistics:'Statistiken', youth:'Jugend'
    };
    const ids = value => Array.isArray(value) ? [...new Set(value.filter(id =>
        typeof id === 'string' && /^[a-z][a-z0-9-]{0,40}$/.test(id)))].slice(0,100) : [];
    const record = value => value && typeof value === 'object' && !Array.isArray(value);
    function load() {
        let saved;
        try { saved = JSON.parse(localStorage.getItem(key) || '{}'); } catch (_) {}
        const settings = {density:saved?.density === 'compact' ? 'compact' : 'normal', views:{}, tiles:{}};
        if (record(saved?.views)) {
            for (const id of Object.keys(views)) {
                if (!Object.hasOwn(saved.views,id) || !record(saved.views[id])) continue;
                settings.views[id] = {order:ids(saved.views[id].order), folded:ids(saved.views[id].folded)};
            }
        }
        if (record(saved?.tiles)) {
            for (const group of ['team','planning','club','world','career']) {
                if (Object.hasOwn(saved.tiles,group)) settings.tiles[group] = ids(saved.tiles[group]);
            }
        }
        return settings;
    }

    let state = load();
    let lastView = 'office';
    let edit = null;
    const mounted = new WeakSet();
    document.documentElement.dataset.layoutDensity = state.density;

    function persist(next) {
        try {
            localStorage.setItem(key,JSON.stringify(next));
            state = next;
            return true;
        } catch (_) {
            setStatus('Layout konnte auf diesem Gerät nicht gespeichert werden.');
            return false;
        }
    }

    function order(known, saved) {
        const result = ids(saved).filter(id=>known.includes(id));
        if (!result.length) return [...known];
        for (const [index,id] of known.entries()) {
            if (result.includes(id)) continue;
            const successor = known.slice(index+1).find(next=>result.includes(next));
            if (successor) result.splice(result.indexOf(successor),0,id);
            else result.push(id);
        }
        return result;
    }

    function menuGroups(defaults) {
        const valid = new Set(defaults.flatMap(group=>group[3]));
        const assigned = new Set();
        const custom = Object.fromEntries(defaults.map(([group])=>[group,(state.tiles[group] || []).filter(id=>{
            if (!valid.has(id) || assigned.has(id)) return false;
            assigned.add(id);
            return true;
        })]));
        return defaults.map(([group,label,icon,items])=>{
            const saved = custom[group];
            const additions = items.filter(id=>!assigned.has(id));
            return [group,label,icon,order([...items.filter(id=>saved.includes(id) || additions.includes(id)),
                ...saved.filter(id=>!items.includes(id))],saved)];
        });
    }

    function control(text, command, title = text) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'bmh-btn fcm-layout-control';
        button.textContent = text;
        button.dataset.layoutCommand = command;
        button.setAttribute('aria-label',title);
        return button;
    }

    const sectionNodes = root => [...root.children].filter(element=>element.hasAttribute('data-layout-section'));
    const tileNodes = root => [...root.children].filter(element=>element.hasAttribute('data-layout-tile'));
    const listItems = node => node.hasAttribute('data-layout-tile') ? tileNodes(node.parentElement) : sectionNodes(node.parentElement);
    const sectionId = node => node.dataset.layoutSection;
    const tileId = node => node.dataset.layoutTile;
    const titleOf = node => node.dataset.layoutLabel;

    function paint(node, folded) {
        const body = node.querySelector(':scope > .fcm-layout-content');
        const toggle = node.querySelector(':scope > .fcm-layout-fold');
        body.hidden = folded;
        if (toggle) {
            toggle.setAttribute('aria-expanded',String(!folded));
            toggle.textContent = (folded ? '▸ ' : '▾ ') + titleOf(node);
        }
    }

    function fields(view) {
        return state.views[view] || {order:[],folded:[]};
    }

    function mount(root) {
        if (mounted.has(root)) return;
        const view = root.dataset.layoutRegion;
        if (!Object.hasOwn(views,view)) return;
        mounted.add(root);
        const nodes = sectionNodes(root);
        nodes.forEach(node=>{ if (!node.children.length && !node.textContent.trim()) node.dataset.layoutEmpty = ''; });
        if (nodes.filter(node=>!node.hasAttribute('data-layout-empty')).length<2 && view==='statistics') return;
        lastView = view;
        const defaultOrder = nodes.map(sectionId);
        root.dataset.layoutDefault = defaultOrder.join(',');
        const byId = new Map(nodes.map(node=>[sectionId(node),node]));
        const toolbar = document.createElement('div');
        toolbar.className = 'fcm-layout-toolbar';
        const launch = control('Layout bearbeiten','edit');
        launch.disabled = navigationLocked() || (view==='tactics' && UI.tacticsEditMode);
        toolbar.append(launch);
        root.after(toolbar);
        launch.addEventListener('click',()=>begin(root,toolbar,launch));
        for (const id of order(defaultOrder,fields(view).order)) {
            const node = byId.get(id);
            root.append(node);
            const body = document.createElement('div');
            body.className = 'fcm-layout-content';
            body.append(...node.childNodes);
            node.append(body);
            if (node.hasAttribute('data-layout-fold')) {
                const toggle = control('','fold');
                toggle.removeAttribute('aria-label');
                toggle.classList.add('fcm-layout-fold');
                node.prepend(toggle);
                toggle.addEventListener('click',()=>{
                    if (edit) return;
                    const entry = fields(view);
                    const set = new Set(entry.folded);
                    if (set.has(id)) set.delete(id);
                    else set.add(id);
                    if (persist({...state,views:{...state.views,[view]:{order:entry.order,folded:[...set]}}})) paint(node,set.has(id));
                });
            }
            paint(node,node.hasAttribute('data-layout-fold') && fields(view).folded.includes(id));
        }
    }

    function lockOutside(root,toolbar) {
        const locked = [];
        for (let node=root; node && node.id!=='app-container'; node=node.parentElement) {
            for (const sibling of node.parentElement.children) {
                if (sibling===node || sibling===toolbar || sibling.inert) continue;
                sibling.inert = true;
                locked.push(sibling);
            }
        }
        return locked;
    }

    function begin(root, toolbar, launch) {
        if (edit || navigationLocked() || (root.dataset.layoutRegion==='tactics' && UI.tacticsEditMode)) return;
        const viewport = document.getElementById('main-viewport');
        const view = root.dataset.layoutRegion;
        const sections = sectionNodes(root);
        const menu = view==='menu';
        const originalTiles = menu ? [...root.querySelectorAll('[data-layout-tile]')] : [];
        const originalLists = [...root.querySelectorAll('.menu-grid')].map(list=>[list,tileNodes(list)]);
        root.before(toolbar);
        const rootTop = root.getBoundingClientRect().top;
        const locked = lockOutside(root,toolbar);
        edit = {root,toolbar,launch,view,viewport,sections,menu,originalLists,locked,groups:[],reset:false,drag:null};
        root.classList.add('fcm-layout-editing');
        toolbar.classList.add('fcm-layout-editing-toolbar');
        const save = control('Speichern','save');
        const cancel = control('Abbrechen','cancel');
        const reset = control('Standardlayout','reset');
        const status = document.createElement('span');
        status.className = 'fcm-layout-announcement';
        status.setAttribute('role','status');
        status.textContent = 'Ziehe am Griff oder verwende die Pfeiltasten-Schaltflächen.';
        edit.status = status;
        toolbar.replaceChildren(save,cancel,reset,status);
        for (const section of sections) {
            const content = section.querySelector(':scope > .fcm-layout-content');
            if (menu) {
                const details = content.querySelector('details');
                edit.groups.push([details,details.open]);
                details.open = true;
                details.querySelector('summary').inert = true;
            } else {
                content.inert = true;
                const fold = section.querySelector(':scope > .fcm-layout-fold');
                if (fold) fold.hidden = true;
            }
            addHandle(section);
        }
        for (const tile of originalTiles) {
            tile.querySelector('button').inert = true;
            addHandle(tile);
            const select = document.createElement('select');
            select.className = 'bmh-select fcm-layout-destination';
            select.setAttribute('aria-label','Menügruppe für '+titleOf(tile));
            for (const [id,label] of NAV_GROUPS) {
                select.add(new Option(label,id,false,id===tile.closest('[data-menu-group]').dataset.menuGroup));
            }
            tile.prepend(select);
            select.addEventListener('change',()=>{
                const destination = [...root.querySelectorAll('[data-menu-group]')].find(group=>group.dataset.menuGroup===select.value);
                destination?.querySelector('.menu-grid').append(tile);
                recountMenu();
                refreshMoves(root);
                select.focus();
            });
        }
        refreshMoves(root);
        save.addEventListener('click',()=>finish(true));
        cancel.addEventListener('click',()=>finish(false));
        reset.addEventListener('click',()=>resetDraft(root));
        viewport.scrollTop += root.getBoundingClientRect().top-rootTop;
        save.focus({preventScroll:true});
    }

    function addHandle(node) {
        const line = document.createElement('div');
        line.className = 'fcm-layout-handlebar';
        const grip = control('⠿','drag',titleOf(node)+' verschieben');
        const label = document.createElement('span');
        label.textContent = titleOf(node);
        const up = control('↑','up',titleOf(node)+' nach oben');
        const down = control('↓','down',titleOf(node)+' nach unten');
        line.append(grip,label,up,down);
        node.prepend(line);
        up.addEventListener('click',()=>shift(node,-1));
        down.addEventListener('click',()=>shift(node,1));
        grip.addEventListener('keydown',event=>{
            if (!['ArrowUp','ArrowDown'].includes(event.key)) return;
            event.preventDefault();
            shift(node,event.key==='ArrowUp' ? -1 : 1);
            grip.focus();
        });
        grip.addEventListener('pointerdown',event=>startDrag(event,node,grip));
        grip.addEventListener('pointermove',event=>{
            if (edit?.drag?.pointer !== event.pointerId) return;
            edit.drag.y = event.clientY;
            targetDrop();
        });
        grip.addEventListener('pointerup',event=>endDrag(event.pointerId,true));
        grip.addEventListener('pointercancel',event=>endDrag(event.pointerId,false));
        grip.addEventListener('lostpointercapture',event=>endDrag(event.pointerId,false));
    }

    function refreshMoves(root) {
        const lists = [sectionNodes(root), ...[...root.querySelectorAll('.menu-grid')].map(tileNodes)];
        for (const nodes of lists) {
            nodes.forEach((node,index)=>{
                node.querySelector(':scope > .fcm-layout-handlebar [data-layout-command="up"]').disabled = index===0;
                node.querySelector(':scope > .fcm-layout-handlebar [data-layout-command="down"]').disabled = index===nodes.length-1;
            });
        }
    }

    function announce(node) {
        const items = listItems(node);
        edit.status.textContent = titleOf(node)+' · Position '+(items.indexOf(node)+1)+' von '+items.length;
        refreshMoves(edit.root);
    }

    function shift(node,direction) {
        const items = listItems(node);
        const reference = items[items.indexOf(node)+direction];
        if (!reference) return;
        if (direction<0) reference.before(node);
        else reference.after(node);
        announce(node);
        const grip = node.querySelector(':scope > .fcm-layout-handlebar [data-layout-command="drag"]');
        grip.focus({preventScroll:true});
        grip.scrollIntoView({block:'nearest'});
    }

    function startDrag(event,node,grip) {
        if (!edit || edit.drag || event.button!==0) return;
        event.preventDefault();
        grip.setPointerCapture(event.pointerId);
        edit.drag = {node, pointer:event.pointerId, y:event.clientY, firstY:event.clientY, target:null, frame:0};
        node.classList.add('fcm-layout-dragging');
        function scroll() {
            if (!edit?.drag) return;
            const {viewport,drag} = edit;
            const bounds = viewport.getBoundingClientRect();
            const top = bounds.top + edit.toolbar.getBoundingClientRect().height + 12;
            const bottom = bounds.bottom - 42;
            if (drag.y<top) viewport.scrollTop -= Math.min(20,Math.ceil((top-drag.y)/3));
            if (drag.y>bottom) viewport.scrollTop += Math.min(20,Math.ceil((drag.y-bottom)/3));
            if (Math.abs(drag.y-drag.firstY)>4) targetDrop();
            drag.frame = requestAnimationFrame(scroll);
        }
        edit.drag.frame = requestAnimationFrame(scroll);
    }

    function targetDrop() {
        const drag = edit?.drag;
        if (!drag || Math.abs(drag.y-drag.firstY)<=4) return;
        drag.target?.classList.remove('fcm-layout-drop-before','fcm-layout-drop-after');
        const items = listItems(drag.node).filter(node=>node!==drag.node);
        const next = items.find(node=>{
            const rect = node.getBoundingClientRect();
            return drag.y<rect.top+rect.height/2;
        });
        drag.target = next || items.at(-1);
        drag.before = Boolean(next);
        drag.target?.classList.add(drag.before?'fcm-layout-drop-before':'fcm-layout-drop-after');
    }

    function endDrag(pointer, apply) {
        const drag = edit?.drag;
        if (!drag || drag.pointer!==pointer) return;
        edit.drag = null;
        cancelAnimationFrame(drag.frame);
        drag.node.classList.remove('fcm-layout-dragging');
        drag.target?.classList.remove('fcm-layout-drop-before','fcm-layout-drop-after');
        if (apply && drag.target) {
            if (drag.before) drag.target.before(drag.node);
            else drag.target.after(drag.node);
            announce(drag.node);
        }
    }

    function recountMenu() {
        for (const group of edit.root.querySelectorAll('[data-menu-group]')) {
            const count = tileNodes(group.querySelector('.menu-grid')).length;
            const label = group.querySelector('summary small');
            label.textContent = count;
            label.setAttribute('aria-label',count+' Einträge');
        }
    }

    function resetDraft(root) {
        const nodes = new Map(edit.sections.map(node=>[sectionId(node),node]));
        for (const id of root.dataset.layoutDefault.split(',')) root.append(nodes.get(id));
        if (edit.menu) {
            const tiles = new Map([...root.querySelectorAll('[data-layout-tile]')].map(node=>[tileId(node),node]));
            for (const [id,,,defaults] of NAV_GROUPS) {
                const list = root.querySelector('[data-menu-group="'+id+'"] .menu-grid');
                for (const tile of defaults) list.append(tiles.get(tile));
            }
            recountMenu();
            for (const tile of tiles.values()) tile.querySelector('select').value = tile.closest('[data-menu-group]').dataset.menuGroup;
        }
        edit.reset = true;
        refreshMoves(root);
        edit.status.textContent = 'Standardanordnung vorbereitet. Zum Übernehmen speichern.';
    }

    function finish(save) {
        const session = edit;
        if (!session) return;
        const {root, view, sections, toolbar, launch, viewport, menu} = session;
        if (session.drag) endDrag(session.drag.pointer,false);
        if (save && root.isConnected) {
            const layout = fields(view);
            let current = sectionNodes(root).map(sectionId);
            // Keep blocks that are currently absent, for example a later report.
            if (!session.reset) current = order([...new Set([...layout.order,...current])],current);
            const next = {...state,views:{...state.views,[view]:{order:current,folded:session.reset?[]:layout.folded}}};
            if (menu) next.tiles = Object.fromEntries([...root.querySelectorAll('[data-menu-group]')].map(group=>
                [group.dataset.menuGroup,tileNodes(group.querySelector('.menu-grid')).map(tileId)]));
            if (!persist(next)) return;
        } else if (root.isConnected) {
            sections.forEach(section=>root.append(section));
            if (menu) {
                session.originalLists.forEach(([list,nodes])=>list.append(...nodes));
                recountMenu();
            }
        }
        const top = viewport.scrollTop;
        if (menu) {
            session.groups.forEach(([details,wasOpen])=>{
                details.open = wasOpen;
                details.querySelector('summary').inert = false;
            });
            root.querySelectorAll('[data-layout-tile] > button.menu-tile').forEach(button=>{ button.inert=false; });
            root.querySelectorAll('.fcm-layout-destination').forEach(select=>select.remove());
        }
        for (const section of sections) {
            section.querySelector(':scope > .fcm-layout-content').inert = false;
            const fold = section.querySelector(':scope > .fcm-layout-fold');
            if (fold) fold.hidden = false;
            paint(section,Boolean(fold && fields(view).folded.includes(sectionId(section))));
        }
        root.querySelectorAll('.fcm-layout-handlebar').forEach(handle=>handle.remove());
        session.locked.forEach(node=>{node.inert=false;});
        root.classList.remove('fcm-layout-editing');
        toolbar.classList.remove('fcm-layout-editing-toolbar');
        toolbar.replaceChildren(launch);
        root.after(toolbar);
        edit = null;
        viewport.scrollTop = top;
        if (root.isConnected) launch.focus({preventScroll:true});
        if (save) setStatus('Manager-Layout gespeichert.');
    }

    function settingsHtml() {
        const sorted = [lastView,...Object.keys(views).filter(id=>id!==lastView && id!=='menu')];
        return `<section class="bmh-box fcm-layout-settings"><header class="panel-heading"><h3>Mein Manager-Layout</h3></header>
            <label>Ansichtsgröße <select class="bmh-select" id="fcm-layout-density">
              <option value="normal" ${state.density==='normal'?'selected':''}>Normal</option>
              <option value="compact" ${state.density==='compact'?'selected':''}>Kompakt</option></select></label>
            <label>Gespeicherte Anordnungen <select class="bmh-select" id="fcm-layout-view">
              ${sorted.map(id=>`<option value="${id}">${views[id]}${state.views[id]?' · angepasst':''}</option>`).join('')}</select></label>
            <div class="fcm-layout-settings-actions">
              <button type="button" class="bmh-btn" id="fcm-layout-reset-view">Ausgewählte Ansicht zurücksetzen</button>
              <button type="button" class="bmh-btn" id="fcm-layout-reset-all">Alle Layouts zurücksetzen</button>
            </div></section>`;
    }

    function bindSettings(viewport) {
        viewport.querySelector('#fcm-layout-density')?.addEventListener('change',event=>{
            const value = event.target.value==='compact' ? 'compact' : 'normal';
            if (persist({...state,density:value})) document.documentElement.dataset.layoutDensity = value;
            else event.target.value=state.density;
        });
        const select = viewport.querySelector('#fcm-layout-view');
        viewport.querySelector('#fcm-layout-reset-view')?.addEventListener('click',()=>{
            const id = select.value;
            const remaining = {...state.views};
            delete remaining[id];
            if (persist({...state,views:remaining,tiles:id==='menu'?{}:state.tiles})) {
                if (id==='menu') setSetting('menuGroups',null);
                select.selectedOptions[0].textContent = views[id];
                setStatus(views[id]+' auf Standard zurückgesetzt.');
            }
        });
        viewport.querySelector('#fcm-layout-reset-all')?.addEventListener('click',()=>{
            if (!persist({...state,views:{},tiles:{}})) return;
            setSetting('menuGroups',null);
            setSetting('shortcuts',[]);
            renderNavigationShortcuts();
            const top = viewport.scrollTop;
            renderAdminView(viewport);
            viewport.scrollTop = top;
            viewport.querySelector('#fcm-layout-reset-all')?.focus({preventScroll:true});
            setStatus('Alle Ansichten auf Standard zurückgesetzt.');
        });
    }

    function observe() {
        const viewport = document.getElementById('main-viewport');
        if (!viewport) return;
        const apply = ()=>{
            if (edit && !edit.root.isConnected) finish(false);
            viewport.querySelectorAll('[data-layout-region]').forEach(mount);
        };
        new MutationObserver(apply).observe(viewport,{childList:true});
        document.addEventListener('keydown',event=>{
            if (edit && event.key==='Escape') {event.preventDefault(); finish(false);}
        });
        apply();
    }

    return {observe,settingsHtml,bindSettings,menuGroups,editing:()=>Boolean(edit),
        layoutOrder:order};
})();

document.addEventListener('DOMContentLoaded',ManagerLayout.observe,{once:true});
