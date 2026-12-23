// Run after pnpm build. The published module and declaration files are the API authority.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import ts from 'typescript'
import { scenes } from '../docs/.vitepress/theme/gallery.js'

const read = file => readFileSync(file, 'utf8')
const pkg = JSON.parse(read('package.json'))
const root = await import('../' + pkg.exports['.'].import)
const compiler = await import('../' + pkg.exports['./compiler'].import)
const program = ts.createProgram([pkg.exports['.'].types], {
  target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.NodeNext, strict: true, types: [],
})
const checker = program.getTypeChecker()
const entry = program.getSourceFile(pkg.exports['.'].types)
const symbols = checker.getExportsOfModule(checker.getSymbolAtLocation(entry))
const dereference = symbol => symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
const typeExports = symbols.filter(symbol => dereference(symbol).flags & ts.SymbolFlags.Type).map(s => s.name).sort()
const runtime = Object.keys(root).sort()
for (const name of runtime) assert(symbols.some(symbol => symbol.name === name), 'Missing declaration for ' + name)

const base = 'https://vuetrex.dev/docs/'
const url = page => {
  const [path, hash] = page.replace(/^\//, '').split('#')
  const extension = !path || path.endsWith('/') || path.includes('.') ? '' : '.html'
  return base + path + extension + (hash ? '#' + hash : '')
}
const names = type => type.getProperties().map(prop => prop.name).sort()
const graphs = {}
for (const [family, chain] of Object.entries({ geo: 'GeometryChain', connectors: 'ConnectorChain', particles: 'ParticleChain' })) {
  const symbol = symbols.find(s => s.name === chain)
  graphs[family] = {
    functions: Object.keys(root[family]).sort(),
    methods: names(checker.getDeclaredTypeOfSymbol(dereference(symbol))),
  }
}

// Read the same Vue component signatures seen by strict templates. Strip framework-only
// inputs but keep the required Vue key for vx-edge. vx-instances is a generic function.
const templates = program.getSourceFiles().find(file => file.fileName.endsWith('/template-elements.d.ts'))
const scene = templates.statements.find(node => node.name?.text === 'SceneElements')
const reference = read('docs/api/elements.md')
const rows = [...reference.matchAll(/^\| `(vx-[\w-]+)` \| \[([^\]]+)\]\(([^)]+)\)/gm)]
const tags = [...compiler.builtinElementTags].sort()
assert.deepEqual(rows.map(row => row[1]).sort(), tags, 'Check scene element task table')
assert.deepEqual(scene.members.map(node => node.name.text).sort(), tags, 'Check template declarations')
const elements = {}
for (const [, tag, task, href] of rows) {
  const member = scene.members.find(node => node.name.text === tag)
  const component = checker.getTypeAtLocation(member)
  const instance = component.getConstructSignatures()[0]?.getReturnType()
  const props = instance?.getProperty('$props') ?? component.getCallSignatures()[0].parameters[0]
  const attributes = checker.getTypeOfSymbolAtLocation(props, member)
  const inputs = {}
  const required = []
  for (const key of names(attributes)) {
    if (/^(class|style|ref|ref_key|ref_for)$|^onVnode/.test(key) || (key === 'key' && tag !== 'vx-edge')) continue
    const symbol = attributes.getProperty(key)
    const type = checker.getTypeOfSymbolAtLocation(symbol, member)
    const attribute = key.startsWith('on') ? '@' + key.slice(2).toLowerCase() : key.replace(/[A-Z]/g, c => '-' + c.toLowerCase())
    inputs[attribute] = checker.typeToString(type, member, ts.TypeFormatFlags.NoTruncation)
      .replace(/ \| undefined$/, '')
      .replace(/import\("\.[^"]+"\)\./g, '')
    if (!(symbol.flags & ts.SymbolFlags.Optional)) required.push(attribute)
  }
  assert(Object.keys(inputs).length, 'Missing props for ' + tag)
  elements[tag] = { task, reference: url(href), required, inputs }
}

// Each recipe is a real embedded component plus its transitive local imports.
function filesFor(file, files = new Set()) {
  if (files.has(file)) return files
  assert(/^[\w.-]+\.(ts|vue)$/.test(file), 'Expected a flat example source file, got ' + file)
  files.add(file)
  const code = read('docs/examples/src/' + file)
  for (const [, dependency] of code.matchAll(/\bfrom\s*['"]\.\/([^'"]+)['"]/g)) {
    filesFor(dependency.replace(/\.js$/, '.ts'), files)
  }
  return files
}
const recipes = {}
for (const [name, title, route, topic] of scenes) {
  assert(!recipes[name], 'Duplicate gallery entry ' + name)
  const files = [...filesFor(name + '.vue')]
  recipes[name] = { title, topic, guide: url(route), files: files.map(file => url('source/' + file)) }
}
assert(recipes.BasicScene && recipes.RoofScene && recipes.CityBlockScene, 'Missing entry recipes')
const metadata = JSON.parse(read(pkg['web-types'])).contributions.html.elements
const component = metadata.find(element => element.name === 'Vuetrex')
const rootComponent = {
  inputs: Object.fromEntries(component.attributes.map(prop =>
    [prop.name, { type: prop.value.type.name ?? prop.value.type, default: prop.default, description: prop.description }])),
  events: Object.fromEntries(component.events.map(event => [event.name, event.arguments[0].type.name])),
}
const manifest = {
  package: pkg.name, version: pkg.version, peers: pkg.peerDependencies, node: pkg.engines.node,
  guide: url('agents'), rootReference: url('api/vuetrex'), runtime, typeExports,
  compiler: { entry: pkg.name + '/compiler', runtime: Object.keys(compiler).sort() },
  rootComponent, elements, graphs, recipes,
}
const llms = [
  '# Vuetrex', '',
  '> ' + pkg.name + ' ' + pkg.version + ' · Vue components and immutable graphs for reactive Three.js scenes.',
  '', '## Start here', '',
  ...['agents', 'guide/', 'api/', 'api/elements', 'api/graphs', 'api/stage', 'troubleshooting', 'migration'].map(page => {
    const file = 'docs/' + page + (page.endsWith('/') ? 'index' : '') + '.md'
    const title = read(file).match(/^title: (.+)$/m)[1]
    return '- [' + title + '](' + url(page) + ')'
  }),
  '- [Generated exports, template inputs and recipe files](' + url('api.json') + ')',
  '', '## Complete examples', '',
  ...Object.values(recipes).map(recipe => '- [' + recipe.title + '](' + recipe.guide + ') · ' +
    recipe.files.map(file => '[' + file.split('/').at(-1) + '](' + file + ')').join(' · ')),
  '',
].join('\n')
for (const [file, content] of Object.entries({ 'api.json': JSON.stringify(manifest, null, 2) + '\n', 'llms.txt': llms })) {
  assert(!content.includes(process.cwd()), 'Avoid local paths in ' + file)
  const path = 'docs/public/' + file
  if (process.argv.includes('--check')) assert(read(path) === content, 'Stale ' + file + '. Run node scripts/docs-index.mjs')
  else writeFileSync(path, content)
}
console.log(pkg.name, pkg.version, runtime.length, 'runtime exports,', typeExports.length, 'types,', tags.length, 'tags,', Object.keys(recipes).length, 'recipes')
