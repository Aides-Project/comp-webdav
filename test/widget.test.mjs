import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import manifest from '../component/component.json' with {type:'json'}
import connector from '../component/connectors/nextcloud.json' with {type:'json'}
import widget from '../component/widgets/nextcloud.json' with {type:'json'}
import manual from '../component/widgets/recent.json' with {type:'json'}
import en from '../component/locales/en.json' with {type:'json'}
import zh from '../component/locales/zh-Hans.json' with {type:'json'}
import contracts from './fixtures/nextcloud-contracts.json' with {type:'json'}

const flatten = nodes => nodes.flatMap(n => [n, ...flatten(n.children ?? [])])
const nodes = flatten(widget.layout)
const headers = nodes.filter(n => n.type === 'text' && n.source)
const lists = nodes.filter(n => n.type === 'list')
const snapshot = connector.operations.find(op => op.id === 'snapshot')
const output = snapshot.output.properties
const cli = process.env.AIDES_COMPONENT_CLI

test('Nextcloud widget only opens its own view and leaves manual WebDAV independent', () => {
  const entry = manifest.widgets.find(w => w.id === 'nextcloud')
  assert.equal(entry.entry, 'widgets/nextcloud.json')
  assert.equal(entry.name, en['widget.nextcloud.name'])
  assert.deepEqual(entry.requires, ['connector:nextcloud'])
  const view = manifest.views.find(v => v.id === widget.target)
  assert.equal(view.entry, 'views/nextcloud.json')
  assert.deepEqual(view.requires, entry.requires)
  assert.equal(manual.target, 'files')
  assert.deepEqual(manifest.widgets.find(w => w.id === 'recent').requires, ['connector:webdav'])
})

test('Read only the cached snapshot with no account, path, timer, file action or export', () => {
  assert.equal(widget.presentationVersion, 4)
  assert.deepEqual(widget.dataSources, [
    {id:'snapshot', operation:'snapshot', name:'@l10n:action.snapshot', input:{}}
  ])
  assert.deepEqual(widget.actions, [])
  assert.deepEqual(widget.state, {})
  for (const key of ['refresh','chat','navigation','configuration']) assert(!Object.hasOwn(widget,key))
  assert.deepEqual(connector.operations.filter(op => op.availability.includes('widget')), [snapshot])
  assert.equal(snapshot.connection, 'nextcloud')
  assert.deepEqual(snapshot.execution, {
    adapter:'host', capability:'service', action:'read', version:1, profile:{id:'nextcloud'}
  })
  assert.deepEqual(snapshot.resources, ['dav'])
  assert.deepEqual(snapshot.input.properties, {})
  assert.equal(snapshot.input.additionalProperties, false)
  const refresh = connector.operations.find(op => op.id === 'refresh')
  assert.deepEqual(refresh.availability, ['automation'])
  assert.equal(refresh.execution.capability, 'sync')
  for (const n of nodes) {
    assert(['text','row','list'].includes(n.type))
    for (const key of ['action','documents','target','reference','arguments']) assert(!Object.hasOwn(n,key))
    if (n.source) assert.equal(n.source, 'snapshot')
  }
})

test('Keep freshness and connection above even an empty list, with no hidden path, ETag or detail', () => {
  assert.deepEqual(headers.map(n => n.fields), [['source'],['asOf'],['status'],['stale']])
  assert.equal(lists.length, 1)
  const [list] = lists
  assert.equal(list.source, 'snapshot')
  assert(!list.children)
  assert.deepEqual(list.fields, ['name','modified','kind'])
  assert.equal(output.items.maxItems, 8)
  for (const node of [...headers, list]) {
    assert.deepEqual(Object.keys(node.columns), node.fields)
    assert(!node.visibleWhen)
  }
  for (const [node, key] of [[headers[1],'asOf'],[list,'modified']]) {
    assert.equal(node.columns[key].format, 'dateTime')
    assert.equal(node.columns[key].timeZone, 'local')
  }
  const sample = contracts.filter(c => c.operation === 'snapshot' && c.caller === 'widget' && c.expect === 'accept')
  assert(sample.some(c => c.output.stale && !c.output.items.length && !c.output.asOf))
  assert(sample.some(c => !c.output.stale && c.output.items.length))
  for (const {output:data} of sample) {
    for (const key of headers.flatMap(n => n.fields)) assert(Object.hasOwn(data, key))
    for (const row of data.items) {
      for (const key of list.fields) assert(Object.hasOwn(row, key))
    }
  }
})

test('Cover labels, accessibility, recovery and every Nextcloud status in both languages', () => {
  assert.equal(widget.title, '@l10n:widget.nextcloud.name')
  assert.equal(widget.accessibility, widget.title)
  assert.equal(lists[0].accessibility, lists[0].title)
  const references = [widget.title,widget.emptyState,widget.errorState]
  for (const node of [...nodes, ...widget.dataSources]) {
    const columns = Object.values(node.columns ?? {}).map(c => c.label)
    references.push(...[node.name,node.text,node.title,...columns].filter(Boolean))
  }
  for (const [key,values] of [['kind',output.items.items.properties.kind.enum],['status',output.status.enum]]) {
    references.push(...values.map(value => '@l10n:ui.' + key + '.' + value))
  }
  for (const ref of references) {
    assert.match(ref, /^@l10n:/)
    const key = ref.slice(6)
    assert(en[key]?.trim() && zh[key]?.trim(), key)
    assert.notEqual(en[key], zh[key], key)
  }
  for (const locale of [en,zh]) {
    assert.notEqual(locale[widget.emptyState.slice(6)], locale[widget.errorState.slice(6)])
  }
})

test('CLI accepts missing, empty, partial and stale snapshots but rejects caller swaps and overrides', {skip:!cli}, t => {
  const tmp = mkdtempSync(join(tmpdir(), 'nc-widget-'))
  t.after(() => rmSync(tmp, {recursive:true, force:true}))
  const cases = []
  for (const {id} of connector.operations) {
    if (id === 'snapshot') continue
    const allowed = contracts.find(c => c.operation === id && c.expect === 'accept')
    assert(allowed, id)
    cases.push(allowed, {...allowed, caller:'widget', expect:'deny'})
  }
  const {operation,input} = widget.dataSources[0]
  const base = {connector:'nextcloud', operation, input, caller:'widget', expect:'accept'}
  const sample = contracts.find(c => c.operation === operation && c.caller === 'widget' &&
    c.expect === 'accept' && c.output.items.length).output
  const items = Array.from({length:8}, (_,i) => ({
    ...sample.items[0], name:'报告 ' + i, path:'报告 ' + i, kind:i ? 'file' : 'folder'
  }))
  for (const output of [
    {...sample, items},
    {...sample, items, stale:true},
    {...sample, status:'partial', items:[{...items[0], modified:''}]},
    {...sample, status:'empty', items:[]},
    {...sample, status:'unavailable', items:[], stale:true, asOf:''}
  ]) cases.push({...base, output})
  const deny = {...base, expect:'deny'}
  for (const input of [
    {account:'other'}, {connection:'webdav'}, {resource:'/Other'}, {path:'Reports'},
    {depth:1}, {url:'https://other.invalid/'}, {refresh:true}
  ]) cases.push({...deny, input})
  for (const caller of ['agent','automation']) cases.push({...deny, caller})
  cases.push({...deny, output:{...sample, items:[...items, items[0]]}})
  cases.push({...deny, output:{...sample, items:[{...items[0], handle:'unexpected'}]}})
  const file = join(tmp, 'widget.json')
  writeFileSync(file, JSON.stringify(cases))
  const result = JSON.parse(execFileSync(process.execPath, [cli,'test','component',file,'--json'], {encoding:'utf8'}))
  assert.equal(result.cases, cases.length)
  t.diagnostic('Checked ' + cases.length + ' widget and control requests')
})

for (const [id, page] of [['recent', manual], ['nextcloud', widget]]) {
  test(`${id} previews use localized, newest-first examples separate from the live snapshot`, () => {
    const {size, widgetPresentation, ...live} = page
    assert.equal(size, 'medium')
    assert.equal(widgetPresentation.version, 1)
    assert.deepEqual(widgetPresentation.variants, {
      small:{maxRows:1}, medium:{maxRows:3}, large:{maxRows:6}
    })
    const prefix = `@l10n:widget.${id}.sample.`
    assert(!JSON.stringify(live).includes(prefix))
    assert.deepEqual(live.dataSources.map(source => source.operation), ['snapshot'])
    const {rows} = widgetPresentation.sample
    assert(rows.length > 3 && rows.length <= 6)
    for (const locale of [en, zh]) {
      const names = new Set()
      let previous = '24:00'
      for (const {title, value, detail} of rows) {
        assert(title.startsWith(prefix) && value.startsWith(prefix))
        assert.match(detail, /^@l10n:ui\.kind\.(file|folder)$/)
        const name = locale[title.slice(6)]
        const modified = locale[value.slice(6)]
        assert(name?.trim() && !names.has(name) && locale[detail.slice(6)]?.trim())
        assert.match(modified, /^(?:[01]\d|2[0-3]):[0-5]\d$/)
        assert(modified < previous)
        names.add(name)
        previous = modified
      }
    }
  })
}
