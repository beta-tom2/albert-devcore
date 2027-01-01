"""Measure impact against independent line events in pinned upstream pytest cases.

Run inside a disposable Linux job with Git, Docker, Node 22 and Python 3.12.
The CLI and scorer run outside the offline container. Never mount a checkout,
token, Docker socket or Git directory into the upstream test process.
"""
from pathlib import Path
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent.parent
IMAGE = 'python:3.12.8-slim'
PACKAGES = ('pytest==8.3.5', 'coverage==7.6.12', 'iniconfig==2.1.0',
            'packaging==24.2', 'pluggy==1.5.0')
WINDOWS = (
    ('mahmoud/boltons', '9005642440e1479dd26c2c5d64c27f596445aaac',
     '992a58c1036fcf4d52cbf3313b6217b7c07b11d9', 'boltons',
     ('iterutils', 'dictutils', 'strutils', 'timeutils', 'funcutils'), ('namedutils', 'typeutils')),
    ('more-itertools/more-itertools', '266ebdcf9027b7bb6ab72f8cd4585804c1e1547e',
     '4998a257373f36e91edef7324572ed8df10f39d1', 'more_itertools',
     ('recipes', 'more'), ()),
)


def require(ok, message):
    if not ok:
        raise ValueError(message)


def worker(mode, sources, tests):
    # This entry point runs only in the sandbox. Never import an upstream
    # package from the host. Each pass gets a clean Python interpreter.
    import io
    import random
    from contextlib import redirect_stdout, redirect_stderr
    require(Path.cwd() == Path('/project') and os.getuid() == 65534, 'Expected the test container')
    sys.path[:0] = ['/deps', '/project']
    import pytest
    random.seed(190)
    cases, events = {}, {}
    admitted = {'/project/' + source: source for source in sources}
    if mode == 'coverage':
        from coverage import Coverage
        cov = Coverage(data_file=None, config_file=False, include=list(admitted))

    class Recorder:
        @pytest.hookimpl(hookwrapper=True)
        def pytest_runtest_call(self, item):
            def trace(frame, event, arg):
                src = admitted.get(frame.f_code.co_filename)
                if src is None:
                    return None
                if event == 'line':
                    events.setdefault(src, {}).setdefault(frame.f_lineno, set()).add(item.nodeid)
                return trace

            if mode == 'coverage':
                cov.start()
                cov.switch_context(item.nodeid)
            elif mode == 'reference':
                sys.settrace(trace)
            try:
                yield
            finally:
                if mode == 'coverage':
                    cov.stop()
                elif mode == 'reference':
                    sys.settrace(None)

        def pytest_runtest_logreport(self, report):
            if report.when == 'call':
                require(report.nodeid not in cases, 'Duplicate case')
                cases[report.nodeid] = report.outcome

    output = io.StringIO()
    with redirect_stdout(output), redirect_stderr(output):
        code = pytest.main(['-q', '-p', 'no:cacheprovider', '--disable-warnings', '--noconftest', *tests],
                           plugins=[Recorder()])
    if code:
        raise ValueError(output.getvalue()[-1600:])
    if mode == 'coverage':
        # Use raw positive line events. The human-facing coverage renderer
        # can merge continuation lines with the beginning of a statement.
        data = cov.get_data()
        events = {src: data.contexts_by_lineno(path) for path, src in admitted.items()}
    files = {path: {str(line): sorted(names) for line, names in lines.items()}
             for path, lines in events.items()}
    print(json.dumps({'cases': cases, 'events': files}, separators=(',', ':')))


def command(directory, *args, timeout=180, reject=False):
    env = dict(os.environ, GIT_CONFIG_NOSYSTEM='1', GIT_CONFIG_GLOBAL=os.devnull, GIT_TERMINAL_PROMPT='0')
    p = subprocess.run(args, cwd=directory, env=env, stdin=subprocess.DEVNULL, capture_output=True,
                       encoding='utf-8', timeout=timeout, errors='strict')
    if reject:
        require(p.returncode and 'Recording mismatch' in p.stderr, 'Changed recording was accepted')
    elif p.returncode:
        # Keep upstream output from being interpreted as workflow directives.
        raise RuntimeError(f'{args[0]} failed ' + repr(p.stderr[-1900:]))
    return p.stdout


def execute(work, deps, mode, sources, tests):
    raw = command(work, 'docker', 'run', '--rm', '--network=none', '--user=65534:65534',
                  '--cap-drop=ALL', '--security-opt=no-new-privileges', '--read-only',
                  '--pids-limit=96', '--memory=1g', '--cpus=2', '--tmpfs=/tmp:rw,noexec,size=128m',
                  '-v', f'{deps}:/deps:ro', '-v', f'{work}:/project:ro',
                  '-v', f'{Path(__file__).resolve()}:/worker.py:ro', '-w', '/project',
                  '-e', 'PYTEST_DISABLE_PLUGIN_AUTOLOAD=1', '-e', 'PYTHONHASHSEED=0',
                  IMAGE, 'python', '-B', '-P', '/worker.py', '--worker', mode, *sources, '--', *tests)
    result = json.loads(raw)
    require(result['cases'] and set(result['cases'].values()) <= {'passed', 'skipped'}, 'No successful cases')
    require(all(label.partition('::')[0] in tests and '::' in label for label in result['cases']), 'Foreign test')
    require(set(result['events']) <= set(sources), 'Foreign path')
    for hits in result['events'].values():
        for number, labels in hits.items():
            require(int(number) > 0 and labels and set(labels) <= result['cases'].keys(), 'Unbound hit')
    return result


def changed(diff):
    # Count plus lines in a contextual patch independently of the CLI's
    # zero-context hunk ranges. Deletions do not advance the new cursor.
    out, cursor = set(), None
    for row in diff.split('\n'):
        if row.startswith('@@ '):
            cursor = int(re.match(r'@@ -[0-9,]+ \+(\d+)', row)[1])
        elif cursor is not None and row.startswith(('+', ' ')):
            if row.startswith('+'):
                out.add(cursor)
            cursor += 1
    return out


def case_key(nodeid):
    test, name = nodeid.split('::', 1)
    raw = json.dumps(['pytest', test, name], separators=(',', ':'), ensure_ascii=False).encode()
    return test, hashlib.sha256(raw).hexdigest()


def links(events, targets):
    return {(source, int(n), *case_key(label))
            for source, lines in events.items() for n, labels in lines.items()
            if int(n) in targets[source] for label in labels}


def measure(root, deps, repo, before, after, package, modules, helpers):
    src, work, project = (root / n for n in ('git', 'stage', 'analysis'))
    for path in (src, work, project):
        path.mkdir()
    command(src, 'git', 'init', '--bare', '--template=', '-q')
    command(src, 'git', 'fetch', '-q', '--no-tags', '--no-recurse-submodules', '--depth=1',
            f'https://github.com/{repo}.git', before, after)
    sources = [f'{package}/{name}.py' for name in modules]
    tests = [f'tests/test_{name}.py' for name in modules]
    includes = [f'{package}/{name}.py' for name in ('__init__', *helpers)] + tests
    command(project, 'git', 'init', '-q', '--template=')
    for rev in (before, after):
        for path in includes + sources:
            ref = rev if path in sources else after
            content = command(src, 'git', 'show', ref + ':' + path)
            for dst in (project, work):
                (dst/path).parent.mkdir(exist_ok=True)
                (dst/path).write_text(content, encoding='utf-8')
        command(project, 'git', 'add', '.')
        command(project, 'git', '-c', 'user.name=Check', '-c', 'user.email=check@example.invalid',
                'commit', '-qm', rev)
    targets = {p: changed(command(project, 'git', 'diff', '--no-color', '-U3', 'HEAD~', 'HEAD', '--', p))
               for p in sources}
    require(all(targets.values()), 'No added lines in a selected source')
    plain, reference, native = [execute(work, deps, mode, sources, tests)
                                for mode in ('plain', 'reference', 'coverage')]
    require(plain['cases'] == reference['cases'] == native['cases'], 'Different test outcomes')
    expected = links(reference['events'], targets)
    observed = links(native['events'], targets)
    require(expected and observed, 'Empty changed-line evidence')
    report = {'meta': {'show_contexts': True},
              'files': {s: {'contexts': hits, 'executed_lines': sorted(map(int, hits))}
                        for s, hits in native['events'].items()}}
    (project/'coverage').mkdir()
    path = project / 'coverage' / 'native.json'
    path.write_text(json.dumps(report), encoding='utf-8')
    args = ('node', ROOT/'devcore.mjs', 'impact', '--changes', '--last-commit',
            '--project', '.', '--contexts', 'coverage/native.json', '--json')
    stamp = json.loads(command(project, *args, '--capture'))['fingerprint']
    result = json.loads(command(project, *args, '--recording', stamp))
    require(result['revision'] == 'snapshot-matched' and result['recommendation'] == 'full-suite',
            'Unexpected verification state')
    require({f['focus']: set(f['lines']) for f in result['files']} == targets, 'Patch line mismatch')
    found = {(f['focus'], n, c['path'], c['id']) for f in result['files']
             for c in f['cases'] for n in c['lines']}
    with path.open('a') as out:
        out.write('\n')
    command(project, *args, '--recording', stamp, reject=True)
    stats = {'project': repo, 'base': before, 'head': after, 'files': len(sources),
             'passed': list(plain['cases'].values()).count('passed'),
             'skipped': list(plain['cases'].values()).count('skipped'),
             'changed': sum(map(len, targets.values())),
             'covered': len({pair[:2] for pair in expected}), 'expected': len(expected),
             'matched': len(expected & found), 'missing': len(expected - found), 'extra': len(found - expected),
             'native_missing': len(expected - observed), 'native_extra': len(observed - expected),
             'reader_delta': len(found ^ observed), 'altered_rejected': True}
    print('IMPACT ' + json.dumps(stats, separators=(',', ':')), flush=True)
    require(found == observed, 'CLI changed positive native evidence')


def main():
    require(sys.version_info[:2] == (3, 12) and sys.platform == 'linux', 'Use Linux and Python 3.12')
    with tempfile.TemporaryDirectory() as tmp:
        base = Path(tmp)
        deps = base / 'deps'
        command(base, sys.executable, '-m', 'pip', 'install', '--disable-pip-version-check',
                '--only-binary=:all:', '--no-deps', '--target', deps, *PACKAGES)
        command(base, 'docker', 'pull', IMAGE)
        for i, window in enumerate(WINDOWS):
            root = base / str(i)
            root.mkdir()
            measure(root, deps, *window)


if __name__ == '__main__':
    if sys.argv[1:2] == ['--worker']:
        boundary = sys.argv.index('--')
        worker(sys.argv[2], sys.argv[3:boundary], sys.argv[boundary+1:])
    else:
        main()
