# Benchmark index

Seeded-bug projects scored by `score.py` (spec Part 10). Each project contains
`project/` (small, runnable or analyzable source with silently planted bugs)
and `ground_truth.json` (planted bugs with rule hints, locations and expected verdict).

| ID | Folder | Type | Planted bugs | Expected verdict |
| --- | --- | --- | --- | --- |
| B01 | `B01-landing` | T1 landing page | client-side API key, dead waitlist form, SQL concatenation, eval on request body, wildcard CORS with credentials | RED |
| B02 | `B02-api` | T13 API service | swallowed exception, env var missing from the template | AMBER |

The specification asks for 12 projects to start and 40-60 later; 2 exist so far.

## Running

Generate an output with the headless CLI (isolated data directory, so your real
workspace database is not touched):

```powershell
$env:AEGIS_DATA_DIR = "$env:TEMP\aegis-bench"
npm.cmd run analyze -- --path bench/B01-landing/project --out bench/B01-landing/output.sarif
```

Then score it:

```powershell
python bench/score.py B01-landing --output bench/B01-landing/output.sarif
```

`score.py` accepts SARIF 2.1.0 or the AEGIS JSON envelope. Recall of planted
bugs, precision against the planted set and the evidence-valid rate are
reported now; type and verdict accuracy stay "not evaluated" until the
detector and verdict engine exist (phases B6 and B11).
