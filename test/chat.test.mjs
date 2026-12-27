import assert from 'node:assert/strict'
import {test} from 'node:test'
import {spawnSync} from 'node:child_process'
import {cpSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import page from '../component/views/files.json' with {type:'json'}
import nextcloud from '../component/views/nextcloud.json' with {type:'json'}
import widget from '../component/widgets/recent.json' with {type:'json'}
import manifest from '../component/component.json' with {type:'json'}
import connector from '../component/connectors/webdav.json' with {type:'json'}
import en from '../component/locales/en.json' with {type:'json'}
import zh from '../component/locales/zh-Hans.json' with {type:'json'}
import fixtures from './fixtures/contracts-chat.json' with {type:'json'}

const fields = ['items.name','items.kind','items.modified','items.size','items.code']
const cli = process.env.AIDES_COMPONENT_CLI

test('Only the bound Files view projects authorized metadata, with no inline action',()=>{
  assert.deepEqual(manifest.views.map(v=>[v.id,v.requires]),[['files',['connector:webdav']],['nextcloud',['connector:nextcloud']]])
  assert.equal(nextcloud.chat,undefined)
  assert.equal(widget.chat,undefined)
  assert.deepEqual(page.chat,['browse','inspect'].map(operation=>({
    mode:'summary',connector:'webdav',operation,layout:'list',fields
  })))
  for (const card of page.chat) {
    const op = connector.operations.find(o=>o.id===card.operation)
    assert.deepEqual(op.effects,['read','outbound'])
    assert.deepEqual(op.availability,['agent','view'])
    const item = op.output.properties.items.items
    assert.equal(item.additionalProperties,false)
    const leaves = card.fields.map(field=>field.split('.')[1])
    for (const leaf of leaves) assert.ok(item.required.includes(leaf))
    for (const lang of [en,zh]) {
      for (const leaf of leaves) assert.ok(lang['field.'+leaf]?.trim())
      for (const kind of item.properties.kind.enum) assert.ok(lang['ui.kind.'+kind]?.trim())
      assert.match(lang['field.size'],/−1/)
      assert.match(lang[page.emptyState.slice(6)],/WebDAV/)
      assert.equal(lang['connector.webdav.name'],'WebDAV')
    }
  }
})

test('Partial, empty, offline and restricted results remain distinct in Agent examples',()=>{
  const allowed = fixtures.filter(f=>f.expect==='accept')
  assert.deepEqual(allowed.map(f=>f.output.status),['ok','ok','partial','restricted','offline','empty'])
  for (const {operation,output} of allowed) {
    assert.equal(output.source,'WebDAV')
    const card = page.chat.find(c=>c.operation===operation)
    const rows = output.items.map(item=>Object.fromEntries(card.fields.map(path=>[path,item[path.slice(6)]])))
    if (output.status==='partial') assert.equal(rows[1]['items.code'],403)
    if (output.status==='ok') assert.ok(rows[0]['items.name'])
    if (['restricted','offline','empty'].includes(output.status)) assert.deepEqual(rows,[])
    assert.doesNotMatch(JSON.stringify(rows),/etag|detail|path|credential|https?:|content/i)
  }
})

test('Reject chat declarations for previous hosts, View-only reads and non-metadata fields',{skip:!cli},t=>{
  const tmp = mkdtempSync(join(tmpdir(),'dav-chat-'))
  t.after(()=>rmSync(tmp,{recursive:true,force:true}))
  const copy = join(tmp,'component')
  cpSync(new URL('../component/',import.meta.url),copy,{recursive:true})
  const check = ()=>spawnSync(process.execPath,[cli,'validate',copy,'--json'],{encoding:'utf8'})
  const write = (path,value)=>writeFileSync(join(copy,path),JSON.stringify(value))
  const reject = ()=>{
    const result=check()
    assert.equal(result.status,1)
    assert.equal(JSON.parse(result.stderr || result.stdout).ok,false)
  }
  assert.equal(check().status,0)
  write('component.json',{...manifest,minAidesVersion:'0.8.2'})
  reject()
  write('component.json',manifest)
  for (const change of [
    {operation:'download',fields:['status']},
    {operation:'previewfile',fields:['name']},
    {fields:['items.content']},{fields:['items']},{fields:['credential']},{fields:['endpoint']},
    {connector:'other'},{action:'unspecified'},{input:{path:'other'}}
  ]) {
    write('views/files.json',{...page,chat:[{...page.chat[0],...change}]})
    reject()
  }
})
