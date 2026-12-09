/* Shared frontend utilities and message rendering */
(function () {
    'use strict';

    var U = {};

    U.escapeHtml = function (str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    };

    U.$ = function (id) { return document.getElementById(id); };

    /** POST to main.php using FormData + Fetch. Always resolves {status, data}. */
    U.post = function (fields) {
        var fd = new FormData();
        Object.keys(fields).forEach(function (k) { fd.append(k, fields[k]); });
        return fetch(window.EBOT_CONFIG.endpoint, {
            method: 'POST',
            body: fd,
            headers: { 'X-Requested-With': 'XMLHttpRequest' },
            credentials: 'same-origin'
        }).then(function (res) {
            return res.json().catch(function () { return { success: false, error: 'Invalid server response.' }; })
                .then(function (data) { return { status: res.status, data: data }; });
        }).catch(function () {
            return { status: 0, data: { success: false, error: 'Network error. Please check your connection.' } };
        });
    };

    var toastTimer = null;
    U.toast = function (message, ms) {
        var el = U.$('toast');
        el.textContent = message;
        el.hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { el.hidden = true; }, ms || 3500);
    };

    var msgContainer = function () { return U.$('messages'); };

    U.scrollToLatest = function () {
        var c = U.$('conversation');
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
        c.dataset.scrolled = '1';
    };

    /** Create a message card. type: user | translation | interim | loading | error */
    U.addMessage = function (type, text, opts) {
        opts = opts || {};
        var wrap = document.createElement('div');
        wrap.className = 'msg msg-' + type;

        var card = document.createElement('div');
        card.className = 'msg-card';

        if (type === 'loading') {
            card.innerHTML = '<span class="dots" aria-label="Translating"><i></i><i></i><i></i></span>';
        } else if (type === 'error') {
            card.innerHTML = '<i class="fa fa-exclamation-circle" aria-hidden="true"></i> ' + U.escapeHtml(text);
        } else {
            var body = document.createElement('div');
            body.className = 'msg-text';
            body.innerHTML = U.escapeHtml(text);
            card.appendChild(body);
            if (opts.lang) {
                var meta = document.createElement('div');
                meta.className = 'msg-meta';
                meta.innerHTML = '<span>' + U.escapeHtml(opts.lang) + '</span>';
                if (type === 'translation') {
                    meta.innerHTML += '<button type="button" class="listen-btn" title="Listen"><i class="fa fa-volume-up" aria-hidden="true"></i> Listen</button>';
                }
                card.appendChild(meta);
            }
        }
        wrap.appendChild(card);
        msgContainer().appendChild(wrap);
        U.scrollToLatest();
        return wrap;
    };

    U.removeNode = function (node) {
        if (node && node.parentNode) { node.parentNode.removeChild(node); }
    };

    U.clearMessages = function () {
        msgContainer().innerHTML = '';
    };

    U.isTextEntry = function (el) {
        if (!el || !el.tagName) { return false; }
        var tag = el.tagName.toUpperCase();
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    window.EBOT_UTILS = U;
})();
