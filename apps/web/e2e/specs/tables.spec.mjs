import {test,expect} from '@playwright/test';
import {readFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const fixture=JSON.parse(readFileSync(process.env.OPENIRP_E2E_FIXTURE,'utf8').replace(/^\uFEFF/,''));
async function login(page,email='qa-admin@openirp.example.test'){
 await page.goto('/');await page.locator('#email').fill(email);await page.locator('#password').fill('QAOnly!Frontend2026');await page.locator('#login-form button[type=submit]').click();await expect(page.locator('#home-view')).toBeVisible();
 if(email.startsWith('qa-admin')){await page.locator('#organization-select').selectOption(fixture.organization);await expect(page.locator('#metric-count')).toHaveText('51');}
}
async function headerCoversRows(region){
 await region.scrollIntoViewIfNeeded();await region.evaluate(el=>{el.scrollTop=280;});
 const result=await region.evaluate(el=>{const th=el.querySelector('th'),a=el.getBoundingClientRect(),b=th.getBoundingClientRect();return {scroll:el.scrollTop,top:b.top-a.top,covered:document.elementFromPoint(b.left+20,b.top+10)?.closest('th')===th};});
 expect(result.scroll).toBeGreaterThan(0);expect(Math.abs(result.top)).toBeLessThan(2);expect(result.covered).toBe(true);
}
function evidence(name){mkdirSync(resolve(fixture.artifacts,'evidencias'),{recursive:true});return resolve(fixture.artifacts,'evidencias',name);}

test('incident table has bounded pages, local filters, loading, error recovery and empty results',async({page})=>{
 await login(page);await page.locator('#nav-incidents').click();const list=page.locator('#incident-list');const size=list.getByLabel('Incidentes por página',{exact:true});
 await expect(list.locator('tbody tr')).toHaveCount(5);await expect(page.locator('#incident-previous')).toBeDisabled();
 await page.locator('#incident-next').click();await expect(page.locator('#incident-list-status')).toContainText('Registros 6–10');
 await page.locator('#incident-previous').click();await expect(page.locator('#incident-list-status')).toContainText('Registros 1–5');
 await size.selectOption('25');await expect(list.locator('tbody tr')).toHaveCount(25);await headerCoversRows(page.locator('#incident-list-table'));
 const filter=list.getByLabel('Buscar incidentes en esta página',{exact:true});await filter.fill('SIN_COINCIDENCIA');await expect(list.locator('tbody tr:visible')).toHaveCount(0);await expect(list.locator('.ux-filter-note')).toContainText('0 coincidencias');await filter.fill('');
 const match=url=>url.pathname===`/api/organizations/${fixture.organization}/incidents`;
 await page.route(match,route=>route.fulfill({status:503,contentType:'application/json',body:'{}'}));await page.locator('#incident-refresh').click();await expect(page.locator('#incident-feedback')).toContainText('No pudimos completar');await expect(list).toBeHidden();await page.unroute(match);
 await page.route(match,route=>route.fulfill({contentType:'application/json',body:JSON.stringify({items:[],nextSkip:null})}));await page.locator('#incident-refresh').click();await expect(page.locator('#incident-list-status')).toContainText('Sin registros');await expect(page.locator('#incident-previous')).toBeDisabled();await expect(page.locator('#incident-next')).toBeDisabled();await page.unroute(match);
 await page.locator('#incident-refresh').click();await expect(list.locator('tbody tr')).toHaveCount(25);
 await page.setViewportSize({width:390,height:844});await size.selectOption('5');await expect(list.locator('tbody tr')).toHaveCount(5);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('all four maintenance tables retain navigation and filters and handle loading, error and empty states',async({page})=>{
 test.setTimeout(90000);await login(page);await page.locator('#nav-maintenance').click();const scope=page.locator('#maintenance-workspace');
 async function audit(tab,label,count,path,capture=false){
  await expect(scope.locator('.maintenance-table')).toBeVisible();await scope.getByRole('button',{name:tab,exact:true}).click();
  const size=scope.getByLabel('Registros por página de '+label,{exact:true});await size.selectOption('5');await expect(scope.locator('tbody tr')).toHaveCount(5);
  await scope.getByRole('button',{name:'Página siguiente',exact:true}).click();await expect(scope.locator('p[role=status]').first()).toContainText('Página 2');
  await scope.getByRole('button',{name:'Página anterior',exact:true}).click();await expect(scope.locator('p[role=status]').first()).toContainText('Página 1');
  await size.selectOption('100');await expect(scope.locator('tbody tr')).toHaveCount(count);await headerCoversRows(scope.getByRole('region',{name:'Tabla de '+label,exact:true}));
  await scope.getByLabel('Buscar registros',{exact:true}).fill('SIN_COINCIDENCIA');await expect(scope.locator('tbody')).toContainText('Sin coincidencias');await size.selectOption('10');await expect(scope.getByLabel('Buscar registros',{exact:true})).toHaveValue('SIN_COINCIDENCIA');await scope.getByLabel('Buscar registros',{exact:true}).fill('');await size.selectOption('100');await expect(scope.locator('tbody tr')).toHaveCount(count);
  const match=url=>url.pathname===path;
  let release;const gate=new Promise(r=>release=r);await page.route(match,async route=>{await gate;await route.continue();});await scope.getByRole('button',{name:'Actualizar',exact:true}).click();await expect(scope.locator('p[role=status]').first()).toHaveText('Consultando registros…');await expect(scope.locator('.maintenance-table')).toHaveCount(0);release();await expect(scope.locator('tbody tr')).toHaveCount(count);await page.unroute(match);
  await page.route(match,route=>route.fulfill({status:503,contentType:'application/json',body:'{}'}));await scope.getByRole('button',{name:'Actualizar',exact:true}).click();await expect(scope.getByRole('button',{name:'Reintentar listado',exact:true})).toBeVisible();await expect(scope.locator('.maintenance-table')).toHaveCount(0);await page.unroute(match);await scope.getByRole('button',{name:'Reintentar listado',exact:true}).click();await expect(scope.locator('tbody tr')).toHaveCount(count);
  await page.route(match,route=>route.fulfill({contentType:'application/json',body:JSON.stringify({items:[],nextSkip:null})}));await scope.getByRole('button',{name:'Actualizar',exact:true}).click();await expect(scope.locator('tbody')).toContainText('No hay registros');await expect(scope.getByRole('button',{name:'Página siguiente',exact:true})).toBeDisabled();await page.unroute(match);await scope.getByRole('button',{name:'Actualizar',exact:true}).click();await expect(scope.locator('tbody tr')).toHaveCount(count);
  await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await expect(scope.getByRole('region',{name:'Tabla de '+label,exact:true})).toHaveAttribute('tabindex','0');
  for(const badge of await scope.locator('tbody .status-badge').all())expect(await badge.evaluate(el=>getComputedStyle(el).whiteSpace)).toBe('nowrap');
  if(capture)await scope.screenshot({path:evidence('mantenedor-movil.png')});await page.setViewportSize({width:1280,height:900});
 }
 await audit('Activos','activos',12,`/api/organizations/${fixture.organization}/assets`,true);
 await audit('Capacidades de la organización','capacidades',8,`/api/organizations/${fixture.organization}/capabilities`);
 await page.locator('#home-logout').click();await expect(page.locator('#login-form')).toBeVisible();await login(page,'qa-platform@openirp.example.test');await page.locator('#nav-maintenance').click();
 await audit('Categorías de incidentes','categorías',9,'/api/catalogs/incident-categories');
 await audit('Catálogo de capacidades','catálogo de capacidades',8,'/api/catalogs/capabilities');
});

test('version comparison paginates differences without editing content and fits mobile',async({page})=>{
 await login(page);await page.locator('#nav-playbooks').click();await page.locator('#playbook-author').click();await page.locator('#draft-list').getByRole('button',{name:new RegExp(fixture.playbookTitle)}).first().click();await page.locator('#draft-versions-load').click();await page.locator('#draft-versions-list').getByRole('button',{name:'Comparar con versión consultada',exact:true}).first().click();
 const table=page.locator('.comparison-table'),details=table.locator('..').locator('..');await expect(table.locator('tbody tr')).toHaveCount(5);const size=page.getByLabel('Diferencias por página',{exact:true});
 await expect(details.locator('.table-footer [role=status]')).toContainText('Página 1 de 4');await page.getByRole('button',{name:'Página siguiente de diferencias',exact:true}).click();await expect(details.locator('.table-footer [role=status]')).toContainText('Página 2 de 4');await page.getByRole('button',{name:'Página anterior de diferencias',exact:true}).click();await expect(details.locator('.table-footer [role=status]')).toContainText('Página 1 de 4');
 await size.selectOption('100');await expect(table.locator('tbody tr')).toHaveCount(16);await headerCoversRows(page.getByRole('region',{name:'Diferencias entre versiones',exact:true}));await details.screenshot({path:evidence('comparacion-cabecera.png')});
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await size.focus();await expect(size).toBeFocused();
});

test('the four exported report tables preserve all rows and work on screen and print',async({page})=>{
 await login(page);await page.goto(`/#incident/${fixture.organization}/${fixture.incident}/detail`);await page.getByText('Exportar informe del incidente',{exact:true}).click();const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Informe para imprimir / PDF',exact:true}).click();const download=await pending;
 const reportPath=resolve(fixture.artifacts,'report-tables.html');copyFileSync(await download.path(),reportPath);
 await page.goto(pathToFileURL(reportPath).href);await expect(page.locator('table')).toHaveCount(4);await expect(page.locator('caption')).toHaveCount(4);await expect(page.getByText('Sin registros en esta sección.',{exact:true})).toHaveCount(2);
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 for(const region of await page.locator('.report-table').all()){await expect(region).toHaveAttribute('tabindex','0');await region.focus();await expect(region).toBeFocused();}
 await page.screenshot({path:evidence('informe-tablas-movil.png'),fullPage:true});await page.emulateMedia({media:'print'});
 for(const table of await page.locator('table').all()){expect(await table.evaluate(el=>getComputedStyle(el).minWidth)).toBe('0px');expect(await table.locator('thead').evaluate(el=>getComputedStyle(el).display)).toBe('table-header-group');}
});
