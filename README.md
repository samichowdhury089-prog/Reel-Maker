# Reel Maker

Paste a YouTube link, get vertical (9:16) reels with a bold one-word caption, ready to download as one ZIP.

> [!WARNING]
> **Check these requirements before you start**
>
> - **Computer:** a Mac or a 64-bit Windows PC. It does not run on phones or tablets.
> - **Memory:** 16 GB recommended for AI mode. Less may be slow or fail; Custom mode needs far less.
> - **Free disk space:** about 6 GB (3 GB of AI models, plus the tools and room for videos).
> - **Browser:** Chrome or Edge.
> - **Internet:** needed for the first setup and for YouTube links.
> - **Installs software:** the start file asks first, then installs Node.js, ffmpeg, llama.cpp and whisper.cpp (all free). On a Mac without Homebrew it installs that too, which needs your Mac password.
> - **First run is slow:** the downloads can take from several minutes to over half an hour.

## Run it

1. On GitHub choose **Code > Download ZIP**, then unzip it.
2. Double-click the start file:
   - **Mac**: `Start Reel Maker.command`
   - **Windows**: `Start Reel Maker.bat`
3. Say yes to the installs the first time. Your browser then opens Reel Maker.

Keep the window open while you use it; close it to stop.

**Security warning the first time?** Mac: open System Settings > Privacy & Security and choose *Open Anyway*. Windows: choose *More info > Run anyway*.

Prefer the terminal? Install Node.js 22+, ffmpeg, llama.cpp and whisper.cpp yourself, run `npm start` and open http://localhost:3000.

## Two modes

- **Custom**: choose a start and end, add as many reels as you like, then generate.
- **AI**: finds every usable moment in the video and makes a reel from each. Type the length you want, from 10 to 300 seconds; the default is 45. The AI runs on your own computer: no account, no API key, no cost.

When the reels are done, check them and change the caption, font, size, zoom or position on each reel's card. Then press **Download ZIP** above the reels.

Each reel's caption is unique. For the font, choose one from the list, type the name of any font on your computer or on Google Fonts, or use a font file.

## The free AI

| Job | Tool | Model | Download |
| --- | --- | --- | --- |
| Choosing moments, captions, subtitle translation | llama.cpp (MIT) | Qwen3 4B (Apache 2.0) | 2.5 GB |
| Speech to text, only when YouTube has no subtitles | whisper.cpp (MIT) | Whisper large-v3-turbo (MIT) | 0.6 GB |

The models are downloaded into `models/` on first use. Tested on a Mac with 16 GB of memory; the AI model uses about 3 GB while it works.

Bengali subtitle translation is slow (about a minute per reel) and often inaccurate, so check it before posting.

## Good to know

- Only use videos you own or have permission to reuse.
- Run this on your own computer. YouTube usually blocks downloads from cloud hosts, and the page needs `server.js` for YouTube links.
- If YouTube downloads stop working, delete the `bin` folder and start again to get the newest yt-dlp.
