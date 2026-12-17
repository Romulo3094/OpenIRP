import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
const fixture=JSON.parse(readFileSync(process.env.OPENIRP_E2E_FIXTURE,'utf8').replace(/^\uFEFF/,''));
async function login(page){await page.goto('/');await expect(page.locator('#login-form')).toBeVisible();await page.locator('#email').fill('qa-admin@openirp.example.test');await page.locator('#password').fill('QAOnly!Frontend2026');await page.locator('#login-form button[type=submit]').click();await expect(page.locator('#home-view')).toBeVisible();await page.locator('#organization-select').selectOption(fixture.organization);await expect(page.locator('#metric-count')).toHaveText('51');}
test('login starts, global search finds an incident beyond the visible page and navigation restores a stage',async({page})=>{
 await login(page);await page.getByLabel('Registros por página',{exact:true}).selectOption('50');await expect(page.locator('#incident-rows tr')).toHaveCount(50);
 await page.getByLabel('Texto del incidente',{exact:true}).fill('Objetivo fuera de página');await page.getByRole('button',{name:'Buscar en la organización',exact:true}).click();
 await expect(page.locator('#metric-count')).toHaveText('1');await expect(page.locator('#incident-rows tr')).toHaveCount(1);
 await page.goto(`/#incident/${fixture.organization}/${fixture.incident}/impact`);await expect(page.locator('#impact-edit')).toBeVisible();
 await page.getByRole('button',{name:/^5.*Contexto/}).click();await expect(page).toHaveURL(/\/context$/);await page.goBack();await expect(page).toHaveURL(/\/impact$/);await expect(page.locator('#impact-edit')).toBeVisible();
 await page.reload();await expect(page.locator('#impact-edit')).toBeVisible();
});

test('overview pagination changes size, moves both ways and keeps filters and global totals',async({page})=>{
 await login(page);const size=page.getByLabel('Registros por página',{exact:true});
 await expect(size).toHaveValue('5');await expect(page.locator('#incident-rows tr')).toHaveCount(5);
 await expect(page.locator('#page-label')).toHaveText('Página 1 de 11');await expect(page.locator('#previous-page')).toBeDisabled();
 const first=await page.locator('#incident-rows .incident-link').allTextContents();
 await page.locator('#next-page').click();await expect(page.locator('#page-label')).toHaveText('Página 2 de 11');await expect(page.locator('#page-range')).toHaveText('Registros 6–10 de 51');
 expect(await page.locator('#incident-rows .incident-link').allTextContents()).not.toEqual(first);
 await page.locator('#previous-page').click();await expect(page.locator('#page-label')).toHaveText('Página 1 de 11');expect(await page.locator('#incident-rows .incident-link').allTextContents()).toEqual(first);
 await size.selectOption('25');await expect(page.locator('#incident-rows tr')).toHaveCount(25);await expect(page.locator('#page-label')).toHaveText('Página 1 de 3');
 await page.locator('#next-page').click();await expect(page.locator('#page-label')).toHaveText('Página 2 de 3');
 await size.selectOption('100');await expect(page.locator('#incident-rows tr')).toHaveCount(51);await expect(page.locator('#page-label')).toHaveText('Página 1 de 1');
 await expect(page.locator('#previous-page')).toBeDisabled();await expect(page.locator('#next-page')).toBeDisabled();
 await size.selectOption('10');await expect(page.locator('#incident-rows tr')).toHaveCount(10);
 await page.getByLabel('Texto del incidente',{exact:true}).fill('Objetivo fuera de página');await page.getByRole('button',{name:'Buscar en la organización',exact:true}).click();
 await expect(page.locator('#metric-count')).toHaveText('1');await expect(page.locator('#page-range')).toHaveText('Registros 1–1 de 1');await expect(page.locator('#next-page')).toBeDisabled();
 await page.getByRole('button',{name:'Limpiar filtros',exact:true}).click();await expect(page.locator('#metric-count')).toHaveText('51');await expect(size).toHaveValue('10');await expect(page.locator('#incident-rows tr')).toHaveCount(10);
});

test('sticky incident headers cover scrolled rows and the page-size footer fits mobile',async({page})=>{
 await login(page);await page.getByLabel('Registros por página',{exact:true}).selectOption('50');await expect(page.locator('#incident-rows tr')).toHaveCount(50);
 const table=page.locator('#incident-table-wrap');await table.scrollIntoViewIfNeeded();await table.evaluate(el=>{el.scrollTop=250;});
 const header=await table.evaluate(el=>{const th=el.querySelector('th'),box=el.getBoundingClientRect(),cell=th.getBoundingClientRect();return {gap:cell.top-box.top,padding:getComputedStyle(el).paddingTop,covered:document.elementFromPoint(cell.left+30,cell.top+10)?.closest('th')===th,scroll:el.scrollTop};});
 expect(header.scroll).toBeGreaterThan(0);expect(Math.abs(header.gap)).toBeLessThan(2);expect(header.padding).toBe('0px');expect(header.covered).toBe(true);
 mkdirSync(resolve(fixture.artifacts,'evidencias'),{recursive:true});await page.locator('#home-data .incident-panel').screenshot({path:resolve(fixture.artifacts,'evidencias','tabla-cabecera-desktop.png')});
 await page.locator('#next-page').click();await expect(page.locator('#page-range')).toHaveText('Registros 51–51 de 51');await expect(page.locator('#next-page')).toBeDisabled();expect(await table.evaluate(el=>el.scrollTop)).toBe(0);
 await page.setViewportSize({width:390,height:844});await page.getByLabel('Registros por página',{exact:true}).selectOption('5');await expect(page.locator('#page-label')).toHaveText('Página 1 de 11');
 await expect(page.getByLabel('Registros por página',{exact:true})).toBeVisible();const width=await page.evaluate(()=>({document:document.documentElement.scrollWidth,viewport:innerWidth}));expect(width.document).toBeLessThanOrEqual(width.viewport);
 await page.locator('#home-data .incident-panel').screenshot({path:resolve(fixture.artifacts,'evidencias','tabla-paginador-movil.png')});
});
test('CIA ratification, server journey and export use a confirmed revision without classifying unknown values',async({page})=>{
 await login(page);await page.goto(`/#incident/${fixture.organization}/${fixture.incident}/impact`);await page.locator('#impact-edit').click();
 const reason=page.locator('#impact-form textarea');await reason.fill('Ratificación sintética de dimensiones todavía desconocidas.');
 await page.locator('#impact-form button[type=submit]').click();await expect(page.locator('#impact-form')).toBeHidden();
 await expect(page).toHaveURL(/\/impact$/);await page.getByRole('button',{name:/^1.*Registro/}).click();await expect(page).toHaveURL(/\/detail$/);
 await page.getByText('Exportar informe del incidente',{exact:true}).click();const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Datos del informe (JSON)',exact:true}).click();
 const download=await downloadPromise;expect(download.suggestedFilename()).toMatch(/^OpenIRP-.*\.json$/);
 const report=JSON.parse(readFileSync(await download.path(),'utf8'));expect(report.incident.severity).toBeNull();expect(report.certifiesClosure).toBe(false);expect(report.organizationId).toBe(fixture.organization);
});
test('mobile navigation fits the viewport and does not expose another organization',async({page})=>{
 await page.setViewportSize({width:390,height:844});await login(page);
 await expect(page.locator(`#organization-select option[value="${fixture.otherOrganization}"]`)).toHaveCount(0);
 await page.goto(`/#incident/${fixture.organization}/${fixture.incident}/assets`);await expect(page.locator('#ux-journey')).toBeVisible();
 for(const button of await page.locator('#incident-assets .incident-actions button:visible').all()){expect(await button.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);}
 const size=await page.evaluate(()=>({page:document.documentElement.scrollWidth,viewport:innerWidth}));expect(size.page).toBeLessThanOrEqual(size.viewport);
 const response=await page.request.get(`/api/organizations/${fixture.otherOrganization}/incidents/search`);expect(response.status()).toBe(403);
 if(process.env.OPENIRP_E2E_CAPTURE==='true'){mkdirSync(resolve(fixture.artifacts,'evidencias'),{recursive:true});await page.screenshot({path:resolve(fixture.artifacts,'evidencias','validacion-movil.png'),fullPage:true});}
});
test('keyboard and narrow reflow keep search and journey available',async({page})=>{
 await page.goto('/');await expect(page.locator('#login-form')).toBeVisible();await page.locator('#email').focus();await page.keyboard.press('Tab');await expect(page.locator('#password')).toBeFocused();
 await login(page);for(const scale of [2,4]){await page.setViewportSize({width:1280/scale,height:900/scale});await expect(page.getByRole('button',{name:'Buscar en la organización',exact:true})).toBeVisible();const width=await page.evaluate(()=>({page:document.documentElement.scrollWidth,viewport:innerWidth}));expect(width.page).toBeLessThanOrEqual(width.viewport);}
 await page.setViewportSize({width:320,height:760});const width=await page.evaluate(()=>({page:document.documentElement.scrollWidth,viewport:innerWidth}));expect(width.page).toBeLessThanOrEqual(width.viewport);
 if(process.env.OPENIRP_E2E_CAPTURE==='true'){mkdirSync(resolve(fixture.artifacts,'evidencias'),{recursive:true});await page.setViewportSize({width:1280,height:900});await page.screenshot({path:resolve(fixture.artifacts,'evidencias','validacion-busqueda.png'),fullPage:true});}
});
test('recovery request has a generic result while SMTP is disabled',async({page})=>{
 await page.goto('/');await page.getByText('¿Olvidaste tu contraseña?',{exact:true}).click();
 await page.getByLabel('Correo de tu cuenta',{exact:true}).fill('absent@example.test');await page.getByRole('button',{name:'Enviar instrucciones',exact:true}).click();
 await expect(page.locator('.account-recovery')).toContainText('Si la cuenta está habilitada y el correo configurado');
});
test('playbook versions show instruction and approval differences without editing published content',async({page})=>{
 await login(page);await page.locator('#nav-playbooks').click();await page.locator('#playbook-author').click();
 await page.locator('#draft-list').getByRole('button',{name:new RegExp(fixture.playbookTitle)}).first().click();
 await page.locator('#draft-versions-load').click();await page.locator('#draft-versions-list').getByRole('button',{name:'Comparar con versión consultada',exact:true}).first().click();
 await expect(page.locator('.comparison-table')).toContainText('Requiere aprobación');await expect(page.locator('.comparison-table')).toContainText('Instrucción original');await expect(page.locator('.comparison-table')).toContainText('Instrucción revisada');
});

test('invitations opened while the maintenance table loads are shown when it finishes',async({page})=>{
 await login(page);const match=url=>url.pathname===`/api/organizations/${fixture.organization}/assets`;
 let release;const gate=new Promise(r=>release=r);await page.route(match,async route=>{await gate;await route.continue();});
 await page.getByRole('button',{name:'Mantenedores',exact:true}).click();await page.getByText('Invitaciones por correo',{exact:true}).click();
 const panel=page.locator('.invitation-panel');await expect(panel).toContainText('Consultando invitaciones…');release();
 await expect(panel.getByRole('heading',{name:'invited@openirp.example.test',exact:true})).toBeVisible();await page.unroute(match);
});

test('revoking an invitation refreshes its state and releases administrative navigation',async({page})=>{
 await login(page);await page.getByRole('button',{name:'Mantenedores',exact:true}).click();await page.getByText('Invitaciones por correo',{exact:true}).click();
 const row=page.locator('.invitation-panel section').filter({has:page.getByRole('heading',{name:'invited@openirp.example.test',exact:true})});
 await row.getByLabel('Motivo para revocar',{exact:true}).fill('Revocación explícita en laboratorio');await row.getByRole('button',{name:'Revocar invitación',exact:true}).click();
 await expect(row).toContainText('Revocada');await page.getByRole('button',{name:'Activos',exact:true}).click();await expect(page.getByRole('button',{name:'Crear registro',exact:true})).toBeVisible();
});

test('a private invitation dialog accepts a new synthetic account without sending mail',async({page})=>{
 await page.goto(`/#invite/${fixture.acceptInvitation}/${fixture.acceptToken}`);const dialog=page.getByRole('dialog',{name:'Aceptar invitación',exact:true});
 await expect(dialog).toContainText('accept@openirp.example.test');await expect(dialog).toContainText('Lector');
 await dialog.getByLabel('Contraseña nueva',{exact:true}).fill('QAOnly!Invited2026');await dialog.getByLabel('Repite la contraseña',{exact:true}).fill('QAOnly!Invited2026');
 await dialog.getByRole('button',{name:'Aceptar invitación',exact:true}).click();await expect(dialog).toContainText('Invitación aceptada.');await expect(page).not.toHaveURL(/#invite/);
 await dialog.getByRole('button',{name:'Volver al acceso',exact:true}).click();await expect(page.locator('#email')).toBeFocused();
});
