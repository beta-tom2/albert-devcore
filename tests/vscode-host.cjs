'use strict';

// Pass this file to --extensionTestsPath. Open one empty, newly created
// devcore-smoke-<id> folder directly inside the OS temp directory.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { realpathSync, readdirSync, writeFileSync } = require('node:fs');
const { basename, dirname, join } = require('node:path');
const { tmpdir } = require('node:os');

async function run() {
  const vscode = require('vscode');
  const folders = vscode.workspace.workspaceFolders;
  assert.equal(folders?.length, 1, 'Open one empty smoke-test folder');
  assert.equal(folders[0].uri.scheme, 'file');
  const root = realpathSync.native(folders[0].uri.fsPath);
  assert.equal(dirname(root), realpathSync.native(tmpdir()), 'Use a direct child of the OS temp directory');
  assert.match(basename(root), /^devcore-smoke-[a-zA-Z0-9_-]+$/);
  assert.deepEqual(readdirSync(root), [], 'Refusing to modify a non-empty workspace');
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k)));
  Object.assign(env, { GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null' });
  const git = (...args) => execFileSync('git', ['-C', root, ...args], {env, stdio: 'pipe', timeout: 10000});
  const save = (name, text) => writeFileSync(join(root, name), text);
  const marker = '.devcore-smoke-result.json';
  let timer, stage = 'workspace';
  try {
    assert.equal(vscode.workspace.isTrusted, true, 'Use a trusted synthetic window');
    stage = 'fixture';
    git('init', '--quiet', '--template=');
    save('cart.js', 'export const cart = 1;\n');
    save('checkout.test.js', "// Find the directly linked test.\nimport { cart } from './cart.js';\nvoid cart;\n");
    save('suite.js', "import './checkout.test.js';\n");
    save('all.test.js', "// Cross two imports.\nimport './suite.js';\n");
    git('add', 'cart.js', 'checkout.test.js', 'suite.js', 'all.test.js');
    git('-c', 'user.name=DevCore', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'sample');
    save('cart.js', 'export const cart = 2;\n');
    await Promise.race([
      (async () => {
        stage = 'activate';
        const extension = vscode.extensions.getExtension('beta-tom2.albert-devcore');
        assert.ok(extension, 'Extract the VSIX and use its extension directory');
        await extension.activate();
        assert.ok(extension.isActive);
        const commands = await vscode.commands.getCommands(true);
        assert.ok(commands.includes('devcore.planChanges'));
        assert.ok(commands.includes('devcore.deepReview'));
        stage = 'plan';
        await vscode.commands.executeCommand('devcore.planChanges');
        stage = 'open';
        await vscode.commands.executeCommand('devcore.openResult', 'checkout.test.js');
        const editor = vscode.window.activeTextEditor;
        assert.ok(editor, 'No editor opened from the change plan');
        assert.equal(realpathSync.native(editor.document.uri.fsPath), join(root, 'checkout.test.js'));
        assert.equal(editor.selection.active.line, 1, 'Expected the import on line 2');
        stage = 'deep-review';
        await vscode.commands.executeCommand('devcore.deepReview');
        await vscode.commands.executeCommand('devcore.openResult', 'all.test.js');
        const indirect = vscode.window.activeTextEditor;
        assert.equal(realpathSync.native(indirect.document.uri.fsPath), join(root, 'all.test.js'));
        assert.equal(indirect.selection.active.line, 1, 'Expected the indirect import on line 2');
      })(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Host test timed out')), 45000);
      })
    ]);
    const result = JSON.stringify({ passed: true, vscode: vscode.version, file: 'checkout.test.js', line: 2, indirect: 'all.test.js' });
    save(marker, result);
    console.log('DevCore host smoke', result);
  } catch (error) {
    save(marker, JSON.stringify({ passed: false, stage, version: vscode.version, error: error.message }));
    throw error;
  } finally {
    clearTimeout(timer);
    // The test runner owns this temporary checkout. Do not remove the Git
    // directory and active document while the editor is still watching them.
  }
}

module.exports = {run};
