'use strict';

const { Worker } = require('node:worker_threads');
const { realpath, lstat } = require('node:fs/promises');
const { join, posix, relative, sep, isAbsolute, basename } = require('node:path');

// Run the shipped CLI on a worker thread. Neither the workspace nor PATH
// chooses the planner. Task text stays out of OS process arguments.
function scan(cli, argv, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return resolve();
    const env = Object.fromEntries(Object.entries(process.env)
      .filter(([name]) => !/^NODE_(OPTIONS|PATH)$/i.test(name)));
    const worker = new Worker(cli, { argv, env, execArgv: [], stdout: true, stderr: true });
    const chunks = [];
    let size = 0;
    const stop = () => { void worker.terminate(); };
    signal.addEventListener('abort', stop, { once: true });
    const timer = setTimeout(stop, 90000);
    worker.stderr.resume(); // Never echo task data or absolute paths into notifications.
    worker.stdout.on('data', chunk => {
      size += chunk.length;
      if (size > 8 * 1024 * 1024) stop();
      else chunks.push(chunk);
    });
    worker.once('error', reject);
    worker.once('exit', status => {
      clearTimeout(timer);
      signal.removeEventListener('abort', stop);
      if (signal.aborted) return resolve();
      if (status !== 0) return reject(new Error('Planner failed'));
      try {
        const plan = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (plan.schemaVersion !== 1 || !Array.isArray(plan.files) ||
          !plan.files.every(f => safePath(f.path) && Array.isArray(f.reasons))) {
          throw new Error('Unsupported plan');
        }
        resolve(plan);
      } catch (error) { reject(error); }
    });
  });
}

function safePath(path) {
  return typeof path === 'string' && !/[\p{Cc}\p{Cf}\\:]/u.test(path) &&
    path.split('/').every(part => part && part !== '.' && part !== '..');
}

// Only the explicitly configured user value may identify an executable.
// Check both lexical and resolved paths, retaining a venv's original path.
async function externalInterpreter(path, folders) {
  if (typeof path !== 'string' || !isAbsolute(path) || /^[\\/]{2}|[\p{Cc}\p{Cf}]/u.test(path)) return false;
  if (!/^python(?:3(?:\.\d+)?)?(?:\.exe)?$/i.test(basename(path))) return false;
  if (process.platform === 'win32' && !/^[a-z]:[\\/].*\.exe$/i.test(path)) return false;
  const inside = (dir, file) => {
    const tail = relative(dir, file);
    return !isAbsolute(tail) && tail !== '..' && !tail.startsWith('..' + sep);
  };
  try {
    const target = await realpath(path);
    if (!(await lstat(target)).isFile()) return false;
    for (const {uri} of folders) {
      if (inside(uri.fsPath, path) || inside(await realpath(uri.fsPath), target)) return false;
    }
    return true;
  } catch { return false; }
}

function tooltip(file, t) {
  const lines = [file.path];
  for (const reason of file.reasons) {
    if (reason === 'focus') lines.push(t('Current file'));
    else if (reason === 'changed or new') lines.push(t('Changed or new'));
    else if (reason === 'path match') lines.push(t('Path match'));
    else if (reason === 'text match') lines.push(t('Text match'));
    else if (reason === 'related test') lines.push(t('Related test'));
    else if (reason.startsWith('imports ')) lines.push(t('Imports {0}', reason.slice(8)));
    else if (reason.startsWith('imported by ')) lines.push(t('Imported by {0}', reason.slice(12)));
    else if (reason.startsWith('possible call to ')) lines.push(t('Possible call to {0}', reason.slice(17)));
    else if (reason.startsWith('possible caller ')) lines.push(t('Possible caller {0}', reason.slice(16)));
    else if (!file.cochange || !/^\d+ co-edits with /.test(reason)) lines.push(reason);
  }
  if (file.trace?.length > 1) {
    const trace = file.trace.join(' → ');
    lines.push(file.direction === 'consumers' ? t('Consumers · {0}', trace) : t('Dependencies · {0}', trace));
  }
  if (file.cochange) {
    const { via, count, score } = file.cochange;
    lines.push(t('Changed with {0} in {1} commits · score {2}', via, count, score.toFixed(3)));
  }
  return lines.join('\n');
}

function activate(context, vscode = require('vscode')) {
  const { commands, workspace, window, l10n: { t } } = vscode;
  const settings = () => workspace.getConfiguration('devcore');
  const cli = join(context.extensionPath, 'devcore.mjs');
  const changed = new vscode.EventEmitter();
  let active, root, entries = [];
  const view = window.createTreeView('devcore.readingPlan', {
    treeDataProvider: {
      onDidChangeTreeData: changed.event,
      getChildren: entry => entry ? [] : entries,
      getTreeItem(file) {
        const item = new vscode.TreeItem(posix.basename(file.path));
        item.resourceUri = vscode.Uri.file(join(root, file.path));
        item.iconPath = new vscode.ThemeIcon('file');
        const line = file.line ? 'L' + file.line : '';
        const dir = posix.dirname(file.path);
        item.description = [line, dir === '.' ? '' : dir, file.bytes + ' B'].filter(Boolean).join(' · ');
        item.tooltip = tooltip(file, t);
        item.command = { command: 'devcore.openResult', title: t('Open file'), arguments: [file.path] };
        return item;
      }
    }
  });

  function reset() {
    active?.abort();
    active = undefined;
    entries = [];
    root = undefined;
    view.description = undefined;
    view.message = undefined;
    changed.fire();
  }
  context.subscriptions.push(changed, view, workspace.onDidChangeWorkspaceFolders(reset),
    workspace.onDidChangeConfiguration(event => {
      if (['exclude','budgetBytes','depth','history','astPython'].some(key => event.affectsConfiguration('devcore.' + key))) reset();
    }),
    { dispose: () => active?.abort() });

  const show = () => commands.executeCommand('devcore.readingPlan.focus');
  function register(name, action) {
    context.subscriptions.push(commands.registerCommand('devcore.' + name, async (...args) => {
      if (!workspace.isTrusted) return window.showWarningMessage(t('DevCore needs a trusted workspace.'));
      try { await action(...args); }
      catch { await window.showErrorMessage(t('DevCore could not finish. Check Git on PATH, the checkout, exclusions and any configured AST Python environment.')); }
    }));
  }

  async function plan(mode) {
    const folders = (workspace.workspaceFolders || []).filter(folder => folder.uri.scheme === 'file');
    if (!folders.length) return window.showWarningMessage(t('Open a local Git root in VS Code first.'));
    const editor = window.activeTextEditor;
    const current = editor && workspace.getWorkspaceFolder(editor.document.uri);
    const focused = mode === 'focus' || mode === 'deep' || mode === 'symbol';
    if (focused && (current?.uri.scheme !== 'file' || editor.document.uri.scheme !== 'file' ||
      editor.document.isDirty)) {
      return window.showWarningMessage(t('Open and save a file in this checkout first.'));
    }
    const folder = folders.find(f => f.uri.fsPath === current?.uri.fsPath) ||
      (folders.length === 1 ? folders[0] : await window.showWorkspaceFolderPick({ placeHolder: t('Choose a local Git root') }));
    if (!folder || folder.uri.scheme !== 'file') return;
    const args = ['plan', '--json', '--project=' + folder.uri.fsPath];
    if (focused) {
      const path = relative(folder.uri.fsPath, editor.document.uri.fsPath).split(sep).join('/');
      if (!safePath(path)) return window.showWarningMessage(t('Open and save a file in this checkout first.'));
      args.push('--focus=' + path);
      if (mode === 'symbol') {
        const name = editor.selection.isEmpty || editor.selection.isSingleLine === false
          ? '' : editor.document.getText(editor.selection);
        if (!name || name.length > 128 || /[\s\p{Cc}\p{Cf}]/u.test(name)) {
          return window.showWarningMessage(t('Select a single function name of up to 128 characters without spaces.'));
        }
        args.push('--symbol=' + name);
      }
    } else if (mode === 'task') {
      const selected = editor && !editor.selection.isEmpty &&
        current?.uri.fsPath === folder.uri.fsPath && editor.selection.isSingleLine !== false
        ? editor.document.getText(editor.selection).trim() : '';
      const task = await window.showInputBox({
        title: t('DevCore · Find files'), prompt: t('Enter a symbol or a short task without secrets.'),
        value: selected.length <= 2048 ? selected : '',
        validateInput: s => s.trim() && s.length <= 2048 ? undefined : t('Enter 1 to 2048 characters.')
      });
      if (!task?.trim()) return;
      args.push('--task=' + task.trim());
    } else args.push('--changes');

    // Read exclusions and executable settings after any user prompts.
    const cfg = settings();
    const depth = mode === 'deep' || mode === 'symbol' ? 4 : cfg.get('depth', 1);
    args.push('--budget=' + cfg.get('budgetBytes', 32768), '--depth=' + depth,
      ...cfg.get('exclude', []).map(path => '--exclude=' + path));
    if (mode === 'deep' || (mode !== 'symbol' && cfg.get('history', false) === true)) args.push('--history');
    const controller = new AbortController();
    active?.abort();
    active = controller;
    let result, project;
    try {
      project = await realpath(folder.uri.fsPath);
      const python = cfg.inspect('astPython')?.globalValue;
      if (mode === 'symbol' && !python) {
        return window.showWarningMessage(t('To trace a function, set DevCore AST Python in User Settings to a trusted interpreter with Tree-sitter.'));
      }
      if (python !== undefined && python !== '') {
        if (!await externalInterpreter(python, folders)) {
          return window.showWarningMessage(t('Set DevCore AST Python to an absolute path to a trusted Python executable outside your workspaces.'));
        }
        args.push('--ast-python=' + python);
      }
      if (active !== controller) return;
      result = await window.withProgress({
        location: vscode.ProgressLocation.Notification, title: t('DevCore · Reading saved files'), cancellable: true
      }, async (_, token) => {
        if (token.isCancellationRequested) return;
        const listener = token.onCancellationRequested(() => controller.abort());
        try { return await scan(cli, args, controller.signal); }
        finally { listener.dispose(); }
      });
      if (!result || active !== controller || controller.signal.aborted) return;
    } finally { if (active === controller) active = undefined; }
    root = project;
    entries = result.files;
    view.description = entries.length + ' · ' + result.usedBytes + ' / ' + result.budgetBytes + ' B';
    const hints = [folders.length > 1 ? folder.name : ''];
    if (result.history?.unavailable) hints.push(t('Git history unavailable.'));
    else if (result.history?.shallow) hints.push(t('Limited history in this shallow Git checkout.'));
    else if (result.history?.truncated) hints.push(t('History limit reached · {0} commits inspected.', result.history.commits));
    if (result.omittedForBudget || result.scanTruncated || result.linksTruncated || result.syntax?.truncated) {
      hints.push(t('Partial plan. Check scan limits. Over budget: {0}.', result.omittedForBudget));
    } else if (!entries.length) {
      hints.push(mode === 'task' ? t('No results. Try a more specific symbol.') : t('No eligible changes on disk.'));
    }
    view.message = hints.filter(Boolean).join(' • ') || undefined;
    changed.fire();
    await show();
  }

  register('planTask', () => plan('task'));
  register('planChanges', () => plan('changes'));
  register('focusFile', () => plan('focus'));
  register('deepReview', () => plan('deep'));
  register('traceSymbol', () => plan('symbol'));
  register('showPlan', show);
  register('setBudget', async () => {
    const cfg = settings();
    const value = await window.showInputBox({
      title: t('DevCore · Byte limit for future plans'), value: String(cfg.get('budgetBytes', 32768)),
      validateInput: s => /^[1-9]\d*$/.test(s) && Number(s) <= 16777216 ? undefined : t('Enter a whole number from 1 to 16777216.')
    });
    if (value) await cfg.update('budgetBytes', Number(value), vscode.ConfigurationTarget.Global);
  });
  register('copyPaths', async () => {
    if (!entries.length) return window.showInformationMessage(t('Run a plan with at least one match first.'));
    await vscode.env.clipboard.writeText(entries.map(x => x.path).join('\n'));
    window.setStatusBarMessage?.(t('DevCore · Copied paths: {0}', entries.length), 3000);
  });
  register('openResult', async path => {
    const file = entries.find(x => x.path === path);
    if (!file) return;
    const target = join(root, file.path);
    try {
      const stat = await lstat(target);
      if (!stat.isFile() || stat.nlink !== 1 || await realpath(target) !== target || !entries.includes(file)) {
        throw new Error('Stale plan');
      }
      const row = Number.isSafeInteger(file.line) && file.line > 0 ? file.line - 1 : 0;
      await window.showTextDocument(vscode.Uri.file(target), { preview: true, selection: new vscode.Range(row,0,row,0) });
    } catch { await window.showWarningMessage(t('File changed or unavailable. Run the plan again.')); }
  });
}

module.exports = { activate };
