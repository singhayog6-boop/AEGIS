import { afterEach, expect, it, vi } from 'vitest';
import { matchCloudRules } from '../server/ai/cloudRules.ts';
import type { RouteReview } from '../server/analysis/routeReview.ts';

function fixture(): RouteReview {
  return {
    state: 'test',
    routes: [{label:'GET /topics • private.ts:3', flow:[], outcome:'', checks:[]}],
    rules: [{path:'README.md',line:2,text:'List workshop topics.'}],
  };
}
afterEach(() => vi.unstubAllGlobals());

it('scores only labels and README text and keeps source checks independent', async () => {
  const request = vi.fn(async (_url:string, _options:RequestInit) =>
    Response.json([{label:'GET /topics',score:0.88}]));
  vi.stubGlobal('fetch', request);
  const review = fixture();
  const result = await matchCloudRules(review,'fixture',new AbortController().signal,vi.fn());
  expect(result).toMatchObject({completed:1, matches:1, calls:1});
  expect(review.routes[0].cloudRuleRefs).toEqual(['README.md:2']);
  expect(request.mock.calls[0][1].body).not.toContain('private.ts');
  expect(review.routes[0].checks).toEqual([]);
});

it.each([401, 429, 503])('reports HTTP %i with zero accepted scores',async status => {
  vi.stubGlobal('fetch', async () => new Response('private provider details',{status}));
  const result = await matchCloudRules(fixture(),'fixture',new AbortController().signal,vi.fn());
  expect(result.reason).toBe('Hugging Face returned HTTP '+status+'.');
  expect(result.completed).toBe(0);
});

it('rejects unknown route labels', async () => {
  vi.stubGlobal('fetch', async () => Response.json([{label:'other',score:1}]));
  const result = await matchCloudRules(fixture(),'fixture',new AbortController().signal,vi.fn());
  expect(result.completed).toBe(0);
  expect(result.reason).toContain('invalid scores');
});
