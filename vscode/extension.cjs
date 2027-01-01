'use strict';

const { Worker } = require('node:worker_threads');
const { realpath, lstat } = require('node:fs/promises');
const { join, posix, relative, sep } = require('node:path');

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
        item.tooltip = [file.path, ...file.reasons].join('\n');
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
      if (event.affectsConfiguration('devcore.exclude') || event.affectsConfiguration('devcore.budgetBytes')) reset();
    }),
    { dispose: () => active?.abort() });

  const show = () => commands.executeCommand('devcore.readingPlan.focus');
  function register(name, action) {
    context.subscriptions.push(commands.registerCommand('devcore.' + name, async (...args) => {
      if (!workspace.isTrusted) return window.showWarningMessage(t('DevCore needs a trusted workspace.'));
      try { await action(...args); }
      catch { await window.showErrorMessage(t('DevCore could not finish. Check Git on PATH, the local Git root and your exclusions.')); }
    }));
  }

  async function plan(mode) {
    const folders = (workspace.workspaceFolders || []).filter(folder => folder.uri.scheme === 'file');
    if (!folders.length) return window.showWarningMessage(t('Open a local Git root in VS Code first.'));
    const editor = window.activeTextEditor;
    const current = editor && workspace.getWorkspaceFolder(editor.document.uri);
    if (mode === 'focus' && (current?.uri.scheme !== 'file' || editor.document.uri.scheme !== 'file' ||
      editor.document.isDirty)) {
      return window.showWarningMessage(t('Open and save a file in this checkout first.'));
    }
    const folder = folders.find(f => f.uri.fsPath === current?.uri.fsPath) ||
      (folders.length === 1 ? folders[0] : await window.showWorkspaceFolderPick({ placeHolder: t('Choose a local Git root') }));
    if (!folder || folder.uri.scheme !== 'file') return;
    const budget = settings().get('budgetBytes', 32768);
    const exclusions = settings().get('exclude', []);
    const args = ['plan', '--json', '--project=' + folder.uri.fsPath, '--budget=' + budget,
      ...exclusions.map(path => '--exclude=' + path)];
    if (mode === 'focus') {
      const path = relative(folder.uri.fsPath, editor.document.uri.fsPath).split(sep).join('/');
      if (!safePath(path)) return window.showWarningMessage(t('Open and save a file in this checkout first.'));
      args.push('--focus=' + path);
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

    const controller = new AbortController();
    active?.abort();
    active = controller;
    let result, project;
    try {
      project = await realpath(folder.uri.fsPath);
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
    if (result.truncated) {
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
