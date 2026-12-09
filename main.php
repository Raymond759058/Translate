<?php
/**
 * Backend endpoint. POST + JSON.
 * Actions: translate (default), get_settings, save_settings, test_connection
 */

define('EBOT_APP', true);
error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('log_errors', '0');

require_once __DIR__ . '/php/php_utils_revised.php';

set_exception_handler(function () {
    ebot_json_response(500, ['success' => false, 'error' => 'Unexpected server error.']);
});

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    ebot_json_response(405, ['success' => false, 'error' => 'Method not allowed.']);
}

// AJAX request validation (custom header sent by fetch) + same-origin check.
if (strtolower($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'xmlhttprequest') {
    ebot_json_response(403, ['success' => false, 'error' => 'Invalid request.']);
}
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    $originHost = parse_url($origin, PHP_URL_HOST);
    $originPort = parse_url($origin, PHP_URL_PORT);
    $hostHeader = $_SERVER['HTTP_HOST'] ?? '';
    $expected = $originHost . ($originPort ? ':' . $originPort : '');
    if (!$originHost || strcasecmp($expected, $hostHeader) !== 0) {
        ebot_json_response(403, ['success' => false, 'error' => 'Invalid request origin.']);
    }
}

$action = (string) ($_POST['action'] ?? 'translate');
$config = ebot_load_config();

/* ---------------------------- translate ---------------------------- */
if ($action === 'translate') {
    $text = trim((string) ($_POST['text'] ?? ''));
    $source = (string) ($_POST['source_lang'] ?? '');
    $target = (string) ($_POST['target_lang'] ?? '');

    if ($text === '') {
        ebot_json_response(400, ['success' => false, 'error' => 'Please enter some text to translate.']);
    }
    if (mb_strlen($text, 'UTF-8') > EBOT_MAX_CHARS) {
        ebot_json_response(413, ['success' => false, 'error' => 'Text exceeds the ' . EBOT_MAX_CHARS . ' character limit.']);
    }
    if (!ebot_is_supported_language($source) || !ebot_is_supported_language($target)) {
        ebot_json_response(400, ['success' => false, 'error' => 'Unsupported language selection.']);
    }
    if ($source === $target) {
        ebot_json_response(400, ['success' => false, 'error' => 'Source and target languages must be different.']);
    }
    if (!ebot_api_key_configured($config)) {
        ebot_json_response(500, ['success' => false, 'error' => 'The server is not configured with a Gemini API key.']);
    }

    $prompt = ebot_build_translation_prompt($source, $target, $text);
    $result = ebot_generate($config, $prompt);

    if (!$result['ok']) {
        ebot_json_response(ebot_http_status_for($result), ['success' => false, 'error' => $result['message']]);
    }

    $langs = ebot_languages();
    ebot_json_response(200, [
        'success'              => true,
        'translated_text'      => $result['text'],
        'translation_language' => $target,
        'speech_lang_code'     => $langs[$target]['synthesis'],
        'speech_rate'          => EBOT_SPEECH_RATE,
        'model_used'           => $result['model_used'],
        'fallback_used'        => $result['fallback_used'],
    ]);
}

/* ------------------------ settings actions ------------------------- */
if (in_array($action, ['get_settings', 'save_settings', 'test_connection'], true)) {
    if (!ebot_settings_allowed($config)) {
        ebot_json_response(403, ['success' => false, 'error' => 'Web settings are disabled on this server.']);
    }

    if ($action === 'get_settings') {
        ebot_json_response(200, [
            'success'         => true,
            'key_configured'  => ebot_api_key_configured($config),
            'masked_key'      => ebot_mask_api_key((string) $config['API_KEY']),
            'model'           => $config['MODEL'],
            'fallback_model'  => $config['FALLBACK_MODEL'] === '' ? 'none' : $config['FALLBACK_MODEL'],
        ]);
    }

    // Validate and sanitize model inputs (shared by save + test).
    $newKeyRaw = trim((string) ($_POST['api_key'] ?? ''));
    $model = trim((string) ($_POST['model'] ?? $config['MODEL']));
    $fallback = trim((string) ($_POST['fallback_model'] ?? $config['FALLBACK_MODEL']));
    if ($fallback === '' || strtolower($fallback) === 'none') {
        $fallback = 'none';
    }

    if (!ebot_valid_model($model) || ($fallback !== 'none' && !ebot_valid_model($fallback))) {
        ebot_json_response(400, ['success' => false, 'error' => 'Invalid model selection.']);
    }

    $newKey = '';
    if ($newKeyRaw !== '') {
        $newKey = ebot_sanitize_api_key($newKeyRaw);
        if ($newKey === '') {
            ebot_json_response(400, ['success' => false, 'error' => 'The API key format is invalid.']);
        }
    }

    if ($action === 'test_connection') {
        $testConfig = $config;
        $testConfig['MODEL'] = $model;
        $testConfig['FALLBACK_MODEL'] = $fallback === 'none' ? '' : $fallback;
        $effectiveKey = $newKey !== '' ? $newKey : (string) $config['API_KEY'];
        if ($effectiveKey === '' || $effectiveKey === 'YOUR-API-KEY') {
            ebot_json_response(400, ['success' => false, 'error' => 'No API key is configured. Enter a key first.']);
        }
        $start = microtime(true);
        $result = ebot_generate($testConfig, 'Reply with the single word: OK', $effectiveKey);
        $latency = (int) round((microtime(true) - $start) * 1000);

        if (!$result['ok']) {
            ebot_json_response(200, [
                'success'       => false,
                'error'         => $result['message'],
                'model_used'    => $result['model_used'],
                'fallback_used' => $result['fallback_used'],
                'latency_ms'    => $latency,
            ]);
        }
        ebot_json_response(200, [
            'success'       => true,
            'model_used'    => $result['model_used'],
            'fallback_used' => $result['fallback_used'],
            'latency_ms'    => $latency,
        ]);
    }

    // save_settings
    if ($newKey !== '') {
        $config['API_KEY'] = $newKey;
    }
    $config['MODEL'] = $model;
    $config['FALLBACK_MODEL'] = $fallback === 'none' ? '' : $fallback;

    if (!ebot_save_config($config)) {
        ebot_json_response(500, ['success' => false, 'error' => 'Could not write the configuration file. Check file permissions.']);
    }
    ebot_json_response(200, [
        'success'        => true,
        'message'        => 'Settings saved.',
        'key_configured' => ebot_api_key_configured($config),
        'masked_key'     => ebot_mask_api_key((string) $config['API_KEY']),
        'model'          => $config['MODEL'],
        'fallback_model' => $config['FALLBACK_MODEL'] === '' ? 'none' : $config['FALLBACK_MODEL'],
    ]);
}

ebot_json_response(400, ['success' => false, 'error' => 'Unknown action.']);
