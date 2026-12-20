# Product Marketing Context

**Document version:** v2
**Last updated:** 2026-12-20

> Auto-drafted from the repo (README, server.ts, data/stickers.ts, docs/). Anything marked **TBD** is unknown and must come from the owner. Nothing here is invented: no metrics, testimonials or competitor claims were made up.

## Product Overview
**One-liner:** MeadowBee turns Claude, ChatGPT, Cursor, VS Code or Gemini CLI into a warm, no-spoiler spelling bee coach for kids.
**What it does:** A free MCP server for the MeadowBee storybook spelling app (meadowbee.amplify.app). With zero login it gives a daily Word of the Day, no-spoiler spelling quizzes in three tiers (One Bee, Two Bee, Three Bee), a letter-by-letter grader with Memory Tricks, printable study and quiz sheets, and a free 12-sticker pack. Parents who link their MeadowBee family can also see progress, drill missed "Red" words with spaced repetition, push school word lists into the app, manage Family Wishes and award bonus points.
**Product category:** Kids' spelling practice / spelling bee prep, delivered as an AI assistant connector (MCP server).
**Product type:** Free open-source MCP server (MIT) that extends the MeadowBee web app. Published by Beuk Studio.
**Business model:** Free and non-commercial (README and submission pack). Monetization: none stated.

## Target Audience
**Target users:** Parents of elementary and middle school spellers who already use an AI assistant. Secondary: teachers, homeschoolers, tutors. Developer audience for the open-source repo.
**Decision-makers:** The parent (B2C). Schools and libraries are on the roadmap (owner, 2026-12-20): teachers, librarians and PTA organizers as a second audience.
**Primary use case:** Run a spelling practice round with a kid through an AI chat without the AI accidentally spelling the answer.
**Jobs to be done:**
- "Quiz my kid on this week's school list tonight, without me prepping."
- "Help my kid with the words they keep getting wrong."
- "Make spelling practice feel like a game, not homework."
**Use cases:**
- Nightly 5-word bee round (prompt: run_spelling_bee_round)
- Photo/notes of a school list → study sheet + masked quiz sheet (prompt: create_school_list_from_notes)
- Weekly parent progress report (prompt: weekly_parent_report, family sync)
- Red Word Drill on missed words
- Printable fridge sheets and sticker rewards

## Personas
B2C, single buyer. Skipped.

## Problems & Pain Points
**Core problem:** Plain AI chatbots leak the answer. Ask one to quiz a kid and it often writes the word in the sentence or definition.
**Why alternatives fall short:**
- Generic chatbots: spoil words, invent word origins, no memory of what the kid missed.
- Paper lists: a parent has to read every word, track misses by hand.
- TBD: how specific spelling apps fall short, from real parent feedback.
**What it costs them:** Parent time every weeknight. TBD verbatim.
**Emotional tension:** TBD from parents. (Likely: the nightly homework fight. Unverified, needs real quotes.)

## Competitive Landscape
**Direct:** Dedicated kids' spelling apps and sites. TBD: names and verified shortfalls (not researched yet).
**Secondary:** Flashcard tools and general AI tutors.
**Indirect:** A parent with the paper list at the kitchen table.

## Differentiation
**Key differentiators (all verifiable in code):**
- No-spoiler masking: quiz sentences and word histories hide the target word; a test enforces it.
- Fact-checked word histories: all 210 word histories were checked against Etymonline. No made-up origins.
- Works inside the AI the family already uses (Claude, ChatGPT, Cursor, VS Code, Gemini CLI).
- Zero-login public mode: 6 read-only tools need no account.
- Storybook world: 6 characters (Zinnia Bee, Clover Bunny, Sunny Chick, Pippin Fox, Bluebell Owl, Daisy Lamb), 6 Meadow Ranks (Clover Sprout → Golden Meadow Monarch), 12 free printable stickers.
- Red Word Drill with spaced repetition (now, then 1, 3, 7 days).
- Family Wishes: real-world rewards a kid can claim with points.
**Why customers choose us:** TBD (no customer data yet).

## Objections
| Objection | Response |
|-----------|----------|
| "Will the AI just tell my kid the answer?" | No-spoiler masking is built in and tested. |
| "Can I trust the word stories?" | Every history is checked against Etymonline. |
| "Is my kid's data safe?" | Public mode stores nothing and needs no login; see PRIVACY.md. Family sync is optional. |
| "Setting up an MCP server sounds technical." | One-click .mcpb for Claude Desktop; one line for Claude Code. TBD once the claude.ai directory listing is live. |

**Anti-persona:** Families who don't use any AI assistant (the web app serves them instead). Competitive bee coaches who need the official contest word lists (MeadowBee's bank is its own 210 curated words).

## Switching Dynamics
**Push:** Chatbots spoil answers; prepping lists takes parent time.
**Pull:** Kid-safe quiz in the AI they already pay for; stickers and ranks.
**Habit:** Paper list routine; the existing spelling app the school assigns.
**Anxiety:** Kids + AI + data; setup complexity.

## Customer Language
**How they describe the problem:** TBD (collect verbatim).
**How they describe us:**
- "This really is fantastic"
**Words to use (from product copy):** meadow, honey, Bee Judge, Memory Trick, Red words, Bee Tier, Meadow Rank, Family Wish, no-spoiler.
**Words to avoid:** "platform", "gamified learning solution", anything that sounds like edtech procurement. Do not promise grades or contest wins.
**Glossary:**
| Term | Meaning |
|------|---------|
| One / Two / Three Bee | The three difficulty tiers (70 words each) |
| Red word | A word the child missed and needs to revisit |
| Memory Trick | A short mnemonic shown after a miss |
| Meadow Rank | Rank from Lifetime Rank Points (Clover Sprout, Honeycomb Apprentice, Clover Trail Explorer, Sunbeam Blossom Bee, Starlit Honey Scholar, Golden Meadow Monarch) |
| Family Wish | A real-world reward the parent sets and the kid claims with points |

## Brand Values
Candidates from what the product already refused and paid for. Owner to confirm.

**1. We never spoil the word.** The AI coaches, it doesn't hand over the answer.
*Costs us:* Clues are weaker; extra masking code and a test that blocks any word bank entry that leaks.

**2. No made-up word stories.** Every history you hear is checked.
*Costs us:* Each new word needs a manual Etymonline check before it ships.

**3. Free, no login to start.**
*Costs us:* TBD (owner to confirm the trade-off, e.g. no revenue from the connector).

**4. Parents stay in charge.** Points, wishes and lists are set by the parent.
*Costs us:* TBD.

**Where each one is enforced:**
1. `maskSpellingLeak` + the no-spoiler test in the word bank tests
2. `/mnt/project-files/word-bank/factcheck-notes.md` (project notes) and PR 6
3. `MCP_PUBLIC_ONLY=true` mode on Cloud Run
4. Family write tools require linked parent sync

## Brand Voice
| Attribute | Means | Doesn't mean | Example line |
|-----------|-------|--------------|--------------|
| Sunlit storybook | Warm, cozy meadow imagery | Babyish or saccharine | "the sunlit storybook spelling bee sanctuary" |
| Encouraging | Celebrate effort, gentle on misses | Empty praise | "reminds every speller to breathe, listen, and try again" |
| Honest | Say exactly what it does | Hype | TBD |

**Tone by context:** Kids: playful, character voices. Parents: plain and practical. Developers: direct, technical.
**Terms we own:** Bee Judge, Red Word Drill, Meadow Rank, Family Wish, Memory Trick.
**Never use (and why):** TBD.

## Proof Points
**Metrics:** 210 curated words, 13 tools, 3 prompts, 12 stickers, 56 passing tests. Usage numbers: TBD.
**Customers:** TBD.
**Testimonials:**
> "This really is fantastic" — a parent (shared by the owner, 2026-12-20; ask before naming them)

Do not invent any others.

## Goals
**Business goal:** Grow MeadowBee app signups (owner, 2026-12-20).
**Conversion action:** Sign up for the MeadowBee app at meadowbee.amplify.app. Connector installs and sticker claims are steps toward it, not the goal.
**Current metrics:** TBD.

## Learnings
*Decisions and tested lessons. Newest first.*
| Date | Learning | Evidence | Applies to | Status |
|------|----------|----------|------------|--------|
| 2026-12-20 | Every campaign ends in an app signup CTA | Owner set app signups as the goal | All campaigns | active |
| 2026-12-19 | Never publish made-up word histories or sentences | Owner's standing rule; PR 6 rewrote all 210 | All content | active |

## Changelog
*Newest first.*
- v2 (2026-12-20) — Set the goal to app signups, added the first parent quote, put schools and libraries on the roadmap.
- v1 (2026-12-20) — Initial context, auto-drafted from the repo.
