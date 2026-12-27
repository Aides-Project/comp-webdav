import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import manifest from '../component/component.json' with { type: 'json' }
import nextcloud from '../component/connectors/nextcloud.json' with { type: 'json' }
import en from '../component/locales/en.json' with { type: 'json' }
import zh from '../component/locales/zh-Hans.json' with { type: 'json' }
import contracts from './fixtures/nextcloud-contracts.json' with { type: 'json' }

const cli = process.env.AIDES_COMPONENT_CLI
const reads = ['browse', 'inspect']

test('The bilingual Nextcloud Skill requires only the dedicated file connector', () => {
  const skill = manifest.skills.find(s => s.id === 'nextcloud')
  assert.deepEqual(skill.requires, ['connector:nextcloud'])
  assert.deepEqual(skill.optionalRequires ?? [], [])
  assert.deepEqual(manifest.skills.find(s => s.id === 'webdav').requires, ['connector:webdav'])
  assert.equal(skill.entry, 'skills/nextcloud/SKILL.md')
  assert.equal(skill.name, en['skill.nextcloud.name'])
  assert.match(zh['skill.nextcloud.name'], /\p{Script=Han}/u)
  const text = readFileSync(new URL('../component/' + skill.entry, import.meta.url), 'utf8')
  const [, english, chinese] = text.split(/^## (?:English|简体中文)$/m)
  for (const part of [english, chinese]) {
    for (const token of ['dav.list', 'dav.agent', 'dav.local', ...reads, 'modified', 'next', 'retryAfter']) {
      assert.ok(part.includes('`' + token + '`'), token)
    }
    assert.doesNotMatch(part, /dav\.(cloud|move|read|replace|create|sync|versions)/)
  }
  assert.match(english, /local model/)
  assert.match(chinese, /本地模型/)
  assert.ok(skill.examples.some(s => s.includes('yesterday') && english.includes(s)))
  assert.ok(skill.examples.some(s => s.includes('昨天') && chinese.includes(s)))
})

test('Chat exposes two bounded metadata reads and no account or transfer selectors', () => {
  const enabled = nextcloud.operations.filter(op => op.availability.includes('agent'))
  assert.deepEqual(enabled.map(op => op.id).sort(), reads)
  for (const op of enabled) {
    assert.equal(op.connection, 'nextcloud')
    assert.deepEqual(op.resources, ['dav'])
    assert.deepEqual(op.execution, {
      adapter: 'host', capability: 'service', action: 'read', version: 1, profile: {id: 'nextcloud'}
    })
    assert.deepEqual(op.effects, ['read', 'outbound'])
    assert.deepEqual(Object.keys(op.input.properties).sort(), op.id === 'browse' ? ['offset', 'path'] : ['path'])
    assert.equal(op.input.additionalProperties, false)
    assert.equal(op.output.additionalProperties, false)
    const items = op.output.properties.items
    assert.ok(items.maxItems > 0 && items.maxItems <= 50)
    assert.equal(items.items.additionalProperties, false)
    for (const key of ['name', 'kind', 'modified', 'size', 'code']) {
      assert.ok(items.items.required.includes(key))
    }
  }
})

test('Replay Nextcloud Chat calls and deny native operations, caller overrides and extra output', { skip: !cli }, t => {
  const dir = mkdtempSync(join(tmpdir(), 'nextcloud-skill-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const queries = []
  for (const {id: operation} of nextcloud.operations) {
    const example = contracts.find(c => c.operation === operation && c.expect === 'accept')
    assert.ok(example, operation)
    const {connector, input, caller} = example
    // Keep the exact same inputs valid for the original caller. Only the caller changes.
    queries.push({connector, operation, input, caller, expect: 'accept'})
    const read = {connector, operation, input, caller: 'agent'}
    if (!reads.includes(operation)) {
      queries.push({...read, expect: 'deny'})
      continue
    }
    queries.push({...read, expect: 'accept'})
    for (const [key, value] of Object.entries({
      connection: 'webdav', account: 'other', root: '/other', resource: 'caldav', depth: 2,
      endpoint: 'https://other.invalid', caller: 'view', scopes: ['dav.read'], localModel: true,
      purpose: 'cloudModel', token: 'synthetic', fileid: '42', etag: '"v1"', destination: 'Archive'
    })) {
      queries.push({...read, input: {...input, [key]: value}, expect: 'deny'})
    }
  }
  const row = {name: '图 100%.txt', path: '', kind: 'file', size: -1, modified: '2026-10-25T01:30:00Z',
    etag: '', code: 200, detail: ''}
  const page = {connector: 'nextcloud', operation: 'browse', input: {path: '报告', offset: 10}, caller: 'agent'}
  const output = {source: 'Nextcloud', asOf: '2026-10-26T03:00:00Z', path: '', items: []}
  for (const status of ['empty', 'restricted', 'offline', 'unavailable', 'unsupported', 'rateLimited']) {
    queries.push({...page, output: {...output, status}, expect: 'accept'})
  }
  const partial = {...output, status: 'partial', items: [row, {...row, name: 'June.pdf', modified: ''}]}
  queries.push({...page, output: partial, expect: 'accept'})
  for (const extra of [{bytes: 'AA=='}, {content: 'synthetic'}, {credential: 'synthetic'}, {url: 'https://other.invalid'}]) {
    queries.push({...page, output: {...partial, items: [{...row, ...extra}]}, expect: 'deny'})
  }
  const path = join(dir, 'calls.json')
  writeFileSync(path, JSON.stringify(queries))
  const result = JSON.parse(execFileSync(process.execPath, [cli, 'test', 'component', path, '--json'], {encoding: 'utf8'}))
  assert.equal(result.ok, true)
  assert.equal(result.cases, queries.length)
  t.diagnostic(queries.length + ' caller, input and response contracts')
})
