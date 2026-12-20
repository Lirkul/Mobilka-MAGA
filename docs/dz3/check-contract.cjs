// Run after npm ci: node docs/dz3/check-contract.cjs
// Full OpenAPI validation is a separate Swagger CLI command in README.md.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const yaml = require('js-yaml');
const Ajv = require('ajv');

async function main() {
  const spec = yaml.load(fs.readFileSync(`${__dirname}/openapi.yaml`, 'utf8'));
  const full = yaml.load(fs.readFileSync(`${__dirname}/openapi-full.yaml`, 'utf8'));
  const ajv = new Ajv({ allErrors: true, nullable: true });
  const expand = (value, document = spec) => {
    if (Array.isArray(value)) return value.map(item => expand(item, document));
    if (!value || typeof value !== 'object') return value;
    if (value.$ref) {
      assert.ok(value.$ref.startsWith('#/'), 'References must be local');
      const target = value.$ref.slice(2).split('/').reduce((current, key) => current?.[key.replace(/~1/g, '/').replace(/~0/g, '~')], document);
      assert.ok(target, `Unresolved ${value.$ref}`);
      return expand(target, document);
    }
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, expand(item, document)]));
  };
  // Descriptions/examples may shrink; properties, required, enum, bounds, defaults,
  // nullable and additionalProperties must remain identical to the full contract.
  function constraints(value, propertyMap = false) {
    if (Array.isArray(value)) return value.map(item => constraints(item));
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value)
      .filter(([key]) => propertyMap || !['description', 'example', 'examples'].includes(key))
      .map(([key, item]) => [key, constraints(item, key === 'properties')]));
  }
  expand(spec); // Resolve even references outside the exercised examples.
  for (const [name, schema] of Object.entries(full.components.schemas)) {
    assert.ok(spec.components.schemas[name], `Missing model ${name}`);
    assert.deepEqual(constraints(expand(spec.components.schemas[name])), constraints(expand(schema, full)), `Changed constraints: ${name}`);
  }
  const methods = ['get', 'put', 'post', 'patch', 'delete', 'head', 'options', 'trace'];
  const operations = Object.entries(spec.paths).flatMap(([path, item]) => methods.filter(method => item[method]).map(method => ({ path, method, operation: item[method] })));
  assert.equal(spec.openapi, '3.0.3');
  assert.deepEqual(operations.map(({ path, method }) => `${method.toUpperCase()} ${path}`).sort(), [
    'GET /books', 'GET /books/{bookId}', 'GET /books/{bookId}/chapters/{chapterId}',
    'PUT /me/library/{bookId}', 'PUT /me/reading-progress/{bookId}',
  ].sort());
  let exampleCount = 0;
  const validators = new Map();
  function check(schema, value, label) {
    const resolved = expand(schema);
    const key = JSON.stringify(resolved);
    if (!validators.has(key)) validators.set(key, ajv.compile(resolved));
    const validate = validators.get(key);
    assert.ok(validate(value), `${label}: ${ajv.errorsText(validate.errors)}`);
  }
  for (const { path, method, operation } of operations) {
    const original = full.paths[path][method];
    assert.ok(operation.summary && operation.description);
    assert.ok(operation.responses['200']);
    assert.ok(!('0' in operation.responses));
    if (method === 'get') assert.ok(!operation.requestBody);
    if (method === 'put') assert.equal(operation.requestBody?.required, true);
    assert.deepEqual(Object.keys(operation.responses).sort(), Object.keys(original.responses).sort(), `Changed statuses: ${path}`);
    const request = operation.requestBody?.content?.['application/json'];
    const originalRequest = original.requestBody?.content?.['application/json'];
    if (request) assert.deepEqual(constraints(expand(request.schema)), constraints(expand(originalRequest.schema, full)), `Changed request: ${path}`);
    for (const [status, response] of Object.entries(operation.responses)) {
      const content = expand(response).content['application/json'];
      const originalContent = expand(original.responses[status], full).content['application/json'];
      assert.deepEqual(constraints(expand(content.schema)), constraints(expand(originalContent.schema, full)), `Changed response: ${path} ${status}`);
      assert.ok(content.examples || 'example' in content, `Missing response example: ${path} ${status}`);
    }
    const parameters = (operation.parameters ?? []).map(parameter => expand(parameter));
    const parameterContract = parameter => ({
      name: parameter.name, in: parameter.in, required: parameter.required ?? false,
      style: parameter.style ?? (parameter.in === 'query' ? 'form' : 'simple'),
      explode: parameter.explode ?? (parameter.in === 'query'),
      schema: constraints(parameter.schema),
    });
    assert.deepEqual(parameters.map(parameterContract), (original.parameters ?? []).map(parameter => parameterContract(expand(parameter, full))), `Changed parameters: ${path}`);
    const placeholders = [...path.matchAll(/\{([^}]+)\}/g)].map(match => match[1]).sort();
    assert.deepEqual(parameters.filter(parameter => parameter.in === 'path' && parameter.required).map(parameter => parameter.name).sort(), placeholders);
    const media = [request, ...Object.values(operation.responses).map(response => expand(response).content?.['application/json'])].filter(Boolean);
    for (const content of media) {
      for (const [name, example] of Object.entries(content.examples ?? {})) {
        check(content.schema, expand(example).value, `${method} ${path}: ${name}`);
        exampleCount += 1;
      }
      if ('example' in content) { check(content.schema, content.example, `${method} ${path}: example`); exampleCount += 1; }
    }
    for (const parameter of parameters) {
      if ('example' in parameter) check(parameter.schema, parameter.example, `parameter ${parameter.name}`);
    }
  }
  const { configureStorage, createMemoryStorage, reloadAppState } = await import('../../src/services/appState.js');
  const { books } = await import('../../src/data/books.js');
  const api = await import('../../src/services/mockApi.js');
  configureStorage(createMemoryStorage());
  await api.mockApiControl.reset(); api.mockApiControl.setLatency(0);
  const model = name => spec.components.schemas[name];
  const catalog = await api.getBooks();
  check(model('BooksResponse'), catalog, 'runtime catalog');
  const matched = await api.getBooks({ genres: ['Темное фэнтези', 'Боевая фантастика'], status: 'ongoing', access: 'free' });
  check(model('BooksResponse'), matched, 'runtime AND');
  assert.deepEqual(matched.items.map(book => book.id).sort(), ['book_001', 'book_019']);
  let available = 0, denied = 0;
  for (const summary of books) {
    const book = await api.getBookById(summary.id);
    check(model('BookDetails'), book, summary.id);
    assert.equal(book.id, summary.id);
    assert.ok(book.chapters.every(chapter => chapter.bookId === book.id && !('text' in chapter)));
    for (const chapter of book.chapters) {
      let content;
      try {
        content = await api.getChapter(book.id, chapter.id);
      } catch (error) {
        assert.equal(error.status, 403);
        check(model('ErrorResponse'), error.toJSON(), 'runtime 403');
        assert.ok(!('text' in error)); denied += 1; continue;
      }
      check(model('ChapterContent'), content, chapter.id);
      assert.equal(content.id, chapter.id); assert.equal(content.bookId, book.id);
      assert.equal(content.requiresPayment, false); available += 1;
    }
  }
  const saved = await api.saveReadingProgress('book_001', 'book_001_ch_02', 60);
  check(model('ReadingProgress'), saved, 'runtime progress');
  for (const status of ['reading', 'planned', 'finished', 'not_interested', null]) {
    check(model('LibraryStatusRequest'), { status }, 'runtime library request');
    check(model('LibraryStatusResponse'), await api.setLibraryStatus('book_001', status), 'runtime library');
    await reloadAppState();
    assert.equal((await api.getBookById('book_001')).libraryStatus, status);
    assert.deepEqual(await api.getReadingProgress('book_001'), saved);
  }
  const empty = await api.getBooks({ genres: ['Темное фэнтези'], excludedGenres: ['Фэнтези'] });
  check(model('BooksResponse'), empty, 'runtime empty'); assert.equal(empty.total, 0);
  for (const call of [() => api.getBooks({ format: 'paper' }), () => api.getBookById('missing'), () => api.saveReadingProgress('book_001', 'book_001_ch_01', 101)]) {
    await assert.rejects(call, error => { check(model('ErrorResponse'), error.toJSON(), 'runtime validation error'); return true; });
  }
  api.mockApiControl.failNextRequest();
  await assert.rejects(() => api.getBooks(), error => { check(model('ErrorResponse'), error.toJSON(), 'runtime 503'); return true; });
  await api.updateSettings({ offline: true });
  await assert.rejects(() => api.getBooks(), { code: 'offline' });
  await assert.rejects(() => api.getBooks(), { code: 'offline' });
  check(model('ChapterContent'), await api.getChapter('book_001', 'book_001_ch_01'), 'runtime local chapter');
  await api.updateSettings({ offline: false });
  check(model('BooksResponse'), await api.getBooks(), 'runtime retry');
  console.log(`PASS: 5 operations; constraints match full contract; all references resolved; ${exampleCount} request/response examples valid; runtime models valid (${books.length} books, ${available} accessible chapters, ${denied} denied chapters); persistence and offline/retry valid (memory storage only).`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
