# Play-by-play fixtures

Finished games, raw API bodies copied byte for byte, never parsed or formatted.
Git keeps them exact (`-text` in `.gitattributes`), Prettier ignores this
folder. Tests: `lib/stats/pbp/pbp.test.ts`, which also reads
`fixtures/live/144/11-final-confirmed-*` (ULK–RED 95:85).

| Folder | Game                                   | Source                                                                                      |
| ------ | -------------------------------------- | ------------------------------------------------------------------------------------------- |
| `176/` | IST–MIL 72:77, 2026-12-18              | last cycle of the live recording, `fixtures/live-raw/176/20261218T200618Z-*` (gitignored)   |
| `112/` | ZAL–MUN 117:114 after **one overtime** | downloaded 2026-12-23 22:42 UTC, five weeks after the game                                  |

Files: `playbyplay`, `points` (`live.euroleague.net/api/PlayByPlay`, `/Points`),
`stats-v3` (`/v3/.../games/{code}/stats`: starters and the official +/-).

- 112 is the only recorded overtime. Its box score is a minute off for the six
  players substituted at 05:00, right before the overtime (three have 60 s too
  little, three 60 s too much); +/- is right for all 24.
- Two overtimes were never recorded; the tests use hand-made plays for that.

SHA-256:

```
12f3fe2574cbadd945a5c656304fcabbfee4f1fa573b539f840389ec50445dda  112/playbyplay.json
54183f8a7bb1ad99ac1292936a3e146b318f252976cc79cb20c53a2bc9154983  112/points.json
a05e93b2b5f80444a5cf56ec8ace4dbdab66c600b71cd63808c9401cf68e4f79  112/stats-v3.json
972177ebe7f4b80e483d216edf90af1bf5f051106904539207cd6cae5ce39844  176/playbyplay.json
3f53a1adbc62ca435bed61719154aba7975ccf4ba535d133d8d30d182788eb79  176/points.json
5d508a53b3488fbf5ecd8d5e48af894246a313ea9212540104f0d208544db000  176/stats-v3.json
```
