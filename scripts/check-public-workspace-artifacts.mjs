import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';

async function files(root) {
 const entries=await readdir(root,{withFileTypes:true});
 return (await Promise.all(entries.map(entry=>entry.isDirectory()?files(join(root,entry.name)):[join(root,entry.name)]))).flat();
}
let count=0;
const policy=await readFile('functions/src/privateWorkspace/entry.ts','utf8');
const authDomains=new Set();
for(const root of ['dist','functions/secure-entry']) {
 for(const file of await files(root)) {
  const body=await readFile(file);count++;
  assert.ok(!file.endsWith('.map'),'Public source maps must stay disabled.');
  for(const marker of ['demo-arena', 'arena-hunter@example.test', 'emulator-signature', 'The Last Ferry · Test']) {
    assert.ok(!body.includes(Buffer.from(marker)),'Local arena data appeared in a public artifact.');
  }
  assert.ok(!body.includes(Buffer.from('SYNTHETIC_PRIVATE_CANARY_7f19')),'Private canary appeared in a public artifact.');
  assert.ok(!/\/(?:app|book)\/(?:assets|resources|bundle)\/[a-f0-9]{64}/.test(body.toString()),'A private release resource appeared in a public artifact.');
  for(const route of ['/api/book/', 'privateCampaignBooks', 'privateCampaignSetup', 'getCampaignCompanion',
    'Bring over my workspace', 'Copy and verify', 'Private collection']) {
    assert.ok(!body.includes(Buffer.from(route)),'A retired workspace feature appeared in a public artifact.');
  }
  if(root==='functions/secure-entry'&&file.endsWith('.js')) {
   for(const match of body.toString().matchAll(/(?:["']?authDomain["']?)\s*:\s*["']([^"']+)["']/g))authDomains.add(match[1]);
  }
 }
}
assert.equal(authDomains.size,1,'The public entry must use one explicit authentication domain.');
for(const domain of authDomains)assert.ok(policy.includes(`https://${domain}`),'The built authentication domain is blocked by the entry frame policy.');
console.log(`Public workspace artifact boundary passed (${count} files).`);
