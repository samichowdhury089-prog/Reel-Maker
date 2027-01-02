# Reel Maker

Turn a long YouTube video into short vertical reels, each with a bold one-word caption. It's free and runs on your own computer.

## [⬇️ Download Reel Maker](https://github.com/samichowdhury089-prog/Reel-Maker/archive/refs/heads/main.zip)

You can ignore the list of files above. Just click the download link and follow the steps for your computer.

![The Reel Maker page](app/guide/reel-maker.png)

> [!IMPORTANT]
> **You need:** a Mac or Windows computer (not a phone), Chrome or Edge, internet, and about 6 GB of free space. For AI mode, 16 GB of memory is recommended.

## Start it on a Mac

1. Open your **Downloads** folder and open the **Reel-Maker-main** folder. If you only see a ZIP file, double-click it first.
2. Double-click **Start on Mac**.
3. The first time, your Mac will block it. Click **Done**, open **System Settings > Privacy & Security**, scroll down and click **Open Anyway**. You only do this once.
4. When it asks to install the free tools, press **Return**. If it asks for your Mac password, type it and press **Return**. Nothing shows while you type; that is normal.

## Start it on Windows

1. In your **Downloads** folder, right-click the ZIP file and choose **Extract All**.
2. Open the new folder and double-click **Start on Windows**.
3. If a blue "Windows protected your PC" box appears, click **More info**, then **Run anyway**.
4. When it asks to install the free tools, press **Enter**. If Windows asks for permission, click **Yes**.

**You only do this once.** It installs Reel Maker and adds a **Reel Maker** icon to your Desktop and Start menu. From then on, just double-click that icon. You can delete the ZIP file and the extracted folder.

**The first start can take from a few minutes to over half an hour.** After that it opens quickly. Reel Maker opens in your browser by itself. Keep the small black or white window open while you work; close it when you are finished.

## Make your reels

1. **Add a video.** Paste a YouTube link and click **Load video**.
2. **Choose settings.** You can skip this step.
3. **Make reels.**
   - **AI** finds the good moments for you. Type how long each reel may be, then click **Generate all reels**. The first time, it downloads the AI (2.5 to 3 GB).
   - **Custom** lets you choose. Type a start and an end, such as `1:30` and `2:15`, then click **Generate reels**.
4. **Check and download.** Change any caption, font, size or zoom you like, then click **Download ZIP**. Your reels are in your Downloads folder.

**Download your reels before you close or refresh the page.** They are not saved anywhere else.

## If something goes wrong

| Problem | What to do |
| --- | --- |
| The page says Reel Maker has stopped | Windows: double-click the **Reel Maker** icon. Mac: double-click **Start on Mac** again |
| A YouTube video will not load | Check the link, and use a public video. If no video loads, delete the `bin` folder and start again. Windows: paste `%LOCALAPPDATA%\ReelMaker\data` into the File Explorer address bar to find it. Mac: it is inside `app` |
| AI mode fails or is very slow | Close other programs, or use Custom mode |
| Bengali subtitles look wrong | The automatic translation is rough, so check it before posting |
| You want the newest version | Download it again. Windows: extract it and double-click **Start on Windows** once; your AI models are kept. Mac: to skip the big AI download, move the `models` folder from the old `app` folder into the new one |
| You want to remove Reel Maker from Windows | Delete the **Reel Maker** icons, then paste `%LOCALAPPDATA%` into the File Explorer address bar and delete the `ReelMaker` folder |

Only use videos you own or have permission to reuse.

---

For developers: see [app/TECHNICAL.md](app/TECHNICAL.md).
