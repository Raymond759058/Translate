/* Frontend configuration. Language data is injected by index.php from php/name_config.php */
(function () {
    'use strict';

    var boot = window.EBOT_BOOT || {};

    window.EBOT_CONFIG = {
        languages: boot.languages || {},
        defaultA: (boot.defaults && boot.defaults.A) || 'zh-CN',
        defaultB: (boot.defaults && boot.defaults.B) || 'en-US',
        maxChars: boot.maxChars || 2000,
        speechRate: boot.speechRate || 1,
        settingsAllowed: !!boot.settingsAllowed,
        endpoint: 'main.php'
    };
})();
