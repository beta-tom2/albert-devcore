# Albert DevCore for VS Code

Find the implementation, jump to a match, and check nearby tests without
switching to a terminal. The extension adds a **DevCore Reading Plan** view
to the Explorer. It scans only when you request a plan. The file list stays
in the current window.

## Install

1. Download `albert-devcore-1.10.0.vsix` from the
   [GitHub release](https://github.com/beta-tom2/albert-devcore/releases/tag/v1.10.0).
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
| Explore Current File | Focus on a saved file, its imports and related tests. Excludes unrelated changes. |
| Deep Review of Current File | From a saved file, follow up to four links in each direction and look for repeated edits in Git history. |
| Trace Selected Function | Highlight one function name in its definition and trace possible calls up to four links away. Requires the optional parser. |
| Show Reading Plan | Return to your most recent list in the Explorer. |
| Copy Plan Paths | Copy one relative path per line. Review names before sharing. |
| Set Byte Budget… | Set the limit for future runs. The default is 32,768 bytes. |

Click a result to open its file. A line marker such as `L14` jumps to a match.
Hover to see ranking reasons. Re-run after edits to refresh the snapshot.
On a multi-root workspace the active file chooses the project when possible.
A partial result means a scan or budget limit was reached or a file could not
be read. Use **Settings → DevCore → Exclude** to omit literal paths such as
`fixtures` in every project. Save edits before running a plan.

## Follow a change

Open a saved file and run **DevCore → Deep Review of Current File**. Hover
over a result to inspect the path from your file. For example, a consumer
trace `price.ts → cart.ts → checkout.test.ts` means the test uses the cart,
which uses the price. Follow the indicated lines to check the relationship.
DevCore cannot establish runtime coverage from static links.

A history hint shows the companion path, commit count and strength of the
association. It requires two shared edits in the scanned history.
The initial window is 3,000 non-merge commits. For a single starting file
with few matches the search can reach 12,000.
Initial snapshots and edits to more than 96 paths do not count as evidence.
The score favors recent pairs and discounts files that frequently change on
their own. Use this score to compare candidates within a single run.

In **User Settings**, set `devcore.depth` from 1 to 8 and
`devcore.history` to `true` for regular searches. They default to one link
and history off. Deep Review always uses four links and history, without
changing your preferences.

## Optional syntax analysis

The default scanner works without Python. For extra call hints, use a
trusted, isolated Python 3.12 virtual environment outside all workspace
folders. With the environment activated, install its dependencies once.

```sh
python -m pip install --only-binary=:all: tree-sitter-language-pack==0.13.0 tree-sitter==0.27.0
```

Set `devcore.astPython` in **User Settings** to the absolute path of that
environment's Python executable. On Windows choose `Scripts\python.exe`.
On macOS or Linux choose `bin/python`. The interpreter and its packages run
locally and can read the scanned source. Use only a trusted environment.
Workspace overrides are ignored. Clear the setting to disable the helper.

Select just the function name at its definition in a saved file and run
**DevCore → Trace Selected Function**. The command follows possible calls
for up to four steps and omits history even if you enabled it. Ambiguous
names can prevent a match. Verify important links in the code.

The planner reads eligible files on disk. It never uploads files or runs
project scripts. The command prompt may contain your
selection, so avoid secrets. File filters cannot guarantee that a repository
is safe to open. Remote and virtual workspaces are outside this release.
See the [portable guide](https://github.com/beta-tom2/albert-devcore/blob/v1.10.0/docs/PORTABLE.md)
for scan limits and the
[issue form](https://github.com/beta-tom2/albert-devcore/issues/new/choose)
to report missed files using a small synthetic example.

## По-русски

Скачайте файл `.vsix` из [релиза](https://github.com/beta-tom2/albert-devcore/releases/tag/v1.10.0).
В VS Code перейдите в **Расширения → … → Установить из VSIX…**.
Откройте корень доверенного локального репозитория Git и сохраните изменения.
Выделите имя функции, нажмите **Ctrl+Shift+P** (на Mac **⇧⌘P**), введите
**DevCore** и выберите **Найти файлы по задаче…**. Для проверки текущих правок
выберите **Проверить изменения Git**. Команда **Найти связанные файлы**
покажет подходящие тесты и импорты даже в чистом репозитории. Результаты появятся в проводнике.
Нажатие на строку откроет файл. Метка `L14` указывает на совпадение в строке 14.

Команда **Скопировать пути файлов** помещает в буфер только относительные пути.
Перед отправкой проверьте, нет ли в именах личных данных. Лимит измеряется
в байтах UTF-8. Чтобы обновить список, запустите поиск ещё раз.

### Как увидеть цепочку связей

Откройте сохранённый файл и выберите **Глубокая проверка текущего файла**.
При наведении на результат видна цепочка. Например,
`price.ts → cart.ts → checkout.test.ts` означает, что тест использует корзину, а корзина зависит
от расчёта цены. Нажмите на файл, чтобы открыть его. Проверить,
покрывает ли тест конкретную строку, нужно отдельно.

Команда проходит до четырёх связей в каждом направлении и проверяет до
12 000 коммитов без слияний при нехватке связей в первых 3 000. Если два файла меняли вместе хотя бы дважды,
появятся число таких коммитов и оценка связи. Начальный снимок и изменения
более чем 96 путей пропускаются. Свежие изменения весят больше.

Обычный поиск по умолчанию идёт на один шаг и не обращается к истории.
В пользовательских настройках можно выбрать `devcore.depth` от 1 до 8
и включить `devcore.history`. Глубокая проверка эти настройки не меняет.

### Дополнительно для Tree-sitter

Python нужен только для дополнительных подсказок о возможных вызовах.
Создайте доверенную виртуальную среду Python 3.12 вне всех папок рабочей
области. Активируйте её и установите зависимости командой из раздела
**Optional syntax analysis**. В пользовательском параметре
`devcore.astPython` укажите абсолютный путь к `Scripts\python.exe` на Windows
или к `bin/python` на macOS и Linux. Интерпретатор и его пакеты получат
доступ к анализируемому коду. Значения из настроек проекта игнорируются.
Чтобы отключить помощник, очистите поле.

В сохранённом файле выделите только имя функции в её объявлении. Выберите
**Проследить вызовы выделенной функции**. Команда проходит до четырёх связей
без учёта истории. Одинаковые имена могут помешать поиску. Проверьте
найденные вызовы в коде.
