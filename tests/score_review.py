"""Score previously exported audit findings against a private, synthetic answer key.

The reviewer never receives the answer key. Match by reviewed file, line range and
a caller-supplied title substring. This measures only the scored fixture.
"""
import argparse
import json
from pathlib import Path


def read_json(path):
    return json.loads(Path(path).read_text(encoding='utf-8-sig'))


def match_key(item, finding):
    if item['titleContains'].casefold() not in finding['title'].casefold():
        return False
    return any(
        span['filePath'] == item['file']
        and span['startLine'] <= item['lastLine']
        and span['endLine'] >= item['firstLine']
        for span in finding['sourceRanges']
    )


def score(answer, payload):
    findings = payload['findings'] if isinstance(payload, dict) else payload
    ordered = sorted(answer, key=lambda item: not item.get('critical'))
    candidates = {
        item['id']: [row['id'] for row in findings if match_key(item, row)]
        for item in ordered
    }
    matched = {}

    def assign(item_id, visited):
        for finding_id in candidates[item_id]:
            if finding_id in visited:
                continue
            visited.add(finding_id)
            if finding_id not in matched or assign(matched[finding_id], visited):
                matched[finding_id] = item_id
                return True
        return False

    for item in ordered:
        assign(item['id'], set())
    covered = set(matched.values())
    critical = [item for item in answer if item.get('critical')]
    confirmed = [row for row in findings if row['confidence'] == 'Confirmed']
    missed = [item['id'] for item in answer if item['id'] not in covered]
    unmatched = [row['id'] for row in confirmed if row['id'] not in matched]
    hit_count = len(answer) - len(missed)
    critical_hits = sum(item['id'] in covered for item in critical)
    return {
        'detected': hit_count,
        'planted': len(answer),
        'criticalDetected': critical_hits,
        'criticalPlanted': len(critical),
        'recall': hit_count / len(answer) if answer else None,
        'criticalRecall': critical_hits / len(critical) if critical else None,
        'unmatchedConfirmed': unmatched,
        'confirmedTotal': len(confirmed),
        'missed': missed,
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('private_key', help='JSON list of id, titleContains, file, firstLine, lastLine and optional critical')
    parser.add_argument('runs', nargs='+', help='JSON exports from each distinct analysis run')
    args = parser.parse_args()
    key = read_json(args.private_key)
    for run in args.runs:
        print(json.dumps({'run': run, **score(key, read_json(run))}))
