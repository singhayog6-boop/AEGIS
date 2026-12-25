#!/usr/bin/env python3
"""Score one analysis output against a bench ground truth.

Usage:
    python bench/score.py B01-landing --output path/to/output.sarif

Accepted outputs: the AEGIS JSON envelope (format "aegis-findings/1") or
SARIF 2.1.0. Metrics follow the specification (Part 10.3) where they are
measurable today: recall of planted bugs, precision against the planted set,
and evidence-valid rate. Type/verdict metrics are reported as not evaluated
until the output carries those fields.
"""
import argparse
import json
import sys
from pathlib import Path

BENCH_ROOT = Path(__file__).resolve().parent


def load_output(path):
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    items = []
    if data.get("format") == "aegis-findings/1":
        for finding in data.get("findings", []):
            items.append({
                "id": finding.get("id", ""),
                "files": [str(f).replace("\\", "/") for f in finding.get("affectedFiles", [])],
                "text": " ".join(str(finding.get(k, "")) for k in ("title", "detectionMethod", "category")),
                "evidence": finding.get("evidenceIds") or [],
            })
        return items
    if data.get("version") == "2.1.0":
        for run in data.get("runs", []):
            for result in run.get("results", []):
                locations = result.get("locations", [])
                files = [
                    str(loc.get("physicalLocation", {}).get("artifactLocation", {}).get("uri", "")).replace("\\", "/")
                    for loc in locations
                ]
                items.append({
                    "id": result.get("ruleId", ""),
                    "files": [f for f in files if f],
                    "text": " ".join([str(result.get("ruleId", "")), str(result.get("message", {}).get("text", ""))]),
                    "evidence": [result.get("fingerprints", {}).get("aegis/v1", "")],
                })
        return items
    raise SystemExit("Unsupported output format: need aegis-findings/1 JSON or SARIF 2.1.0.")


def matches(planted, finding):
    where = str(planted.get("where", "")).replace("\\", "/")
    if where and any(f == where or f.endswith("/" + where) or where.endswith("/" + f) for f in finding["files"]):
        return True
    hint = str(planted.get("rule_hint", "")).lower()
    return bool(hint) and hint in finding["text"].lower()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("project", help="Bench project folder name, e.g. B01-landing")
    parser.add_argument("--output", required=True, help="Analysis output (SARIF or AEGIS JSON)")
    args = parser.parse_args()

    project_dir = BENCH_ROOT / args.project
    truth = json.loads((project_dir / "ground_truth.json").read_text(encoding="utf-8"))
    items = load_output(args.output)
    planted = truth.get("planted", [])

    matched = set()
    found = []
    for bug in planted:
        hit = next((i for i, finding in enumerate(items) if i not in matched and matches(bug, finding)), None)
        if hit is not None:
            matched.add(hit)
            found.append(bug["id"])

    recall = len(matched) / len(planted) if planted else 1.0
    precision = len(matched) / len(items) if items else 1.0
    evidence_valid = sum(1 for item in items if any(item["evidence"])) / len(items) if items else 1.0

    print(f"Project: {truth.get('project', args.project)}  ({len(items)} findings, {len(planted)} planted)")
    print(f"  Recall of planted bugs:     {recall:.2f}  ({len(matched)}/{len(planted)}: {', '.join(found) or 'none'})")
    print(f"  Precision (planted set):    {precision:.2f}  (unmatched findings may still be real; the ground truth lists planted bugs only)")
    print(f"  Evidence-valid rate:        {evidence_valid:.2f}")
    print(f"  Type match:                 not evaluated (output carries no type)")
    print(f"  Verdict match:              not evaluated (output carries no verdict)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
