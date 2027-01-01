# Albert DevCore for VS Code

Find the implementation, jump to a match, and check nearby tests without
switching to a terminal. The extension adds a **DevCore Reading Plan** view
to the Explorer. It scans only when you request a plan. The file list stays
in the current window.

## Install

1. Download `albert-devcore-1.0.0.vsix` from the
   [GitHub release](https://github.com/beta-tom2/albert-devcore/releases/tag/v1.0.0).
2. In VS Code desktop 1.96 or later, open **Extensions → … → Install from VSIX…**.
   Select the downloaded file. Only install extensions from sources you trust.
3. Open a trusted local Git checkout at its root. Git must be on PATH.
   The VSIX includes the planner and runs it with VS Code's own Node runtime.

## Try it

Select a function name in your editor. Right-click and choose **DevCore → Find Files for Task…**,
then confirm the search. Or open the Command Palette and type **DevCore**.

| Command | What it does |
| --- | --- |
| Find Files for Task… | Search for a symbol or short phrase. Matching files and working changes can both appear. |
| Review Git Changes | Find saved edits, new files and related code or tests. |
| Explore Current File | Focus on the saved editor file, related tests and direct JS/TS import hints. Excludes unrelated changes. |
| Show Reading Plan | Return to your most recent list in the Explorer. |
| Copy Plan Paths | Copy one relative path per line. Review names before sharing. |
| Set Byte Budget… | Set the limit for future runs. The default is 32,768 bytes. |

Click a result to open its file. A line marker such as `L14` jumps to a match.
Hover to see ranking reasons. Re-run after edits to refresh the snapshot.
On a multi-root workspace the active file chooses the project when possible.
A partial result means a scan or budget limit was reached or a file could not
be read. Use **Settings → DevCore → Exclude** to omit literal paths such as
`fixtures` in every project. Save edits before running a plan.

The planner reads eligible files on disk. It neither sends data to a service
nor executes scripts from the checkout. The command prompt may contain your
selection, so avoid secrets. File filters cannot guarantee that a repository
is safe to open. Remote and virtual workspaces are outside this release.
See the [portable guide](https://github.com/beta-tom2/albert-devcore/blob/v1.0.0/docs/PORTABLE.md)
for scan limits and the
[issue form](https://github.com/beta-tom2/albert-devcore/issues/new/choose)
to report missed files using a small synthetic example.

## По-русски

Скачайте файл `.vsix` из [релиза](https://github.com/beta-tom2/albert-devcore/releases/tag/v1.0.0).
В VS Code перейдите в **Расширения → … → Установить из VSIX…**.
Откройте корень доверенного локального репозитория Git и сохраните изменения.
Выделите имя функции, нажмите **Ctrl+Shift+P** (на Mac **⇧⌘P**), введите
**DevCore** и выберите **Найти файлы по задаче…**. Для проверки текущих правок
выберите **Проверить изменения Git**. Команда **Найти связанные файлы**
покажет подходящие тесты и прямые связи импорта для JS/TS даже в чистом
репозитории. Результаты появятся в проводнике.
Нажатие на строку откроет файл. Метка `L14` указывает на совпадение в строке 14.

Команда **Скопировать пути файлов** помещает в буфер только относительные пути.
Перед отправкой проверьте, нет ли в именах личных данных. Лимит измеряется
в байтах UTF-8. Чтобы обновить список, запустите поиск ещё раз.
