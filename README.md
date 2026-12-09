# AI Multilingual Speech Translator

Real-time voice and text translation powered by Google Gemini.
Built with PHP 8.3+, cURL, vanilla JavaScript, the browser Web Speech API and SpeechSynthesis. **No database.**

## Features

- 15 languages (centralized in `php/name_config.php`)
- Voice recognition (Chrome / Edge) with live interim text and automatic translation
- Manual text translation (Enter or Send, max 2,000 characters)
- Two translation directions, language swap, Spacebar direction shortcut
- Text-to-speech of translations, Auto Speak / Muted, tap a card to replay
- Primary + fallback Gemini model, configurable
- API & Model Settings modal (localhost by default; disabled on public hosting unless enabled)

## Requirements

- Apache (XAMPP or cPanel)
- PHP 8.3+ with the **cURL** and **JSON** extensions
- A personal Google Gemini API key (https://aistudio.google.com/apikey)
- Google Chrome or Microsoft Edge (for voice recognition)

## XAMPP installation

1. Extract the project to `C:\xampp\htdocs\AI-Multilingual-Speech-Translator\`
2. Start **Apache** in the XAMPP Control Panel.
3. In PHP's `php.ini`, make sure `extension=curl` is enabled (it is by default). Restart Apache if you change it.
4. Copy `ebot_config.ini.txt` and rename the copy to `ebot_config.ini`, then edit it:
   ```ini
   [api]
   API_KEY = 'your-real-gemini-key'
   ```
   Alternatively, skip this step and enter the key later in **Settings** (available on localhost).
5. Open http://localhost/AI-Multilingual-Speech-Translator/
6. Choose two languages, click **Start Listening** (allow microphone access) or type a message.

> Microphone access works on `http://localhost` and on HTTPS sites only.

## cPanel installation

1. Use PHP 8.3+ (MultiPHP Manager) and enable the `curl` extension.
2. Upload the project to `public_html/` (or a subfolder) and serve it over **HTTPS**.
3. Create `ebot_config.ini` from the template and place it **one level above the project folder**, ideally outside `public_html`. The app checks the parent folder of the project first, then the project folder.
   - Example: project in `public_html/translator/` → config in `public_html/ebot_config.ini` still sits inside the web root; the project's `.htaccess` blocks `*.ini` files, but outside `public_html` is safest. If the project is directly in `public_html`, the parent is your home directory, which is not web-accessible.
4. Keep `ALLOW_WEB_SETTINGS = false`. On public hosting the Settings button is hidden and settings requests return 403. Set it to `true` only if you accept the risk of editing the key from the web.

## Configuration (`ebot_config.ini`)

```ini
[api]
API_KEY = 'YOUR-API-KEY'
MODEL = 'gemini-3.8-flash'
FALLBACK_MODEL = 'gemini-3.1-flash-lite'
ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models'
TIMEOUT = 30
ALLOW_WEB_SETTINGS = false
```

Allowed model names: `gemini-3.5-flash-lite`, `gemini-3.8-flash`, `gemini-3.1-flash-lite`. Fallback may also be disabled (`None`). If a model name is not available for your key, change it in Settings or in the INI file.

The fallback model is used only for eligible primary-model failures (quota, timeout, network, model unavailable, API errors), never for a missing or invalid API key.

## Using the app

- **Language A / B**: pick any two different languages; the swap button exchanges them.
- **Direction pills**: choose who is speaking. The active pill is highlighted and sets the speech recognition language.
- **Spacebar**: switches direction when you are not typing or focused on a control.
- **Start Listening / Listening**: toggles the microphone. Switching direction while listening restarts recognition in the new source language.
- **Auto Speak / Muted**: toggles automatic playback of translations and stops current speech.
- **Clear**: removes the conversation (the welcome card and language selection remain).
- **Escape**: closes the Settings modal.

## Security notes

- The API key stays on the server and is never sent to the browser (only a masked version is shown).
- `.htaccess` disables directory listing, blocks `*.ini`, `*.log` and everything inside `php/`.
- The backend accepts POST + AJAX requests only and validates languages, models and text length.
- Do not upload a real key inside a ZIP or commit `ebot_config.ini` to version control.

## Project structure

```
index.php                 Interface
main.php                  JSON backend (translate, get_settings, save_settings, test_connection)
ebot_config.ini.txt       Configuration template (no key)
.htaccess                 Apache protection
css/e-bot.css             Styles
js/config.js              Frontend configuration
js/utils.js               Helpers and message rendering
js/app.js                 Application logic
php/name_config.php       Languages and defaults
php/php_utils_revised.php Config, Gemini communication, fallback
php/.htaccess             Blocks direct access to PHP includes
```

## Troubleshooting

- **"The server is not configured with a Gemini API key"**: create `ebot_config.ini` or save a key in Settings.
- **Microphone blocked**: allow it in the browser address-bar permissions; use localhost or HTTPS.
- **No voice for a language**: install a system voice for that language; the browser default voice is used otherwise and a one-time notice is shown.
- **Settings button missing**: you are not on localhost and `ALLOW_WEB_SETTINGS` is not `true`.
