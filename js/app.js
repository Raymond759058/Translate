/* Main application logic */
(function () {
    'use strict';

    var CFG = window.EBOT_CONFIG;
    var U = window.EBOT_UTILS;
    var $ = U.$;

    /* ------------------------------ state ------------------------------ */
    var state = {
        langA: CFG.defaultA,
        langB: CFG.defaultB,
        direction: 'AB',            // AB: A -> B, BA: B -> A
        autoSpeak: true,
        listening: false,
        generation: 0,              // bumped by Clear to drop stale responses
        inflight: {},               // duplicate-submission tracking
        voices: [],
        voiceFallbackNotified: false
    };

    var el = {
        langA: $('langA'), langB: $('langB'), swap: $('btnSwap'),
        dirAB: $('dirAB'), dirBA: $('dirBA'),
        mic: $('btnMic'), micLabel: $('micLabel'),
        form: $('textForm'), input: $('textInput'),
        clear: $('btnClear'), autoSpeak: $('btnAutoSpeak'),
        messages: $('messages')
    };

    function langLabel(code) {
        var l = CFG.languages[code];
        return l ? l.label : code;
    }
    function langName(code) {
        var l = CFG.languages[code];
        return l ? l.name : code;
    }
    function sourceCode() { return state.direction === 'AB' ? state.langA : state.langB; }
    function targetCode() { return state.direction === 'AB' ? state.langB : state.langA; }

    /* ------------------------- language controls ----------------------- */
    function populateSelects() {
        var html = '';
        Object.keys(CFG.languages).forEach(function (code) {
            html += '<option value="' + U.escapeHtml(code) + '">' + U.escapeHtml(CFG.languages[code].name) + '</option>';
        });
        el.langA.innerHTML = html;
        el.langB.innerHTML = html;
        el.langA.value = state.langA;
        el.langB.value = state.langB;
    }

    function refreshDirectionButtons() {
        el.dirBA.textContent = langLabel(state.langB) + ' → ' + langLabel(state.langA);
        el.dirAB.textContent = langLabel(state.langA) + ' → ' + langLabel(state.langB);
        el.dirBA.classList.toggle('active', state.direction === 'BA');
        el.dirAB.classList.toggle('active', state.direction === 'AB');
        el.dirBA.setAttribute('aria-pressed', state.direction === 'BA');
        el.dirAB.setAttribute('aria-pressed', state.direction === 'AB');
    }

    function onLanguageChanged(prevSource) {
        el.langA.value = state.langA;
        el.langB.value = state.langB;
        refreshDirectionButtons();
        if (state.listening && sourceCode() !== prevSource) { restartRecognition(); }
    }

    function changeLang(which, value) {
        var prevSource = sourceCode();
        if (!CFG.languages[value]) { return; }
        var prevA = state.langA, prevB = state.langB;
        if (which === 'A') {
            state.langA = value;
            if (state.langB === value) { state.langB = prevA; }   // keep them different
        } else {
            state.langB = value;
            if (state.langA === value) { state.langA = prevB; }
        }
        onLanguageChanged(prevSource);
    }

    function swapLanguages() {
        var prevSource = sourceCode();
        var t = state.langA;
        state.langA = state.langB;
        state.langB = t;
        onLanguageChanged(prevSource);
    }

    function setDirection(dir) {
        if (dir !== 'AB' && dir !== 'BA') { return; }
        if (state.direction === dir) { return; }
        state.direction = dir;
        refreshDirectionButtons();
        if (state.listening) { restartRecognition(); }
    }

    function toggleDirection() {
        setDirection(state.direction === 'AB' ? 'BA' : 'AB');
    }

    /* ------------------------- speech synthesis ------------------------ */
    var synth = window.speechSynthesis || null;

    function loadVoices() {
        if (synth) { state.voices = synth.getVoices() || []; }
    }
    if (synth) {
        loadVoices();
        if ('onvoiceschanged' in synth) { synth.onvoiceschanged = loadVoices; }
    }

    function norm(code) { return String(code).replace('_', '-').toLowerCase(); }

    function pickVoice(code) {
        var want = norm(code);
        var base = want.split('-')[0];
        var i, v;
        for (i = 0; i < state.voices.length; i++) {
            v = state.voices[i];
            if (norm(v.lang) === want) { return v; }
        }
        for (i = 0; i < state.voices.length; i++) {
            v = state.voices[i];
            if (norm(v.lang).split('-')[0] === base) { return v; }
        }
        return null;
    }

    function stopSpeaking() {
        if (synth) { synth.cancel(); }
    }

    function speak(text, code, rate) {
        if (!synth || typeof window.SpeechSynthesisUtterance === 'undefined') {
            U.toast('Speech output is not supported in this browser.');
            return;
        }
        if (!state.voices.length) { loadVoices(); }
        synth.cancel();
        var utt = new SpeechSynthesisUtterance(text);
        utt.lang = code;
        utt.rate = rate || CFG.speechRate;
        var voice = pickVoice(code);
        if (voice) {
            utt.voice = voice;
        } else if (!state.voiceFallbackNotified && state.voices.length) {
            state.voiceFallbackNotified = true;
            U.toast('No voice installed for ' + langName(code) + '. Using the browser default voice.', 5000);
        }
        setTimeout(function () { synth.speak(utt); }, 50);
    }

    function setAutoSpeak(on) {
        state.autoSpeak = on;
        var icon = el.autoSpeak.querySelector('i');
        var label = el.autoSpeak.querySelector('.label');
        icon.className = 'fa ' + (on ? 'fa-volume-up' : 'fa-volume-off');
        label.textContent = on ? 'Auto Speak' : 'Muted';
        el.autoSpeak.classList.toggle('muted', !on);
        el.autoSpeak.setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    /* ----------------------------- translation ------------------------- */
    function translate(rawText) {
        var text = String(rawText || '').trim();
        if (!text) {
            U.toast('Please enter a message to translate.');
            return false;
        }
        if (text.length > CFG.maxChars) {
            U.addMessage('error', 'Message is too long. The limit is ' + CFG.maxChars + ' characters.');
            return false;
        }

        var src = sourceCode();
        var tgt = targetCode();
        var key = src + '|' + tgt + '|' + text;
        if (state.inflight[key]) { return false; }   // prevent duplicate submission
        state.inflight[key] = true;

        var gen = state.generation;
        U.addMessage('user', text, { lang: langLabel(src) });
        var loading = U.addMessage('loading');

        U.post({ action: 'translate', text: text, source_lang: src, target_lang: tgt }).then(function (res) {
            delete state.inflight[key];
            if (gen !== state.generation) { return; }     // conversation was cleared
            U.removeNode(loading);
            var d = res.data || {};
            if (res.status === 200 && d.success) {
                var node = U.addMessage('translation', d.translated_text, { lang: langLabel(tgt) });
                node.dataset.text = d.translated_text;
                node.dataset.speechLang = d.speech_lang_code || tgt;
                node.dataset.rate = d.speech_rate || CFG.speechRate;
                if (state.autoSpeak) {
                    speak(d.translated_text, node.dataset.speechLang, parseFloat(node.dataset.rate));
                }
            } else {
                U.addMessage('error', d.error || 'Translation failed. Please try again.');
            }
        });
        return true;
    }

    function onReplayClick(e) {
        var card = e.target.closest('.msg-translation');
        if (!card || !card.dataset.text) { return; }
        speak(card.dataset.text, card.dataset.speechLang, parseFloat(card.dataset.rate));
    }

    /* --------------------------- speech recognition -------------------- */
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var recognizer = null;
    var interimNode = null;
    var abortExpected = false;
    var restartTimer = null;

    function setMicUi(on) {
        el.mic.classList.toggle('listening', on);
        el.mic.setAttribute('aria-pressed', on ? 'true' : 'false');
        el.micLabel.textContent = on ? 'Listening' : 'Start Listening';
    }

    function clearInterim() {
        U.removeNode(interimNode);
        interimNode = null;
    }

    function showInterim(text) {
        if (!text) { clearInterim(); return; }
        if (!interimNode) {
            interimNode = U.addMessage('interim', text);
        } else {
            interimNode.querySelector('.msg-text').textContent = text;
            U.scrollToLatest();
        }
    }

    function startRecognizer() {
        if (!state.listening || recognizer) { return; }
        var rec = new SR();
        rec.lang = CFG.languages[sourceCode()].recognition;
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 1;

        rec.onresult = function (event) {
            if (synth && synth.speaking) { return; }   // ignore our own speech output
            var interim = '';
            for (var i = event.resultIndex; i < event.results.length; i++) {
                var r = event.results[i];
                if (r.isFinal) {
                    var finalText = r[0].transcript.trim();
                    clearInterim();
                    if (finalText) { translate(finalText); }
                } else {
                    interim += r[0].transcript;
                }
            }
            if (interim) { showInterim(interim.trim()); }
        };

        rec.onerror = function (event) {
            var err = event.error;
            if (err === 'aborted') {
                if (!abortExpected) { U.toast('Speech recognition was interrupted.'); }
                return;
            }
            if (err === 'no-speech') {
                U.toast('No speech detected. Keep talking or check your microphone.');
                return;   // onend restarts while still listening
            }
            var fatal = {
                'not-allowed': 'Microphone permission was denied. Allow microphone access in your browser settings.',
                'service-not-allowed': 'Microphone permission was denied or speech service is blocked.',
                'audio-capture': 'No microphone was found or it is unavailable.',
                'network': 'Network error during speech recognition. Please check your connection.',
                'language-not-supported': 'This browser does not support speech recognition for the selected language.'
            };
            U.addMessage('error', fatal[err] || ('Speech recognition error: ' + err));
            stopListening(true);
        };

        rec.onend = function () {
            recognizer = null;
            abortExpected = false;
            if (state.listening) {
                clearTimeout(restartTimer);
                restartTimer = setTimeout(startRecognizer, 250);   // also applies a new source language
            }
        };

        recognizer = rec;
        try {
            rec.start();
        } catch (e) {
            recognizer = null;
            U.addMessage('error', 'Could not start speech recognition.');
            stopListening(true);
        }
    }

    function startListening() {
        if (!SR) {
            U.addMessage('error', 'Speech recognition is not supported in this browser. Please use Google Chrome or Microsoft Edge.');
            return;
        }
        state.listening = true;
        setMicUi(true);
        startRecognizer();
    }

    function stopListening() {
        state.listening = false;
        clearTimeout(restartTimer);
        setMicUi(false);
        clearInterim();
        if (recognizer) {
            abortExpected = true;
            try { recognizer.abort(); } catch (e) { /* ignore */ }
        }
    }

    function restartRecognition() {
        clearInterim();
        if (recognizer) {
            abortExpected = true;
            try { recognizer.abort(); } catch (e) { /* ignore */ }   // onend restarts with new language
        } else {
            startRecognizer();
        }
    }

    function toggleListening() {
        if (state.listening) { stopListening(); } else { startListening(); }
    }

    /* --------------------------- clear conversation -------------------- */
    function clearConversation() {
        state.generation++;
        state.inflight = {};
        clearInterim();
        U.clearMessages();          // welcome card lives outside #messages and is preserved
        stopSpeaking();
    }

    /* ------------------------------- settings -------------------------- */
    var settings = {
        modal: $('settingsModal'),
        open: $('btnSettings'),
        close: $('btnCloseSettings'),
        key: $('apiKeyInput'),
        toggle: $('btnToggleKey'),
        keyStatus: $('keyStatus'),
        model: $('modelSelect'),
        fallback: $('fallbackSelect'),
        test: $('btnTestApi'),
        save: $('btnSaveSettings'),
        status: $('settingsStatus')
    };

    function setStatus(kind, html) {
        settings.status.className = 'status ' + kind;
        settings.status.innerHTML = html;
        settings.status.hidden = false;
    }

    function applySettingsData(d) {
        settings.keyStatus.textContent = d.key_configured
            ? 'Current key: ' + d.masked_key + ' (leave blank to keep the existing API key)'
            : 'No API key configured yet.';
        if (d.model) { settings.model.value = d.model; }
        if (d.fallback_model) { settings.fallback.value = d.fallback_model; }
    }

    function openSettings() {
        settings.modal.hidden = false;
        settings.key.value = '';
        settings.key.type = 'password';
        settings.toggle.querySelector('i').className = 'fa fa-eye';
        settings.status.hidden = true;
        settings.keyStatus.textContent = 'Loading…';
        U.post({ action: 'get_settings' }).then(function (res) {
            if (res.data && res.data.success) {
                applySettingsData(res.data);
            } else {
                settings.keyStatus.textContent = '';
                setStatus('err', U.escapeHtml((res.data && res.data.error) || 'Could not load settings.'));
            }
        });
    }

    function closeSettings() {
        if (settings.modal) { settings.modal.hidden = true; }
        settings.key.value = '';
    }

    function settingsPayload(action) {
        return {
            action: action,
            api_key: settings.key.value.trim(),
            model: settings.model.value,
            fallback_model: settings.fallback.value
        };
    }

    function testConnection() {
        settings.test.disabled = true;
        setStatus('info', 'Testing connection…');
        U.post(settingsPayload('test_connection')).then(function (res) {
            settings.test.disabled = false;
            var d = res.data || {};
            if (d.success) {
                setStatus('ok', 'Connection successful.<br>Model used: <strong>' + U.escapeHtml(d.model_used) +
                    '</strong><br>Latency: ' + U.escapeHtml(String(d.latency_ms)) + ' ms<br>Fallback used: ' +
                    (d.fallback_used ? 'Yes' : 'No'));
            } else {
                var extra = d.model_used ? '<br>Model tried: ' + U.escapeHtml(d.model_used) +
                    (d.latency_ms !== undefined ? ' (' + U.escapeHtml(String(d.latency_ms)) + ' ms)' : '') +
                    '<br>Fallback used: ' + (d.fallback_used ? 'Yes' : 'No') : '';
                setStatus('err', 'Connection failed: ' + U.escapeHtml(d.error || 'Unknown error.') + extra);
            }
        });
    }

    function saveSettings() {
        settings.save.disabled = true;
        U.post(settingsPayload('save_settings')).then(function (res) {
            settings.save.disabled = false;
            var d = res.data || {};
            if (d.success) {
                settings.key.value = '';
                applySettingsData(d);
                setStatus('ok', 'Settings saved.');
            } else {
                setStatus('err', U.escapeHtml(d.error || 'Could not save settings.'));
            }
        });
    }

    function bindSettings() {
        if (!settings.modal) { return; }   // web settings not permitted
        settings.open.addEventListener('click', openSettings);
        settings.close.addEventListener('click', closeSettings);
        settings.modal.addEventListener('click', function (e) {
            if (e.target === settings.modal) { closeSettings(); }
        });
        settings.toggle.addEventListener('click', function () {
            var show = settings.key.type === 'password';
            settings.key.type = show ? 'text' : 'password';
            settings.toggle.querySelector('i').className = 'fa ' + (show ? 'fa-eye-slash' : 'fa-eye');
        });
        settings.test.addEventListener('click', testConnection);
        settings.save.addEventListener('click', saveSettings);
    }

    function settingsOpen() {
        return settings.modal && !settings.modal.hidden;
    }

    /* ------------------------------ bindings --------------------------- */
    function init() {
        populateSelects();
        refreshDirectionButtons();
        setAutoSpeak(true);
        setMicUi(false);

        el.langA.addEventListener('change', function () { changeLang('A', el.langA.value); });
        el.langB.addEventListener('change', function () { changeLang('B', el.langB.value); });
        el.swap.addEventListener('click', swapLanguages);
        el.dirAB.addEventListener('click', function () { setDirection('AB'); });
        el.dirBA.addEventListener('click', function () { setDirection('BA'); });
        el.mic.addEventListener('click', toggleListening);

        el.form.addEventListener('submit', function (e) {
            e.preventDefault();
            var value = el.input.value;
            if (translate(value)) { el.input.value = ''; }
        });

        el.clear.addEventListener('click', clearConversation);

        el.autoSpeak.addEventListener('click', function () {
            setAutoSpeak(!state.autoSpeak);
            stopSpeaking();
        });

        el.messages.addEventListener('click', onReplayClick);

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && settingsOpen()) {
                closeSettings();
                return;
            }
            var isSpace = e.code === 'Space' || e.key === ' ';
            if (!isSpace || e.repeat || e.ctrlKey || e.metaKey || e.altKey) { return; }
            if (settingsOpen()) { return; }
            var t = e.target;
            if (U.isTextEntry(t)) { return; }
            if (t && t.closest && t.closest('button, a, [role="button"], [role="dialog"]')) { return; }
            e.preventDefault();
            toggleDirection();
        });

        bindSettings();
    }

    init();
})();
