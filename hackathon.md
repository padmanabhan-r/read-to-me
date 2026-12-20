# Hackathon log

- **Project:** Read To Me
- **Event:** Build Break
- **What it does:** A child reads a story aloud and each word lights up as they say it, on their screen and on the screen of a grandparent far away, who can cheer and help with a tricky word.
- **Live app:** https://charming-swordfish-258.convex.site (a reading replayed on both screens, no sign-in: /demo)
- **Repo:** https://github.com/padmanabhan-r/read-to-me
- **Frontend:** Convex static hosting
- **Convex deployment:** https://charming-swordfish-258.convex.cloud
- **Components:** presence, rate-limiter, static-hosting
- **Partner stack:** convex, workos, assemblyai, firecrawl, sentry
- **Convex features:** schema, queries, mutations, actions, components, crons, typed environment variables
- **Auth:** WorkOS AuthKit, through Convex's WorkOS integration (grown-ups only; grandparents join by link)
- **AI models:** assemblyai-stt-3-7-realtime
- **Started:** 2026-12-19T07:39:19Z
- **Last updated:** 2026-12-20T09:54:00Z

## Partner evidence

- **Convex:** reading rooms joined by link, presence for both people, the reader's live place in the story, cheers and
  help words, rate limits, and an hourly clean-up of old rooms. Components registered in `convex/convex.config.ts:19-21`
  (presence, rate-limiter, static-hosting); presence used in `src/Room.tsx:39`; crons in `convex/crons.ts:5-6`; tables
  in `convex/schema.ts`; rooms in `convex/rooms.ts`. The site itself is served from the deployment by the static
  hosting component.
- **AssemblyAI:** live speech to text for the reader's voice, called directly with no SDK. A Convex action mints a
  short-lived token from `https://token.assemblyai.com/v1/token` (`convex/voice.ts:29`); the browser streams 16 kHz
  audio to `wss://streaming.assemblyai.com/v3/ws` with the `assemblyai-stt-3-7-realtime` model
  (`src/lib/useListening.ts:12`, `:92`, `:96`, with `public/pcm16-worklet.js`) and lights up each word it hears.
- **WorkOS:** grown-ups sign in with AuthKit before making a reading room, and their rooms are kept for them. AuthKit in
  `convex.json:6` and `src/main.tsx`; WorkOS tokens accepted in `convex/auth.config.ts:11-18`; Convex checks the
  grown-up on every call that makes or manages a room (`convex/rooms.ts:65`, `src/lib/grownUp.tsx`).
- **Sentry:** errors from families' devices (the microphone, speech, the live voice, reading) are reported with the
  room code taken out and no personal details. Set up in `src/lib/sentry.ts:9`, reported at `src/lib/sentry.ts:27`,
  called from `src/lib/useListening.ts`, `src/lib/useVoice.ts` and `src/lib/memberKey.ts`.
- **Firecrawl:** brings in a story from a web page a grown-up chooses. A Convex action scrapes the page to markdown
  with the Firecrawl SDK (`convex/importStory.ts:3`, `:42`, `:46`), and the story's own lines become short pages to
  read aloud (`convex/storyText.ts`, tested in `convex/storyText.test.ts`).
- **Checks:** type check, lint, unit tests and a build run on every push (`.github/workflows/ci.yml`).

## Log

### 2026-12-19 - 896fb5e
Started the app on Convex with React and Vite (`package.json`, `convex/schema.ts`, `src/main.tsx`).

### 2026-12-19 - e912839
Reading together. Pick one of three public-domain stories, say who is reading, and send the link to a grandparent.
After a grown-up agrees, the reader's voice streams to AssemblyAI and each word lights up as it is said; the page
turns by itself. The grandparent sees the same page light up live, and can cheer or tap a word to show it big on the
reader's screen. Words are matched forgivingly, so skipped, repeated and run-together words still follow along.
Checked on the dev deployment with two browsers and recorded speech: all 36 words of page 1 lit up on the
grandparent's phone-size screen, the page turned, and a help word and a cheer reached the reader within a second
(`convex/rooms.ts`, `convex/voice.ts`, `convex/presence.ts`, `src/Reader.tsx`, `src/Listener.tsx`,
`src/lib/follow.ts`, `src/lib/useListening.ts`).

### 2026-12-19 - 11f982c
Bring in a story from a web page. A grown-up pastes a link, Firecrawl reads the page, and its paragraphs become
short pages to read aloud. Links to Project Gutenberg (which asks not to be read by apps), private addresses and
non-web links are refused with a plain message, and imports are rate limited per visitor and across the app. Waiting
on the Firecrawl key before it runs end to end (`convex/importStory.ts`, `convex/stories_store.ts`, `src/Home.tsx`).

### 2026-12-19 - b38939f
Stories brought in from a web page now hold only the story. Site headers, links to other works, catalogue lines,
footnote marks and hidden characters are left out, verse lines that run on are kept, and the title is the story's
own name. Checked in the browser with The Story of the Three Little Pigs from Wikisource: it arrived as a new card,
already chosen, with 23 pages from "Once upon a time when pigs spoke rhyme" to the wolf in the pot, and a Project
Gutenberg link was turned away with a plain message. 19 tests pass (`convex/storyText.ts`,
`convex/storyText.test.ts`, `convex/importStory.ts`).

### 2026-12-19 - eae2e1b
Read To Me is live at https://charming-swordfish-258.convex.site, served by Convex itself through the static hosting
component, with the backend on the production deployment. Checked on the live site with two browsers: a reader's
recorded voice lit all 36 words of page 1 on the grandparent's phone-size screen and turned the page, a help word and
a cheer reached the reader, and a story brought in from a Wikisource link opened as a room
(`convex/convex.config.ts`, `package.json`).

### 2026-12-19 - 75e0191
Family reading rooms. Each room keeps a bookshelf: the stories it has read and the ones it brought in. The two
people can turn on talking and hear each other while the child reads, with the voice going straight between their
browsers and Convex passing the connection details. When a story ends, both screens show a progress card: words read
aloud, minutes, words a minute and words to practise, and the room's history adds the reading. Checked with two
browsers and a recorded reader: voice connected both ways, all six pages turned, and the card and history appeared
on both screens (`convex/signals.ts`, `convex/rooms.ts`, `src/lib/useVoice.ts`, `src/ProgressCard.tsx`,
`src/Shelf.tsx`, `src/lib/progress.ts`).

### 2026-12-19 - 8299d0d
Errors from families' devices are reported to Sentry: the microphone, speech, the live voice and reading each say
where they came from. Room codes are removed from the page address and no personal details are sent. A test error
from the live site reached Sentry (`src/lib/sentry.ts`, `src/main.tsx`).

### 2026-12-19 - 1e52d1d
Grown-ups sign in with WorkOS to make a reading room, and their rooms are listed for them next time. Grandparents
still need no account: they open the link and say what the child calls them. Only the grown-up who made a room can
read in it from a new device (`convex.json`, `convex/auth.config.ts`, `convex/rooms.ts`, `src/lib/grownUp.tsx`,
`src/Room.tsx`).

### 2026-12-19 - a8116d3
A new look. The home page is an open picture book: on the left page a child reads to a tablet at bedtime, on the
right Grandma follows the same page on her phone in the morning, and the line of the story lights up word by word on
both pages, as the app does. It holds still for anyone who prefers less motion. On a phone the pages stack. Every
other screen now prints in the same two inks, blue and pink, on paper, with a story font made for early readers
(`src/Home.tsx`, `src/index.css`, `src/Wordmark.tsx`, `src/assets/book/`).

### 2026-12-19 - c70ec61
Rooms made before sign-in keep working on the live site, without an owner. The new version is live, and a full
reading with two browsers passed on it: the story read to the end, a help word reached the reader, and the progress
card and history appeared on both screens (`convex/schema.ts`, `convex/rooms.ts`).

### 2026-12-19 - 180684e
The story line on the home page holds still while each word lights up. Every word keeps room for its plain and its
lit form, so a lit word grows without pushing the others or jumping to another line. Measured: no word moved at
360, 390 and 1440 pixels wide (`src/Home.tsx`, `src/index.css`).

### 2026-12-19 - 9ea9275
The progress card's numbers fit their boxes on a phone (`src/ProgressCard.tsx`).

### 2026-12-19 - 2eeb68a
The heart in the wordmark sits at the centre of its "o", in the app and the banner (`src/index.css`,
`assets/src/banner.html`).

### 2026-12-19 - b3f9f9e, fb0924f
Every built-in story has its own drawing, in the same blue ink as the rest of the book: on its shelf card, beside the
first page, and on the card at the end. On a laptop the drawing sits beside the words, so the story still starts at
the top of the screen; on a phone it sits above them. The name never wraps, even at the largest text size
(`src/lib/pictures.tsx`, `src/Shelf.tsx`, `src/Reader.tsx`, `src/Listener.tsx`, `src/ProgressCard.tsx`,
`src/assets/stories/`).

### 2026-12-19 - 3041db5
Stories brought in from a link share one drawing too: an open storybook with a path winding up out of its pages. A
new story no longer arrives as a blank card on the shelf (`src/lib/pictures.tsx`).

### 2026-12-19 - 37f1597
Read To Me installs on a phone's home screen and opens without a browser bar, with its own icon: the blue book and
pink heart. Opened from the home screen, it goes straight back to the last reading room that phone was in, so
Grandma lands in Sam's room (`public/manifest.webmanifest`, `public/icons/`, `index.html`, `src/App.tsx`).

### 2026-12-19 - af3cda1
A signed-in grown-up sees who they are in the top corner: their photo or initial, and their first name. Tapping it
shows the email they signed in with and Sign out (`src/Account.tsx`, `src/lib/grownUp.tsx`).

### 2026-12-19 - fa9a974
A tap on a story word never opens the phone browser's own search sheet: story words can't be selected
(`src/StoryPage.tsx`, `src/index.css`).

### 2026-12-19 - e19e9e4
Each person knows their part. The home page asks for the child's name and says they read aloud on that screen, then
the grown-up sends Grandma a link. In the room, until someone joins, a line says the child reads aloud there and
that Grandma, from the invite link, follows every word and can tap one to help (`src/Home.tsx`, `src/Room.tsx`).

### 2026-12-20 - 2401677
The page follows the reading. On Grandma's phone a long page runs past the bottom of the screen, so when the word
being read is about to drop out of sight the page scrolls gently to bring it back up; a new page opens at its first
line. Nothing moves while the word is in view, so a page that fits the screen stays still (`src/StoryPage.tsx`).

### 2026-12-20 - 839229a
A reading you can watch without signing in. /demo plays The Lion and the Mouse on both screens side by side, the
child's laptop and Grandma's phone, at a child's reading pace: the words light up on both at once, the reader stalls on
"swallow", Grandma taps it and it pops up big, a cheer arrives, and the story ends on what was read and the word to
practise. It uses the same story page as a real room and calls no server; the home page links to it
(`src/Demo.tsx`, `src/App.tsx`, `src/Home.tsx`, `src/StoryPage.tsx`).

### 2026-12-20 - 8393d3d
Checks on every push: type check, lint, the unit tests and a build run on GitHub (`.github/workflows/ci.yml`). A link
to the app shared in a chat now shows a preview card with both screens (`index.html`, `public/og.jpg`). The partner
evidence above now points to the exact lines.

### 2026-12-20 - fb7f510
See each other, and talk without getting in the way. Either side can turn a camera on or off during a call, and the
other person's face sits in a corner while the story stays the main thing on screen; the video lane is set up with the
call, so switching the camera needs no new connection, and like the voice it goes straight between the browsers
(`src/lib/useVoice.ts`, `src/Call.tsx`). The listener holds a big button, or the space bar, to talk: their
microphone opens only while it is held, so their voice can't light up the child's words, and the reader's screen shows
"Grandma is talking…". Each screen now says whose it is ("Sam's screen: reading", "Grandma's screen: listening to
Sam"), the reader's screen walks the grown-up through inviting, talking and picking a story, then says "Grown-up: tap
Start reading" and, once it's listening, "Your turn, Sam!"; the listener's screen says what they're watching and how to
help; the invitation reads "Sam wants to read to you" (`src/Guide.tsx`, `src/Reader.tsx`, `src/Room.tsx`,
`src/Home.tsx`). The grown-up's panel now covers the camera too (`src/Consent.tsx`).
