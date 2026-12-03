import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatForecast,
  formatBusArrivals,
  haversineMetres,
  formatPlaces,
  formatPrice,
} from "../src/tools.js";

test("formatForecast picks the requested area", () => {
  const payload = {
    data: {
      items: [
        {
          valid_period: { text: "12 pm to 2 pm" },
          forecasts: [
            { area: "Geylang", forecast: "Fair" },
            { area: "Kallang", forecast: "Light Rain" },
          ],
        },
      ],
    },
  };

  assert.deepEqual(formatForecast(payload, "Kallang"), {
    area: "Kallang",
    forecast: "Light Rain",
    valid_period: "12 pm to 2 pm",
  });
});

test("formatBusArrivals converts durations to whole minutes", () => {
  const payload = {
    services: [
      {
        no: "13",
        next: { duration_ms: 100_798 },
        subsequent: { duration_ms: 1_210_000 },
      },
      { no: "107M", next: { duration_ms: 30_000 }, subsequent: null },
    ],
  };

  assert.deepEqual(formatBusArrivals(payload, "07371"), {
    stop_code: "07371",
    services: [
      { service: "13", next_min: 2, subsequent_min: 20 },
      { service: "107M", next_min: 1, subsequent_min: null },
    ],
  });
});

test("haversineMetres measures CT Hub 2 to Lavender MRT at under 600 m", () => {
  const ctHub2 = { latitude: 1.3115, longitude: 103.8615 };
  const lavenderMrt = { latitude: 1.3073, longitude: 103.8631 };
  const distance = haversineMetres(ctHub2, lavenderMrt);
  assert.ok(distance > 400 && distance < 550, `got ${distance}`);
});

test("formatPlaces keeps open-now status", () => {
  const origin = { latitude: 1.3115, longitude: 103.8615 };
  const out = formatPlaces(
    [
      { displayName: { text: "A" }, rating: 4.5, location: origin, currentOpeningHours: { openNow: false } },
      { displayName: { text: "B" }, location: origin },
    ],
    origin,
  );
  assert.equal(out[0].open_now, false);
  assert.equal(out[1].open_now, null);
});

test("formatPrice prefers a real range, then a $ band, then null", () => {
  const sgd = (n) => ({ currencyCode: "SGD", units: String(n) });
  assert.equal(formatPrice({ startPrice: sgd(5), endPrice: sgd(10) }, "PRICE_LEVEL_MODERATE"), "S$5-10 per person");
  assert.equal(formatPrice({ startPrice: sgd(20) }, undefined), "S$20+ per person");
  assert.equal(formatPrice(undefined, "PRICE_LEVEL_INEXPENSIVE"), "$ (cheap)");
  assert.equal(formatPrice(undefined, undefined), null);
});

test("formatPlaces passes through price, summary and trimmed review snippets", () => {
  const origin = { latitude: 1.3115, longitude: 103.8615 };
  const long = "x".repeat(500);
  const [p] = formatPlaces(
    [{
      displayName: { text: "A" }, location: origin,
      priceRange: { startPrice: { currencyCode: "SGD", units: "4" }, endPrice: { currencyCode: "SGD", units: "8" } },
      editorialSummary: { text: "Roast chicken rice." },
      reviews: [{ text: { text: "Great roast chicken" } }, { text: { text: long } }, { text: { text: "third" } }],
    }],
    origin,
  );
  assert.equal(p.price, "S$4-8 per person");
  assert.equal(p.summary, "Roast chicken rice.");
  assert.equal(p.review_snippets.length, 2);
  assert.ok(p.review_snippets[1].length <= 201);
});
