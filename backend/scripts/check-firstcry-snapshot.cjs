
const fs = require('node:fs');
const assert = require('node:assert/strict');

function readStock(html, sku) {
  const scripts = html.matchAll(
    /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi
  );

  for (const [, json] of scripts) {
    let data;

    try {
      data = JSON.parse(json);
    } catch {
      continue;
    }

    const nodes = Array.isArray(data)
      ? data
      : (data['@graph'] || [data]);

    for (const item of nodes) {
      if (
        item?.['@type'] !== 'Product' ||
        String(item.sku) !== String(sku)
      ) continue;

      const offer = item.offers;
      const status = offer?.availability?.split('/').pop();

      const stockLevel =
        status === 'InStock' ? 'in_stock'
        : status === 'OutOfStock' ? 'out_of_stock'
        : 'unknown';

      const price =
        offer?.price == null || offer.price === ''
          ? NaN : Number(offer.price);

      return {
        sku: String(sku),
        name: item.name,
        stockLevel,
        price: Number.isFinite(price) ? price : null,
        currency: offer?.priceCurrency || null
      };
    }
  }

  return {
    sku: String(sku),
    stockLevel: 'unknown'
  };
}

if (require.main === module) {
  const [file, sku = '24473509'] = process.argv.slice(2);

  if (file === '--self-test') {
    const sample = status =>
      `<script type="application/ld+json">${JSON.stringify({
        '@graph': [{
          '@type': 'Product',
          sku,
          name: 'Test product',
          offers: {
            availability: 'https://schema.org/' + status,
            price: '164.68',
            priceCurrency: 'INR'
          }
        }]
      })}</script>`;

    assert.equal(readStock(sample('InStock'), sku).stockLevel, 'in_stock');
    assert.equal(readStock(sample('InStock'), sku).price, 164.68);
    assert.equal(readStock(sample('OutOfStock'), sku).stockLevel, 'out_of_stock');
    assert.equal(readStock(sample('InStock'), 'wrong-sku').stockLevel, 'unknown');
    assert.equal(readStock('<html></html>', sku).stockLevel, 'unknown');

    console.log('All 5 offline tests passed');
  } else if (file) {
    console.log(readStock(fs.readFileSync(file, 'utf8'), sku));
  } else {
    console.error('Provide a saved HTML file or --self-test');
    process.exitCode = 1;
  }
}

module.exports = { readStock };
