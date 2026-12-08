const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'assets/app.js'), 'utf8');

test('homepage defaults to journey footprints and offers China details', () => {
  assert.match(page, /data-view="province"[^>]*aria-pressed="true"[^>]*>旅程足迹/);
  assert.match(page, /data-view="china"[^>]*aria-pressed="false"[^>]*>中国细节/);
  assert.doesNotMatch(page, /data-view="world"/);
  assert.match(app, /let mapView = "province"/);
});

test('the backup basemap is hidden and loaded only after an AMap failure', () => {
  assert.match(page, /id="world-map"[^>]*hidden/);
  assert.doesNotMatch(page, /leaflet@/);
  assert.match(app, /if \(await loadFallbackMapLibrary\(\)\) \{[^}]*initializeWorldMap\(\)/);
  assert.match(app, /basemaps\.cartocdn\.com\/light_all/);
  assert.match(app, /attribution:.*OpenStreetMap.*CARTO/);
});

test('the backup map follows visited-city filters and the wishlist mode', () => {
  assert.match(app, /worldMarkers\.filter\(\(\{ visit \}\) => visibleNames\.has\(visit\.name\)\)/);
  assert.match(app, /worldWishlistMarkers/);
  assert.match(app, /updateWorldMapMode\(\);\s*if \(!chinaMap \|\| worldMap\) return;/);
});

test('journey footprints use province and world country layers without legacy prefecture polygons', () => {
  assert.match(page, /data-view="province"[^>]*>旅程足迹/);
  assert.match(app, /new AMap\.DistrictLayer\.World/);
  assert(!app.includes('japan-visited-prefectures.geojson'));
  assert(!app.includes('initializeJapanesePrefecturePolygons'));
  assert.match(app, /country !== "中国" && countries\.has\(country\)/);
});
