import assert from 'node:assert/strict';
import test from 'node:test';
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
