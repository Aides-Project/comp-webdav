import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import manifest from '../component/component.json' with {type:'json'}
import connector from '../component/connectors/nextcloud.json' with {type:'json'}
import page from '../component/views/nextcloud.json' with {type:'json'}
import en from '../component/locales/en.json' with {type:'json'}
import zh from '../component/locales/zh-Hans.json' with {type:'json'}
import contracts from './fixtures/nextcloud-contracts.json' with {type:'json'}
import normal from './fixtures/normal.json' with {type:'json'}

const flatten = nodes => nodes.flatMap(n => [n,...flatten(n.children ?? [])])
const nodes = flatten(page.layout)
const buttons = nodes => nodes.filter(n=>n.type==='button').map(n=>n.action).sort()
const list = nodes.find(n=>n.type==='list' && n.source==='browse')
const inputs = Object.fromEntries(page.actions.map(a=>[a.id,a.input]))
const cli = process.env.AIDES_COMPONENT_CLI

test('Nextcloud has an independent binding and loads metadata only',()=>{
  const entry = manifest.views.find(v=>v.id==='nextcloud')
  assert.equal(entry.entry,'views/nextcloud.json')
  assert.deepEqual(entry.requires,['connector:nextcloud'])
  assert.equal(entry.name,en['view.nextcloud.name'])
  assert.deepEqual(manifest.views.find(v=>v.id==='files').requires,['connector:webdav'])
  assert.equal(page.presentationVersion,4)
  assert.ok(nodes.some(n=>n.type==='binding'))
  assert.equal(page.chat,undefined)
  assert.deepEqual(page.dataSources.map(s=>[s.id,s.input]),[
    ['browse',{path:'$state.path',offset:'$state.offset'}],
    ['filelist',{offset:'$state.localOffset',limit:200}]
  ])
  assert.equal(page.state.path,'')
  assert.equal(page.state.offset,0)
  assert.equal(page.state.localOffset,0)
  const operations = [...page.dataSources,...page.actions]
  assert.ok(operations.every(a=>a.id===a.operation))
  assert.deepEqual(operations.map(a=>a.id).sort(),
    connector.operations.filter(op=>op.availability.includes('view')).map(op=>op.id).sort())
  assert.deepEqual(buttons(nodes),Object.keys(inputs).sort())
  for(const id of Object.keys(page.state)) assert.equal(nodes.filter(n=>n.id===id).length,1,id)
})

test('History, direct preview and temporary download use the chosen row, never the editable path',()=>{
  const children = flatten(list.children)
  assert.deepEqual(buttons(children),['download','previewfile','versions'])
  for(const id of ['download','versions']) assert.deepEqual(inputs[id],{path:'$row.path',etag:'$row.etag'})
  assert.deepEqual(inputs.previewfile,{...inputs.versions,page:'$state.previewPage'})
  assert.equal(page.state.previewPage,1)
  const history = children.find(n=>n.action==='versions' && n.itemsKey==='items')
  assert.deepEqual(history.fields,['name','modified','size'])
  assert.equal(history.columns.modified.format,'dateTime')
  assert.equal(history.columns.modified.timeZone,'local')
  assert.equal(history.columns.name.label,'@l10n:nc.version')
  assert.deepEqual(inputs.preview,{handle:'$result.file',page:'$state.page'})
  assert.deepEqual(inputs.save,{handle:'$result.file',directory:'$data.filelist.directory',name:'$state.name'})
  assert.equal(page.state.page,1)
  for(const node of nodes) {
    assert.ok(!node.documents && !node.reference)
    if (node.type==='picker') {
      assert.equal(node.source,'filelist')
      assert.deepEqual(node.fields,['handle','name'])
    } else {
      assert.ok(!node.fields?.some(f=>['file','preview','handle','directory','receipt','fileid'].includes(f)))
    }
  }
})

test('Conditional operations keep the selected source distinct from a new destination',()=>{
  assert.deepEqual(inputs.inspect,{path:'$state.item'})
  assert.deepEqual(inputs.digest,{handle:'$state.handle'})
  assert.deepEqual(inputs.upload,{...inputs.inspect,...inputs.digest})
  assert.deepEqual(inputs.replace,{...inputs.upload,etag:'$state.etag'})
  assert.deepEqual(inputs.mkdir,{path:'$state.destination'})
  for(const id of ['move','copy']) assert.deepEqual(inputs[id],{
    path:'$state.item',etag:'$state.etag',destination:'$state.destination'
  })
  const summaries = nodes.filter(n=>n.type==='result' && n.itemsKey==='summary')
  for(const op of connector.operations.filter(op=>op.id in inputs && op.output.properties.summary)) {
    const summary = summaries.find(n=>n.action===op.id)
    for(const f of ['source','path','status','asOf','retryAfter']) assert.ok(summary.fields.includes(f),op.id)
    if (['upload','replace'].includes(op.id)) assert.ok(summary.fields.includes('digest'))
  }
  assert.ok(nodes.some(n=>n.action==='save' && n.fields?.includes('digest')))
})

test('Both languages cover controls, recovery, read-only history, status and accessibility',()=>{
  assert.equal(page.accessibility,page.title)
  for(const n of [page,...nodes,...page.actions,...page.dataSources]) {
    if (['group','list'].includes(n.type)) assert.equal(n.accessibility,n.title)
    const labels = Object.values(n.columns??{}).map(c=>c.label)
    for(const ref of [n.title,n.text,n.name,n.emptyState,n.errorState,n.accessibility,...labels].filter(Boolean)) {
      assert.match(ref,/^@l10n:/)
      const key = ref.slice(6)
      assert.ok(en[key]?.trim(),key)
      assert.ok(zh[key]?.trim(),key)
      assert.doesNotMatch(en[key],/\p{Script=Han}/u)
      if (key.startsWith('nc.')) assert.match(zh[key],/\p{Script=Han}/u,key)
    }
  }
  for(const messages of [en,zh]) {
    assert.match(messages[page.emptyState.slice(6)],/Nextcloud.*0/)
    assert.match(messages[page.errorState.slice(6)],/Accounts|账户/)
    assert.match(messages['nc.hint.versions'],/50/)
    assert.match(messages['nc.hint.versions'],/Read-only|只读/)
    assert.match(messages['nc.hint.stage'],/storage|存储/)
    assert.match(messages['nc.hint.reconcile'],/412/)
    const statuses = new Set()
    for(const {output} of connector.operations) {
      const row = output.properties.items?.items.properties
      for(const kind of row?.kind?.enum??[]) assert.ok(messages['ui.kind.'+kind]?.trim())
      for(const status of [...(row?.status?.enum??[]),...(output.properties.status?.enum??[])]) {
        assert.ok(messages['ui.status.'+status]?.trim(),status)
        statuses.add(status)
      }
    }
    const states = ['empty','restricted','partial','offline','unavailable','rateLimited']
    for(const status of states) assert.ok(statuses.has(status))
    assert.equal(new Set(states.map(status=>messages['ui.status.'+status])).size,states.length)
  }
})

test('Resolve real View expressions and validate requests and rejected substitutions against the CLI',{skip:!cli},t=>{
  const file = contracts.find(c=>c.operation==='download' && c.output?.file).output.file
  const row = {...normal.browse.items[0],path:'子目录/'+file.name}
  const context = {
    $data:normal,$row:row,$result:{file},
    $state:{...page.state,path:'子目录',item:'Other.txt',etag:'"other"',name:'副本.txt',
      destination:'归档/Other.txt',handle:normal.filelist.items[0].handle}
  }
  const resolve = ref=>typeof ref==='string' && ref.startsWith('$')
    ? ref.split('.').reduce((value,key)=>{assert.ok(Object.hasOwn(value,key),ref);return value[key]},context)
    : ref
  const requests = [...page.dataSources,...page.actions].map(({operation,input})=>({
    connector:'nextcloud',caller:'view',operation,expect:'accept',
    input:Object.fromEntries(Object.entries(input).map(([k,v])=>[k,resolve(v)]))
  }))
  const request = operation=>requests.find(r=>r.operation===operation)
  assert.equal(request('versions').input.path,row.path)
  assert.equal(request('download').input.etag,row.etag)
  assert.equal(request('replace').input.etag,context.$state.etag)
  assert.deepEqual(request('save').input.handle,file)
  const cases = [...requests]
  function reject(op,change) {
    const bad = structuredClone(request(op))
    change(bad.input)
    cases.push({...bad,expect:'deny'})
  }
  for(const op of ['versions','previewfile','replace','move','copy']) reject(op,input=>delete input.etag)
  for(const key of ['restore','fileid','endpoint','account','connection']) reject('versions',input=>input[key]='other')
  for(const op of ['save','preview']) {
    reject(op,input=>input.handle.kind='external')
    reject(op,input=>delete input.handle.digest)
  }
  reject('save',input=>delete input.directory)
  reject('upload',input=>input.handle=file)
  reject('download',input=>input.url='https://other.invalid')
  reject('previewfile',input=>input.page=501)
  const tmp = mkdtempSync(join(tmpdir(),'nextcloud-view-'))
  t.after(()=>rmSync(tmp,{recursive:true,force:true}))
  const path = join(tmp,'requests.json')
  writeFileSync(path,JSON.stringify(cases))
  const report = execFileSync(process.execPath,[cli,'test','component',path,'--json'],{encoding:'utf8'})
  assert.equal(JSON.parse(report).cases,cases.length)
})
