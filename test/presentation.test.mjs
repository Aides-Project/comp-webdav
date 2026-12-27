import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {cpSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import connector from '../component/connectors/webdav.json' with {type:'json'}
import page from '../component/views/files.json' with {type:'json'}
import widget from '../component/widgets/recent.json' with {type:'json'}
import en from '../component/locales/en.json' with {type:'json'}
import zh from '../component/locales/zh-Hans.json' with {type:'json'}
import contracts from './fixtures/contracts.json' with {type:'json'}
import normal from './fixtures/normal.json' with {type:'json'}
import degraded from './fixtures/degraded.json' with {type:'json'}
import offline from './fixtures/offline.json' with {type:'json'}
import restricted from './fixtures/restricted.json' with {type:'json'}
import access from './fixtures/access.json' with {type:'json'}

const controls = nodes => nodes.flatMap(n=>[n,...controls(n.children ?? [])])
const actions = Object.fromEntries(page.actions.map(a=>[a.operation,a.input]))
const data = Object.fromEntries(page.dataSources.map(a=>[a.operation,a.input]))
const nodes = controls(page.layout)
const cli = process.env.AIDES_COMPONENT_CLI
function run(...args) {
  return JSON.parse(execFileSync(process.execPath,[cli,...args,'--json'],{encoding:'utf8'}))
}

test('Every View operation has an explicit control or is a bounded list',()=>{
  assert.deepEqual(data, {
    browse:{path:'$state.path',offset:'$state.offset'},filelist:{offset:'$state.localOffset',limit:200}
  })
  const expected = connector.operations.filter(op=>op.availability.includes('view')).map(op=>op.id)
  assert.deepEqual([...Object.keys(actions),...Object.keys(data)].sort(),expected.sort())
  assert.deepEqual(nodes.filter(n=>n.type==='button').map(n=>n.action).sort(),Object.keys(actions).sort())
  for (const id of ['path','item','etag','destination','offset','localOffset','handle','page','name']) {
    assert.ok(nodes.some(n=>n.id===id))
    assert.ok(Object.hasOwn(page.state,id))
  }
  assert.equal(page.state.path,'')
  assert.equal(page.state.offset,0)
  assert.equal(page.state.page,1)
  assert.deepEqual(actions.download,{path:'$state.item',etag:'$state.etag'})
  assert.deepEqual(actions.preview,{handle:'$result.file',page:'$state.page'})
  assert.deepEqual(actions.save,{directory:'$data.filelist.directory',name:'$state.name',handle:'$result.file'})
  assert.deepEqual(actions.replace,{path:'$state.item',etag:'$state.etag',handle:'$state.handle'})
  assert.deepEqual(actions.upload,{path:'$state.item',handle:'$state.handle'})
  for(const id of ['copy','move']) assert.deepEqual(actions[id],{...actions.download,destination:'$state.destination'})
})

test('View renders service summaries independently of rows, including empty and unavailable results',()=>{
  const results = nodes.filter(n=>n.type==='result' && n.itemsKey==='summary')
  for(const op of connector.operations.filter(op=>op.execution.capability==='service' && op.id in actions)) {
    if (op.id==='previewfile') continue // Native preview has no remote status row.
    const fields = results.find(n=>n.action===op.id).fields
    for (const key of ['source','path','status','asOf','retryAfter']) assert.ok(fields.includes(key))
    assert.ok(!['file','handle','preview'].some(k=>fields.includes(k)))
    if (op.id==='capabilities') assert.ok(fields.includes('methods'))
    if (['upload','replace'].includes(op.id)) assert.ok(fields.includes('digest'))
  }
  assert.deepEqual(widget.dataSources.map(x=>x.operation),['snapshot'])
  assert.deepEqual(widget.actions,[])
  const keys = controls(widget.layout).flatMap(n=>n.fields??[])
  for (const key of ['source','asOf','status','stale','modified']) assert.ok(keys.includes(key))
  assert.deepEqual(widget.dataSources[0].input,{})
  assert.equal(widget.target,'files')
})

test('Both native surfaces are fully localized with identical stable keys and accessible titles',()=>{
  assert.deepEqual(Object.keys(en).sort(),Object.keys(zh).sort())
  for (const surface of [page,widget]) {
    assert.equal(surface.presentationVersion,4)
    assert.ok(surface.accessibility)
    for (const item of [surface,...controls(surface.layout),...surface.actions,...surface.dataSources]) {
      for (const text of [item.title,item.text,item.name,item.accessibility,...Object.values(item.columns??{}).map(c=>c.label)]) {
        if (!text) continue
        assert.match(text,/^@l10n:/)
        for(const messages of [en,zh]) assert.ok(messages[text.slice(6)]?.trim().length>0)
      }
    }
  }
})

test('View and Widget fixtures conform to each operation and keep protocol errors visible',{skip:!cli},t=>{
  const tmp=mkdtempSync(join(tmpdir(),'dav-cases-'))
  t.after(()=>rmSync(tmp,{recursive:true,force:true}))
  assert.equal(degraded.browse.items[1].code,403)
  assert.equal(degraded.snapshot.stale,true)
  assert.equal(access.browse.retryAfter,17)
  assert.equal(access.snapshot.status,'unavailable')
  assert.equal(offline.browse.status,'offline')
  assert.equal(offline.browse.summary[0].status,'offline')
  assert.deepEqual(offline.browse.items,[])
  assert.deepEqual(offline.browse.summary[0].path,offline.browse.path)
  assert.equal(restricted.browse.status,'restricted')
  assert.equal(restricted.browse.path,'')
  assert.equal(restricted.browse.summary[0].status,restricted.browse.status)
  assert.deepEqual(restricted.browse.items,[])
  const examples=[normal,degraded,access,offline,restricted].flatMap(data=>Object.entries(data).map(([operation,output])=>({
    connector:'webdav',operation,caller:operation==='snapshot'?'widget':'view',
    input:operation==='browse'?{path:output.path}:{},output,expect:'accept'
  })))
  const cases=join(tmp,'fixtures.json')
  writeFileSync(cases,JSON.stringify([...contracts,...examples]))
  assert.equal(run('test','component',cases).cases,contracts.length+11)
})

test('Discover a partial language and verify an isolated archive without starter files',{skip:!cli},t=>{
  const tmp=mkdtempSync(join(tmpdir(),'dav-language-'))
  t.after(()=>rmSync(tmp,{recursive:true,force:true}))
  const copy=join(tmp,'component')
  cpSync(new URL('../component/',import.meta.url),copy,{recursive:true})
  const info=run('locales',copy).locales
  assert.deepEqual(info.unused,[])
  assert.deepEqual(info.coverage['zh-Hans'].missing,[])
  writeFileSync(join(copy,'locales','fr.json'),JSON.stringify({'view.files.name':'Fichiers WebDAV'}))
  const third=run('locales',copy).locales.coverage.fr
  assert.equal(third.translated,1)
  assert.ok(third.missing.includes('widget.recent.name'))
  const pkg=run('package',copy,tmp)
  const archive=join(tmp,pkg.filename)
  assert.equal(run('verify',archive,archive+'.sha256').sha256,pkg.sha256)
  assert.deepEqual(run('validate',copy).files.sort(),[
    'component.json','connectors/nextcloud.json','connectors/webdav.json','locales/en.json','locales/fr.json','locales/zh-Hans.json',
    'skills/nextcloud/SKILL.md','skills/webdav/SKILL.md','views/files.json','views/nextcloud.json',
    'widgets/nextcloud.json','widgets/recent.json'
  ])
})

test('Refuse old host declarations and a broadened automatic write path',{skip:!cli},t=>{
  const tmp=mkdtempSync(join(tmpdir(),'dav-compatibility-'))
  t.after(()=>rmSync(tmp,{recursive:true,force:true}))
  const copy=join(tmp,'component')
  cpSync(new URL('../component/',import.meta.url),copy,{recursive:true})
  const write=(path,value)=>writeFileSync(join(copy,path),JSON.stringify(value))
  const reject=()=>assert.throws(()=>execFileSync(process.execPath,[cli,'validate',copy],
    {stdio:'pipe'}),error=>error.status===1 && error.stderr.toString().includes('"ok": false'))
  const manifest=run('inspect',copy).manifest
  write('component.json',{...manifest,minAidesVersion:'0.7.999'})
  reject()
  write('component.json',manifest)
  write('views/files.json',{...page,dataSources:[...page.dataSources,
    {id:'retry',operation:'mkdir',input:{path:'folder'}}]})
  reject()
  write('views/files.json',page)
  write('widgets/recent.json',{...widget,dataSources:[{id:'snapshot',operation:'download',input:{path:'report'}}]})
  reject()
})

test('Resolve every native form action against synthetic rows and reject altered transfers',{skip:!cli},t=>{
  const tmp=mkdtempSync(join(tmpdir(),'dav-actions-'))
  t.after(()=>rmSync(tmp,{recursive:true,force:true}))
  const list = normal.filelist
  const source = normal.browse.items[0]
  const staged = contracts.find(c=>c.operation==='download' && c.output?.file).output.file
  const context={
    $data:normal,$result:{file:staged},$row:source,
    $state:{...page.state,item:source.path,etag:source.etag,destination:'Archive/'+source.name,
      handle:list.items[0].handle,name:'copy.txt'}
  }
  function resolve(value) {
    if(typeof value!=='string' || !value.startsWith('$')) return value
    return value.split('.').reduce((object,k)=>{
      assert.ok(Object.hasOwn(object,k),value)
      return object[k]
    },context)
  }
  const requests = [...page.actions,...page.dataSources].map(({operation,input})=>({
    connector:'webdav',operation,caller:'view',expect:'accept',
    input:Object.fromEntries(Object.entries(input).map(([key,value])=>[key,resolve(value)]))
  }))
  assert.equal(requests.length,15)
  const select = operation => requests.find(r=>r.operation===operation)
  assert.equal(select('save').input.directory,list.directory)
  assert.deepEqual(select('save').input.handle,staged)
  assert.deepEqual(select('preview').input.handle,staged)
  const failures=[]
  function reject(operation,alter){
    const r=structuredClone(select(operation))
    alter(r.input)
    failures.push({...r,expect:'deny'})
  }
  for(const op of ['replace','move','copy','previewfile']) reject(op,input=>delete input.etag)
  for(const op of ['save','preview']) {
    reject(op,input=>input.handle.kind='external')
    reject(op,input=>delete input.handle.digest)
  }
  reject('save',input=>delete input.directory)
  reject('download',input=>input.url='https://other.invalid')
  reject('upload',input=>input.handle=staged)
  reject('digest',input=>input.transfer=true)
  const path=join(tmp,'actions.json')
  writeFileSync(path,JSON.stringify([...requests,...failures]))
  assert.equal(run('test','component',path).cases,27)
})

test('Request a native preview only for the selected row and never stage it for save',()=>{
  assert.deepEqual(actions.previewfile,{path:'$row.path',etag:'$row.etag',page:'$state.previewPage'})
  assert.equal(page.state.previewPage,1)
  const rows=nodes.find(n=>n.source==='browse' && n.type==='list')
  const preview=rows.children.filter(n=>n.action==='previewfile')
  assert.deepEqual(preview.map(n=>n.type),['button','result'])
  assert.deepEqual(preview[1].fields,['name','size'])
  assert.ok(rows.children.some(n=>n.id==='previewPage' && n.integer && n.required))
  assert.equal(actions.save.handle,'$result.file')
  const op=connector.operations.find(op=>op.id==='previewfile')
  assert.deepEqual(op.availability,['view'])
  assert.deepEqual(op.execution,{adapter:'host',capability:'service',action:'read',version:1,profile:{id:'webdav'}})
  assert.deepEqual(op.input.required,['path','etag'])
  assert.deepEqual(op.input.properties.etag,{type:'string',minLength:2,maxLength:512})
  assert.deepEqual(op.input.properties.page,{type:'integer',minimum:1,maximum:500})
  assert.deepEqual(op.output.required,['name','kind','size','mediaType','preview'])
  assert.deepEqual(Object.keys(op.output.properties),op.output.required)
  assert.deepEqual(op.output.properties.kind.enum,['staged'])
})

test('Deny raw cross-location inputs and attempts to bypass the native copy review',{skip:!cli},t=>{
  const tmp=mkdtempSync(join(tmpdir(),'dav-location-'))
  t.after(()=>rmSync(tmp,{recursive:true,force:true}))
  const file=normal.browse.items[0]
  const valid={
    browse:{path:'',offset:0},
    download:{path:file.path,etag:file.etag},
    upload:{path:'Archive/'+file.name,handle:normal.filelist.items[0].handle}
  }
  const cases=[]
  for (const [operation,input] of Object.entries(valid)) {
    const allowed={connector:'webdav',operation,input,caller:'view',expect:'accept'}
    cases.push(allowed)
    for (const extra of [{connection:'other'},{resource:'other'},{endpoint:'https://elsewhere.invalid'},
      {bytes:'AA=='},{overwrite:true},{transfer:true},{destination:'Archive/'+file.name}]) {
      cases.push({...allowed,input:{...input,...extra},expect:'deny'})
    }
  }
  const path=join(tmp,'copy.json')
  writeFileSync(path,JSON.stringify(cases))
  assert.equal(run('test','component',path).cases,24)
})

test('Native labels cover service states, save results, item kinds and snapshot flags',()=>{
  const keys=new Set(['ui.bool.true','ui.bool.false'])
  for(const {output} of connector.operations) {
    const row=output.properties.items?.items.properties
    for(const status of [...(output.properties.status?.enum??[]),...(row?.status?.enum??[])])
      keys.add('ui.status.'+status)
    for(const kind of row?.kind?.enum??[]) keys.add('ui.kind.'+kind)
  }
  for(const key of keys) {
    assert.ok(en[key]?.trim(),key)
    assert.ok(zh[key]?.trim(),key)
    assert.notEqual(en[key],zh[key])
  }
})

test('The folder and the read-only snapshot have distinct recovery paths in both languages',()=>{
  const message = (copy,ref)=>copy[ref.slice('@l10n:'.length)]
  for (const field of ['emptyState','errorState']) {
    assert.notEqual(page[field],widget[field])
    for (const surface of [page,widget]) {
      assert.match(surface[field],/^@l10n:/)
      assert.ok(message(en,surface[field])?.trim())
      assert.match(message(zh,surface[field]),/\p{Script=Han}/u)
    }
  }
  const root = nodes.find(n=>n.text==='@l10n:hint.root')
  const states = nodes.find(n=>n.text==='@l10n:hint.states')
  assert.ok(root && states)
  for (const copy of [en,zh]) {
    assert.match(message(copy,root.text),/HTTPS/)
    assert.match(message(copy,states.text),/Accounts|账户/)
    assert.match(message(copy,page.errorState),/Area|领域/)
    const recovery = message(copy,widget.errorState)
    assert.match(recovery,/network|联网/)
    assert.match(recovery,/refresh|刷新/)
    assert.doesNotMatch(recovery,/offset|receipt|local file|回执|起始位置|本机文件/i)
  }
})

test('Every caller leaves WebDAV credentials, root and account selection to the host',{skip:!cli},t=>{
  const tmp=mkdtempSync(join(tmpdir(),'dav-account-'))
  t.after(()=>rmSync(tmp,{recursive:true,force:true}))
  const cases=[]
  for (const {id,availability} of connector.operations) {
    const {input} = contracts.find(c=>c.operation===id && c.expect==='accept')
    for (const caller of availability) {
      const valid={connector:'webdav',operation:id,input,caller,expect:'accept'}
      cases.push(valid)
      for (const [field,value] of Object.entries({
        account:'other',subject:'other',secret:'synthetic',connection:'other',resource:'other',
        endpoint:'https://elsewhere.invalid/',origin:'https://elsewhere.invalid/',root:'/other/',
        privateNetwork:true,scopes:['dav.read'],headers:{},method:'GET'
      })) {
        cases.push({...valid,input:{...input,[field]:value},expect:'deny'})
      }
    }
  }
  const path=join(tmp,'credentials.json')
  writeFileSync(path,JSON.stringify(cases))
  assert.equal(run('test','component',path).cases,cases.length)
})
