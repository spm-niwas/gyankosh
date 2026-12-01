import assert from 'node:assert/strict';
import test from 'node:test';
import { extractScholarRoute, GET as vercelScholarGet } from '../api/scholar.mts';
import { buildScholarTargetUrl, buildUpstreamHeaders } from './scholarProxy';

test('buildScholarTargetUrl builds exact upstream URLs and injects optional PubMed key', () => {
  const params = new URLSearchParams('search=fecal+sludge&per-page=100');
  const openalexUrl = buildScholarTargetUrl('openalex', 'works', params, {});
  assert.equal(openalexUrl, 'https://api.openalex.org/works?search=fecal+sludge&per-page=100');

  const pubmedParams = new URLSearchParams('db=pubmed&term=arsenic');
  const pubmedUrl = buildScholarTargetUrl('pubmed', 'esearch.fcgi', pubmedParams, {
    NCBI_API_KEY: 'test_ncbi_key'
  });
  assert.equal(
    pubmedUrl,
    'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=arsenic&api_key=test_ncbi_key'
  );

  assert.equal(buildScholarTargetUrl('unknownrepo', 'works', params, {}), null);
});

test('buildUpstreamHeaders sets polite User-Agent and optional CORE bearer token', () => {
  const coreHeaders = buildUpstreamHeaders('core', { CORE_API_KEY: 'core_secret' });
  assert.equal(coreHeaders.Authorization, 'Bearer core_secret');
  assert.ok(coreHeaders['User-Agent'].includes('SPM-NIWAS-Gyankosh'));

  const orcidHeaders = buildUpstreamHeaders('orcid', {});
  assert.equal(orcidHeaders.Accept, 'application/json');
  assert.equal(orcidHeaders.Authorization, undefined);
});

test('extractScholarRoute handles Vercel __scholar_path rewrite and direct pathname routes', () => {
  const r1 = extractScholarRoute(
    'https://example.vercel.app/api/scholar?__scholar_path=openalex/works&search=fecal+sludge&per-page=100'
  );
  assert.equal(r1.repo, 'openalex');
  assert.equal(r1.restPath, 'works');
  assert.equal(r1.searchParams.get('search'), 'fecal sludge');
  assert.equal(r1.searchParams.get('__scholar_path'), null);

  const r2 = extractScholarRoute(
    'https://example.vercel.app/api/scholar?__scholar_path=orcid&__scholar_path=0000-0002-4069-227X&__scholar_path=works'
  );
  assert.equal(r2.repo, 'orcid');
  assert.equal(r2.restPath, '0000-0002-4069-227X/works');

  const r3 = extractScholarRoute(
    'https://example.vercel.app/api/scholar/crossref/works?query=wash&rows=50'
  );
  assert.equal(r3.repo, 'crossref');
  assert.equal(r3.restPath, 'works');
  assert.equal(r3.searchParams.get('rows'), '50');

  const r4 = extractScholarRoute(
    'https://example.vercel.app/api/scholar?__scholar_path=openalex/works/https://doi.org/10.1016/j.watres.2020'
  );
  assert.equal(r4.repo, 'openalex');
  assert.equal(r4.restPath, 'works/https://doi.org/10.1016/j.watres.2020');

  const r5 = extractScholarRoute(
    'https://example.vercel.app/api/scholar?__scholar_path=doaj/search/articles/100%25%ZZ'
  );
  assert.equal(r5.repo, 'doaj');
  assert.equal(r5.restPath, 'search/articles/100%%ZZ');
});

test('Vercel api/scholar.mts GET returns 404 JSON for unknown repository', async () => {
  const res = await vercelScholarGet(
    new Request('https://example.vercel.app/api/scholar?__scholar_path=invalidrepo/works')
  );
  assert.equal(res.status, 404);
  const body = (await res.json()) as { upstreamError?: boolean };
  assert.equal(body.upstreamError, true);
});
