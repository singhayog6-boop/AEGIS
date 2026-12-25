import { z } from 'zod';
import type { RouteReview } from '../analysis/routeReview.ts';
import { redactSecrets } from '../security/secretRedactor.ts';

export const ruleModel = 'facebook/bart-large-mnli';
const scores = z.array(z.object({ label: z.string(), score: z.number().min(0).max(1) }));

export async function matchCloudRules(review: RouteReview, token: string, parent: AbortSignal,
  progress: (completed: number, total: number) => void) {
  const labels = review.routes.map(row => redactSecrets(row.label.split(' • ')[0]).redactedText.slice(0, 160));
  const unique = [...new Set(labels)];
  const candidates = review.rules.filter(rule => rule.text.trim());
  const result = { model: ruleModel, completed: 0, total: candidates.length, calls: 0, matches: 0, reason: '' };
  if (!unique.length || !candidates.length) {
    result.reason = 'Matching needs both route labels and README candidates.';
    return result;
  }
  const deadline = AbortSignal.timeout(120000);
  const maxCalls = 24;
  progress(0, result.total);
  for (const rule of candidates) {
    const matched = new Set<string>();
    for (let offset = 0; offset < unique.length; offset += 16) {
      parent.throwIfAborted();
      if (result.calls >= maxCalls || deadline.aborted) {
        result.reason = 'Cloud matching reached the per-run request or time limit.';
        return result;
      }
      const batch = unique.slice(offset, offset + 16);
      const signal = AbortSignal.any([parent, deadline, AbortSignal.timeout(25000)]);
      try {
        result.calls++;
        const response = await fetch('https://router.huggingface.co/hf-inference/models/' + ruleModel, {
          method: 'POST', redirect: 'error', signal,
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            inputs: redactSecrets(rule.text.slice(0, 800)).redactedText,
            parameters: { candidate_labels: batch, multi_label: true, hypothesis_template: 'This requirement applies to the {} operation.' },
          }),
        });
        if (!response.ok) {
          result.reason = 'Hugging Face returned HTTP ' + response.status + '.';
          return result;
        }
        const output = scores.parse(await response.json());
        if (output.length !== batch.length || new Set(output.map(item => item.label)).size !== batch.length ||
          output.some(item => !batch.includes(item.label))) throw Error('Unexpected labels');
        for (const item of output) if (item.score >= 0.7) matched.add(item.label);
      } catch {
        parent.throwIfAborted();
        result.reason = signal.aborted ? 'Cloud classification timed out.' : 'Cloud request failed or returned invalid scores.';
        return result;
      }
    }
    parent.throwIfAborted();
    review.routes.forEach((route, index) => {
      if (!matched.has(labels[index])) return;
      const reference = rule.path + ':' + rule.line;
      route.ruleRefs = [...new Set([...(route.ruleRefs ?? []), reference])];
      route.cloudRuleRefs = [...(route.cloudRuleRefs ?? []), reference];
      result.matches++;
    });
    result.completed++;
    progress(result.completed, result.total);
  }
  return result;
}
