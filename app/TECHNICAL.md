# Technical notes

Run it from a terminal: install Node.js 22+, ffmpeg, llama.cpp and whisper.cpp, then run `npm start` in this folder and open http://localhost:3000.

| File | Purpose |
| --- | --- |
| `MarketNova AI Reel Studio.html` | The whole page: editing, rendering and ZIP, all in the browser |
| `server.js` | Local server; fetches YouTube videos with yt-dlp |
| `ai.js` | Runs the AI models on this computer |
| `windows-setup.ps1` | Installs the app and missing tools on Windows; called by `Start on Windows.bat` |
| `bin/`, `models/` | Created on first use, not in Git |

| AI job | Tool | Model | Download |
| --- | --- | --- | --- |
| Choosing moments, captions, subtitle translation | llama.cpp (MIT) | Qwen3 4B (Apache 2.0) | 2.5 GB |
| Speech to text, only when YouTube has no subtitles | whisper.cpp (MIT) | Whisper large-v3-turbo (MIT) | 0.6 GB |

- Tested on a Mac with 16 GB of memory. The language model uses about 3 GB while it works.
- Windows: the app is copied to `%LOCALAPPDATA%\ReelMaker\app`; `bin/` and `models/` go to `%LOCALAPPDATA%\ReelMaker\data` (passed to the server as `REEL_MAKER_DATA`). On a Mac both stay in this folder.
- Raise `version` in `package.json` for every release: a ZIP with a lower version does not replace the installed app.
- Run it locally: YouTube usually blocks downloads from cloud hosts.
- Push with Git instead of uploading through the GitHub website, which drops the permission `Start on Mac.command` needs.
- `.gitattributes` decides what is left out of the ZIP download.
- `How to use.html` repeats the README for people who only have the ZIP. Change both together.
