<?php
/**
 * Centralized language configuration and defaults.
 * Exactly 15 languages. Do not add or remove entries.
 */

if (!defined('EBOT_APP')) {
    http_response_code(403);
    exit('Forbidden');
}

function ebot_languages(): array
{
    // code => [name, label, recognition code, synthesis code, prompt name]
    return [
        'en-US' => ['name' => 'English (United States)', 'label' => 'English (US)', 'recognition' => 'en-US', 'synthesis' => 'en-US', 'prompt' => 'English (United States)'],
        'en-GB' => ['name' => 'English (United Kingdom)', 'label' => 'English (UK)', 'recognition' => 'en-GB', 'synthesis' => 'en-GB', 'prompt' => 'English (United Kingdom)'],
        'zh-CN' => ['name' => 'Chinese Simplified', 'label' => '中文 (简体)', 'recognition' => 'zh-CN', 'synthesis' => 'zh-CN', 'prompt' => 'Simplified Chinese'],
        'zh-TW' => ['name' => 'Chinese Traditional', 'label' => '中文 (繁體)', 'recognition' => 'zh-TW', 'synthesis' => 'zh-TW', 'prompt' => 'Traditional Chinese'],
        'ms-MY' => ['name' => 'Malay', 'label' => 'Bahasa Melayu', 'recognition' => 'ms-MY', 'synthesis' => 'ms-MY', 'prompt' => 'Malay'],
        'ja-JP' => ['name' => 'Japanese', 'label' => '日本語', 'recognition' => 'ja-JP', 'synthesis' => 'ja-JP', 'prompt' => 'Japanese'],
        'ko-KR' => ['name' => 'Korean', 'label' => '한국어', 'recognition' => 'ko-KR', 'synthesis' => 'ko-KR', 'prompt' => 'Korean'],
        'th-TH' => ['name' => 'Thai', 'label' => 'ไทย', 'recognition' => 'th-TH', 'synthesis' => 'th-TH', 'prompt' => 'Thai'],
        'id-ID' => ['name' => 'Indonesian', 'label' => 'Bahasa Indonesia', 'recognition' => 'id-ID', 'synthesis' => 'id-ID', 'prompt' => 'Indonesian'],
        'fr-FR' => ['name' => 'French', 'label' => 'Français', 'recognition' => 'fr-FR', 'synthesis' => 'fr-FR', 'prompt' => 'French'],
        'es-ES' => ['name' => 'Spanish', 'label' => 'Español', 'recognition' => 'es-ES', 'synthesis' => 'es-ES', 'prompt' => 'Spanish'],
        'de-DE' => ['name' => 'German', 'label' => 'Deutsch', 'recognition' => 'de-DE', 'synthesis' => 'de-DE', 'prompt' => 'German'],
        'ar-SA' => ['name' => 'Arabic', 'label' => 'العربية', 'recognition' => 'ar-SA', 'synthesis' => 'ar-SA', 'prompt' => 'Arabic'],
        'vi-VN' => ['name' => 'Vietnamese', 'label' => 'Tiếng Việt', 'recognition' => 'vi-VN', 'synthesis' => 'vi-VN', 'prompt' => 'Vietnamese'],
        'pt-PT' => ['name' => 'Portuguese', 'label' => 'Português', 'recognition' => 'pt-PT', 'synthesis' => 'pt-PT', 'prompt' => 'Portuguese'],
    ];
}

function ebot_default_languages(): array
{
    return ['A' => 'zh-CN', 'B' => 'en-US'];
}

function ebot_is_supported_language(string $code): bool
{
    return array_key_exists($code, ebot_languages());
}

function ebot_allowed_models(): array
{
    return [
        'gemini-3.5-flash-lite' => 'Gemini 3.5 Flash-Lite',
        'gemini-3.8-flash'      => 'Gemini 3.8 Flash',
        'gemini-3.1-flash-lite' => 'Gemini 3.1 Flash-Lite',
    ];
}

const EBOT_MAX_CHARS = 2000;
const EBOT_SPEECH_RATE = 1;
