import {defineConfig} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const fixturePath=process.env.OPENIRP_E2E_FIXTURE;
if(!fixturePath)throw new Error('Ejecutar únicamente con ci/Test-Browser.ps1.');
const fixture=JSON.parse(readFileSync(fixturePath,'utf8').replace(/^\uFEFF/,''));
if(fixture.url!=='https://localhost:8644'||!fixture.database.startsWith('openirp_test_browser_'))throw new Error('Solo fixture temporal permitida.');
export default defineConfig({testDir:'specs',workers:1,fullyParallel:false,retries:0,timeout:45000,
 outputDir:resolve(fixture.artifacts,'evidencias','run-'+Date.now()),reporter:[['list'],...(process.env.GITHUB_ACTIONS?[['github']]:[]),['json',{outputFile:resolve(fixture.artifacts,'browser-results.json')}]],
 use:{baseURL:fixture.url,ignoreHTTPSErrors:true,viewport:{width:1280,height:900},screenshot:'only-on-failure',trace:'off',video:'off'}});
