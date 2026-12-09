<?php
define('EBOT_APP', true);
error_reporting(E_ALL);
ini_set('display_errors', '0');

require_once __DIR__ . '/php/php_utils_revised.php';

$ebotConfig = ebot_load_config();
$ebotBoot = [
    'languages'       => ebot_languages(),
    'defaults'        => ebot_default_languages(),
    'maxChars'        => EBOT_MAX_CHARS,
    'speechRate'      => EBOT_SPEECH_RATE,
    'settingsAllowed' => ebot_settings_allowed($ebotConfig),
    'models'          => ebot_allowed_models(),
];
$settingsAllowed = $ebotBoot['settingsAllowed'];
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>AI Multilingual Speech Translator</title>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/4.7.0/css/font-awesome.min.css">
    <link rel="stylesheet" href="css/e-bot.css">
</head>
<body>

<header class="app-header">
    <div class="header-inner">
        <div class="brand">
            <i class="fa fa-language brand-icon" aria-hidden="true"></i>
            <div class="brand-text">
                <h1>AI Multilingual Speech Translator</h1>
                <p>Real-time Voice &amp; Text Translation</p>
            </div>
        </div>
        <div class="header-actions">
            <button type="button" id="btnClear" class="header-btn" title="Clear conversation">
                <i class="fa fa-trash" aria-hidden="true"></i><span class="label">Clear</span>
            </button>
            <button type="button" id="btnAutoSpeak" class="header-btn" title="Toggle auto speak" aria-pressed="true">
                <i class="fa fa-volume-up" aria-hidden="true"></i><span class="label">Auto Speak</span>
            </button>
            <?php if ($settingsAllowed): ?>
            <button type="button" id="btnSettings" class="header-btn" title="API &amp; Model Settings">
                <i class="fa fa-cog" aria-hidden="true"></i><span class="label">Settings</span>
            </button>
            <?php endif; ?>
        </div>
    </div>
</header>

<main class="conversation" id="conversation" aria-live="polite">
    <div class="welcome-card" id="welcomeCard">
        <ul>
            <li>Select Language A and Language B below, then tap Start Listening or type a message.</li>
            <li>Tap a direction pill (or press Spacebar on desktop) to switch who is speaking.</li>
            <li>Tap any translated card to hear it spoken aloud again.</li>
        </ul>
    </div>
    <div id="messages"></div>
</main>

<section class="control-panel" aria-label="Translation controls">
    <div class="panel-inner">
        <!-- Row 1: language selection -->
        <div class="row row-languages">
            <select id="langA" aria-label="Language A"></select>
            <button type="button" id="btnSwap" class="icon-btn" title="Swap languages" aria-label="Swap languages">
                <i class="fa fa-exchange" aria-hidden="true"></i>
            </button>
            <select id="langB" aria-label="Language B"></select>
        </div>

        <!-- Row 2: direction + microphone -->
        <div class="row row-direction">
            <button type="button" id="dirBA" class="dir-btn" data-dir="BA"></button>
            <button type="button" id="btnMic" class="mic-btn">
                <i class="fa fa-microphone" aria-hidden="true"></i>
                <span id="micLabel">Start Listening</span>
            </button>
            <button type="button" id="dirAB" class="dir-btn" data-dir="AB"></button>
        </div>

        <!-- Row 3: text input -->
        <form class="row row-input" id="textForm" autocomplete="off">
            <input type="text" id="textInput" placeholder="Type a message to translate..." maxlength="2000" aria-label="Message to translate">
            <button type="submit" id="btnSend" class="send-btn" title="Send" aria-label="Send">
                <i class="fa fa-paper-plane" aria-hidden="true"></i>
            </button>
        </form>
    </div>
</section>

<div class="toast" id="toast" role="status" aria-live="polite" hidden></div>

<?php if ($settingsAllowed): ?>
<div class="modal-overlay" id="settingsModal" hidden>
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="settingsTitle">
        <div class="modal-header">
            <h2 id="settingsTitle">API &amp; Model Settings</h2>
            <button type="button" id="btnCloseSettings" class="icon-btn plain" aria-label="Close">
                <i class="fa fa-times" aria-hidden="true"></i>
            </button>
        </div>
        <div class="modal-body">
            <div class="field">
                <label for="apiKeyInput">Google Gemini API Key</label>
                <div class="key-wrap">
                    <input type="password" id="apiKeyInput" autocomplete="off" spellcheck="false" placeholder="Leave blank to keep the existing API key">
                    <button type="button" id="btnToggleKey" class="icon-btn plain" aria-label="Show or hide API key">
                        <i class="fa fa-eye" aria-hidden="true"></i>
                    </button>
                </div>
                <small id="keyStatus" class="hint">Loading…</small>
            </div>
            <div class="field">
                <label for="modelSelect">Primary Model</label>
                <select id="modelSelect">
                    <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash-Lite (gemini-3.5-flash-lite)</option>
                    <option value="gemini-3.8-flash">Gemini 3.8 Flash (gemini-3.8-flash)</option>
                    <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash-Lite (gemini-3.1-flash-lite)</option>
                </select>
            </div>
            <div class="field">
                <label for="fallbackSelect">Fallback Model</label>
                <select id="fallbackSelect">
                    <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash-Lite (gemini-3.1-flash-lite)</option>
                    <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash-Lite (gemini-3.5-flash-lite)</option>
                    <option value="gemini-3.8-flash">Gemini 3.8 Flash (gemini-3.8-flash)</option>
                    <option value="none">None (Disabled)</option>
                </select>
            </div>
            <div id="settingsStatus" class="status" hidden></div>
        </div>
        <div class="modal-footer">
            <button type="button" id="btnTestApi" class="btn secondary">Test API Connection</button>
            <button type="button" id="btnSaveSettings" class="btn primary">Save</button>
        </div>
    </div>
</div>
<?php endif; ?>

<script>
    window.EBOT_BOOT = <?= json_encode($ebotBoot, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
</script>
<script src="js/config.js"></script>
<script src="js/utils.js"></script>
<script src="js/app.js"></script>
</body>
</html>
