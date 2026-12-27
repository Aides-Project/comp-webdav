import {test} from 'node:test'
import assert from 'node:assert/strict'
import manifest from '../component/component.json' with {type:'json'}
import nextcloud from '../component/connectors/nextcloud.json' with {type:'json'}
import manual from '../component/connectors/webdav.json' with {type:'json'}
import manualContracts from './fixtures/contracts.json' with {type:'json'}
import contracts from './fixtures/nextcloud-contracts.json' with {type:'json'}

const ops = Object.fromEntries(nextcloud.operations.map(op => [op.id, op]))
test('Keep manual WebDAV and isolate the Nextcloud root and principal', () => {
  assert.equal(manifest.id,'webdav')
  assert.deepEqual(manifest.connectors.map(x=>x.id), ['webdav','nextcloud'])
  assert.deepEqual(nextcloud.connections,[{id:'nextcloud',origin:'https://nextcloud.invalid'}])
  assert.deepEqual(nextcloud.resources,[{id:'dav',type:'resource'}])
  for (const op of nextcloud.operations) {
    assert.equal(op.execution.adapter,'host')
    assert.deepEqual(op.resources,['dav'])
    assert.equal(op.input.additionalProperties,false)
    assert.equal(op.output.additionalProperties,false)
    assert.ok(!op.effects.includes('delete'))
    assert.ok(!['url','server','endpoint','uid','fileid','appPassword','login','token','headers','overwrite','restore','depth']
      .some(key=>key in op.input.properties))
    if(op.execution.capability==='file') {
      assert.deepEqual(op,manual.operations.find(x=>x.id===op.id))
    } else {
      assert.equal(op.connection,'nextcloud')
      assert.deepEqual(op.execution.profile,{id:'nextcloud'})
    }
    for(const expect of ['accept','deny']) {
      assert.ok(contracts.some(c=>c.connector==='nextcloud'&&c.operation===op.id&&c.expect===expect))
    }
  }
})
test('Limit model access, automation and versions independently', () => {
  const enabled = caller => nextcloud.operations.filter(o=>o.availability.includes(caller)).map(o=>o.id).sort()
  assert.deepEqual(enabled('agent'),['browse','inspect'])
  assert.deepEqual(enabled('automation'),['refresh'])
  assert.deepEqual(enabled('widget'),['snapshot'])
  assert.deepEqual(ops.versions.input.required,['path','etag'])
  assert.deepEqual(ops.versions.availability,['view'])
  assert.equal(ops.versions.output.properties.items.maxItems,50)
  assert.deepEqual(ops.versions.effects,['read','outbound'])
  assert.deepEqual(ops.versions.input.properties, {
    path:ops.previewfile.input.properties.path,etag:ops.previewfile.input.properties.etag
  })
  for (const id of ['replace','move','copy']) {
    assert.ok(ops[id].input.required.includes('etag'))
    assert.deepEqual(ops[id].availability,['view'])
  }
})

test('Agent projections omit provider paths, versions, error details and unreadable metadata', () => {
  const accepted = contracts.filter(c=>c.caller==='agent' && c.expect==='accept')
  assert.deepEqual(accepted.map(c=>c.output.status).sort(),
    ['empty','offline','ok','partial','rateLimited','restricted','unavailable','unsupported'])
  for (const {input,output} of accepted) {
    assert.ok(input.path)
    assert.equal(output.path,'')
    assert.equal(output.source,'Nextcloud')
    assert.equal(output.summary,undefined)
    for (const row of output.items) {
      for(const key of ['path','etag','detail']) assert.equal(row[key],'')
      if(row.code !== 200) assert.deepEqual([row.name,row.size,row.modified],['',-1,''])
    }
  }
})

test('The direct Nextcloud lookup alias selects only the local metadata Skill', () => {
  assert.deepEqual(manifest.skills.filter(skill=>skill.aliases.includes('查找 Nextcloud 文件')).map(s=>s.id),
    ['nextcloud'])
  for (const section of ['views','skills','widgets']) {
    assert.deepEqual(manifest[section].map(item=>item.requires),[['connector:webdav'],['connector:nextcloud']])
  }
})

for (const [source, connector, examples] of [
  ['WebDAV', manual, manualContracts], ['Nextcloud', nextcloud, contracts]
]) {
  test(source + ' covers each authorized caller and returns the selected item to the View', () => {
    const id = connector.connections[0].id
    for (const operation of connector.operations) {
      const accepted = examples.filter(c => c.connector === id && c.operation === operation.id && c.expect === 'accept')
      assert.deepEqual(new Set(accepted.map(c => c.caller)), new Set(operation.availability), operation.id)
    }
    const item = examples.find(c => c.connector === id && c.operation === 'inspect' &&
      c.caller === 'view' && c.expect === 'accept' && c.output?.status === 'ok')
    assert.ok(item)
    const {input, output} = item
    assert.equal(output.source, source)
    assert.equal(output.path, input.path)
    assert.equal(output.items.length, 1)
    const [row] = output.items
    assert.equal(row.code, 200)
    assert.equal(row.path, input.path)
    assert.equal(row.name, input.path.split('/').at(-1))
    assert.match(row.etag, /^"[^"]+"$/)
  })
}
