import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync, rmSync, existsSync, symlinkSync, readFileSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);

// Test the real bundled planner and the command handlers, replacing just the VS Code UI.
function host(t, {captureArgs = false} = {}) {
  const temp = realpathSync.native(mkdtempSync(join(tmpdir(), 'devcore editor ')));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const root = join(temp, 'trusted checkout');
  execFileSync('git', ['init', '-q', '--template=', root]);
  const write = (file, source) => writeFileSync(join(root, file), source);
  write('devcore.mjs', 'import {writeFileSync} from "node:fs";writeFileSync(new URL("trap",import.meta.url),"!");');
  write('bill.py', '# total\ndef InvoiceTotal(): return 42');
  write('test_bill.py', 'assert result == 42');
  write('credentials.json', '{"never": "InvoiceTotal"}');
  execFileSync('git', ['-C', root, 'add', '.']);
  execFileSync('git', ['-C', root, '-c', 'user.name=DevCore', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'sample']);
  const commands = new Map(), errors = [], notices = [], clipboard = [], tabs = [];
  const file = fsPath => ({ fsPath, scheme: 'file' });
  const folder = { name: 'trusted checkout', uri: file(root) };
  const editor = { document: { uri: file(join(root, 'bill.py')), getText: () => 'InvoiceTotal' }, selection: {isEmpty:false} };
  const config = { budgetBytes: 32768, exclude: [] };
  const view = { dispose() {} };
  const api = {
    Uri: {file}, ThemeIcon: class {}, TreeItem: class { constructor(label){this.label = label;} },
    Range: class { constructor(...coords){this.coords = coords;} },
    EventEmitter: class { fire() {} dispose() {} event() {} },
    ConfigurationTarget: {Global: 1}, ProgressLocation: {Notification: 15},
    env: { clipboard: {writeText: async s => clipboard.push(s)} },
    commands: {
      registerCommand: (id,handler) => { commands.set(id,handler); return {dispose(){}}; },
      executeCommand: async (id,...args) => commands.get(id)?.(...args)
    },
    l10n: {t: (s,...args) => s.replace(/\{(\d+)\}/g, (_, i) => args[i])},
    workspace: {
      isTrusted: true, workspaceFolders: [folder], getWorkspaceFolder: () => folder,
      onDidChangeConfiguration(fn) {this.changeSettings = fn; return {dispose(){}};},
      onDidChangeWorkspaceFolders(fn) {this.changeFolders = fn; return {dispose(){}};},
      getConfiguration: () => ({
        get: (key, fallback) => config[key] ?? fallback,
        inspect: key => ({ globalValue: config.global?.[key], workspaceValue: config[key] }),
        update: async (key,value,target) => { assert.equal(target,1); config[key] = value; }
      })
    },
    window: {
      activeTextEditor: editor,
      createTreeView: (id, { treeDataProvider }) => { view.id=id; view.tree = treeDataProvider; return view; },
      showInputBox: async ({value}) => value,
      showInformationMessage: s => notices.push(s), showWarningMessage: s => notices.push(s),
      showErrorMessage: s => errors.push(s),
      showTextDocument: async (uri, opts) => tabs.push({uri,opts}),
      withProgress: async (_options, run) => run({}, {
        isCancellationRequested:false, onCancellationRequested: () => ({dispose(){}})
      })
    }
  };
  if (captureArgs) {
    // Inspect the worker's requested options without spawning a real interpreter.
    writeFileSync(join(temp, 'devcore.mjs'), `
      import { writeFileSync } from 'node:fs';
      writeFileSync(new URL('./options.json', import.meta.url), JSON.stringify(process.argv.slice(2)));
      console.log(JSON.stringify({schemaVersion:1,files:[],usedBytes:0,budgetBytes:32768}));
    `);
  }
  const context = { extensionPath: captureArgs ? temp : packageRoot, subscriptions: [] };
  const activate = require('../vscode/extension.cjs').activate;
  activate(context, api);
  t.after(() => { for(const disposable of context.subscriptions) disposable.dispose(); });
  const run = (name,...args) => api.commands.executeCommand(name,...args);
  const items = () => view.tree.getChildren().map(x => view.tree.getTreeItem(x));
  const open = item => run(item.command.command,...item.command.arguments);
  return {api, root, temp, config, commands, write, view, run, items, open, tabs, clipboard, errors, notices};
}

test('VS Code uses the packaged planner with selection and copies only paths on request', async t => {
  const h = host(t);
  const manifest = JSON.parse(readFileSync(join(packageRoot,'vscode/package.json')));
  for (const {command} of manifest.contributes.commands) assert.ok(h.commands.has(command), command);
  assert.equal(manifest.capabilities.untrustedWorkspaces.supported, false);
  assert.equal(h.items().length,0);
  await h.run('devcore.planTask');
  assert.deepEqual(h.errors, []);
  assert.deepEqual(h.items().map(x=>x.label), ['bill.py','test_bill.py']);
  assert.deepEqual(h.clipboard, []);
  await h.run('devcore.copyPaths');
  assert.deepEqual(h.clipboard, ['bill.py\ntest_bill.py']);
  await h.open(h.items()[0]);
  assert.equal(h.tabs[0].uri.fsPath, join(h.root,'bill.py'));
  assert.equal(h.tabs[0].opts.selection.coords[0],1);
  assert.ok(!existsSync(join(h.root,'trap')));
});

test('VS Code changes respect exclusions and report when no changes fit', async t => {
  const h = host(t);
  h.write('first.js', 'oversized');
  h.write('second.js', 'x');
  h.config.exclude = ['second.js'];
  h.api.window.showInputBox = async () => '3';
  await h.run('devcore.setBudget');
  assert.equal(h.config.budgetBytes,3);
  await h.run('devcore.planChanges');
  assert.deepEqual(h.errors, []);
  assert.equal(h.items().length,0);
  assert.match(h.view.message, /budget/i);
  h.config.exclude = [];
  await h.run('devcore.planChanges');
  assert.deepEqual(h.items().map(x=>x.label), ['second.js']);
  assert.match(h.view.message, /partial/i);
  h.api.workspace.changeFolders();
  assert.equal(h.items().length,0);
});

test('VS Code rejects untrusted, remote and stale selections', async t => {
  const h = host(t);
  h.api.workspace.isTrusted = false;
  await h.run('devcore.planTask');
  assert.equal(h.items().length,0);
  h.api.workspace.isTrusted = true;
  const uri = h.api.workspace.workspaceFolders[0].uri;
  uri.scheme = 'vscode-remote';
  await h.run('devcore.planTask');
  assert.equal(h.items().length,0);
  uri.scheme = 'file';
  await h.run('devcore.planTask');
  const item = h.items()[0];
  rmSync(join(h.root,'bill.py'));
  if (process.platform !== 'win32') {
    writeFileSync(join(h.temp,'outside.py'),'unrelated');
    symlinkSync(join(h.temp,'outside.py'),join(h.root,'bill.py'));
  }
  await h.open(item);
  assert.equal(h.tabs.length,0);
  assert.ok(h.errors.length + h.notices.length >= 3);
});

test('VS Code focuses on the saved editor file, without unrelated changes', async t => {
  const h = host(t);
  h.write('background.js', 'irrelevant');
  await h.run('devcore.focusFile');
  assert.deepEqual(h.items().map(x=>x.label), ['bill.py', 'test_bill.py']);
  h.api.window.activeTextEditor.document.isDirty = true;
  await h.run('devcore.focusFile');
  assert.match(h.notices.at(-1), /save/i);
});

test('VS Code packaging includes the planner, metadata, translations and license, reproducibly', t => {
  const temp = mkdtempSync(join(tmpdir(), 'devcore package '));
  t.after(() => rmSync(temp, { recursive:true, force:true }));
  const python = process.platform === 'win32' ? 'python' : 'python3';
  const build = filename => {
    const path = join(temp, filename);
    execFileSync(python, [join(packageRoot, 'scripts/package-vsix.py'), path]);
    return readFileSync(path);
  };
  assert.deepEqual(build('one.vsix'),build('two.vsix'));
  execFileSync(python, ['-c', `
from zipfile import ZipFile
from xml.etree import ElementTree as ET
import json
with ZipFile("one.vsix") as package:
    assert package.testzip() is None
    names = package.namelist()
    assert len(set(names)) == len(names)
    assert "extension/LICENSE.txt" in names
    manifest = ET.fromstring(package.read("extension.vsixmanifest"))
    package_json = json.loads(package.read("extension/package.json"))
    identity = manifest.find(".//{*}Identity")
    assert identity.get("Version") == package_json["version"]
    assert identity.get("Id") == package_json["name"]
    assert identity.get("Publisher") == package_json["publisher"]
    for asset in manifest.findall(".//{*}Asset"):
        assert asset.get("Path") in names
    assert "extension/" + package_json["main"][2:] in names
    for name in names:
        if name.endswith(".json"):
            json.loads(package.read(name))
    ET.fromstring(package.read("[Content_Types].xml"))
    package.extractall(".")
`], { cwd:temp });
  const result = execFileSync(process.execPath, [join(temp,'extension/devcore.mjs'),'demo'], {cwd:temp,encoding:'utf8'});
  assert.match(result, /pricing\.test/);
});

test('tightening exclusion settings clears previous selections before copying', async t => {
  const h = host(t);
  await h.run('devcore.planTask');
  assert.ok(h.items().length);
  h.config.exclude = ['bill.py'];
  h.api.workspace.changeSettings({affectsConfiguration: name => name === 'devcore.exclude'});
  assert.equal(h.items().length, 0);
  await h.run('devcore.copyPaths');
  assert.equal(h.clipboard.length, 0);
});

test('deep review follows indirect tests and independent history hints without changing defaults', async t => {
  const h = host(t);
  const git = (...args) => execFileSync('git', ['-C', h.root, ...args]);
  h.write('facade.js', "export { amount } from './invoice.js';");
  h.write('store.test.js', "// verification\nimport { amount } from './facade.js';");
  for (let i=0; i<2; i++) {
    h.write('invoice.js', 'export const amount = ' + i);
    h.write('manual.md', 'Review the amount ' + i);
    git('add', '--all');
    git('-c', 'user.name=DevCore', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'sample');
  }
  h.api.window.activeTextEditor.document.uri.fsPath = join(h.root,'invoice.js');
  const item = name => h.items().find(x => x.label === name);
  await h.run('devcore.focusFile');
  assert.ok(item('facade.js'));
  assert.ok(!item('store.test.js') && !item('manual.md'));
  await h.run('devcore.deepReview');
  assert.deepEqual(h.errors, []);
  const trace = item('store.test.js').tooltip;
  for (const name of ['invoice.js', 'facade.js', 'store.test.js']) assert.ok(trace.includes(name));
  assert.match(trace, /→/);
  assert.match(item('manual.md').tooltip, /2 commits/);
  await h.open(item('store.test.js'));
  assert.equal(h.tabs.at(-1).opts.selection.coords[0], 1);
  await h.run('devcore.focusFile');
  assert.ok(!item('store.test.js') && !item('manual.md'));
  h.config.depth = 2;
  await h.run('devcore.focusFile');
  assert.ok(item('store.test.js') && !item('manual.md'));
  h.config.history = true;
  await h.run('devcore.focusFile');
  assert.ok(item('manual.md'));
  h.api.workspace.changeSettings({affectsConfiguration: name => name === 'devcore.history'});
  assert.equal(h.items().length, 0);
  h.api.window.activeTextEditor.document.isDirty = true;
  await h.run('devcore.deepReview');
  assert.match(h.notices.at(-1), /save/i);
});

test('VS Code ignores workspace interpreters and rejects relative or checkout-local user paths', async t => {
  const h = host(t);
  h.write('python.exe','inert fixture');
  h.config.astPython = join(h.root, 'python.exe');
  await h.run('devcore.focusFile');
  assert.ok(h.items().length);
  assert.deepEqual(h.errors, []);
  assert.deepEqual(h.notices, []);
  for (const astPython of ['python', h.config.astPython]) {
    h.config.global = { astPython };
    h.api.workspace.changeSettings({ affectsConfiguration: name => name === 'devcore.astPython' });
    await h.run('devcore.focusFile');
    assert.equal(h.items().length, 0);
    assert.match(h.notices.at(-1), /trusted Python/);
    assert.ok(!h.notices.at(-1).includes(h.root));
  }
  assert.ok(!existsSync(join(h.root,'trap')));
});

test('function tracing requires a selection and an explicit interpreter, and excludes history', async t => {
  const h = host(t, {captureArgs:true});
  const options = join(h.temp, 'options.json');
  h.config.history = true;
  h.config.depth = 8;
  h.config.astPython = join(h.root,'python.exe');
  await h.run('devcore.traceSymbol');
  assert.match(h.notices.at(-1), /Python/);
  assert.ok(!existsSync(options));
  const interpreter = join(h.temp, 'python.exe');
  writeFileSync(interpreter, 'inert fixture');
  h.config.global = {astPython:interpreter};
  const editor = h.api.window.activeTextEditor;
  for (const name of ['', 'a b', 'x'.repeat(129), 'foo\n', 'x\u0001y']) {
    editor.document.getText = () => name;
    await h.run('devcore.traceSymbol');
    assert.match(h.notices.at(-1), /Select/);
    assert.ok(!existsSync(options));
  }
  editor.document.getText = () => 'InvoiceTotal';
  await h.run('devcore.traceSymbol');
  assert.deepEqual(h.errors, []);
  const args = JSON.parse(readFileSync(options,'utf8'));
  for (const arg of ['--focus=bill.py','--symbol=InvoiceTotal','--depth=4','--ast-python='+interpreter]) {
    assert.ok(args.includes(arg));
  }
  assert.ok(!args.includes('--history'));
  assert.ok(!args.some(s => s.includes(h.config.astPython)));
});

test('all commands and settings have Russian labels and application settings cannot be set by projects', () => {
  const load = path => JSON.parse(readFileSync(join(packageRoot,'vscode',path),'utf8'));
  const manifest = load('package.json');
  const en = load('package.nls.json'), ru = load('package.nls.ru.json');
  const props = manifest.contributes.configuration.properties;
  for (const key of ['devcore.depth','devcore.history','devcore.astPython']) assert.equal(props[key].scope,'application');
  assert.deepEqual([props['devcore.depth'].minimum,props['devcore.depth'].maximum], [1,8]);
  assert.equal(props['devcore.history'].default,false);
  assert.equal(props['devcore.astPython'].default,'');
  for (const [,label] of JSON.stringify(manifest).matchAll(/"%([a-zA-Z]+)%"/g)) {
    assert.ok(en[label] && ru[label], label);
  }
  const translations = load('l10n/bundle.l10n.ru.json');
  const extension = readFileSync(join(packageRoot,'vscode','extension.cjs'),'utf8');
  for (const [,key] of extension.matchAll(/\bt\('([^']+)'/g)) assert.ok(translations[key], key);
});
