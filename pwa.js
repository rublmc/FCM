/* FC MANAGER 27 – lokale Web-App: Installation, Cache-Status, sichere Updates. */
(() => {
    'use strict';
    const version = GAME_VERSION;
    const swSupported = window.isSecureContext && 'serviceWorker' in navigator;
    const standaloneQuery = window.matchMedia('(display-mode: standalone)');
    const isStandalone = () => navigator.standalone === true || standaloneQuery.matches || window.matchMedia('(display-mode: fullscreen)').matches;
    const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    let registration, installPrompt, dialog, updateRequested = false, busy = false;
    let lastCheck = 0, checking = false, offlineReady = false, notice = '', offlineText = 'Offline-Daten werden vorbereitet …';
    let activationTimer;
    const $ = id => dialog?.querySelector('#'+id);
    function summary() {
        if (registration?.waiting) return 'Update verfügbar';
        if (!swSupported) return 'Web-App benötigt HTTPS';
        if (!navigator.onLine) return offlineReady ? 'Offline • spielbereit' : 'Offline • Daten nicht bestätigt';
        return offlineReady ? (isStandalone() ? 'Installiert • offline bereit' : 'Offline bereit • installieren') : offlineText;
    }
    function render() {
        document.querySelectorAll('[data-fcm-mobile-summary]').forEach(node => {
            const next = summary();
            if (node.textContent !== next) node.textContent = next;
        });
        if (!dialog?.open) return;
        $('fcm-app-mode').textContent = isStandalone() ? 'Als Web-App geöffnet.' : 'Im Browser geöffnet.';
        $('fcm-app-install').hidden = isStandalone();
        $('fcm-app-install').textContent = installPrompt ? 'APP INSTALLIEREN' : 'INSTALLATIONSANLEITUNG';
        $('fcm-app-instructions').hidden = isStandalone() || Boolean(installPrompt);
        $('fcm-app-instructions').textContent = isIOS()
            ? 'In Safari: Teilen → Zum Home-Bildschirm → Als Web-App öffnen. Öffne die installierte App einmal online. Erstelle vorher eine Backup-Datei und importiere sie bei Bedarf in der App.'
            : 'Im Browser-Menü „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen, falls angeboten. Öffne die App einmal online.';
        $('fcm-app-offline').textContent = swSupported ? offlineText : 'Offline-Modus benötigt HTTPS oder localhost und Service-Worker-Unterstützung.';
        $('fcm-app-connect').textContent = navigator.onLine ? 'Netzwerk verfügbar laut Gerät' : 'Keine Netzwerkverbindung laut Gerät';
        $('fcm-app-prepare').hidden = !swSupported;
        $('fcm-app-prepare').disabled = busy || !navigator.onLine || !navigator.serviceWorker.controller || Boolean(registration?.waiting);
        $('fcm-app-update-check').hidden = !swSupported;
        $('fcm-app-update-check').disabled = busy || !navigator.onLine || checking || !registration;
        $('fcm-app-update').hidden = !registration?.waiting;
        $('fcm-app-update').disabled = busy;
        $('fcm-app-update-info').hidden = !registration?.waiting;
        $('fcm-app-backup').hidden = typeof getActiveSlotId !== 'function' || !getActiveSlotId();
        $('fcm-app-backup').disabled = busy;
        $('fcm-app-fullscreen').hidden = isStandalone() || !document.fullscreenEnabled || !document.documentElement.requestFullscreen;
        $('fcm-app-fullscreen').textContent = document.fullscreenElement ? 'VOLLBILD BEENDEN' : 'VOLLBILD ÖFFNEN';
        $('fcm-app-notice').textContent = notice;
    }
    function requestWorker(worker, type, timeout = 10000) {
        return new Promise((resolve, reject) => {
            if (!worker) return reject(new Error('Service Worker ist noch nicht aktiv.'));
            const channel = new MessageChannel();
            const done = (error, data) => {
                clearTimeout(timer);
                channel.port1.close();
                error ? reject(error) : resolve(data);
            };
            const timer = setTimeout(() => done(new Error('Keine Antwort vom Service Worker.')), timeout);
            channel.port1.onmessage = event => done(null,event.data);
            try { worker.postMessage({type}, [channel.port2]); }
            catch (error) { done(error); }
        });
    }
    async function readOfflineStatus() {
        if (!swSupported) { render(); return; }
        const controller = navigator.serviceWorker.controller;
        if (!controller) {
            offlineReady = false;
            offlineText = 'Offline noch nicht bestätigt – erste Vorbereitung läuft.';
            render(); return;
        }
        try {
            const state = await requestWorker(controller, 'FCM_OFFLINE_STATUS', 2500);
            if (controller !== navigator.serviceWorker.controller) return;
            offlineReady = state?.version === version && state.complete === true;
            offlineText = offlineReady ? 'Alle Spieldateien, 20 Länderpakete und Sounds sind offline verfügbar.'
                : state?.version !== version ? 'Offline-Modus für diese Version wird nach dem Update aktiviert.'
                    : 'Offline-Daten sind unvollständig. Bitte online erneut vorbereiten.';
        } catch (_) {
            if (controller !== navigator.serviceWorker.controller) return;
            offlineReady = false;
            offlineText = 'Offline noch nicht bestätigt. Bitte online aktualisieren.';
        }
        render();
    }
    async function checkUpdate(manual = false) {
        if (!registration || checking || !navigator.onLine || (!manual && Date.now()-lastCheck < 60000)) return;
        checking = true; lastCheck = Date.now(); render();
        try {
            await registration.update();
            if (manual) notice = registration.waiting ? 'Eine neue Version ist bereit.' : registration.installing ? 'Neue Dateien werden geladen …' : 'Kein neues Update gefunden.';
        } catch (_) { if (manual) notice = 'Update-Prüfung fehlgeschlagen. Bitte später erneut versuchen.'; }
        finally { checking = false; render(); }
    }
    // Automatic activation only on the idle start screen, never during a career.
    function idleStart() {
        return window.FCM_START_READY && typeof setupStep !== 'undefined' && setupStep === 0 && !setupNewGame &&
            document.visibilityState === 'visible' && !document.querySelector('dialog[open],[aria-busy="true"]') &&
            !FCMStore.pending.size && !backupExportPending;
    }
    function tryIdleUpdate() {
        // A first install also passes through waiting. Only replace an active worker.
        if (registration?.active && registration.waiting && idleStart()) applyUpdate(true);
    }
    window.addEventListener('pageshow', () => { tryIdleUpdate(); checkUpdate(); });
    window.addEventListener('fcm-ready', tryIdleUpdate, {once:true});
    function watchWorker(worker) {
        if (!worker) return;
        worker.addEventListener('statechange', () => {
            if (worker.state === "installed" && registration?.active && registration.waiting) notice = 'Eine neue Version ist bereit. Installiere sie nach dem Speichern.';
            if (worker.state === 'installed') setTimeout(tryIdleUpdate,0);
            if (worker.state === 'redundant' && !navigator.serviceWorker.controller) offlineText = 'Offline-Vorbereitung fehlgeschlagen. Bitte erneut online öffnen.';
            render();
        });
    }
    async function register() {
        if (!swSupported) { render(); return; }
        try {
            registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
            registration.addEventListener('updatefound', () => watchWorker(registration.installing));
            watchWorker(registration.installing);
            tryIdleUpdate();
            render();
            await readOfflineStatus();
            await checkUpdate();
        } catch (error) {
            offlineText = 'Offline-Vorbereitung konnte nicht gestartet werden.';
            console.warn('FCM: Service Worker', error); render();
        }
    }
    async function prepareOffline() {
        if (busy) return;
        busy = true; notice = 'Offline-Daten werden geprüft …'; render();
        try {
            const result = await requestWorker(navigator.serviceWorker.controller, 'FCM_PREPARE_OFFLINE', 120000);
            if (result?.version !== version || result.complete !== true) throw new Error('Daten nicht vollständig');
            notice = 'Offline-Daten vollständig vorbereitet.';
        } catch (_) { notice = 'Offline-Daten nicht vollständig. Bitte online erneut prüfen oder ein Update installieren.'; }
        finally { busy = false; await readOfflineStatus(); render(); }
    }
    async function applyUpdate(automatic = false) {
        automatic = automatic === true;
        if (busy || !registration?.waiting) return;
        if ((typeof setupNewGame !== 'undefined' && setupNewGame) ||
            (typeof packSync !== 'undefined' && packSync.running) ||
            (typeof liveMatchState !== 'undefined' && liveMatchState)) {
            notice = 'Bitte beende zuerst die Einrichtung bzw. das laufende Spiel.'; render(); return;
        }
        busy = true; notice = 'Spielstand wird gesichert …'; render();
        try {
            if (typeof saveGameNow === 'function' && typeof getActiveSlotId === 'function' && getActiveSlotId()) {
                if (!(await saveGameNow())) throw new Error('Spielstand konnte nicht gespeichert werden.');
            }
            if (typeof storeFlush === 'function' && !(await storeFlush())) throw new Error('Spielstand konnte nicht bestätigt werden.');
            if (typeof hasPendingSave === 'function' && hasPendingSave()) throw new Error('Weitere Änderungen stehen noch aus.');
            if (automatic && !idleStart()) { busy = false; return; }
            const shell = document.getElementById('app-container');
            if (shell) shell.inert = true;
            updateRequested = true;
            const result = await requestWorker(registration.waiting, 'FCM_ACTIVATE_UPDATE');
            if (!result?.accepted) throw new Error(result?.reason === 'other-clients'
                ? 'Bitte schließe andere geöffnete FC-Manager-Tabs bzw. App-Fenster und versuche es erneut.'
                : 'Das Update konnte nicht aktiviert werden.');
            notice = 'Update wird aktiviert …'; render();
            activationTimer = setTimeout(() => {
                updateRequested = false; busy = false; document.getElementById('app-container')?.removeAttribute('inert');
                notice = 'Neustart noch nicht bestätigt. Bitte schließe die App vollständig und öffne sie erneut.';
                render();
            }, 15000);
        } catch (error) {
            updateRequested = false; busy = false; document.getElementById('app-container')?.removeAttribute('inert');
            notice = error.message + ' Das Spiel wird nicht neu geladen.'; render();
        }
    }
    async function backup() {
        if (busy) return;
        busy = true; notice = ''; render();
        try {
            const ok = typeof exportCurrentBackup === 'function' ? await exportCurrentBackup() : await exportSlotBackup(getActiveSlotId());
            notice = ok ? 'Backup-Datei erstellt. Bitte sicher in Dateien/iCloud aufbewahren.' : 'Backup abgebrochen oder nicht erstellt.';
        } catch (_) { notice = 'Backup konnte nicht erstellt werden.'; }
        finally { busy = false; render(); }
    }
    async function install() {
        if (installPrompt) {
            const prompt = installPrompt;
            installPrompt = null;
            try { await prompt.prompt(); const choice = await prompt.userChoice; notice = choice?.outcome === 'accepted' ? 'Installation angefordert.' : 'Installation nicht abgeschlossen.'; }
            catch (_) { notice = 'Installation nicht verfügbar. Verwende das Browser-Menü.'; }
        } else {
            // Der Browser erwartet die Installation über sein eigenes Menü (insbesondere iOS).
            $('fcm-app-instructions').hidden = false;
            $('fcm-app-instructions').focus();
        }
        render();
    }
    function openDialog() {
        if (!dialog) {
            dialog = document.createElement('dialog');
            dialog.id = 'fcm-app-dialog';
            dialog.setAttribute('aria-labelledby','fcm-app-title');
            dialog.innerHTML = `
                <div class="fcm-app-head">
                  <img src="app-icon-180.png" alt="">
                  <div><h2 id="fcm-app-title">FC MANAGER 27</h2><p>App & Offline · v${version}</p></div>
                  <button type="button" class="bmh-btn fcm-app-close" id="fcm-app-close" aria-label="Schließen">✕</button>
                </div>
                <section class="fcm-app-section"><header class="panel-heading"><h3>Installation</h3></header><p id="fcm-app-mode"></p>
                  <button class="bmh-btn primary" type="button" id="fcm-app-install">APP INSTALLIEREN</button>
                  <p id="fcm-app-instructions" tabindex="-1"></p>
                  <button class="bmh-btn" id="fcm-app-fullscreen" type="button" hidden>VOLLBILD ÖFFNEN</button>
                </section>
                <section class="fcm-app-section"><header class="panel-heading"><h3>Offline spielen</h3></header><p id="fcm-app-offline"></p><p id="fcm-app-connect"></p>
                  <button class="bmh-btn" id="fcm-app-prepare" type="button">OFFLINE-DATEN PRÜFEN</button>
                </section>
                <section class="fcm-app-section"><header class="panel-heading"><h3>Spielupdates</h3></header>
                  <p id="fcm-app-update-info" hidden>Neue Version verfügbar. Vor dem Neustart wird der Spielstand gespeichert.</p>
                  <button class="bmh-btn primary" id="fcm-app-update" type="button" hidden>UPDATE INSTALLIEREN</button>
                  <button class="bmh-btn" id="fcm-app-update-check" type="button">NACH UPDATE SUCHEN</button>
                </section>
                <section class="fcm-app-section"><header class="panel-heading"><h3>Spielstand übertragen</h3></header><p>Browser und installierte App können getrennte Speicher haben. Exportiere deinen Spielstand als Datei und importiere ihn über „Spielstände verwalten“ in der App. Backups schützen auch bei gelöschten Browser-Daten.</p>
                  <button class="bmh-btn" id="fcm-app-backup" type="button">BACKUP-DATEI ERSTELLEN</button>
                </section>
                <p class="fcm-app-notice" id="fcm-app-notice" role="status" aria-live="polite"></p>`;
            document.body.append(dialog);
            $('fcm-app-close').addEventListener('click', () => dialog.close());
            $('fcm-app-install').addEventListener('click', install);
            $('fcm-app-prepare').addEventListener('click', prepareOffline);
            $('fcm-app-update-check').addEventListener('click', () => checkUpdate(true));
            $('fcm-app-update').addEventListener('click', applyUpdate);
            $('fcm-app-backup').addEventListener('click', backup);
            $('fcm-app-fullscreen').addEventListener('click', async () => {
                try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
                catch (_) { notice = 'Vollbild wird vom Gerät nicht unterstützt.'; }
                render();
            });
        }
        if (!dialog.open) dialog.showModal();
        render(); readOfflineStatus();
    }
    window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; render(); });
    window.addEventListener('appinstalled', () => { installPrompt = null; notice = 'App installiert.'; render(); });
    standaloneQuery.addEventListener?.('change', render);
    document.addEventListener('fullscreenchange', render);
    document.addEventListener('click', event => { if (event.target.closest?.('[data-fcm-mobile-open]')) openDialog(); });
    if (swSupported) navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (updateRequested) { clearTimeout(activationTimer); location.reload(); return; }
        readOfflineStatus();
    });
    window.addEventListener('online', () => { readOfflineStatus(); checkUpdate(); });
    window.addEventListener('offline', () => { render(); readOfflineStatus(); });
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') { tryIdleUpdate(); readOfflineStatus(); checkUpdate(); }
    });
    // The title/admin view is re-rendered by the existing game; keep only the small status label current.
    const host = document.getElementById('setup-viewport') || document.getElementById('main-viewport');
    if (host) new MutationObserver(records => {
        if (records.some(rec => [...rec.addedNodes].some(n => n.nodeType === 1 && (n.matches?.('[data-fcm-mobile-summary]') || n.querySelector?.('[data-fcm-mobile-summary]'))))) render();
    }).observe(host, {childList:true,subtree:true});
    window.addEventListener('load', register, {once:true});
    render();
})();
