# Set up and run Read To Me

This guide takes you from `git clone` to Read To Me running on your own computer, with its own Convex backend.
It takes about fifteen minutes, most of it making two free accounts.

## What you need

| Thing | Why | Get it |
|---|---|---|
| Node.js 20 or newer, with npm | Runs the app and the Convex tools | https://nodejs.org (check with `node -v`) |
| Git | To clone the repository | https://git-scm.com |
| Chrome, Edge, Firefox or Safari | To use the app; the microphone needs a modern browser | |
| A Convex account (free) | The backend: rooms, live reading, sign-in checks | https://dashboard.convex.dev, sign up with GitHub or Google |
| An AssemblyAI account (free) | Live speech to text, the heart of the app | https://www.assemblyai.com/dashboard/signup |
| A Firecrawl account (free, optional) | Only for bringing a story in from a web page | https://www.firecrawl.dev/app/sign-up |

You do not need a WorkOS account: Convex sets one up for you in step 3.

## 1. Clone and install

macOS and Linux:

```bash
git clone https://github.com/padmanabhan-r/read-to-me.git
cd read-to-me
npm install
```

Windows (PowerShell) is the same three commands.

You should see npm finish with `added … packages` and no errors.

## 2. Check the code builds

```bash
npm test
```

You should see `Tests  19 passed (19)`. This needs no accounts.

## 3. Make your Convex backend

```bash
npx convex dev --once
```

The first time, this asks you to sign in to Convex in your browser, then sets up a new project: pick your team if you
have more than one, choose a name such as `read-to-me`, and choose **cloud deployment**. It then:

- creates a dev deployment and writes `CONVEX_DEPLOYMENT` and `VITE_CONVEX_URL` to `.env.local`;
- sees the `authKit` section in `convex.json` and sets up a WorkOS environment for grown-up sign-in, with
  `WORKOS_CLIENT_ID` in the deployment's environment;
- pushes the backend.

The push stops with an error about `ASSEMBLYAI_API_KEY` being missing. That's expected: the key comes next.

## 4. Add your keys

In the AssemblyAI dashboard, open **API Keys** and copy your key. In the Firecrawl dashboard, open **API Keys** and
copy yours (optional).

```bash
npx convex env set ASSEMBLYAI_API_KEY <your AssemblyAI key>
npx convex env set FIRECRAWL_API_KEY <your Firecrawl key>     # optional
```

Keys live only in your Convex deployment. They never go into the browser.

## 5. Tell the browser about sign-in

`npx convex dev` usually writes `VITE_WORKOS_CLIENT_ID` to `.env.local` for you. Check:

```bash
grep VITE_WORKOS_CLIENT_ID .env.local
```

If nothing prints, add it from the deployment (macOS and Linux):

```bash
echo "VITE_WORKOS_CLIENT_ID=$(npx convex env get WORKOS_CLIENT_ID)" >> .env.local
```

Windows (PowerShell):

```powershell
"VITE_WORKOS_CLIENT_ID=$(npx convex env get WORKOS_CLIENT_ID)" | Add-Content .env.local
```

The client ID is public; it is safe in the browser.

## 6. Run it

```bash
npm run dev
```

This keeps the Convex backend in sync with your code and opens the app at http://localhost:5173. You should see an
open picture book: "Grandma can hear Sam read tonight."

## 7. Try it

To see it before signing in, open http://localhost:5173/demo: a reading plays on both screens side by side, with
no microphone.

1. Type a reader's name and press **Make a reading room**. Sign in as a grown-up when asked; you come straight back
   and the room opens.
2. Press **Invite**: it opens your device's share sheet, or copies the link. Open the link in a private window or a
   second browser on the same computer.
3. In the second window, say what the reader calls you, and press **Come in**. Each window now shows the other
   person is there.
4. In the first window, pick **The Lion and the Mouse**, read the grown-up panel, and press **I'm a grown-up. Start
   listening**. Allow the microphone and read the page aloud. The words light up in both windows.
5. In the second window, tap a word: it shows up big on the reader's screen. Press a cheer.
6. Press **Talk with …** in both windows. In the listener's window, hold **Hold to talk** (or the space bar) to speak;
   the reader hears the listener only while it is held. Press **Camera on** in either window to see each other. Use
   headphones, or the two windows will echo.
7. Read to the end of the story to see the progress card on both screens.

## Put it online (optional)

```bash
npx convex deploy
npx @convex-dev/static-hosting upload --build --prod
```

Then set the keys on production with `npx convex env set --prod …`, and add your production address to the `prod`
section of `convex.json` (`redirectUris`, `appHomepageUrl` and `corsOrigins`) so sign-in returns to it. The site is
served from your deployment's `.convex.site` address.

## README images

The banner is rendered from `assets/src/banner.html` (needs `npm install` for its fonts):

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars \
  --force-device-scale-factor=1 --window-size=2000,800 --virtual-time-budget=6000 --allow-file-access-from-files \
  --screenshot="$PWD/assets/src/banner.png" "file://$PWD/assets/src/banner.html"
```

## Troubleshooting

| What you see | What to do |
|---|---|
| `Missing Client ID` in the browser console, or the sign-in button does nothing | Step 5: `VITE_WORKOS_CLIENT_ID` is missing from `.env.local`. Add it and restart `npm run dev` |
| `npx convex dev` says `ASSEMBLYAI_API_KEY` is missing | Step 4: set the key with `npx convex env set` |
| Sign-in returns to a page that says the redirect is not allowed | The app is on a port other than 5173 or 5181. Use the address `npm run dev` prints, or add your port to the `dev` section of `convex.json` and run `npx convex dev --once` |
| Words don't light up | Check the browser allowed the microphone (the icon in the address bar), and that the grown-up panel was accepted |
| "Bringing in stories from links isn't switched on yet" | `FIRECRAWL_API_KEY` isn't set. It's optional; the three built-in stories still work |
| A Project Gutenberg link is refused | On purpose: that site asks apps not to read it. Try the same story on Wikisource |
| Talking never connects | Both browsers must allow the microphone. On some strict networks voice can't connect; reading together still works |
| `npm install` fails on an old Node | Install Node.js 20 or newer and try again |
