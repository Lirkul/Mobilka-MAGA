import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { books } from '../src/data/books.js';
import { chapters } from '../src/data/chapters.js';
import { configureStorage, createMemoryStorage, readAppState, reloadAppState, updateAppState } from '../src/services/appState.js';
import { getBooks, getBookById, getChapter, getLibrary, getReadingProgress, mockApiControl, saveReadingProgress, setLibraryStatus } from '../src/services/mockApi.js';

beforeEach(async () => {
  configureStorage(createMemoryStorage());
  await mockApiControl.reset();
  mockApiControl.setLatency(0);
});

test('детали выбранной книги содержат её авторов и полное оглавление без текста', async () => {
  for (const source of books) {
    const book = await getBookById(source.id);
    assert.equal(book.id, source.id);
    assert.equal(book.title, source.title);
    assert.deepEqual(book.authors.map(author => author.id), source.authorIds);
    assert.deepEqual(book.authors.map(author => author.name), book.authorNames);
    const own = chapters.filter(chapter => chapter.bookId === source.id);
    assert.deepEqual(book.chapters.map(chapter => chapter.id), own.map(chapter => chapter.id));
    for (const chapter of book.chapters) {
      assert.ok(!('text' in chapter));
      assert.equal(chapter.textLength, own.find(item => item.id === chapter.id).text.length);
    }
  }
  await assert.rejects(() => getBookById('missing'), error => {
    assert.deepEqual(JSON.parse(JSON.stringify(error)), { status: 404, code: 'not_found', message: 'Книга не найдена' });
    return true;
  });
});

test('каждый статус и его удаление сохраняются без дублей и без потери места чтения', async () => {
  await saveReadingProgress('book_001', 'book_001_ch_02', 37.5);
  const progress = await getReadingProgress('book_001');
  for (const status of ['reading', 'planned', 'finished', 'not_interested', null]) {
    const expected = { bookId: 'book_001', status };
    assert.deepEqual(await setLibraryStatus('book_001', status), expected);
    assert.deepEqual(await setLibraryStatus('book_001', status), expected);
    await reloadAppState();
    assert.equal((await getBookById('book_001')).libraryStatus, status);
    assert.deepEqual(await getReadingProgress('book_001'), progress);
    assert.equal((await getLibrary({ includeNotInterested: true })).filter(book => book.id === 'book_001').length, status === null ? 0 : 1);
    assert.equal((await getBooks()).items.some(book => book.id === 'book_001'), status !== 'not_interested');
  }
});

test('пустой AND-результат успешен, некорректные типы и значения фильтров отклоняются', async () => {
  const empty = await getBooks({ genres: ['Темное фэнтези'], excludedGenres: ['Фэнтези'] });
  assert.equal(empty.total, 0);
  assert.deepEqual(empty.items, []);
  for (const filters of [null, [], { genres: 'Фэнтези' }, { excludedGenres: [3] }, { tags: [''] }, { format: 'paper' }, { sort: 'unknown' }, { access: 'invalid' }, { publishedWithinDays: -1 }, { updatedWithinDays: 1.5 }]) {
    await assert.rejects(() => getBooks(filters), { status: 400, code: 'invalid_request' });
  }
  assert.ok((await getBooks()).total > 0);
});

test('платный доступ проверяется API при чтении и сохранении; отказ не меняет прогресс', async () => {
  const before = await readAppState();
  await assert.rejects(() => getChapter('book_002', 'book_002_ch_03'), { status: 403, code: 'payment_required' });
  await assert.rejects(() => saveReadingProgress('book_002', 'book_002_ch_03', 10), { status: 403 });
  assert.deepEqual((await readAppState()).progressByBook, before.progressByBook);
  assert.ok((await getChapter('book_002', 'book_002_ch_01')).text.length > 0);
  // Existing purchasedBookIds is an entitlement; no payment backend is introduced.
  await updateAppState(state => { state.purchasedBookIds.push('book_002'); });
  await reloadAppState();
  const chapter = await getChapter('book_002', 'book_002_ch_03');
  assert.equal(chapter.requiresPayment, false);
  await saveReadingProgress('book_002', chapter.id, 25);
  await reloadAppState();
  assert.equal((await getReadingProgress('book_002')).percent, 25);
});

test('неверный запрос прогресса или статуса оставляет сохранённое состояние целым', async () => {
  const before = await readAppState();
  await assert.rejects(() => setLibraryStatus('missing', 'reading'), { status: 404 });
  await assert.rejects(() => setLibraryStatus('book_001', undefined), { status: 400 });
  for (const value of [-1, 101, NaN, Infinity, '20', null]) {
    await assert.rejects(() => saveReadingProgress('book_001', 'book_001_ch_01', value), { status: 400 });
  }
  await assert.rejects(() => saveReadingProgress('book_001', 'book_002_ch_01', 20), { status: 404 });
  assert.deepEqual(await readAppState(), before);
  for (const percent of [0, 100]) {
    const saved = await saveReadingProgress('book_001', 'book_001_ch_01', percent);
    await reloadAppState();
    assert.deepEqual(await getReadingProgress('book_001'), saved);
    assert.equal(saved.percent, percent);
    assert.ok(Number.isFinite(Date.parse(saved.updatedAt)));
  }
});
