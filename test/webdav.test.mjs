import {test} from 'node:test'
import assert from 'node:assert/strict'
import connector from '../component/connector/webdav.json' with {type:'json'}
import manifest from '../component/component.json' with {type:'json'}
import cases from './fixtures/contracts.json' with {type:'json'}

const operations = Object.fromEntries(connector.operations.map(op => [op.id, op]))

test('One host-controlled connection and root, explicit callers and closed requests', () => {
  assert.equal(manifest.minAidesVersion, '0.8.0')
  assert.deepEqual(connector.connections, [{id:'webdav',origin:'https://webdav.invalid'}])
  assert.deepEqual(connector.resources, [{id:'dav',type:'resource'}])
  for (const op of connector.operations) {
    assert.equal(op.execution.adapter, 'host')
    assert.equal(op.execution.version, 1)
    assert.deepEqual(op.resources, ['dav'])
    assert.equal(op.input.additionalProperties, false)
    assert.equal(op.output.additionalProperties, false)
    assert.ok(cases.some(c => c.operation === op.id && c.expect === 'accept'))
    assert.ok(cases.some(c => c.operation === op.id && c.expect === 'deny'))
    if (op.execution.capability === 'file') continue
    assert.equal(op.execution.profile.id, 'webdav')
    assert.equal(op.connection, 'webdav')
    assert.deepEqual(op.effects, [op.execution.action === 'refresh' ? 'read' : op.execution.action, 'outbound'])
    assert.ok(!['endpoint','secret','origin','method','headers','depth','url'].some(k => k in op.input.properties))
  }
})

test('Only bounded metadata reaches Chat on reads', () => {
  const {browse,inspect,capabilities} = operations
  assert.deepEqual(capabilities.availability, ['view'])
  assert.equal(browse.input.properties.offset.maximum, 4096)
  for (const op of [browse,inspect]) {
    assert.deepEqual(op.availability, ['agent','view'])
    assert.deepEqual(op.output.properties.items.items.required.slice().sort(),
      ['code','detail','etag','kind','modified','name','path','size'])
  }
})

test('Bytes stay on the host and final save requires a staged descriptor and output directory', () => {
  const {filelist,digest,preview,save,download,upload} = operations
  for (const op of [filelist,digest,preview,save,download,upload]) {
    assert.deepEqual(op.availability, ['view'])
    if (op.execution.capability === 'file') {
      assert.equal(op.execution.profile, undefined)
      assert.equal(op.connection, undefined)
      assert.ok(!op.effects.includes('outbound'))
    }
  }
  const staged = download.output.properties.file
  assert.deepEqual(staged.properties.kind.enum, ['staged'])
  assert.deepEqual(staged, preview.output.properties.file)
  assert.deepEqual(staged, preview.input.properties.handle)
  assert.deepEqual(staged, save.input.properties.handle)
  assert.deepEqual(save.input.properties.directory, filelist.output.properties.directory)
  assert.deepEqual(upload.input.properties.handle, filelist.output.properties.items.items.properties.handle)
  assert.deepEqual(upload.output.properties.digest, digest.output.properties.digest)
  assert.equal(operations.save.execution.action, 'create')
  assert.ok(!('transfer' in digest.input.properties))
})

test('Separate create and replace, require source version for every file change', () => {
  for (const id of ['replace','copy','move']) {
    const op = operations[id]
    assert.ok(op.input.required.includes('etag'))
    assert.equal(op.input.properties.etag.minLength, 2)
    assert.equal(op.input.properties.etag.maxLength, 512)
    assert.ok(!('overwrite' in op.input.properties))
    if (id !== 'replace') assert.ok(op.input.required.includes('destination'))
  }
  assert.equal(operations.upload.execution.action, 'create')
  assert.ok(!('etag' in operations.upload.input.properties))
  assert.deepEqual(operations.replace.availability, ['view'])
  assert.deepEqual(connector.operations.filter(op=>op.availability.includes('agent')).map(op=>op.id).sort(),
    ['browse','copy','inspect','mkdir','move'])
  assert.ok(!connector.operations.some(op=>op.effects.includes('delete')))
})

test('No undeclared implicit network use or binary transfers in background jobs', () => {
  const {refresh,snapshot} = operations
  assert.deepEqual(refresh.availability, ['automation'])
  assert.equal(refresh.execution.capability, 'sync')
  assert.deepEqual(refresh.input.properties, {})
  assert.deepEqual(snapshot.availability, ['view','widget'])
  assert.equal(snapshot.output.properties.items.maxItems, 8)
  assert.ok(snapshot.output.required.includes('stale'))
  assert.deepEqual(connector.operations.filter(op => op.availability.includes('widget')), [snapshot])
  assert.deepEqual(connector.operations.filter(op => op.availability.includes('automation')), [refresh])
})
