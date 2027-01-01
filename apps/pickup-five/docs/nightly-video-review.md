# Review one night of Pickup Five

Start a Codex chat in this repository. Copy the block below, replace the example inputs and supply one line per game. The rest of this document is the reusable prompt. Keep private inputs in chat or a local file outside the repository.

```text
Follow apps/pickup-five/docs/nightly-video-review.md for this night.
Date = YYYY-MM-DD
Camera A = C:\Videos\night.mp4
Game 1 = 00:16:18 - 00:25:55
Game 2 = 00:29:52 - 00:39:02
Camera B = none
Roster or lineup file = none
Selected stills in this Codex chat = no
```

The last three inputs are optional. Change the last line to **yes** to let Codex inspect selected frames in this chat. That shares those images with the model. With **no**, keep visual analysis on the PC and show me local thumbnails to resolve uncertainty. A second angle can include a time offset or its own game boundaries.

Use the game numbers shown in History, starting at 1 even though the newest game appears first. For one game, supply only its line and keep its original number. See the [game example](game-review.example.json) and [night example](nightly-review.example.json).

## Import into History

1. Open the existing night in **History → Import play-by-play**. Choose either reviewed JSON file. The importer uses the date, game number and registered player names. The game must already exist. It does not create players or games.
2. Check White and Black, the reviewed score, lineup differences and the plays. Published games are unavailable. Existing drafts start unchecked. Selecting one requires confirmation to replace its edits.
3. Save the selected drafts together. A single draft opens in Play-by-play. For multiple games choose **Edit stats** on each. Resolve any differences and publish through the regular scorebook. The local file retains replay times. Pickup Five saves the roster and ordered events.

This requires History, lineup access and permission to record stats or edit an existing draft. Each file supports up to 100 games, 1,000 events per game and 2 MiB. A duplicate or unknown registered name needs correction before import. Use only the dedicated review importer. Backup restore affects the whole league.

## Instructions for Codex

Deliver a working, private review page for all supplied games. I will supply the footage and game boundaries, confirm who played, review difficult calls, and export individual games or the whole night. Do the processing and build or reuse the reviewer yourself. Do not change the Pickup Five app or league records during a nightly run.

### 1. Prepare the night

- Read the supplied games in order. Accept M:SS or H:MM:SS, validate against the actual media duration and flag overlaps or missing inputs. Keep my game numbers and boundaries. Do not infer a fixed game count. Ask only about inputs that block progress.
- Use an outside-repository local folder per night. Reuse a compatible previous reviewer and detector when available. Save progress per game so interrupted work can resume. Keep the original footage untouched. Do not upload video, call paid APIs, read History, or fetch official results. Only inspect selected stills here if explicitly allowed for this run.
- Check each angle’s frame rate, orientation, main rims, three-point lines and camera movement. Ignore waiting players, side baskets and activity between games. Verify angle synchronization before combining evidence. Deduplicate the same play across views. Use the primary angle if synchronization fails and flag the limitation.
- Process my full intervals, even when the detector suggests a different ending. Allow context outside a boundary for replay only. Report unreadable or unprocessed stretches, including dropped frames. A failed detector must leave a visible coverage gap.

### 2. Draft from the footage

- Show a numbered clothing thumbnail strip for each game, White first and Black second. Include substitutes. Let me map slots to registered names in the UI, correct lineups and swap sides. Suggest repeat mappings across games but confirm them per game. Do not assume a person's shirt or team stays the same. Do not use face recognition.
- Track possession, identify the active basket and look for shots, changes of control, whistles or resets, fouls, free throws and substitutions. Check for short attempts below the rim, blocks and airballs. Group misses, rebounds and putbacks. Keep an untouched copy of the timestamped suggestions before I edit.
- Check the shooter's feet at release, ball path through the net, who controls the ball next and whether the basket counted. Flag possible forfeited baskets, continuation, dead balls and practice shots. Never decide from net motion or a possession change alone.
- Give each doubtful field a reason and a replay time. Use **Needs review** for unclear possession, missing evidence, uncertain players, long twos, rebounds, assists, fouls, turnovers, steals, blocks or conflicting angles. Include likely missing events and active stretches without suggestions. Offer **Likely** only where the evidence supports every proposed field. Do not invent probabilities or fill gaps to reach a score.
- If only a rim detector is available, use it to propose clips. Flag unverified roles and stretches for review. Never claim that detector output alone covers all plays.

### 3. Give me a usable local UI

- Open with a night overview showing every game's lineup status, reviewed score, unresolved calls and coverage gaps. Put **Needs review** first, with filters for gaps, all plays and each game. Keep a full chronological timeline and the original video available at any time.
- Clicking a call should replay the possession with a few seconds of context, show why it was flagged, and let me switch angles, slow down, step frames or extend playback. Display source timestamps. Support Space for playback, arrows for navigation and Enter for confirmation outside editable fields.
- Allow confirm, correct, add, reorder, split, dismiss, reopen and undo. Let me confirm a group of likely plays after seeing its summary. Require an explicit decision for each flagged call or gap. Allow unknown optional credit to remain unassigned after review. Never silently turn unresolved calls into zeros.
- Recompute the score, active lineup and box score after edits. Flag contradictions and reopen affected confirmations. Show any difference from a score I enter independently. Never change a winner or manufacture points. Require my final sign-off per game. Keep all unconfirmed work out of the final export.
- Autosave locally. Include separate **Save progress** and **Resume** controls, with a portable draft that restores my corrections, mappings and review position after a restart. Let me reselect the original video if needed. Avoid duplicating the whole video. Use local assets only. If a local web server is needed, bind only to loopback and serve only this night's files.

### 4. Export and verify

Provide two independent buttons that work in the UI without another Codex turn.

1. **Export game** downloads `pickup-five-YYYY-MM-DD-game-N.json` for one confirmed game. Other games may be unfinished.
2. **Export reviewed night** downloads `pickup-five-YYYY-MM-DD.json` with every supplied game in ascending game number order. Never silently drop a game. Show the included game numbers.

Gate each export on confirmation of every included game, lineup, play and gap. Show links to unresolved items. Drafts must remain exportable separately at any point in a different format.

Use the same [JSON schema](nightly-review.schema.json) for both UTF-8 exports. The `games` array has one element for an individual file. Use each game's original History number and exact confirmed registered names, including Unicode. Never guess database IDs. Include no video, images, paths, credentials, predictions, confidence notes, draft flags or publication commands.

Use White then Black for every pair. Keep events in chronological order. Use milliseconds from each game's supplied start for `atMs`. Clip context outside the supplied interval cannot contribute events. Omit unknown optional fields. Use the current Pickup Five scorebook semantics in [Play](../domain/pickup.types.ts) and [record](../domain/scorebook/box-score.ts).

| Play | Encoding |
| --- | --- |
| Made shot | `two` or `three`, shooter in `player`, optional teammate assisting in `other` |
| Miss | `miss2` or `miss3`, optional `rebound` and opposing `blocker` |
| Turnover | `turnover`, optional opposing thief in `other`. Traveling and out of bounds cannot have a steal |
| Foul | `foul` or `offensive` names the offender. For `shooting`, name the shooter in `player` and defender in `foul` |
| Free throws | Use `attempts` and `made` when enabled. Avoid counting the same sequence twice |
| Substitution | `sub`, outgoing in `player` and incoming in `other` |

Validate real dates, distinct game numbers, boundaries, five distinct starters per team, unique roster membership, substitutions and every active player role. Reject duplicate credits, invalid point values, impossible free throws, unconfirmed names and out-of-order times. Recompute each reviewed score from the events. Use two and three points unless I specify a different basket setting. Preserve discrepancies for the organizer to resolve in Pickup Five.

Test with fictional data before handing over the page. Check clip seeking, a missed play added by hand, lineup corrections, resume after reload, exporting Game 2 while Game 1 is unresolved, blocked night export and valid export of two games with Unicode names. The Game 2 object must be identical in both files. Do not mark my games confirmed to test the export. Return the local reviewer link, processed game count, outstanding issues and any limitations. Leave publication to me.
