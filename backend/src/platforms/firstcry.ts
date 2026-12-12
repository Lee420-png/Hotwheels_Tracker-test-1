
import { StockResult, createBaseResult } from './base';
import { ProductConfig } from '../config';
import * as cheerio from 'cheerio';

export function parseFirstCryHTML(
  html: string,
  product: ProductConfig
): StockResult {
  const result = createBaseResult(
    'firstcry',
    product.id,
    product.name
  );

  const productId = product.urls.firstcry
    ?.match(/\/(\d+)\/product-detail/)?.[1];

  if (!productId) {
    result.error = 'Invalid FirstCry product URL';
    return result;
  }

  const $ = cheerio.load(html);

  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const data = JSON.parse($(el).html() || '');

      const nodes = Array.isArray(data)
        ? data
        : data['@graph'] || [data];

      for (const item of nodes) {
        if (
          item?.['@type'] !== 'Product' ||
          String(item.sku) !== productId
        ) continue;

        const offer = item.offers;

        if (!offer) continue;

        const availability = String(
          offer.availability || ''
        ).split('/').pop();

        result.productName = item.name || product.name;
        result.currency = offer.priceCurrency || 'INR';

        const price = Number(offer.price);

        if (
          offer.price != null &&
          offer.price !== '' &&
          Number.isFinite(price)
        ) {
          result.price = price;
        }

        if (availability === 'InStock') {
          result.available = true;
          result.stockLevel = 'in_stock';
        } else if (availability === 'OutOfStock') {
          result.available = false;
          result.stockLevel = 'out_of_stock';
        }

        return false;
      }
    } catch {
      // Ignore invalid structured data.
    }
  });

  if (result.stockLevel === 'unknown') {
    result.error = 'Could not verify product stock status';
  }

  return result;
}

export async function checkFirstCry(
  product: ProductConfig
): Promise<StockResult> {
  const result = createBaseResult(
    'firstcry',
    product.id,
    product.name
  );

  result.error = 'Live FirstCry data source not configured';

  return result;
}

export async function checkFirstCryAPI(
  product: ProductConfig
): Promise<StockResult> {
  return checkFirstCry(product);
}
