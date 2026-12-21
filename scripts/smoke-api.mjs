import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const api = process.env.PILOTFLOW_API_URL || 'http://localhost:5037';
if (!['localhost', '127.0.0.1'].includes(new URL(api).hostname)) {
  throw new Error('Smoke creates persistent test analyses. Use a local test API.');
}
const issuer = process.env.PILOTFLOW_ISSUER || 'http://localhost:18080/auth/realms/pilot-flow';
const credentials = JSON.parse(
  readFileSync(
    new URL('../../pilot-flow-backend/.local/settings.json', import.meta.url),
    'utf8',
  ).replace(/^\uFEFF/, ''),
);
const tokenResponse = await fetch(`${issuer}/protocol/openid-connect/token`, {
  method: 'POST',
  body: new URLSearchParams({
    grant_type: 'password',
    client_id: 'pilot-flow-api',
    username: credentials.username,
    password: credentials.password,
  }),
});
assert.equal(tokenResponse.status, 200, 'Local Keycloak login');
const { access_token: token } = await tokenResponse.json();
const contract = JSON.parse(readFileSync(new URL('../openapi.json', import.meta.url), 'utf8'));
const example = JSON.parse(
  readFileSync(new URL('../control-example.json', import.meta.url), 'utf8'),
);
const operations = Object.entries(contract.paths).flatMap(([path, methods]) =>
  Object.entries(methods)
    .filter(([, operation]) => operation.operationId)
    .map(([method, operation]) => ({
      method: method.toUpperCase(),
      path,
      id: operation.operationId,
      pattern: new RegExp(`^${path.replace(/\{\w+\}/g, '[^/]+')}$`),
    })),
);
const covered = new Set();
let etag;
async function request(method, path, body, expected, revision = etag) {
  const headers = { Authorization: `Bearer ${token}` };
  if (body !== undefined && body !== null) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && revision) headers['If-Match'] = revision;
  const response = await fetch(`${api}/api/v1${path}`, {
    method,
    headers,
    body: body == null ? undefined : JSON.stringify(body),
  });
  if (response.status !== expected) {
    const problem = await response.json();
    throw new Error(
      `${method} ${path}: ${response.status}; ${JSON.stringify(problem.issues ?? problem.code)}`,
    );
  }
  const operation = operations.find(
    (operation) => operation.method === method && operation.pattern.test(path.split('?')[0]),
  );
  assert.ok(operation, `Documented operation: ${method} ${path}`);
  covered.add(operation.id);
  if (method !== 'GET' && response.ok) etag = response.headers.get('etag') ?? etag;
  if (response.status === 204) return null;
  if (response.headers.get('content-type')?.includes('application/pdf')) {
    const bytes = Buffer.from(await response.arrayBuffer());
    assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
    assert.ok(bytes.length > 1000);
    return null;
  }
  return response.json();
}
const get = (path) => request('GET', path, undefined, 200);
const post = (path, body) => request('POST', path, body, 201);
const put = (path, body) => request('PUT', path, body, 200);
const remove = (path) => request('DELETE', path, undefined, 204);
const anonymous = await fetch(`${api}/api/v1/me`);
assert.equal(anonymous.status, 401);
await get('/me');
// Validate the real admin endpoint without publishing a new global rule set.
const scoringPath = '/admin/scoring-rules';
const activeRules = await get(scoringPath);
const rejected = await request(
  'PUT',
  scoringPath,
  { ...activeRules, formulas: { ...activeRules.formulas, load: 'unknownVariable' } },
  422,
);
assert.ok(rejected.issues.some((issue) => issue.path === '/formulas/load'));
assert.deepEqual(await get(scoringPath), activeRules);
await get(`/rules/${example.version.rulesVersion}`);
const analysis = await post('/analyses', {
  data: { ...example.version.data, title: `MVP smoke ${new Date().toISOString()}` },
});
const analysisPath = `/analyses/${analysis.id}`;
const versionPath = `${analysisPath}/versions/${analysis.version.id}`;
await get('/analyses?offset=0&limit=1&q=MVP');
await get(analysisPath);
await get(`${analysisPath}/versions`);
await get(versionPath);
const stale = etag;
await put(versionPath, analysis.version.data);
await request('PUT', versionPath, analysis.version.data, 412, stale);

const operationIds = new Map();
for (const operation of example.operations) {
  const created = await post(`${versionPath}/operations`, operation.data);
  operationIds.set(operation.id, created.id);
}
await get(`${versionPath}/operations`);
const operationPath = `${versionPath}/operations/${operationIds.values().next().value}`;
const operation = await get(operationPath);
await put(operationPath, operation.data);
const temporaryOperation = await post(`${versionPath}/operations`, {
  ...operation.data,
  name: 'Temporary smoke operation',
});
await remove(`${versionPath}/operations/${temporaryOperation.id}`);

const productIds = new Map();
for (const product of example.products) {
  const created = await post(`${versionPath}/products`, product.data);
  productIds.set(product.id, created.id);
}
await get(`${versionPath}/products?offset=0&limit=1&completeness=all`);
const productPath = `${versionPath}/products/${productIds.values().next().value}`;
const product = await get(productPath);
await put(productPath, product.data);
const temporaryProduct = await post(`${versionPath}/products`, {
  ...product.data,
  name: 'Temporary smoke product',
});
await remove(`${versionPath}/products/${temporaryProduct.id}`);

function remapRoute(route) {
  return {
    steps: route.steps.map((step) => ({
      ...step,
      occurrenceId: randomUUID(),
      operationId: operationIds.get(step.operationId),
    })),
  };
}
for (const productRoute of example.productRoutes) {
  await put(
    `${versionPath}/products/${productIds.get(productRoute.productId)}/route`,
    remapRoute(productRoute.route),
  );
}
await get(`${productPath}/route`);
await get(`${versionPath}/family-suggestions`);
const familyIds = new Map();
const assignments = [];
const families = [];
for (const family of example.families) {
  const data = { ...family.data, confirmed: false, route: remapRoute(family.data.route) };
  const created = await post(`${versionPath}/families`, data);
  familyIds.set(family.id, created.id);
  families.push({ id: created.id, data });
  for (const productId of family.productIds)
    assignments.push({ productId: productIds.get(productId), familyId: created.id });
}
await get(`${versionPath}/families`);
await get(`${versionPath}/families/${families[0].id}`);
const temporaryFamily = await post(`${versionPath}/families`, {
  ...families[0].data,
  name: 'Temporary smoke family',
  route: { steps: [] },
});
await remove(`${versionPath}/families/${temporaryFamily.id}`);
await get(`${productPath}/assignment-options`);
await put(`${versionPath}/assignments`, { assignments, reason: 'MVP smoke' });
for (const family of families)
  await put(`${versionPath}/families/${family.id}`, { ...family.data, confirmed: true });
for (const metric of example.metrics) {
  const path = `${versionPath}/families/${familyIds.get(metric.familyId)}/metrics`;
  await get(path);
  await put(path, {
    ...metric.data,
    loadActual: null,
    loadCapacity: null,
    loadUnit: null,
    directLaborHours: null,
    outputQuantity: null,
  });
}
await get(`${versionPath}/evaluation`);
await get(`${versionPath}/family-matrix`);
await get(`${versionPath}/direct-selection-options`);
await put(`${versionPath}/selection`, {
  ...example.selection,
  familyId: familyIds.get(example.selection.familyId),
});
await get(`${versionPath}/selection`);
await put(`${versionPath}/protocol`, example.protocol);
await get(`${versionPath}/protocol`);
const validation = await get(`${versionPath}/validation`);
assert.equal(validation.canFinalize, true, JSON.stringify(validation.issues));
const preview = await get(`${versionPath}/protocol-preview`);
assert.equal(preview.ready, true);
for (const document of ['bundle', 'protocol', 'familyMatrix', 'selectionMatrix'])
  await get(`${versionPath}/export?document=${document}`);
const decision = await post(`${versionPath}/finalize`, null);
assert.match(decision.snapshotSha256, /^[a-f0-9]{64}$/);
await get(`${analysisPath}/decisions`);
const saved = await get(`${analysisPath}/decisions/${decision.id}`);
assert.equal(saved.snapshotSha256, decision.snapshotSha256);
for (const document of ['bundle', 'protocol', 'familyMatrix', 'selectionMatrix'])
  await get(`${analysisPath}/decisions/${decision.id}/export?document=${document}`);
const fork = await post(`${versionPath}/fork`, { reason: 'MVP regression: new draft' });
assert.equal(fork.state, 'draft');
assert.notEqual(fork.id, analysis.version.id);
const versions = await get(`${analysisPath}/versions`);
assert.equal(versions.total, 2);
const missing = operations.filter((operation) => !covered.has(operation.id));
assert.deepEqual(missing, [], 'All API operations covered');
mkdirSync(new URL('../.local/', import.meta.url), { recursive: true });
writeFileSync(
  new URL('../.local/smoke-result.json', import.meta.url),
  JSON.stringify(
    {
      analysisId: analysis.id,
      versionId: fork.id,
      decisionId: decision.id,
      operations: [...covered].sort(),
      timestamp: new Date().toISOString(),
    },
    null,
    2,
  ),
);
console.log(
  `Passed ${covered.size}/${operations.length} operations with real JWT and PostgreSQL; 8 PDFs, finalize, fork, stale revision, anonymous 401.`,
);
