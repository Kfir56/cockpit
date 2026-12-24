# Changelog

All notable changes to cockpit. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## 0.37.0

### Added
- **Claude's task list as a progress bar.** While Claude works through a list, a line shows how far it is and what it does now. Click it for the whole list. It can also be a chip in the row, or off.
- **Sounds.** One when Claude waits for your answer, one when a long reply is done. Pick Chime, Bell, Drop or spoken words, and after how long a reply counts. Off until you turn them on.
- **A line for each helper agent**, with its task, time, model and tokens. You pick how many lines; off by default.
- **Fold.** A button, or a key you pick, shrinks the band to context, the 5h limit and warnings. `/band fold` does the same.
- **Tidy.** `/band tidy` puts a ✕ beside each chip, so you can take it off right there.
- **Automatic model.** cockpit can pick the model and thinking level for each prompt, among the ones you allow, without changing your default. Off until you turn it on. A model you pick yourself pauses it.
- **Weather and a pet**, for fun: the weather in a town you type, and a small animal whose face shows how the session goes. Both off by default.
- Settings has three new groups for these: Sounds, Automatic model and Extras.

### Fixed
- The session recap now follows the task tools of current Claude Code versions, not only the older one.

## 0.36.0

### Added
- **Eight styles for the band.** Pick one in Settings, Look; each line shows a sample. Classic is the look you know and stays the default. The new ones: **Flight path** (a plane flies along a line as the context fills), **Quiet** ("All clear" until something needs you), **Dashboard** (context and each limit on a line of its own, with long bars lined up), **Instruments** (framed chips in a terminal, round dials in the app), **Fuel gauge** (what is left instead of what is used), **Dots** and **Blocks**.
- Flight path and Dashboard mark the clock on the limits: a bar past the mark uses the limit faster than time passes.
- Styles work with every colour theme, and "Copy my setup" carries yours along.

## 0.35.2

### Fixed
- **Several sessions open at once no longer lose each other's numbers.** They share one saved file, and two sessions saving at the same moment could drop one's cost and time from Today, All time and Insights. Each save now starts from what is stored at that moment. The same goes for saved prompts, plugins you refused and suggestion picks.
- When saving fails halfway (many sessions saving together), the same cost is no longer added twice.
- "Improve prompt" stands first on its line. A suggestion that arrived late could push it aside just as you clicked.
- A prompt pasted in the first second of a new session gets its Improve button and suggestions. Before, they waited for one more key.
- Many sessions started together no longer show a red "session.start hook skipped" line when the saved file is busy: cockpit tries again.
- Chats with hundreds of helper agents no longer make the saved file grow without end.

## 0.35.1

### Fixed
- In a chat you opened again, the details showed too high a cost per prompt: the cost was the whole chat's, the prompts only those since you reopened it. The line now shows what the last prompt cost and the cost per hour.

## 0.35.0

### Added
- **A warning while helper agents cost a lot.** When the agents at work together pass $2 (your amount in Settings, Alerts), a popup names the biggest one and the Agents chip turns to the warning colour. It speaks up again each time the cost doubles.
- **Your rules survive compacting.** Write "don't touch config.json" and cockpit tells Claude again after every compact, word for word. `/band rules` lists the rules of the chat, `/band rules clear` forgets them.
- **Two more risky commands**: skipping commit checks (`git commit --no-verify`), and force-removing a worktree, which counts as discarding changes.

### Changed
- cockpit no longer opens the chat's own file to find the skills other plugins load. It hears about them from Claude Code as the session starts.
- The README lists everything cockpit reads, keeps, runs and sends.

## 0.34.1

### Fixed
- `/band show` said `Band shown.` even when nothing was on screen. It now says what is in the way: the band is folded (Ctrl+X, then Ctrl+A), a survey has its place, there are no usage numbers yet, or the session has no screen to draw on.
- A bare `/band` no longer hides a band you already can't see. It tells you how to get it back.

## 0.34.0

### Added
- **Ask before risky commands, offered up front.** The welcome card has a switch for it, and while permissions are bypassed the band offers it in one click. It stays off until you turn it on.
- **What helper agents cost you**: Insights now splits your week between the main chat and helper agents.

### Fixed
- `tests passed` went missing when the tests ran a turn after the edit.

## 0.33.0

### Added
- **Your own chip order**: Settings, On the band, **Change the order**. The first chip is leftmost, and the last ones move first when the band runs out of room.
- **Your own warning levels**: pick when meters turn orange and red, in Settings, Look.
- **Your setup**: copy your look, chips and alerts as one line of text and use it on another computer or share it with a teammate. Pinned skills and risk warnings are never part of it.

### Fixed
- The help for Context still said green means fine. Numbers are plain until they need attention.

## 0.32.0

### Added
- **Did Claude really test it?** After a code change, the band says `not tested`, `tests passed` or `tests failed`. It reads the commands Claude ran, not what Claude says. A new edit makes an old pass `not tested` again, and a failure hidden by a pipe (`npm test | tail`) still shows as failed when the output names it.
- **What each helper agent uses**: `/band agents` now also lists its model, thinking level, tokens, share of its context and estimated cost.

### Changed
- The Compact button and automatic compacting now ask the summary to keep your instructions and corrections word for word, decisions with their reasons, and what is still open.

## 0.31.1

### Fixed
- A reopened chat still measured its Context against the full window, and new chats of that model could start too low because of it. Sizes saved wrongly correct themselves at the next reply.
- Insights hides the hours of days an old version counted too high, also just under 24 hours.

## 0.31.0

### Changed
- **A calmer look.** Numbers stay plain until they need attention, so a coloured number always means something. The theme colour stays on the meters, the model and the titles.
- Meters that do not fit the first row now sit under the others, on the left. Git and Changes use a word instead of a symbol.
- While you type, each line starts with one word (Skills, Model, Tip), in one text size, with shorter labels.
- Settings: switches line up in columns, and only the dot is coloured.
- Buttons that act at once share one colour. Ocean uses one blue instead of two. Added lines and the empty part of meters are easier to see on a dark terminal.

### Added
- **Teal**, a fifth theme.
- A short "Copied." after Copy as text in Insights.

### Fixed
- Insights could show more than 24 hours in a day. Longer totals now read in hours.
- A look or setting changed in one session now reaches the others that are open, within half a minute.
- The first Context estimate of a new model was far too low.
- "+N more" counted one line too few.
- A reopened chat showed its Context against the full window until the first reply.
- `/band settings`, and the other pane commands, now bring an open pane to the front. `/band settings look` scrolls to that group.
- Insights counted a reopened chat under "unknown" instead of its model.

## 0.30.0

### Added
- **Insights** (`/band insights`, or Insights in the details card): the last 7 days by day, project and model, the change from the week before, and how much of the weekly limit you will have used by its reset. **Copy as text** copies it as a short report.

### Changed
- **Calmer while you type**: the best suggestion shows on one line, with Improve beside it. The rest is behind **+N more**. Turn off **One line at a time** in Settings to see everything, as before.
- Context shows `~` before the first reply, because until then it is an estimate.
- Shorter explanations in Settings.

### Fixed
- Suggestions could stop until the next restart when cockpit was updated to 0.29.0 in a running session.

## 0.29.0

### Added
- **Popular plugins you lack**: when nothing you have fits the task and a widely used plugin does, one line offers it with its number of installs. Install asks once more first; ✕ stops offering that plugin. Turn it off in Settings, under While you type.

### Changed
- Popular skills you have but never used now rank as high as the ones you use, when they fit the prompt. The fit still comes first.
- More prompts find a skill: designing a page, CLAUDE.md, browser tests, Figma, Stripe and Sentry.

## 0.28.4

### Fixed
- Connectors that finish connecting just after a session starts, such as Google Calendar, are listed and suggested before the first reply.
- A connector that still needs a sign-in is not listed or suggested.

## 0.28.3

### Fixed
- Fewer skill suggestions that do not fit, after a run over 4,000 real prompts: words inside links and paths no longer count, a long prompt needs a stronger match, and "retry if it fails" or "watch for errors" is not taken for a bug report.

## 0.28.2

### Changed
- Connector suggestions need more than an everyday word: "add a button to the page" no longer suggests Artifacts, and "add a column to the table" no longer suggests Supabase. New ones are found: "what meetings do I have tomorrow", "who calls this function", Jira tickets.

### Fixed
- The Update now button stays on "Updating…" until the new version is loaded, so it can't be pressed twice.

## 0.28.1

### Added
- Tips for more kinds of work: something slow (measure before and after), moving or upgrading a project (small steps, tests after each), research (a source for each fact), and failing tests (keep going until they pass).

### Changed
- More bug reports are recognised, such as "nothing happens when I press save", "returns a 413" and "off by one", so the tip, the model and the skill fit. In Hebrew too.
- "Make it better" and "improve the code" get a tip to say what is wrong. "Look over my PR" gets the review sentence.

### Fixed
- "Handle errors in the upload" and "fix the lint errors" are no longer taken for bug reports.

## 0.28.0

### Changed
- **Skill suggestions understand what you ask for**, not only the words in a skill's name. "The login is broken" now suggests a debugging skill, and "make slides for the meeting" a presentation skill, in English and in Hebrew.
- Fewer suggestions that do not fit: one shared word is no longer enough, and weak matches beside a strong one are left out.
- `/band settings <group>` opens only that group, so it is in sight at once.
- The Updates view has a shorter note that fits how cockpit was installed.

### Added
- **Undo** on the welcome card, to go back to your own look after trying others.

### Fixed
- "Set the timeout to 30 seconds" is no longer taken for a bug.

## 0.27.0

### Added
- **Update now**: the Updates view updates Claude Code or cockpit with one click, then says whether to restart. The command to copy is still there.
- **Remove pin** and **Off in this session** are now two separate buttons. Off keeps the pin, so new sessions still load the skill.

### Changed
- Pinning a skill turns it on in this session too, not only in new ones.
- The welcome card stays open while you try the looks, and says where to change things later.
- Skills in Settings are sorted by name, so a click no longer moves the row under the pointer.
- A skill that CLAUDE.md names says "asks for it when it fits" instead of "Every session".

### Fixed
- The desktop app no longer calls its own copy of Claude Code outdated: the app updates that copy itself.
- After an update, the band says that a restart is needed instead of asking for the update again.
- The update check follows the `stable` release channel when Claude Code is set to it.
- A skill that CLAUDE.md says not to use is no longer listed as loaded, and your own skill wins over a plugin's skill of the same name.
- Skills named in `.claude/CLAUDE.md` are found too.

## 0.26.5

### Fixed
- The context percentage in a new session is no longer far too low. Until Claude replies, Claude Code can name the model's full window (1M) instead of the size it compacts at (such as 400k), so cockpit uses the size it last saw for that model.

## 0.26.4

### Changed
- **A new session shows its figures before the first prompt.** Context starts with Claude Code's own estimate, and the 5h and weekly limits start with the last ones seen, until Claude replies. Details says when the limits are from an earlier session.
- The Context meter shows an estimate right after a compact instead of `–`.
- In the desktop app, the model picker says that the app's own label below can keep the old model name. The app does not hear of a switch made by a mod (anthropics/claude-code#103205).

### Fixed
- The model chip follows every switch at once, and shows the model each request really runs on.

## 0.26.3

### Fixed
- **Settings changed in one open session were lost when another session saved its own**, pinned skills included. Each change now starts from what is saved.
- "This session" on a pinned skill turned the skill off.
- A finished background task, a schedule or a message from another session counted as your prompt: it cleared the risk warning and the suggestions for what you were typing.
- Clicking a skill or a connector replaced what you had typed. It now goes in front of it.
- The context alert came once per session. It now comes again when the context fills up after a compact.
- Line counts were missing for a whole turn when Claude also edited a file outside the repository, like a plan.
- The Compact button did nothing when Claude was working. It now says why.
- Without a connection, the Updates pane said it had just checked, and did not try again for hours.
- Tips and Improve were missing for a prompt typed while a new session was still loading its skills.
- `/band pin` accepted a skill that does not exist.

## 0.26.2

### Fixed
- Suggestions could still stay on the band when Enter came in the same instant as the last letter.
- The Context meter kept the old percent after a typed `/compact` until the next reply ended.

## 0.26.1

### Changed
- The model picker, the Model chip's help and the README now say that a model or thinking level picked on the band also becomes your default for new sessions. Claude Code gives mods no way to switch only one session; typing `/model` and pressing `s` does.
- With **Ask me before these run** on, the terminal shows a line above Claude Code's question that names the risk.

### Fixed
- An error appeared in the chat when Claude Code's "Switch model?" question stayed open for more than 10 seconds.
- A risky command you refused still showed its warning on the band.
- Suggestions could come back after a prompt was sent right after typing it.
- "Last reply" showed 0:00 after the conversation was compacted.
- Skills with long descriptions were suggested for prompts they have nothing to do with.
- Improve this prompt says so when it finds the prompt box empty, instead of doing nothing.

## 0.26.0

### Added
- More risky actions get a warning: `git switch --discard-changes`, `git stash drop` and `clear`, `find -delete`, `dropdb`, `prisma migrate reset`, and a database connector that drops a table.
- The Updates pane says how to turn on auto-update for cockpit.

### Changed
- When only the thinking level should change, the button says "Set thinking to high" instead of naming the model you are already on.
- Buttons on the band, in the details and in Settings use the same small type as the text beside them, and the chosen preset has the theme's colour like every other switch.
- Mode chips follow the theme. They were green in every theme.
- The Cost chip explains that on a Pro or Max plan it is an estimate at API prices, not a bill.

### Fixed
- **"bypass permissions on" was missed when the mode was changed during a session**, with Shift+Tab or `--dangerously-skip-permissions`. It is now checked at each prompt.
- **Off-topic skill suggestions**: an everyday word such as "write" or "review" in a skill's name is no longer enough to suggest it.
- **On a computer without Node.js, cockpit never said it had an update.**
- A streak could be off by a day around a clock change.
- Line counts were missing for files with names outside English, and could come from another file with a similar name.

## 0.25.0

### Added
- **Compact by itself at**, off by default, in Settings under Alerts. Pick a percent, and after a reply that passes it the band compacts the conversation for you. It waits while Claude or a helper agent is working, and does not compact again until context has dropped below your percent.

## 0.24.1

### Fixed
- **Today and the last 7 days counted long chats more than once.** Each reload, such as an update, added the chat's whole time and cost to today again. What a chat already counted is now remembered, and a day never shows more hours than it has had.

## 0.24.0

### Changed
- **Skills come second in the details**, right after the limits. Each used or pinned skill has a line that says what it does, and an empty list explains what a skill is.
- **Connectors start folded** when there are more than four: only the ones used in this session show, and "Show all" opens the rest.
- The Skills pane says what a skill is and lists your pinned skills first. In a terminal it has one line per description and a blank line between groups.

### Fixed
- In a terminal, the ⚠ sign sat on the first letter of the warning.

## 0.23.0

### Added
- **Details pane**: `/band details` opens the details beside the chat. In a terminal, ▸ opens it too: the card under the band had room for only its last lines there.
- Context and limits have meter bars in the details.

### Changed
- In a terminal, Settings has a blank line between sections.
- In a terminal the details leave a blank line between sections and list connectors by name only, so they take a line or two.
- In a terminal, meters are thin lines. Bars on neighbouring rows no longer melt into one block, and a low percent still shows.
- A million tokens reads `1M`, not `1000k`.
- With nothing risky, the details say "no warnings".

### Fixed
- A service connected both on claude.ai and on your computer showed twice in the details, once as "Claude Ai …". It shows once now.
- In a terminal, a full row could run one chip into the next. Chips that do not fit now go to the second row.
- **Context showed too much room left.** It was measured against the model's full window, while Claude Code may compact much earlier (at 400k of 1M). The meter, its alerts and the Compact button now use the same size as `/context`.

## 0.22.0

### Added
- **Undo in Settings**: takes back your changes one click at a time, a preset or Back to defaults included.
- **Custom remembers your setup**: try a preset, then click Custom to get your own chips and layout back, even days later.
- **Chips with nothing to show**: a line under the chips names the ones that are on but empty right now, so a missing chip is not a puzzle.
- `/band settings risk` (or `alerts`, `type`, `look`, `skills`) opens Settings at that group.

### Changed
- Settings groups: **Risky commands** has its own group, and all popups (limits, breaks, records) sit together under **Alerts**. Fun is gone; its two switches moved there. The note about /buddy is gone too.
- Look starts with the themes. The switches in While you type and Look now say what they do.
- Back to defaults says that it resets everything except pinned skills and hidden modes.

### Fixed
- Two quick clicks in Settings could lose the first one.
- The skill search dropped a space as you typed it, and showed nothing at all when no skill matched.
- An empty custom number could turn the daily budget off.
- A daily budget you raised after reaching it did not warn again that day.

## 0.21.0

### Added
- **Ask me before these run**, in Settings under Alerts and warnings. Off by default. When on, a risky command waits for your OK before it runs, even in modes that skip permissions.
- **Agents chip**: how many helper agents are working, with each one's task and time on click. Hidden when none are. `/band agents` opens the same list.
- **Two more risk warnings**: running a script straight from the web (`curl … | bash`) and `chmod 777`.

## 0.20.0

### Added
- **When each limit resets**, on the band next to its percent. Short labels and windows under 100 columns keep it in the details card.
- **Ahead of pace**: `12% ahead` when a limit is used faster than an even pace, before the run-out warning is due.
- **What a cold cache costs**: `cold, rereads 245k` is how many tokens the next reply reads again.
- **Last prompt's cost**, on the Cost chip and in the details card.

### Changed
- The run-out warning reads `full in ~40m`, so it is not mistaken for the reset time.

## 0.19.0

### Added
- **One tip per kind of task**, from Anthropic's Claude Code guides: bugs, repeated failures, new features, looks, tests, refactors, reviews and big ideas. Tips are in English, or in Hebrew when you type in Hebrew.
- **One-click additions**: a button that adds a ready sentence to your prompt, such as "Write a failing test that reproduces it, then fix it." No model call.
- The model and thinking hint reads Korean.

### Changed
- "Improve this prompt" follows the same guides for each kind of task.
- New starter prompts, for new installs and "Restore starters". Your saved prompts stay as they are.
- In a long chat, the hint no longer offers a cheaper model: the new model would have to read the whole chat again.
- Extra high thinking is suggested only for work that is both hard and big.

### Fixed
- Clear prompts such as "commit and push", "create a PR" and questions no longer get a tip.
- The hint recognizes git steps anywhere in a short prompt, and more ways to describe a bug ("not rendered", "can't resolve"). Checked against 3,935 real prompts from a public set of coding sessions.

## 0.18.0

### Changed
- The model and thinking hint now reads ten languages: English, Hebrew, Arabic, Russian, Spanish, French, German, Portuguese, Chinese and Japanese. It says nothing about a draft it cannot read.
- It knows more kinds of work: reviews, planning, writing, translating and summarizing, small tweaks, routine commands and bugs that only happen sometimes.
- One hard word in a small ask no longer means Opus ("fix the typo in the security page title").

### Fixed
- Pasted code, logs, links and file names no longer count as part of the task, for the hint or the big-job warning.
- Things you rule out ("no refactor", "nothing complex") no longer count.
- Short replies such as "yes, continue" get no model hint, and replies and questions get no "what done looks like" tip.
- Skill suggestions read accented and non-English words whole.

## 0.17.0

### Added
- **Improve this prompt**: a button under the prompt suggestions that rewrites what you typed to fit the model and thinking level you are on, with Undo. It runs only when you click it, sends your draft to Claude (Haiku) and counts a little toward your usage.

### Changed
- The model and thinking hint follows Anthropic's current guidance: Haiku low for quick questions, Sonnet low for small changes, medium for everyday work and high for bug fixes, Opus medium for work with several steps, high for hard problems and extra high for long, hard ones.

## 0.16.1

### Changed
- The model and thinking hint judges the whole prompt. An easy opening no longer hides a hard task further down: hard topics, several things to do and length all add up.

### Fixed
- Picking a model or thinking level shows on the chip right away (`Opus…` while it lands), so there is no need to press again. The press now also waits for the switch, so a redraw can't drop it.

## 0.16.0

### Changed
- Settings has five groups instead of seven, and one is open at a time: opening a group closes the last one. Alerts, budget and risk warnings are together, and the details card sections moved into Look.
- Look shows one line per theme, each drawn in its own colours, so you can compare them before you pick.
- Every "nothing here yet" message is one short grey line in the same style.

### Fixed
- In a narrow window, the model picker, model hint, details card and panes wrap to a new line instead of being cut off.

## 0.15.0

### Added
- Two new risk warnings, on by default, each with a switch in Settings: **discards changes** (`git clean -f`, `git checkout -- .`, `git restore .`) and **deletes cloud resources** (Terraform, Azure, AWS, Google Cloud and Kubernetes deletes).
- Fable in the model picker.
- The Week meter warns when the weekly limit will run out before it resets, from your average pace this week. It shows from half used, after the first day.

### Changed
- Risk warnings look at the programs a command runs. They now catch `rm -r`, `rd /s`, `git push origin +main`, `git -C app push --force`, `yarn publish`, `terraform apply` and Azure deploys, and show every risk in a command, not just the first.
- On Fable, the model hint stays quiet instead of suggesting another model.

### Fixed
- A commit message, search or note that only mentions a risky command no longer raises a warning, and neither does editing `.env.example`.

## 0.14.0

### Changed
- Settings › Skills is one list: each skill shows once, even when your setup loads it and you pinned it too, with a tag saying where it comes from.
- Each skill has three choices: Every session (pinned), This session only, or Off. This session and Off reach Claude with your next message, so they work right away; nothing about them is saved for new sessions.
- A skill your CLAUDE.md or a plugin loads can be turned off for this session; to stop it for good, change your CLAUDE.md or that plugin.
- The search box is now called Add a skill, and its results use the same three choices.

## 0.13.1

### Fixed
- Picking a model or thinking level takes one click: cockpit looks again a moment after the switch lands, instead of showing the old model until you click again.
- Today's spend could be counted twice when the band started, which could fire the budget popup early. Spend is now added up one reading at a time.

### Removed
- The Contrast theme: it looked the same as Claude. A saved Contrast reads as Claude.

## 0.13.0

### Changed
- Themes now colour the whole mod, not just the band's meters: section titles in the details card, Settings and the other panes, switches that are on, and the model chip all take the theme's colours. Meter values are coloured at every level, not only from 60%.
- Clearer themes: Default is now called Claude, Calm is now Ocean (blue), and there is a new Grape (purple). Your saved theme carries over.
- In Settings, each theme name is drawn in its own colour.

### Fixed
- Nothing waits for the next reply any more. After cockpit reloads (an update, a saved file), the band reads the session the moment it draws, instead of staying blank or stale until Claude answers. Every 30 seconds it also picks up a /model or /effort you typed, a commit made elsewhere, and modes another plugin switched. The model is re-read before each answer, and the Context meter drops right after Compact.

## 0.12.0

### Changed
- The band uses short words instead of emoji: Working / Last reply, Session, Prompts, Tools, Files, Cache, Streak and Cost, each a dim word before its value like the meters. Emoji drew at different widths in the desktop app and ran into the numbers next to them.
- Counts at zero are hidden.

### Removed
- The Buddy button. Claude Code doesn't let a mod open the buddy picker in the desktop app, so the button couldn't work. Settings, Fun says how: type /buddy and press Enter.

## 0.11.2

### Changed
- The Buddy button runs /buddy itself, so the buddy picker should open right away instead of waiting for you to press Enter. If it can't, it types /buddy and asks you to press Enter.

### Added
- Settings, Fun: a "Pick your buddy" button that opens the same picker.

## 0.11.1

### Changed
- Custom… now swaps the list for a number field in the same spot (✕ swaps back), instead of opening a second row.

### Fixed
- The Buddy button shows on the band again. The Windows app doesn't list `/buddy` to mods, so the button no longer waits for it.

## 0.11.0

### Added
- Buddy button on the band (🐾 Buddy): opens your Claude Code buddy. It shows only where `/buddy` is available, and can be turned off like any chip.
- Every number in Settings (alert percents, daily budget, Remind after, skills and connectors shown) offers ready values plus Custom…, which opens a field for your own number.

## 0.10.3

### Fixed
- 5h and Week limits come back when the band loads in a session that is already running: cockpit now reads them again after each reply and every 30 seconds while it has none, instead of waiting for a window to move.

## 0.10.2

### Changed
- Details card: the empty Limits line is now one short line ("– no reading yet: shows after Claude replies") instead of a squeezed column and a note that ran off the edge.

## 0.10.1

### Changed
- Settings: switches that are off are now plain and dim instead of red. On stays green.

### Added
- The details card says "no reading yet" under Limits when Claude Code has not reported your 5-hour and weekly use.

## 0.10.0

### Changed
- Settings: every switch is green when on and red when off, and the band's mode chips follow the same rule.
- Settings: every chip now sits in one list at the top, **On the band**, most checked first. What each chip shows folds open under it. The groups below hold only the finer settings, all folded, most used first (Alerts and budget, Risk warnings, While you type, Look, Details card, Skills, Fun).

### Fixed
- The model chip now follows a `/model` or `/effort` that lands after the turn ends, instead of showing the old model until the next session. A switch that has to wait says so.
- The limits chip shows `5h –` before the first reading (and with an API key) instead of vanishing.

## 0.9.2

### Changed
- On a phone or a very thin window, the band uses short labels (Ctx, Wk), the details card puts each note under its value instead of cutting it off, and the card's buttons wrap onto a second line.

## 0.9.1

### Changed
- Settings: the folded Look group now names your current theme, so you can see it without opening the group.

## 0.9.0

### Added
- Four colour themes: Default, Calm, Mono and Contrast. Pick one in Settings under Look, with a small preview of each. Red always means danger, in every theme.

### Changed
- Back to defaults and `/band reset` also reset the theme to Default.

## 0.8.0

### Added
- A ✕ next to the risk warning hides it until Claude does something new and risky (for "bypass permissions on", until the mode changes).
- The Context chip can be turned off in Settings.
- The details card is grouped under Room left, This session, Your prompts, Today and Your setup, with Changes and Updates buttons in its footer.

### Changed
- The band is ordered room, then safety, then the rest. If you used cockpit before, you will see Cache move to the left next to the meters, and Risk move to the right side next to Changes.

## 0.7.0

### Added
- Presets: Minimal, Balanced and Everything set the chips, the second row, the details card and the typing helpers in one click. Pick one at the top of Settings.
- A welcome card the first time you run cockpit, with the three presets. "Got it" closes it for good. `/band welcome` shows it again.
- Every chip now has a one-sentence explanation in Settings, and in the README.

### Changed
- Settings are grouped by the question they answer: Room left, Safety, While you type, Look, Details card, Skills in every session and Fun.
- New installs start on Balanced, a calmer band. If you used cockpit before, your band stays as it was and shows Custom.
- Back to defaults and `/band reset` now return to Balanced (pinned skills and hidden modes still stay).
- On a narrow band the welcome card keeps its buttons to one line.

## 0.6.1

### Fixed
- Popups with a key (budget alerts, break reminders, limit and context alerts, new records and achievements, and the confirmations after switching a model or mode, pinning a skill or setting a percent) were silently refused by Claude Code. They now show as one line on the bar by the prompt.
- Back to defaults (Settings) now asks first, with a second click. The armed button resets when Settings reopens. It now also keeps your pinned skills and hidden modes (it used to clear the pins).
- `/band reset` keeps your pinned skills and hidden modes. `/band reset all` clears everything.

### Changed
- Removed the unused `extraChips` setting. Old saved settings still load.
- `/band hide` and the other messages now say "Band".
- Typing suggestions are worked out once per pause.

### Added
- Tests for budget popups, the break reminder and `/band stats`.
- The Updates pane links to this changelog when a cockpit update is waiting.
- CI checks and README sections for uninstalling and for a band that does not show.

## 0.6.0
- Updates chip and pane: newer Claude Code and cockpit versions, with the command to update.

## 0.5.0
- `/cockpit:recap`: the session recap as plain text, also in cloud sessions and claude.ai project threads.

## 0.1.0 – 0.4.0
- First releases: the band above the prompt with usage meters, skill suggestions while you type, what changed, risk warnings, saved prompts and the session recap. These versions were not published one by one, so they are listed together.
