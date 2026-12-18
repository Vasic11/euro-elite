# Live fixtures: game 144 (ULK–RED 95:85, 2026-12-03)

Curated from the raw recording in `fixtures/live-raw/144/` (gitignored, made
with `npm run live:record -- 144` (now `npm run record:live -- --game 144`), 156 cycles polled every 60 s, every 5 min
after the end). Each cycle below keeps all 6 endpoints, copied byte for byte
(SHA-256 checked), never parsed or formatted. Git keeps them exact (`-text` in
`.gitattributes`), Prettier ignores this folder.

File name: `NN-<state>-<endpoint>.json`, endpoint one of `header`, `boxscore`,
`playbyplay`, `points` (`live.euroleague.net/api/...`), `game-v2`
(`/v2/.../games/144`), `stats-v3` (`/v3/.../games/144/stats`).

Key fields: `Live`, `Quarter`, `RemainingPartialTime`, `ScoreA:ScoreB` from
Header; `EG` = PlayByPlay contains `"EG"`; `played` from game-v2. Time is the
Header request time (`at` in `index.jsonl`).

| #   | Time UTC | State                | Live       | Quarter | RemainingPartialTime | Score | EG  | played |
| --- | -------- | -------------------- | ---------- | ------- | -------------------- | ----- | --- | ------ |
| 01  | 17:34:31 | `pregame-empty`      | empty body | —       | —                    | —     | no  | false  |
| 02  | 17:41:32 | `live-before-tipoff` | true       | `""`    | `null`               | 0:0   | no  | false  |
| 03  | 17:49:33 | `q1-first-points`    | true       | `"1"`   | `"07:33"`            | 6:5   | no  | false  |
| 04  | 18:05:35 | `break-after-q1`     | true       | `""`    | `"00:00"`            | 24:18 | no  | false  |
| 05  | 18:07:35 | `q2-start-no-clock`  | true       | `"2"`   | `""`                 | 24:18 | no  | false  |
| 06  | 18:44:40 | `halftime`           | true       | `""`    | `"00:00"`            | 44:42 | no  | false  |
| 07  | 19:24:45 | `q4-clock-stopped`   | true       | `"4"`   | `"07:38"`            | 73:66 | no  | false  |
| 08  | 19:55:50 | `q4-end-0009`        | true       | `"4"`   | `"00:09"`            | 91:85 | no  | false  |
| 09  | 20:00:51 | `after-buzzer-no-eg` | true       | `""`    | `"00:00"`            | 95:85 | no  | false  |
| 10  | 20:03:51 | `eg-not-played`      | true       | `""`    | `"00:00"`            | 95:85 | yes | false  |
| 11  | 20:08:51 | `final-confirmed`    | false      | `""`    | `"00:00"`            | 95:85 | yes | true   |

Notes:

- 01: Header, Boxscore, PlayByPlay and Points answer 200 with an empty body.
- 04, 06 and 09 look the same in Header (`Live` true, `Quarter` "",
  `"00:00"`): tell them apart with PlayByPlay (`ActualQuarter`, `"EP"` end of
  period, `"EG"`) or game-v2, not with Header alone.
- 07: the clock showed `07:38` from 19:23:45 to 19:26:45 (timeout / review).
