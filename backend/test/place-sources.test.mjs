import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
const require = createRequire(import.meta.url);
const {
  wikipediaPage,
  imageUrl,
  licenseUrl,
  plainMetadata,
} = require('../dist/places/wiki-source.js');
const { placeDistance } = require('../dist/places/place-distance.js');

test('фотографии принимают оба официальных домена и отклоняют похожие адреса', () => {
  for (const host of ['upload.wikimedia.org', 'thumb.wikimedia.org']) {
    const url = `https://${host}/wikipedia/commons/thumb/a/ab/Test.jpg/960px-Test.jpg`;
    assert.equal(imageUrl(url), url);
    assert.equal(
      imageUrl(`https://${host}.example.com/wikipedia/commons/a/Test.jpg`),
      null,
    );
    assert.equal(
      imageUrl(`https://user@${host}/wikipedia/commons/a/Test.jpg`),
      null,
    );
    assert.equal(
      imageUrl(`https://${host}:8443/wikipedia/commons/a/Test.jpg`),
      null,
    );
  }
});

test('адреса источников не допускают подмену домена, протокола и порта', () => {
  for (const value of [
    'javascript:alert(1)',
    'https://ru.wikipedia.org.evil.example/wiki/A',
    'https://ru.wikipedia.org:8443/wiki/A',
    'https://user@ru.wikipedia.org/wiki/A',
    'https://ru.wikipedia.org/w/api.php',
  ])
    assert.equal(wikipediaPage(value), null);
  assert.equal(
    wikipediaPage('https://ru.wikipedia.org/wiki/Музей').origin,
    'https://ru.wikipedia.org',
  );
  assert.equal(imageUrl('https://evil.example/image.jpg'), null);
  assert.equal(
    imageUrl('https://upload.wikimedia.org/wikipedia/commons/a/a.svg'),
    null,
  );
  assert.equal(
    licenseUrl('https://creativecommons.org.evil.example/licenses/by/4.0/'),
    null,
  );
  assert.equal(
    licenseUrl('http://creativecommons.org/licenses/by/4.0/'),
    'https://creativecommons.org/licenses/by/4.0/',
  );
});

test('сведения об авторе преобразуются в обычный текст без исполнения разметки', () => {
  assert.equal(
    plainMetadata('<a href="javascript:alert(1)">A &amp; B</a> &#169;'),
    'A & B ©',
  );
  assert.equal(plainMetadata('A&#x20;B&nbsp;C'), 'A B C');
  assert.ok(plainMetadata('a'.repeat(2000)).length <= 1000);
});

test('проверка близости места учитывает сферу и переход через меридиан', () => {
  assert.equal(
    placeDistance({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 0 }),
    0,
  );
  assert.ok(
    placeDistance(
      { latitude: 0, longitude: 179.99 },
      { latitude: 0, longitude: -179.99 },
    ) < 2300,
  );
  assert.ok(
    Number.isFinite(
      placeDistance(
        { latitude: 0, longitude: 0 },
        { latitude: 0, longitude: 180 },
      ),
    ),
  );
});

test('резервные фотографии принимаются только от известных поставщиков', () => {
  const { providerImage } = require('../dist/places/wiki-source.js');
  assert.ok(
    providerImage(
      'https://all.culture.ru/uploads/test.jpg',
      'https://opentripmap.com/',
    ),
  );
  assert.equal(
    providerImage(
      'https://all.culture.ru.example/uploads/test.jpg',
      'https://opentripmap.com/',
    ),
    null,
  );
  assert.equal(
    providerImage(
      'https://all.culture.ru/uploads/test.svg',
      'https://opentripmap.com/',
    ),
    null,
  );
  assert.equal(
    providerImage(
      'https://user@all.culture.ru/uploads/test.jpg',
      'https://opentripmap.com/',
    ),
    null,
  );
});
