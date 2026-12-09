import test from 'node:test';
import assert from 'node:assert/strict';
import https from 'node:https';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { createAccessServer } from '../server.mjs';

// Disposable certificate generated in memory; never imported into a trust store.
const fixture = JSON.parse(execFileSync('pwsh', ['-NoProfile', '-Command', `
  $rsa = [Security.Cryptography.RSA]::Create(2048)
  $request = [Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=localhost', $rsa, [Security.Cryptography.HashAlgorithmName]::SHA256, [Security.Cryptography.RSASignaturePadding]::Pkcs1)
  $san = [Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
  $san.AddDnsName('localhost')
  $request.CertificateExtensions.Add($san.Build())
  $cert = $request.CreateSelfSigned([DateTimeOffset]::UtcNow.AddMinutes(-1), [DateTimeOffset]::UtcNow.AddHours(1))
  @{pfx=[Convert]::ToBase64String($cert.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx));ca=$cert.ExportCertificatePem()} | ConvertTo-Json -Compress
  $cert.Dispose()
  $rsa.Dispose()
`], { encoding: 'utf8' }));
const tls = { pfx: Buffer.from(fixture.pfx, 'base64') };
const ca = fixture.ca;

function request(port, path, { method = 'GET', headers = {}, body = '' } = {}) {
  return new Promise((resolve, reject) => {
    const req = https.request({ hostname: 'localhost', servername: 'localhost', port, path, ca, method, headers: { host: 'localhost:7443', ...headers } }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString() }));
    });
    req.on('error', reject); req.end(body);
  });
}
async function start(server) { server.listen(0, '127.0.0.1'); await once(server, 'listening'); return server.address().port; }
async function stop(server) { const done = once(server, 'close'); server.close(); server.closeAllConnections(); await done; }

test('HTTPS gateway enforces route, host, origin, CSRF forwarding and cookie preservation', async () => {
  const received = [];
  const upstream = https.createServer(tls, (req, res) => {
    received.push({ path: req.url, cookie: req.headers.cookie, csrf: req.headers['x-csrf-token'], forwardedFor: req.headers['x-forwarded-for'] });
    res.setHeader('Set-Cookie', ['auth=synthetic; HttpOnly; Secure; SameSite=Strict; Path=/', 'csrf=synthetic; Secure; SameSite=Strict; Path=/']);
    res.setHeader('Content-Type', 'application/json');
    res.end('{"token":"synthetic"}');
  });
  const upstreamPort = await start(upstream);
  const gateway = createAccessServer({ tls, ca, upstream: `https://localhost:${upstreamPort}` });
  const port = await start(gateway);
  try {
    const page = await request(port, '/');
    assert.equal(page.status, 200);
    assert.match(page.body, /lang="es"/);
    assert.match(page.headers['content-security-policy'], /frame-ancestors 'none'/);
    assert.equal(page.headers['cache-control'], 'no-store');
    assert.equal((await request(port, '/', { headers: { host: 'evil.test' } })).status, 421);
    assert.equal((await request(port, '/api/users')).status, 404);
    assert.equal((await request(port, '/api/auth/login')).status, 405);
    assert.equal((await request(port, '/../server.mjs')).status, 404);
    assert.equal((await request(port, '/api/auth/login', { method: 'POST', headers: { origin: 'https://evil.test' } })).status, 403);
    assert.equal((await request(port, '/api/auth/login', { method: 'POST', headers: { origin: 'https://localhost:7443', 'content-type': 'text/plain' } })).status, 415);
    assert.equal((await request(port, '/api/auth/logout', { method: 'POST', headers: { origin: 'https://localhost:7443', 'content-length': '8193' }, body: 'x'.repeat(8193) })).status, 413);
    assert.equal(received.length, 0);
    const org5a='11111111-1111-4111-8111-111111111111',pb5a='22222222-2222-4222-8222-222222222222';
    for(const path of ['/api/playbooks/public?skip=0&limit=50',`/api/organizations/${org5a}/playbooks/published`,`/api/playbooks/public/${pb5a}/current`]){
      assert.equal((await request(port,path,{headers:{cookie:'auth=catalog-reader'}})).status,200);
      assert.equal(received.at(-1).cookie,'auth=catalog-reader');
      assert.equal((await request(port,path,{method:'POST'})).status,405);
    }
    for(const path of ['/api/platform/playbooks?force=true','/api/playbooks/public?includeDraft=true',`/api/organizations/${org5a}/playbooks/${pb5a}/versions?afterNumber=-1`])assert.equal((await request(port,path)).status,404);

    const publicAuthorRoot='/api/platform/playbooks';
    const publicAuthorHeaders={origin:'https://localhost:7443','content-type':'application/json','x-csrf-token':'qa-public-author'};
    const publicDraftPayload=JSON.stringify({title:'Public draft',description:'x'.repeat(50000)});
    assert.equal((await request(port,publicAuthorRoot,{method:'POST',headers:publicAuthorHeaders,body:publicDraftPayload})).status,200);
    assert.equal(received.at(-1).path,publicAuthorRoot);
    assert.equal(received.at(-1).csrf,'qa-public-author');
    assert.equal((await request(port,publicAuthorRoot+'/'+pb5a+'/draft',{method:'PUT',headers:publicAuthorHeaders,body:publicDraftPayload})).status,200);
    assert.equal((await request(port,publicAuthorRoot,{method:'POST',headers:publicAuthorHeaders,body:'x'.repeat(1048577)})).status,413);
    assert.equal((await request(port,publicAuthorRoot+'?force=true',{method:'POST',headers:publicAuthorHeaders,body:'{}'})).status,405);

    received.length=0; // Catalog assertions above own their request receipts.
    const csrf = await request(port, '/api/auth/csrf', { headers: { cookie: 'auth=synthetic' } });
    assert.equal(csrf.status, 200);
    assert.equal(csrf.headers['set-cookie'].length, 2);
    assert.match(csrf.headers['set-cookie'][0], /HttpOnly; Secure; SameSite=Strict/);
    await request(port, '/api/auth/logout', { method: 'POST', headers: { origin: 'https://localhost:7443', 'x-csrf-token': 'synthetic' } });
    assert.equal(received[0].cookie, 'auth=synthetic');
    assert.equal(received[1].csrf, 'synthetic');
    // The client address comes from the socket; a spoofed client header never reaches the API.
    assert.equal(received[0].forwardedFor, '127.0.0.1');
    await request(port, '/api/auth/csrf', { headers: { 'x-forwarded-for': '203.0.113.7' } });
    assert.equal(received.at(-1).forwardedFor, '127.0.0.1');
    received.pop();
    const incidentPath='/api/organizations/11111111-1111-1111-1111-111111111111/incidents?skip=50&limit=50';
    assert.equal((await request(port, incidentPath)).status, 200);
    assert.equal(received[2].path, incidentPath);
    assert.equal((await request(port, incidentPath, {method:'POST',headers:{origin:'https://localhost:7443'}})).status, 405);
    assert.equal((await request(port, incidentPath+'&skip=0')).status,404);
    const writePath=incidentPath.split('?')[0];
    const payload=JSON.stringify({categoryId:'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',title:'QA',description:'文'.repeat(4000)});
    assert.equal((await request(port,writePath,{method:'POST',headers:{origin:'https://evil.test','content-type':'application/json'},body:payload})).status,403);
    assert.equal((await request(port,writePath,{method:'POST',headers:{origin:'https://localhost:7443','content-type':'text/plain'},body:payload})).status,415);
    assert.equal((await request(port,writePath,{method:'POST',headers:{origin:'https://localhost:7443','content-type':'application/json','x-csrf-token':'qa-create'},body:payload})).status,200);
    assert.equal(received.at(-1).csrf,'qa-create');
    assert.equal((await request(port,writePath,{method:'POST',headers:{origin:'https://localhost:7443','content-type':'application/json'},body:'x'.repeat(32769)})).status,413);
    assert.equal((await request(port,writePath+'/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',{method:'PUT'})).status,403);
    const detailPath=writePath+'/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
    assert.equal((await request(port,detailPath,{method:'PUT',headers:{origin:'https://localhost:7443','content-type':'application/json','x-csrf-token':'qa-edit'},body:JSON.stringify({reason:'文'.repeat(2000),expectedRevision:1,description:'文'.repeat(4000),title:'QA',categoryId:'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'})})).status,200);
    assert.equal(received.at(-1).csrf,'qa-edit');
    assert.equal((await request(port,detailPath+'/assignment',{method:'PUT',headers:{origin:'https://localhost:7443','content-type':'text/plain'},body:'{}'})).status,415);
    assert.equal((await request(port,detailPath,{method:'PUT',headers:{origin:'https://localhost:7443','content-type':'application/json'},body:'x'.repeat(49153)})).status,413);
    assert.equal((await request(port,detailPath+'/edit-context')).status,200);
    assert.equal((await request(port,detailPath+'/assignees?skip=0&limit=50')).status,200);
    assert.equal((await request(port,writePath.replace('/incidents','/memberships/invented'))).status,404);
    const organizationPath='/api/organizations';
    const memberships=writePath.replace('/incidents','/memberships');
    const member=memberships+'/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
    const json={'content-type':'application/json'};
    const local={...json,origin:'https://localhost:7443','x-csrf-token':'qa-membership'};
    assert.equal((await request(port,organizationPath+'/administration-context')).status,200);
    assert.equal((await request(port,memberships+'?scope=all')).status,404);
    assert.equal((await request(port,member,{method:'PATCH',headers:{...json,origin:'https://evil.test'},body:'{}'})).status,403);
    assert.equal((await request(port,member,{method:'PATCH',headers:{origin:'https://localhost:7443','content-type':'text/plain'},body:'{}'})).status,415);
    assert.equal((await request(port,member,{method:'PATCH',headers:local,body:'{"role":"Viewer","status":"Active","expectedUpdatedAt":null}'})).status,200);
    assert.equal(received.at(-1).csrf,'qa-membership');
    assert.equal((await request(port,organizationPath+'?public=true',{method:'POST',headers:local,body:'{}'})).status,405);
    assert.equal((await request(port,'/api/users')).status,404);
    const assetPath=detailPath+'/assets/reported';
    assert.equal((await request(port,assetPath,{method:'POST',headers:{origin:'https://evil.test','content-type':'application/json'},body:'{}'})).status,403);
    assert.equal((await request(port,assetPath,{method:'POST',headers:{origin:'https://localhost:7443','content-type':'application/json','x-csrf-token':'qa-asset'},body:JSON.stringify({reportedName:'文'.repeat(200),reportedContext:'文'.repeat(2000),reason:'文'.repeat(2000)})})).status,200);
    assert.equal(received.at(-1).csrf,'qa-asset');
    const capabilityPath=detailPath+'/capabilities/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
    assert.equal((await request(port,capabilityPath,{method:'PUT',headers:{origin:'https://evil.test','content-type':'application/json'},body:'{}'})).status,403);
    assert.equal((await request(port,capabilityPath,{method:'PUT',headers:{origin:'https://localhost:7443','content-type':'application/json','x-csrf-token':'qa-capability'},body:JSON.stringify({availability:null,limitations:'文'.repeat(2000),reason:'文'.repeat(2000),expectedRevision:1,expectedCatalogRevision:1,expectedOrganizationCapabilityRevision:0})})).status,200);
    assert.equal(received.at(-1).csrf,'qa-capability');
    const impactPath=detailPath+'/impact';
    assert.equal((await request(port,impactPath,{method:'GET'})).status,405);
    assert.equal((await request(port,impactPath,{method:'PUT',headers:{origin:'https://evil.test','content-type':'application/json'},body:'{}'})).status,403);
    assert.equal((await request(port,impactPath,{method:'PUT',headers:{origin:'https://localhost:7443','content-type':'text/plain'},body:'{}'})).status,415);
    assert.equal((await request(port,impactPath,{method:'PUT',headers:{origin:'https://localhost:7443','content-type':'application/json','x-csrf-token':'qa-cia'},body:JSON.stringify({confidentialityImpact:'None',integrityImpact:null,availabilityImpact:'High',reason:'文'.repeat(2000),expectedRevision:1})})).status,200);
    assert.equal(received.at(-1).csrf,'qa-cia');
    const contextPath=detailPath+'/context';
    assert.equal((await request(port,contextPath,{method:'GET'})).status,405);
    assert.equal((await request(port,contextPath,{method:'PUT',headers:{origin:'https://evil.test','content-type':'application/json'},body:'{}'})).status,403);
    assert.equal((await request(port,contextPath,{method:'PUT',headers:{origin:'https://localhost:7443','content-type':'text/plain'},body:'{}'})).status,415);
    assert.equal((await request(port,contextPath,{method:'PUT',headers:{origin:'https://localhost:7443','content-type':'application/json','x-csrf-token':'qa-context'},body:JSON.stringify({scope:null,operationalImpact:'None',reason:'文'.repeat(2000),expectedRevision:1})})).status,200);
    assert.equal(received.at(-1).csrf,'qa-context');
    const criticalityPath=detailPath+'/criticality';
    assert.equal((await request(port,criticalityPath,{method:'GET'})).status,405);
    assert.equal((await request(port,criticalityPath,{method:'PUT',headers:{origin:'https://evil.test','content-type':'application/json'},body:'{}'})).status,403);
    assert.equal((await request(port,criticalityPath,{method:'PUT',headers:{origin:'https://localhost:7443','content-type':'text/plain'},body:'{}'})).status,415);
    assert.equal((await request(port,criticalityPath,{method:'PUT',headers:{origin:'https://localhost:7443','content-type':'application/json','x-csrf-token':'qa-criticality'},body:JSON.stringify({assessedCriticality:'Low',reevaluationJustification:'文'.repeat(2000),reason:'文'.repeat(2000),expectedRevision:1})})).status,200);
    assert.equal(received.at(-1).csrf,'qa-criticality');
    const severityPath=detailPath+'/severity';
    assert.equal((await request(port,severityPath,{method:'GET'})).status,405);
    assert.equal((await request(port,severityPath,{method:'PUT',headers:{origin:'https://evil.test','content-type':'application/json'},body:'{}'})).status,403);
    assert.equal((await request(port,severityPath,{method:'PUT',headers:{origin:'https://localhost:7443','content-type':'application/json','x-csrf-token':'qa-severity'},body:JSON.stringify({reason:'文'.repeat(2000),expectedRevision:1})})).status,200);
    assert.equal(received.at(-1).csrf,'qa-severity');
      const readinessPath=detailPath+'/closure-readiness';
      assert.equal((await request(port,readinessPath)).status,200);
      assert.equal((await request(port,readinessPath,{method:'PUT',headers:{origin:'https://localhost:7443','content-type':'application/json'},body:'{}'})).status,405);
      assert.equal((await request(port,detailPath+'/state',{method:'PUT',headers:{origin:'https://evil.test','content-type':'application/json'},body:'{}'})).status,403);
      assert.equal((await request(port,detailPath+'/state',{method:'PUT',headers:{origin:'https://localhost:7443','content-type':'application/json','x-csrf-token':'qa-workflow'},body:JSON.stringify({targetState:'Resolved',resolution:'文'.repeat(4000),reason:'文'.repeat(2000),expectedRevision:4})})).status,200);
      assert.equal(received.at(-1).csrf,'qa-workflow');
      const riskPath=detailPath+'/closure-risk-reviews';
      assert.equal((await request(port,riskPath+'?afterRevision=0&limit=50')).status,200);
      assert.equal((await request(port,riskPath,{method:'POST',headers:{origin:'https://evil.test','content-type':'application/json'},body:'{}'})).status,403);
      assert.equal((await request(port,riskPath,{method:'PUT',headers:{origin:'https://localhost:7443','content-type':'application/json'},body:'{}'})).status,405);
      assert.equal((await request(port,riskPath,{method:'POST',headers:{origin:'https://localhost:7443','content-type':'application/json','x-csrf-token':'qa-risk'},body:JSON.stringify({acceptResidualRisk:false,assessment:'文'.repeat(4000),reason:'文'.repeat(2000),selfReview:true,selfReviewJustification:'文'.repeat(2000),expectedIncidentRevision:8,expectedClosureContext:'qa-context'})})).status,200);
      assert.equal(received.at(-1).csrf,'qa-risk');
      const closurePath=detailPath+'/closure-requests';
      assert.equal((await request(port,closurePath)).status,405);
      assert.equal((await request(port,closurePath,{method:'POST',headers:{origin:'https://evil.test','content-type':'application/json'},body:'{}'})).status,403);
      assert.equal((await request(port,closurePath,{method:'POST',headers:{origin:'https://localhost:7443','content-type':'application/json','x-csrf-token':'qa-request'},body:JSON.stringify({reason:'文'.repeat(2000),expectedRevision:9,expectedClosureContext:'qa-context'})})).status,200);
      assert.equal(received.at(-1).csrf,'qa-request');
      assert.equal((await request(port,closurePath+'/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',{method:'PUT',headers:{origin:'https://localhost:7443','content-type':'application/json','x-csrf-token':'qa-decision'},body:JSON.stringify({approve:true,selfApproval:true,selfApprovalJustification:'文'.repeat(2000),reason:'文'.repeat(2000),expectedRevision:10,expectedClosureContext:'qa-context'})})).status,200);
      assert.equal(received.at(-1).csrf,'qa-decision');







    assert.equal((await request(port,writePath.replace('/incidents','/capabilities')+'/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',{method:'PUT',headers:{origin:'https://localhost:7443','content-type':'application/json'},body:'{}'})).status,200);
    assert.equal((await request(port,assetPath,{method:'POST',headers:{origin:'https://localhost:7443','content-type':'application/json'},body:'x'.repeat(32769)})).status,413);
    assert.equal((await request(port,writePath.replace('/incidents','/assets'),{method:'POST',headers:{origin:'https://localhost:7443','content-type':'application/json'},body:'{}'})).status,200);


  } finally { await stop(gateway); await stop(upstream); }
});

test('untrusted upstream certificate is rejected with a generic service error', async () => {
  const upstream = https.createServer(tls, (_req, res) => res.end('{}'));
  const upstreamPort = await start(upstream);
  const gateway = createAccessServer({ tls, upstream: `https://localhost:${upstreamPort}` });
  const port = await start(gateway);
  try {
    const result = await request(port, '/api/auth/csrf');
    assert.equal(result.status, 502);
    assert.equal(result.body, '{"error":"service_unavailable"}');
  } finally { await stop(gateway); await stop(upstream); }
});
