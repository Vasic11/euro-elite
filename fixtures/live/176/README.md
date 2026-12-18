# Live fixtures: game 176 (IST–MIL 72:77, 2026-12-18)

Curated from the raw recording in `fixtures/live-raw/176/` (gitignored, made
with `npm run record:live -- --game 176`, 167 cycles polled every 60 s). Each
moment below keeps `header`, `boxscore` and `game-v2`, plus `stats-v3` at 07,
copied byte for byte (SHA-256 checked against the raw files, listed below),
never parsed or formatted. PlayByPlay and Points are left out: the live state
reads Header only, and `EG` is already covered by `fixtures/live/144`. Git keeps
them exact (`-text` in `.gitattributes`), Prettier ignores this folder.

File name: `NN-<state>-<endpoint>.json`, endpoint one of `header`, `boxscore`
(`live.euroleague.net/api/...`), `game-v2` (`/v2/.../games/176`), `stats-v3`
(`/v3/.../games/176/stats`). Time is the Header request time (`at` in
`index.jsonl`). Tests: `lib/stats/liveState.test.ts`.

| #   | Time UTC | State                 | Live  | Quarter | RemainingPartialTime | GameTime | Score | Box score | played |
| --- | -------- | --------------------- | ----- | ------- | -------------------- | -------- | ----- | --------- | ------ |
| 01  | 17:24:00 | `live-before-tipoff`  | true  | `""`    | `null`               | 00:00    | 0:0   | 0:0       | false  |
| 02  | 17:32:01 | `tipoff-no-clock`     | true  | `"1"`   | `null`               | 00:00    | 0:0   | 0:0       | false  |
| 03  | 18:03:05 | `q2-box-ahead`        | true  | `"2"`   | `"06:42"`            | 13:00    | 23:31 | 26:31     | false  |
| 04  | 18:30:08 | `halftime`            | true  | `""`    | `"00:00"`            | 20:00    | 38:45 | 38:45     | false  |
| 05  | 19:05:13 | `q4-start-clock-0000` | true  | `"4"`   | `"00:00"`            | 30:00    | 51:66 | 51:66     | false  |
| 06  | 19:49:18 | `after-buzzer`        | true  | `""`    | `"00:00"`            | 40:00    | 72:77 | 72:77     | false  |
| 07  | 19:52:18 | `played-live-true`    | true  | `""`    | `"00:00"`            | 40:00    | 72:77 | 72:77     | true   |
| 08  | 19:53:19 | `final`               | false | `""`    | `"00:00"`            | 40:00    | 72:77 | 72:77     | true   |
| 09  | 19:09:13 | `q4-header-ahead`     | true  | `"4"`   | `"08:44"`            | 31:00    | 52:69 | 52:66     | false  |

Notes:

- `GameTime` tells breaks apart in Header alone: 10:00 / 30:00 break, 20:00
  half-time, 40:00 the end (no PBP needed). Overtime was not recorded.
- 02: at tip-off the clock is `null`, not `""` as at 144's Q2 start.
- 03: Header and Boxscore are cached apart: the box score is a basket ahead.
  Header's own `ScoreQuarter2A` (26) also differs from its `ScoreA` (23).
- 05: a period can start with the clock at `"00:00"` (`GameTime` = its first minute).
- 06 and 07 have identical Header and Boxscore bodies; only game-v2 changed
  (`played` true, `EG` arrived in PBP 2 min after the buzzer). 07's
  `stats-v3` is the first full v3 box score (empty, 122 B, during the game).
- 09 (out of time order, added for the live box score): Header is a basket
  ahead of Boxscore for the away team, the opposite of 03. The site shows the
  higher of the two per team (`mergeLiveScore`).
- 08 vs 07: the live box score misses technical (`CMT1`) and flagrant
  (`CMU_FL`) fouls; four players have one foul less and PIR one higher than v3.

SHA-256:

```
57757bbe7a8a65153782e89627700c9a18cfff70da97b60418e8ab6aa70845ac  01-live-before-tipoff-header.json
4994a400cd851cc45cca684e4b35ab787fcab0d4c452a164d811615d2f7ee79d  01-live-before-tipoff-boxscore.json
9ad1420d4aa8024fb4a52baf7d4deb89d78e6baf5e5b44ebcefc0287d6d4fb38  01-live-before-tipoff-game-v2.json
b412a352275b9b14e6747a2e4dc6b43287a7ce6fdfdaa5ee76fd48f13df37af4  02-tipoff-no-clock-header.json
4994a400cd851cc45cca684e4b35ab787fcab0d4c452a164d811615d2f7ee79d  02-tipoff-no-clock-boxscore.json
9ad1420d4aa8024fb4a52baf7d4deb89d78e6baf5e5b44ebcefc0287d6d4fb38  02-tipoff-no-clock-game-v2.json
5ec49025016745ed946e179f2c7885e6a31d793c768adc93eed82349ef226c57  03-q2-box-ahead-header.json
4a5acab7e9a07c80d79680603268ab1f8fba15e7b01d1c734045b851136b88a2  03-q2-box-ahead-boxscore.json
9ad1420d4aa8024fb4a52baf7d4deb89d78e6baf5e5b44ebcefc0287d6d4fb38  03-q2-box-ahead-game-v2.json
03f71e7fab5df27afa2de5bea27306da6cf1eadfcbdc14ac05dbf486835f3cb2  04-halftime-header.json
26ac6a3fdaa3cbf9aba8faaa842c29f9f3858949d3ec4b83f16fd24816d3f3ee  04-halftime-boxscore.json
9ad1420d4aa8024fb4a52baf7d4deb89d78e6baf5e5b44ebcefc0287d6d4fb38  04-halftime-game-v2.json
0216e9867db20ea51246a6d77a573bf98b928874c736cc7f3dee5b4350c2eb1b  05-q4-start-clock-0000-header.json
dd2b33dd16915f3213cc5af4b89a877166f26ce673ea290566a502f10954dbb1  05-q4-start-clock-0000-boxscore.json
9ad1420d4aa8024fb4a52baf7d4deb89d78e6baf5e5b44ebcefc0287d6d4fb38  05-q4-start-clock-0000-game-v2.json
1c4f785d7c111c68baa077a106f8aa85c05dba4900860b94c1b1d031cce0f678  06-after-buzzer-header.json
bb698a4e1415d27e2dedc6ca286fec8df5e1feddd3d6fa8dd193cf58b2725be1  06-after-buzzer-boxscore.json
9ad1420d4aa8024fb4a52baf7d4deb89d78e6baf5e5b44ebcefc0287d6d4fb38  06-after-buzzer-game-v2.json
1c4f785d7c111c68baa077a106f8aa85c05dba4900860b94c1b1d031cce0f678  07-played-live-true-header.json
bb698a4e1415d27e2dedc6ca286fec8df5e1feddd3d6fa8dd193cf58b2725be1  07-played-live-true-boxscore.json
bc494b1afdb67e03449330a2a918251084b06c9730052cb6121dfa73b7c2e940  07-played-live-true-game-v2.json
5d508a53b3488fbf5ecd8d5e48af894246a313ea9212540104f0d208544db000  07-played-live-true-stats-v3.json
cd1988df508ed8b0a9b20a44ab1e350571b4885541d13c46c944bb38918147ce  08-final-header.json
c3d48d9f633247f36aa22776bbe0d37677c4baf675a3f688f8dc1fa0351007bf  08-final-boxscore.json
bc494b1afdb67e03449330a2a918251084b06c9730052cb6121dfa73b7c2e940  08-final-game-v2.json
87d23df233e36e846c099f2c4bd2ffc5f94caa53ce141533c5beea4eed7099c9  09-q4-header-ahead-header.json
66d2a011c9ce8d16386398b97dc0fca2bd127d1506ea25ae1597c5646794219e  09-q4-header-ahead-boxscore.json
9ad1420d4aa8024fb4a52baf7d4deb89d78e6baf5e5b44ebcefc0287d6d4fb38  09-q4-header-ahead-game-v2.json
```
