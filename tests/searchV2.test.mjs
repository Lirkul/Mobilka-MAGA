import assert from 'node:assert/strict';
import test from 'node:test';
import { getBooks, mockApiControl, previewBooks, suggestBookFilterRemoval, updateSettings } from '../src/services/mockApi.js';
import { removeFilter } from '../src/utils/searchFilters.js';

test('preview and recovery use the same conditions as results', async () => {
  await mockApiControl.reset();
  mockApiControl.setLatency(0);
  const filters = {
    genres: ['Темное фэнтези', 'Боевая фантастика'],
    excludedGenres: ['Киберпанк'], status: 'ongoing', access: 'free', format: 'audio',
  };
  assert.equal(await previewBooks(filters), 0);
  assert.equal((await getBooks(filters)).total, 0);
  const recovery = await suggestBookFilterRemoval(filters);
  assert.equal(recovery.filter.key, 'format');
  assert.equal(recovery.count, 2);
  const applied = removeFilter(filters, recovery.filter);
  assert.deepEqual(applied, { ...filters, format: 'any' });
  assert.equal(await previewBooks(applied), 2);
  assert.deepEqual((await getBooks(applied)).items.map((book) => book.id), ['book_019', 'book_001']);
  const search = { ...applied, search: 'Город под чёрным солнцем' };
  assert.equal(await previewBooks(search), 1);
  assert.equal((await getBooks(search)).items[0].id, 'book_001');
  assert.equal((await getBooks({ search: 'кинкейд' })).total, await previewBooks({ search: 'кинкейд' }));
  await updateSettings({ offline: true });
  assert.equal(await previewBooks(filters), null);
  await assert.rejects(getBooks(filters), { code: 'offline' });
  assert.equal(await suggestBookFilterRemoval(filters), null);
});
