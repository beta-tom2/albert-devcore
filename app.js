'use strict';

const $ = id => document.getElementById(id);
const language = $('language');
const labels = [...document.querySelectorAll('[data-ru]')].map(el => [el, el.textContent]);
const limits = [...$('budgets').querySelectorAll('button')];
const links = $('links');
let budget = 320;
let ru = location.hash === '#ru' || (location.hash !== '#en' && navigator.language.toLowerCase().startsWith('ru'));
const local = (english, russian) => ru ? russian : english;

function text(tag, value) {
  const element = document.createElement(tag);
  element.textContent = value;
  return element;
}

function render() {
  const result = demoData.plans.find(p => p.budget === budget && p.links === links.checked).result;
  const unit = local('B', 'Б');
  $('count').textContent = local('Selected ', 'Выбрано ') + result.selectedCount + ' / ' + result.scannedCount;
  $('tree').replaceChildren();
  const candidates = demoData.plans.find(p => p.budget === 320 && p.links).result.files;
  for (const candidate of candidates) {
    const file = result.files.find(f => f.path === candidate.path);
    const row = document.createElement('div');
    row.className = file ? 'row' : 'row off';
    const icon = text('span', file ? (candidate === candidates[0] ? '±' : '✓') : '–');
    icon.className = 'icon';
    icon.setAttribute('aria-hidden', 'true');
    const info = document.createElement('div');
    const why = file
      ? file.line ? local('Imports pricing.js at line ', 'Импорт pricing.js в строке ') + file.line : local('Changed in Git', 'Изменён в Git')
      : links.checked ? local('Over budget', 'Не поместился') : local('Import lookup off', 'Поиск импортов выключен');
    info.append(text('strong', candidate.path), text('small', why));
    row.append(icon, info, text('b', candidate.bytes + ' ' + unit));
    $('tree').append(row);
  }
  $('size').textContent = result.usedBytes + ' / ' + budget + ' ' + unit;
  document.querySelector('.bar i').style.width = (100 * result.usedBytes / budget) + '%';
  $('status').textContent = result.truncated ? local('Over limit: ', 'Вне лимита: ') + result.omittedForBudget : local('Within limit', 'В пределах лимита');
  const message = !links.checked
    ? local('Only the edit remains. Turn imports on to find the test with a different name.', 'Осталась только правка. Включи импорты, чтобы найти тест с другим именем.')
    : result.selectedCount === 1
      ? local('Only pricing.js fits. Raise the limit to 192 B to include the checkout test.', 'Поместился только pricing.js. При лимите 192 Б в план попадёт и тест.')
      : result.selectedCount === 2
        ? local('The test fits before the receipt module. Check the assertion before relying on coverage.', 'Тест попал в план раньше модуля чека. Проверь, что именно проверяет тест.')
        : local('The test and receipt both import pricing.js. The fourth file, theme.js, stays out. Try a smaller limit.', 'Тест и модуль чека импортируют pricing.js. Четвёртый файл theme.js не попал в план. Уменьши лимит.');
  $('lesson').textContent = message;
  $('json').textContent = JSON.stringify(result,null,2);
  limits.forEach(button => button.setAttribute('aria-pressed',String(Number(button.textContent) === budget)));
}

function translate() {
  if ($('comparison')) $('comparison').href = local('./roadmap/#en', './roadmap/#ru');
  $('study').href = local('./experiment/#en', './experiment/#ru');
  document.documentElement.lang = ru ? 'ru' : 'en';
  document.title = local('Albert DevCore — A reading plan for Git changes','Albert DevCore — Какие файлы читать после изменений в Git');
  language.textContent = ru ? 'EN' : 'RU';
  language.lang = ru ? 'en' : 'ru';
  language.setAttribute('aria-label', ru ? 'In English' : 'На русском');
  $('budgets').setAttribute('aria-label', local('Budget in bytes','Лимит в байтах'));
  labels.forEach(([el,en]) => {el.textContent = ru ? el.dataset.ru : en;});
  document.querySelectorAll('.doc').forEach(el => {el.href = el.href.replace(/PORTABLE(?:_RU)?\.md$/, ru ? 'PORTABLE_RU.md' : 'PORTABLE.md');});
  render();
}
$('sample').textContent = Object.entries(demoData.files).map(([name,s]) => '// ' + name + '\n' + s).join('\n');
language.addEventListener('click', () => {
  ru = !ru;
  translate();
  try { history.replaceState(null,'',ru ? '#ru' : '#en'); } catch { /* local file */ }
});
limits.forEach(button => button.addEventListener('click', () => {
  budget = Number(button.textContent);
  render();
}));
links.addEventListener('change', render);
let reset;
$('copy').addEventListener('click', async () => {
  const code = document.querySelector('.command code');
  clearTimeout(reset);
  try {
    await navigator.clipboard.writeText(code.textContent);
    $('copy').textContent = local('Copied','Готово');
  } catch {
    const range = document.createRange();
    range.selectNodeContents(code);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    $('copy').textContent = local('Text selected','Текст выделен');
  }
  reset = setTimeout(()=> { $('copy').textContent = local('Copy','Копировать'); },2300);
});
translate();
