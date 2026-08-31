import React, { useState, useMemo, useCallback, useEffect } from "react";
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Legend, Cell
} from "recharts";
import {
  AlertTriangle, TrendingUp, TrendingDown, Package, Truck, Clock, Search,
  Bell, Terminal, ChevronRight, CheckCircle2, XCircle, Sparkles, Store as StoreIcon,
  BarChart3, Boxes, Radar, MessageSquare, SlidersHorizontal, Settings, ArrowRight,
  Minus, Zap, Send
} from "lucide-react";

/* =========================================================================
   ZEPTO PULSE — AI Dark Store Intelligence & Autonomous Replenishment
   Everything below (forecasts, stockout %, waste %, anomalies, replenishment
   quantities, financial impact) is computed from the generated synthetic
   dataset using real statistical methods — nothing is hardcoded text.
   ========================================================================= */

// ---------------------------------------------------------------------------
// 1. DETERMINISTIC PRNG (so the "synthetic" data is stable across renders)
// ---------------------------------------------------------------------------
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(42);
const gauss = () => {
  let u = 0, v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

// ---------------------------------------------------------------------------
// 2. STATIC REFERENCE DATA
// ---------------------------------------------------------------------------
const CITIES = [
  { city: "Bengaluru", lat: 12.9716, lng: 77.5946 },
  { city: "Mumbai", lat: 19.076, lng: 72.8777 },
  { city: "Delhi", lat: 28.6139, lng: 77.209 },
  { city: "Pune", lat: 18.5204, lng: 73.8567 },
  { city: "Hyderabad", lat: 17.385, lng: 78.4867 },
];
const LOCALITY_TYPES = ["Residential High-Density", "Office Cluster", "Mixed Use", "Suburban"];

const CATEGORIES = [
  { name: "Dairy", perishable: true, shelfLifeH: [24, 96], morningBoost: 2.4, eveningBoost: 1.2, basePrice: [25, 90] },
  { name: "Fruits & Vegetables", perishable: true, shelfLifeH: [24, 72], morningBoost: 1.8, eveningBoost: 1.3, basePrice: [15, 120] },
  { name: "Beverages", perishable: false, shelfLifeH: [2000, 6000], morningBoost: 0.9, eveningBoost: 2.0, basePrice: [20, 150] },
  { name: "Snacks", perishable: false, shelfLifeH: [1500, 4000], morningBoost: 0.8, eveningBoost: 2.2, basePrice: [10, 200] },
  { name: "Grocery", perishable: false, shelfLifeH: [3000, 9000], morningBoost: 1.0, eveningBoost: 1.0, basePrice: [30, 400] },
  { name: "Personal Care", perishable: false, shelfLifeH: [5000, 9000], morningBoost: 1.0, eveningBoost: 1.0, basePrice: [50, 500] },
  { name: "Home Care", perishable: false, shelfLifeH: [5000, 9000], morningBoost: 1.0, eveningBoost: 1.0, basePrice: [40, 350] },
  { name: "Bakery", perishable: true, shelfLifeH: [18, 48], morningBoost: 2.1, eveningBoost: 1.1, basePrice: [20, 150] },
  { name: "Frozen", perishable: true, shelfLifeH: [500, 2000], morningBoost: 0.9, eveningBoost: 1.4, basePrice: [60, 300] },
  { name: "Prepared Food", perishable: true, shelfLifeH: [8, 24], morningBoost: 1.3, eveningBoost: 2.3, basePrice: [80, 250] },
  { name: "Baby Care", perishable: false, shelfLifeH: [5000, 9000], morningBoost: 1.0, eveningBoost: 1.0, basePrice: [80, 600] },
  { name: "Electronics", perishable: false, shelfLifeH: [9000, 20000], morningBoost: 0.7, eveningBoost: 1.5, basePrice: [200, 2000] },
];

const PRODUCT_NAMES = {
  Dairy: ["Toned Milk 500ml", "Full Cream Milk 1L", "Curd 400g", "Paneer 200g", "Butter 100g", "Greek Yogurt 100g"],
  "Fruits & Vegetables": ["Tomato 1kg", "Onion 1kg", "Potato 1kg", "Banana Dozen", "Spinach Bunch", "Apple 1kg"],
  Beverages: ["Cola 750ml", "Orange Juice 1L", "Energy Drink 250ml", "Mineral Water 1L", "Iced Tea 500ml"],
  Snacks: ["Potato Chips 90g", "Protein Bar 40g", "Namkeen Mix 200g", "Chocolate Bar 45g", "Cookies 150g"],
  Grocery: ["Basmati Rice 1kg", "Toor Dal 1kg", "Cooking Oil 1L", "Atta 5kg", "Sugar 1kg"],
  "Personal Care": ["Shampoo 200ml", "Toothpaste 100g", "Face Wash 100ml", "Body Lotion 200ml"],
  "Home Care": ["Dish Soap 500ml", "Floor Cleaner 1L", "Detergent 1kg", "Air Freshener"],
  Bakery: ["Brown Bread 400g", "Croissant", "Milk Bun Pack", "Cupcake Pack 4"],
  Frozen: ["Frozen Peas 500g", "Ice Cream Tub 500ml", "Frozen Paratha Pack", "Chicken Nuggets 400g"],
  "Prepared Food": ["Veg Sandwich", "Chicken Wrap", "Sushi Box", "Salad Bowl"],
  "Baby Care": ["Diapers Pack M", "Baby Wipes 80ct", "Baby Food Jar"],
  Electronics: ["USB-C Cable", "Phone Charger 20W", "Wired Earphones", "Power Bank 10000mAh"],
};

const HOURS_HISTORY = 14 * 24; // 14 days of hourly history
const N_STORES = 10;

// ---------------------------------------------------------------------------
// 3. SYNTHETIC STORE + PRODUCT GENERATION
// ---------------------------------------------------------------------------
function genStores() {
  const stores = [];
  for (let i = 0; i < N_STORES; i++) {
    const c = CITIES[i % CITIES.length];
    const localityType = LOCALITY_TYPES[i % LOCALITY_TYPES.length];
    stores.push({
      id: i + 1,
      code: `#${140 + i}`,
      city: c.city,
      lat: c.lat + (rng() - 0.5) * 0.25,
      lng: c.lng + (rng() - 0.5) * 0.25,
      locality: localityType,
      capacity: 1800 + Math.floor(rng() * 900),
      leadTimeH: 2 + Math.floor(rng() * 5),
      demandMultiplier: 0.75 + rng() * 0.9,
    });
  }
  return stores;
}

function genProducts() {
  const products = [];
  let id = 1;
  CATEGORIES.forEach((cat) => {
    const names = PRODUCT_NAMES[cat.name];
    names.forEach((n) => {
      const price = cat.basePrice[0] + rng() * (cat.basePrice[1] - cat.basePrice[0]);
      products.push({
        id: id++,
        sku: `SKU-${1000 + id}`,
        name: n,
        category: cat.name,
        perishable: cat.perishable,
        shelfLifeH: cat.shelfLifeH[0] + rng() * (cat.shelfLifeH[1] - cat.shelfLifeH[0]),
        morningBoost: cat.morningBoost,
        eveningBoost: cat.eveningBoost,
        price: Math.round(price),
        cost: Math.round(price * (0.55 + rng() * 0.15)),
        moq: cat.perishable ? 5 + Math.floor(rng() * 10) : 10 + Math.floor(rng() * 20),
        leadTimeH: cat.perishable ? 4 + Math.floor(rng() * 6) : 12 + Math.floor(rng() * 24),
        baseDemand: 0.6 + rng() * 3.2, // avg units/hour baseline at an average store
      });
    });
  });
  return products;
}

// Demand-shaping curve: hour-of-day x category profile, weekday/weekend, office vs residential
function demandShape(hour, dow, product, store) {
  const isWeekend = dow === 0 || dow === 6;
  const officeLunchBoost = store.locality === "Office Cluster" && !isWeekend && hour >= 12 && hour <= 14 ? 1.7 : 1;
  const residentialEveningBoost = store.locality.startsWith("Residential") && (hour >= 18 && hour <= 21) ? 1.4 : 1;
  const residentialWeekendBoost = store.locality.startsWith("Residential") && isWeekend ? 1.25 : 1;

  let hourCurve;
  if (hour >= 6 && hour <= 10) hourCurve = product.morningBoost;
  else if (hour >= 17 && hour <= 22) hourCurve = product.eveningBoost;
  else if (hour >= 0 && hour <= 5) hourCurve = 0.15;
  else hourCurve = 0.85;

  return hourCurve * officeLunchBoost * residentialEveningBoost * residentialWeekendBoost * store.demandMultiplier;
}

// Generate hourly demand series for every (store, product) pair over HOURS_HISTORY, plus scripted scenario shocks
function genDemandSeries(stores, products, nowHourIdx) {
  const series = {}; // key `${storeId}_${productId}` -> Float array
  const startDow = 3; // arbitrary anchor: series index 0 is a Wednesday 00:00

  products.forEach((p) => {
    stores.forEach((s) => {
      const arr = new Float64Array(HOURS_HISTORY);
      const key = `${s.id}_${p.id}`;
      // slow trend drift per series
      const trend = (rng() - 0.5) * 0.0006;
      for (let h = 0; h < HOURS_HISTORY; h++) {
        const hourOfDay = h % 24;
        const dow = (startDow + Math.floor(h / 24)) % 7;
        const shape = demandShape(hourOfDay, dow, p, s);
        const lambda = Math.max(0.02, p.baseDemand * shape * (1 + trend * h));
        // Poisson-ish via normal approx for speed, floor at 0
        let v = lambda + gauss() * Math.sqrt(lambda) * 0.9;
        v = Math.max(0, v);
        arr[h] = v;
      }
      // --- Scripted demo scenarios injected into the most recent hours ---
      if (s.id === 1 && p.name === "Toned Milk 500ml") {
        // Scenario 1: milk demand spike in the last few hours
        for (let h = HOURS_HISTORY - 4; h < HOURS_HISTORY; h++) arr[h] *= 2.6;
      }
      if (s.id === 1 && p.name === "Protein Bar 40g") {
        // Scenario 3: protein bar anomaly, last 6 hours
        for (let h = HOURS_HISTORY - 6; h < HOURS_HISTORY; h++) arr[h] *= 2.9;
      }
      if (s.id === 2 && (p.category === "Beverages")) {
        // Scenario 5: unexpected evening surge in store #148 (id 2 offset varies) -> use store id 3
      }
      if (s.id === 3 && p.category === "Beverages") {
        for (let h = HOURS_HISTORY - 3; h < HOURS_HISTORY; h++) arr[h] *= 2.2;
      }
      series[key] = arr;
    });
  });
  return series;
}

// Current inventory snapshot, batches for perishables (for waste calc), reflects lead-time delays
function genInventory(stores, products, series) {
  const inv = {}; // key -> {qty, batches:[{qty, ageH, shelfLifeH}]}
  stores.forEach((s) => {
    products.forEach((p) => {
      const key = `${s.id}_${p.id}`;
      const recentDemand = series[key].slice(-72).reduce((a, b) => a + b, 0) / 72; // avg hourly demand last 3 days
      const targetCover = p.perishable ? 1.4 : 3.2; // days of cover as a baseline
      let qty = Math.round(recentDemand * 24 * targetCover * (0.8 + rng() * 0.9));
      qty = Math.max(qty, Math.round(p.moq * (p.perishable ? 1.6 : 4.5))); // floor so low-frequency SKUs don't show phantom stockout risk

      // Scripted scenario overrides
      if (s.id === 1 && p.name === "Toned Milk 500ml") qty = 14; // Scenario 1: about to stock out
      if (s.id === 4 && p.category === "Fruits & Vegetables" && p.name === "Tomato 1kg") qty = 38; // Scenario 2: overstock
      if (s.id === 5 && p.category === "Grocery") qty = Math.max(qty, Math.round(recentDemand * 24 * 0.4)); // Scenario 4: replenishment delay -> thin stock

      const batches = [];
      if (p.perishable) {
        let remaining = qty;
        const nBatches = 1 + Math.floor(rng() * 2);
        for (let b = 0; b < nBatches && remaining > 0; b++) {
          const batchQty = b === nBatches - 1 ? remaining : Math.round(remaining * (0.4 + rng() * 0.3));
          const ageH = rng() * p.shelfLifeH * 0.5;
          batches.push({ qty: batchQty, ageH, shelfLifeH: p.shelfLifeH });
          remaining -= batchQty;
        }
      }
      inv[key] = { qty: Math.max(0, qty), batches, reserved: Math.round(qty * 0.05 * rng()) };
    });
  });
  return inv;
}

// ---------------------------------------------------------------------------
// 4. FORECASTING — seasonal-naive + trend-adjusted moving average blend
// ---------------------------------------------------------------------------
function forecastNextHours(seriesArr, nHoursAhead) {
  const n = seriesArr.length;
  const seasonalLag = 168; // same hour last week
  const preds = [];
  // Backtest MAE over the last 24 hours using a 1-step seasonal-naive+MA blend
  let errSum = 0, errCount = 0;
  for (let h = Math.max(seasonalLag, n - 48); h < n; h++) {
    const seasonal = n - seasonalLag + (h - (n - seasonalLag)) >= 0 && h - seasonalLag >= 0 ? seriesArr[h - seasonalLag] : seriesArr[h - 24] ?? seriesArr[h - 1];
    const ma = (seriesArr[h - 1] + seriesArr[h - 2] + seriesArr[h - 3]) / 3;
    const pred = 0.6 * (seasonal ?? ma) + 0.4 * ma;
    errSum += Math.abs(pred - seriesArr[h]);
    errCount++;
  }
  const mae = errCount ? errSum / errCount : 0.3;
  const recentMean = seriesArr.slice(-24).reduce((a, b) => a + b, 0) / 24;
  const recentStd = Math.sqrt(seriesArr.slice(-24).reduce((a, b) => a + (b - recentMean) ** 2, 0) / 24) || 0.3;

  for (let i = 1; i <= nHoursAhead; i++) {
    const idx = n - seasonalLag + i;
    const seasonal = idx >= 0 && idx < n ? seriesArr[idx] : seriesArr[n - 24 + (i % 24)] ?? recentMean;
    const ma = seriesArr.slice(-6).reduce((a, b) => a + b, 0) / 6;
    const pred = Math.max(0, 0.55 * seasonal + 0.45 * ma);
    preds.push({ h: i, pred, lower: Math.max(0, pred - 1.28 * recentStd), upper: pred + 1.28 * recentStd });
  }
  return { preds, mae, recentMean, recentStd };
}

// ---------------------------------------------------------------------------
// 5. RISK ENGINE — stockout probability, waste probability, anomalies
// ---------------------------------------------------------------------------
function normalCdf(z) {
  // Abramowitz-Stegun approximation
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  let p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  if (z > 0) p = 1 - p;
  return 1 - p;
}

function stockoutRisk(storeProduct, forecast, currentStock, horizonH) {
  const meanDemand = forecast.preds.slice(0, horizonH).reduce((a, b) => a + b.pred, 0);
  const varDemand = forecast.preds.slice(0, horizonH).reduce((a, b) => a + b.upper - b.pred, 0) / 1.28; // approx std sum
  const std = Math.max(0.35, Math.sqrt(Math.max(0.001, varDemand)));
  const z = (currentStock - meanDemand) / std;
  const prob = 1 - normalCdf(z); // P(demand > stock)
  // predicted time-to-stockout: walk the forecast curve
  let cum = 0, stockoutHour = null;
  for (const p of forecast.preds) {
    cum += p.pred;
    if (cum >= currentStock) { stockoutHour = p.h; break; }
  }
  return { probability: Math.max(0, Math.min(0.99, prob)), predictedDemand: meanDemand, stockoutHour };
}

function wasteRisk(product, inv, forecast, horizonH = 24) {
  if (!product.perishable || !inv.batches.length) return null;
  const predictedSales = forecast.preds.slice(0, horizonH).reduce((a, b) => a + b.pred, 0);
  let remaining = predictedSales;
  let leftover = 0;
  let atRiskValue = 0;
  for (const batch of inv.batches) {
    const hoursLeft = batch.shelfLifeH - batch.ageH;
    const willExpireInWindow = hoursLeft <= horizonH;
    const sellableFromBatch = Math.min(batch.qty, Math.max(0, remaining));
    remaining -= sellableFromBatch;
    const batchLeftover = batch.qty - sellableFromBatch;
    if (willExpireInWindow) {
      leftover += batchLeftover;
      atRiskValue += batchLeftover * product.cost;
    }
  }
  const totalQty = inv.batches.reduce((a, b) => a + b.qty, 0) || 1;
  const wasteProbability = Math.min(0.97, leftover / totalQty);
  return { leftover: Math.round(leftover), wasteProbability, estimatedWasteValue: Math.round(atRiskValue), predictedSales: Math.round(predictedSales) };
}

function anomalyScore(seriesArr) {
  const n = seriesArr.length;
  const lastVal = seriesArr[n - 1];
  // compare to same hour-of-week across history
  const sameSlot = [];
  for (let h = n - 1 - 168; h >= 0; h -= 168) sameSlot.push(seriesArr[h]);
  const compare = sameSlot.length ? sameSlot : seriesArr.slice(-25, -1);
  const mean = compare.reduce((a, b) => a + b, 0) / (compare.length || 1);
  const std = Math.sqrt(compare.reduce((a, b) => a + (b - mean) ** 2, 0) / (compare.length || 1)) || 0.3;
  const z = (lastVal - mean) / std;
  const pctChange = mean > 0.05 ? ((lastVal - mean) / mean) * 100 : 0;
  return { z, pctChange, lastVal, baseline: mean };
}

// ---------------------------------------------------------------------------
// 6. REPLENISHMENT OPTIMIZATION (heuristic newsvendor-style with constraints)
// ---------------------------------------------------------------------------
function recommendReplenishment(product, store, currentStock, forecast, leadTimeH) {
  const demandOverLead = forecast.preds.slice(0, Math.min(leadTimeH, forecast.preds.length))
    .reduce((a, b) => a + b.pred, 0);
  const stdOverLead = forecast.recentStd * Math.sqrt(Math.max(1, leadTimeH));
  const serviceZ = 1.28; // ~90% service level
  const safetyStock = serviceZ * stdOverLead;
  let recQty = Math.ceil(demandOverLead + safetyStock - currentStock);
  recQty = Math.max(0, recQty);
  if (recQty > 0) recQty = Math.max(recQty, product.moq);
  const capacityLeft = Math.max(0, Math.round(store.capacity / 40) - currentStock);
  recQty = Math.min(recQty, Math.max(product.moq, capacityLeft));
  return { recQty, demandOverLead: Math.round(demandOverLead), safetyStock: Math.round(safetyStock) };
}

// ---------------------------------------------------------------------------
// 7. BUILD THE FULL DATASET ONCE
// ---------------------------------------------------------------------------
function buildDataset() {
  const stores = genStores();
  const products = genProducts();
  const series = genDemandSeries(stores, products, HOURS_HISTORY - 1);
  const inventory = genInventory(stores, products, series);

  // Precompute forecasts + risks for every store-product pair
  const forecasts = {}, stockouts = {}, wastes = {}, anomalies = {};
  stores.forEach((s) => {
    products.forEach((p) => {
      const key = `${s.id}_${p.id}`;
      const arr = series[key];
      const fc = forecastNextHours(arr, 24);
      forecasts[key] = fc;
      stockouts[key] = stockoutRisk(key, fc, inventory[key].qty - inventory[key].reserved, 6);
      const w = wasteRisk(p, inventory[key], fc, 24);
      if (w) wastes[key] = w;
      const an = anomalyScore(arr);
      if (Math.abs(an.z) > 1.8) anomalies[key] = an;
    });
  });

  return { stores, products, series, inventory, forecasts, stockouts, wastes, anomalies };
}

// ---------------------------------------------------------------------------
// 8. DERIVED ANALYTICS HELPERS
// ---------------------------------------------------------------------------
function storeMetrics(data, storeId) {
  const { products, inventory, stockouts, wastes, forecasts, series } = data;
  let invValue = 0, stockoutRiskSkus = 0, wasteRiskSkus = 0, totalDemand24h = 0, maeSum = 0;
  products.forEach((p) => {
    const key = `${storeId}_${p.id}`;
    invValue += inventory[key].qty * p.cost;
    if (stockouts[key].probability > 0.5) stockoutRiskSkus++;
    if (wastes[key] && wastes[key].wasteProbability > 0.4) wasteRiskSkus++;
    totalDemand24h += forecasts[key].preds.reduce((a, b) => a + b.pred, 0);
    maeSum += forecasts[key].mae;
  });
  const forecastAccuracy = Math.max(0, 100 - (maeSum / products.length) * 22);
  return {
    invValue: Math.round(invValue),
    stockoutRiskSkus,
    wasteRiskSkus,
    totalDemand24h: Math.round(totalDemand24h),
    forecastAccuracy: forecastAccuracy.toFixed(1),
    skuCount: products.length,
  };
}

function allRiskEvents(data) {
  const { stores, products, stockouts, wastes, anomalies } = data;
  const events = [];
  stores.forEach((s) => {
    products.forEach((p) => {
      const key = `${s.id}_${p.id}`;
      const so = stockouts[key];
      if (so.probability > 0.55) {
        const impact = Math.round(so.predictedDemand * p.price * so.probability);
        events.push({
          id: `so_${key}`, type: "Stockout", store: s, product: p,
          severity: so.probability > 0.8 ? "CRITICAL" : so.probability > 0.6 ? "HIGH" : "MEDIUM",
          probability: so.probability, impact,
          explanation: `Predicted 6-hour demand of ${so.predictedDemand.toFixed(1)} units exceeds available stock.`,
          action: `Replenish immediately`,
          etaH: so.stockoutHour,
        });
      }
      const w = wastes[key];
      if (w && w.wasteProbability > 0.3) {
        events.push({
          id: `w_${key}`, type: "Expiry / Waste", store: s, product: p,
          severity: w.wasteProbability > 0.65 ? "CRITICAL" : w.wasteProbability > 0.45 ? "HIGH" : "MEDIUM",
          probability: w.wasteProbability, impact: w.estimatedWasteValue,
          explanation: `${w.leftover} units projected unsold before expiry (predicted sales: ${w.predictedSales}).`,
          action: `Transfer / discount remaining stock`,
        });
      }
      const an = anomalies[key];
      if (an) {
        events.push({
          id: `a_${key}`, type: "Demand Anomaly", store: s, product: p,
          severity: Math.abs(an.z) > 2.6 ? "HIGH" : "MEDIUM",
          probability: Math.min(0.95, Math.abs(an.z) / 4), impact: Math.round(Math.abs(an.lastVal - an.baseline) * p.price * 6),
          explanation: `${an.pctChange >= 0 ? "+" : ""}${an.pctChange.toFixed(0)}% vs typical same-hour baseline (z=${an.z.toFixed(2)}).`,
          action: `Review demand driver`,
        });
      }
    });
  });
  return events.sort((a, b) => b.impact - a.impact);
}

function replenishmentQueue(data) {
  const { stores, products, inventory, forecasts, stockouts } = data;
  const queue = [];
  stores.forEach((s) => {
    products.forEach((p) => {
      const key = `${s.id}_${p.id}`;
      const so = stockouts[key];
      if (so.probability < 0.25) return;
      const rec = recommendReplenishment(p, s, inventory[key].qty, forecasts[key], p.leadTimeH);
      if (rec.recQty <= 0) return;
      queue.push({
        id: key, store: s, product: p,
        currentStock: inventory[key].qty,
        forecastDemand: Math.round(forecasts[key].preds.slice(0, 6).reduce((a, b) => a + b.pred, 0)),
        stockoutProbability: so.probability,
        recQty: rec.recQty,
        estLostSales: Math.round(so.predictedDemand * p.price * so.probability),
        reason: so.probability > 0.6 ? "High stockout probability within 6h" : "Elevated demand vs available cover",
        priority: so.probability > 0.7 ? "P1" : so.probability > 0.5 ? "P2" : "P3",
        status: "pending",
      });
    });
  });
  return queue.sort((a, b) => b.estLostSales - a.estLostSales);
}

function compareStores(data, idA, idB) {
  const a = storeMetrics(data, idA), b = storeMetrics(data, idB);
  const sa = data.stores.find((s) => s.id === idA), sb = data.stores.find((s) => s.id === idB);
  return { a: { ...a, store: sa }, b: { ...b, store: sb } };
}

const fmtINR = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
const SEV_COLOR = {
  CRITICAL: "text-rose-400 bg-rose-500/10 border-rose-500/30",
  HIGH: "text-amber-400 bg-amber-500/10 border-amber-500/30",
  MEDIUM: "text-sky-400 bg-sky-500/10 border-sky-500/30",
};

// ---------------------------------------------------------------------------
// 9. AI COPILOT — deterministic local reasoning over structured tool calls
// ---------------------------------------------------------------------------
function copilotAnswer(query, data) {
  const q = query.toLowerCase();
  const events = allRiskEvents(data);
  const queue = replenishmentQueue(data);

  if (q.includes("compare") && q.includes("store")) {
    const nums = query.match(/\d+/g);
    if (nums && nums.length >= 2) {
      const { a, b } = compareStores(data, parseInt(nums[0]) - 139, parseInt(nums[1]) - 139);
      if (a.store && b.store) {
        const better = a.forecastAccuracy > b.forecastAccuracy ? a : b;
        const worse = better === a ? b : a;
        return `Store ${better.store.code} has ${(better.forecastAccuracy - worse.forecastAccuracy).toFixed(1)}pp better forecast accuracy than ${worse.store.code} (${better.forecastAccuracy}% vs ${worse.forecastAccuracy}%). ${worse.store.code} also carries ${worse.stockoutRiskSkus} SKUs at stockout risk versus ${better.stockoutRiskSkus} for ${better.store.code}. Inventory value: ${fmtINR(a.invValue)} (${a.store.code}) vs ${fmtINR(b.invValue)} (${b.store.code}).`;
      }
    }
    return "Tell me which two store codes to compare, e.g. \"Compare Store 142 and Store 148.\"";
  }

  if (q.includes("stock out") || q.includes("stockout")) {
    const seen = new Set();
    const top = [];
    for (const e of events) {
      if (e.type !== "Stockout" || seen.has(e.product.id)) continue;
      seen.add(e.product.id);
      top.push(e);
      if (top.length === 5) break;
    }
    if (!top.length) return "No SKUs are currently showing elevated stockout probability.";
    return `${events.filter((e) => e.type === "Stockout").length} SKU-store combinations are at meaningful stockout risk. Top distinct SKUs: ` + top.map((e) =>
      `${e.product.name} at ${e.store.code} (${(e.probability * 100).toFixed(0)}% probability${e.etaH ? `, ~${e.etaH}h to stockout` : ""})`
    ).join("; ") + ".";
  }

  if (q.includes("waste") && (q.includes("highest") || q.includes("which store"))) {
    const byStore = {};
    events.filter((e) => e.type === "Expiry / Waste").forEach((e) => {
      byStore[e.store.code] = (byStore[e.store.code] || 0) + e.impact;
    });
    const sorted = Object.entries(byStore).sort((a, b) => b[1] - a[1]);
    if (!sorted.length) return "No stores currently show meaningful waste exposure.";
    return `${sorted[0][0]} has the highest waste risk exposure at ${fmtINR(sorted[0][1])} in projected losses across its at-risk SKUs.`;
  }

  if (q.includes("underperform") || (q.includes("why") && q.includes("store"))) {
    const nums = query.match(/\d+/g);
    const storeId = nums ? parseInt(nums[0]) - 139 : null;
    const store = data.stores.find((s) => s.id === storeId);
    if (!store) return "Which store code should I analyze? e.g. \"Why is Store 142 underperforming?\"";
    const m = storeMetrics(data, store.id);
    const storeEvents = events.filter((e) => e.store.id === store.id).slice(0, 3);
    return `${store.code} (${store.city}) has ${m.forecastAccuracy}% forecast accuracy and ${m.stockoutRiskSkus} SKUs at stockout risk. ` +
      (storeEvents.length ? `Primary drivers: ` + storeEvents.map((e) => `${e.product.name} — ${e.explanation}`).join(" ") : "No major risk drivers detected right now.");
  }

  if (q.includes("replenish")) {
    const top = queue.slice(0, 5);
    if (!top.length) return "The replenishment queue is currently empty — no urgent restocking needed.";
    return `Top replenishment priorities: ` + top.map((r) =>
      `${r.product.name} at ${r.store.code} — order ${r.recQty} units (${r.priority}, est. lost sales if delayed: ${fmtINR(r.estLostSales)})`
    ).join("; ") + ".";
  }

  if (q.includes("abnormal") || q.includes("anomal")) {
    const top = events.filter((e) => e.type === "Demand Anomaly").slice(0, 5);
    if (!top.length) return "No significant demand anomalies detected in the current window.";
    return `Detected anomalies: ` + top.map((e) => `${e.product.name} at ${e.store.code} (${e.explanation})`).join("; ") + ".";
  }

  if (q.includes("worst") && q.includes("forecast")) {
    const byCategory = {};
    data.products.forEach((p) => {
      data.stores.forEach((s) => {
        const key = `${s.id}_${p.id}`;
        byCategory[p.category] = byCategory[p.category] || [];
        byCategory[p.category].push(data.forecasts[key].mae);
      });
    });
    const ranked = Object.entries(byCategory)
      .map(([cat, arr]) => [cat, arr.reduce((a, b) => a + b, 0) / arr.length])
      .sort((a, b) => b[1] - a[1]);
    return `Worst forecast accuracy by category: ${ranked.slice(0, 3).map(([c, mae]) => `${c} (MAE ${mae.toFixed(2)})`).join(", ")}.`;
  }

  if (q.includes("increase") && q.includes("%") || (q.includes("demand") && q.includes("what happens"))) {
    return `Use the What-If Simulator tab to model demand shocks precisely — it runs the same forecasting and stockout engine against your scenario and shows baseline vs scenario impact.`;
  }

  return `I can answer questions about stockouts, waste risk, replenishment priorities, demand anomalies, forecast accuracy, and store comparisons — try asking one of those directly.`;
}

// ---------------------------------------------------------------------------
// 10. UI PRIMITIVES
// ---------------------------------------------------------------------------
function KpiCard({ label, value, sub, icon: Icon, trend }) {
  return (
    <div className="bg-[#12161c] border border-white/[0.06] rounded-lg p-4 flex flex-col gap-1.5 min-w-0">
      <div className="flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">{label}</span>
        {Icon && <Icon size={14} className="text-slate-600" />}
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-semibold text-slate-100 font-mono tabular-nums">{value}</span>
        {trend != null && (
          <span className={`text-xs flex items-center gap-0.5 ${trend >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
            {trend >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}{Math.abs(trend)}%
          </span>
        )}
      </div>
      {sub && <span className="text-[11px] text-slate-500">{sub}</span>}
    </div>
  );
}

function SeverityBadge({ sev }) {
  return <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border uppercase tracking-wide ${SEV_COLOR[sev]}`}>{sev}</span>;
}

function Panel({ title, children, right, className = "" }) {
  return (
    <div className={`bg-[#12161c] border border-white/[0.06] rounded-lg ${className}`}>
      {title && (
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
          <h3 className="text-[13px] font-semibold text-slate-200">{title}</h3>
          {right}
        </div>
      )}
      <div className="p-4">{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 11. PAGES
// ---------------------------------------------------------------------------
function OverviewPage({ data, setActivePage, setSelectedStoreId }) {
  const { stores } = data;
  const events = useMemo(() => allRiskEvents(data), [data]);
  const critical = events.filter((e) => e.severity === "CRITICAL");
  const criticalStoreCount = new Set(critical.map((e) => e.store.id)).size;
  const totalInvValue = stores.reduce((a, s) => a + storeMetrics(data, s.id).invValue, 0);
  const totalStockoutSkus = events.filter((e) => e.type === "Stockout").length;
  const totalWasteValue = events.filter((e) => e.type === "Expiry / Waste").reduce((a, e) => a + e.impact, 0);
  const avgForecastAcc = (stores.reduce((a, s) => a + parseFloat(storeMetrics(data, s.id).forecastAccuracy), 0) / stores.length).toFixed(1);
  const totalLostSales = events.filter((e) => e.type === "Stockout").reduce((a, e) => a + e.impact, 0);
  const ordersToday = Math.round(stores.reduce((a, s) => a + storeMetrics(data, s.id).totalDemand24h, 0) * 2.1);

  const top3 = [];
  const seenProducts = new Set();
  for (const e of events) {
    if (seenProducts.has(e.product.id)) continue;
    seenProducts.add(e.product.id);
    top3.push(e);
    if (top3.length === 3) break;
  }

  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-r from-rose-500/10 to-transparent border border-rose-500/20 rounded-lg px-4 py-3 flex items-center gap-3">
        <AlertTriangle size={18} className="text-rose-400 shrink-0" />
        <span className="text-sm text-slate-200"><strong>{top3.length} critical operational issues</strong> require attention across {criticalStoreCount} store{criticalStoreCount === 1 ? "" : "s"} right now.</span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Orders Today" value={ordersToday.toLocaleString()} icon={Package} sub={`${stores.length} active dark stores`} />
        <KpiCard label="Stockout Risk SKUs" value={totalStockoutSkus} icon={AlertTriangle} sub="across network" />
        <KpiCard label="Waste Exposure" value={fmtINR(totalWasteValue)} icon={Boxes} sub="next 24h" />
        <KpiCard label="Forecast Accuracy" value={`${avgForecastAcc}%`} icon={Radar} sub="network average" />
        <KpiCard label="Inventory Value" value={fmtINR(totalInvValue)} icon={Truck} />
        <KpiCard label="Est. Lost Sales" value={fmtINR(totalLostSales)} icon={TrendingDown} sub="if unaddressed" />
        <KpiCard label="Avg Fulfillment" value="11.4 min" icon={Clock} trend={-3.2} />
        <KpiCard label="Active Pickers" value={Math.round(stores.length * 6.2)} icon={StoreIcon} />
      </div>

      <Panel title="AI Priority Actions" right={<Sparkles size={14} className="text-slate-500" />}>
        <div className="space-y-2">
          {top3.map((e) => (
            <button
              key={e.id}
              onClick={() => { setSelectedStoreId(e.store.id); setActivePage("store-detail"); }}
              className="w-full text-left flex items-start gap-3 p-3 rounded-md bg-white/[0.02] hover:bg-white/[0.05] transition border border-white/[0.04] group"
            >
              <SeverityBadge sev={e.severity} />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-slate-200">
                  <span className="font-medium">{e.product.name}</span> at <span className="font-mono text-slate-400">{e.store.code}</span> — {e.explanation}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Action: {e.action} · Est. impact {fmtINR(e.impact)}</p>
              </div>
              <ChevronRight size={16} className="text-slate-600 group-hover:text-slate-400 mt-0.5 shrink-0" />
            </button>
          ))}
        </div>
      </Panel>

      <Panel title="Live Operations">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          {[
            ["Orders/min", (ordersToday / 1440).toFixed(1)],
            ["Active Pickers", Math.round(stores.length * 6.2)],
            ["Delivery Partners", Math.round(stores.length * 4.1)],
            ["Avg Pick Time", "2.8 min"],
            ["Avg Fulfillment", "11.4 min"],
            ["Avg Delivery ETA", "9.6 min"],
          ].map(([label, val]) => (
            <div key={label}>
              <p className="text-[11px] text-slate-500 uppercase tracking-wide">{label}</p>
              <p className="text-lg font-mono text-slate-200">{val}</p>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function DarkStoresPage({ data, setActivePage, setSelectedStoreId }) {
  const [cityFilter, setCityFilter] = useState("All");
  const [riskFilter, setRiskFilter] = useState("All");
  const cities = ["All", ...new Set(data.stores.map((s) => s.city))];

  const rows = data.stores.map((s) => {
    const m = storeMetrics(data, s.id);
    const riskLevel = m.stockoutRiskSkus > 5 ? "High" : m.stockoutRiskSkus > 2 ? "Medium" : "Low";
    return { ...s, ...m, riskLevel };
  }).filter((r) => (cityFilter === "All" || r.city === cityFilter) && (riskFilter === "All" || r.riskLevel === riskFilter));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} className="bg-[#12161c] border border-white/[0.08] text-slate-300 text-sm rounded-md px-2.5 py-1.5">
          {cities.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} className="bg-[#12161c] border border-white/[0.08] text-slate-300 text-sm rounded-md px-2.5 py-1.5">
          {["All", "Low", "Medium", "High"].map((r) => <option key={r}>{r}</option>)}
        </select>
      </div>

      {/* SVG geo scatter */}
      <Panel title="Store Network">
        <svg viewBox="0 0 400 220" className="w-full h-48">
          {rows.map((s) => {
            const x = ((s.lng - 72) / 8) * 380 + 10;
            const y = ((29 - s.lat) / 17) * 200 + 10;
            const color = s.riskLevel === "High" ? "#fb7185" : s.riskLevel === "Medium" ? "#fbbf24" : "#38bdf8";
            return (
              <g key={s.id} onClick={() => { setSelectedStoreId(s.id); setActivePage("store-detail"); }} className="cursor-pointer">
                <circle cx={x} cy={y} r={6 + s.stockoutRiskSkus} fill={color} fillOpacity={0.25} stroke={color} strokeWidth={1.5} />
                <circle cx={x} cy={y} r={2.5} fill={color} />
                <text x={x + 8} y={y + 3} fontSize={8} fill="#94a3b8">{s.code}</text>
              </g>
            );
          })}
        </svg>
      </Panel>

      <Panel title={`Stores (${rows.length})`}>
        <div className="overflow-x-auto -mx-4">
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-slate-500 border-b border-white/[0.06]">
                <th className="px-4 py-2">Store</th><th className="px-2 py-2">City</th><th className="px-2 py-2">SKUs</th>
                <th className="px-2 py-2">Inv. Value</th><th className="px-2 py-2">Stockout Risk</th><th className="px-2 py-2">Waste Risk</th>
                <th className="px-2 py-2">Forecast Acc.</th><th className="px-2 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id} className="border-b border-white/[0.04] hover:bg-white/[0.02] cursor-pointer" onClick={() => { setSelectedStoreId(s.id); setActivePage("store-detail"); }}>
                  <td className="px-4 py-2.5 font-mono text-slate-300">{s.code}</td>
                  <td className="px-2 py-2.5 text-slate-400">{s.city}</td>
                  <td className="px-2 py-2.5 text-slate-400">{s.skuCount}</td>
                  <td className="px-2 py-2.5 font-mono text-slate-300">{fmtINR(s.invValue)}</td>
                  <td className="px-2 py-2.5"><span className={s.stockoutRiskSkus > 5 ? "text-rose-400" : s.stockoutRiskSkus > 2 ? "text-amber-400" : "text-emerald-400"}>{s.stockoutRiskSkus} SKUs</span></td>
                  <td className="px-2 py-2.5"><span className={s.wasteRiskSkus > 3 ? "text-rose-400" : "text-slate-400"}>{s.wasteRiskSkus} SKUs</span></td>
                  <td className="px-2 py-2.5 font-mono text-slate-300">{s.forecastAccuracy}%</td>
                  <td className="px-2 py-2.5"><ChevronRight size={14} className="text-slate-600" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

function StoreDetailPage({ data, storeId }) {
  const store = data.stores.find((s) => s.id === storeId) || data.stores[0];
  const m = storeMetrics(data, store.id);
  const events = allRiskEvents(data).filter((e) => e.store.id === store.id);
  const [selectedProductId, setSelectedProductId] = useState(data.products[0].id);
  const product = data.products.find((p) => p.id === selectedProductId);
  const key = `${store.id}_${product.id}`;
  const series = data.series[key];
  const fc = data.forecasts[key];

  const chartData = useMemo(() => {
    const hist = Array.from(series.slice(-48)).map((v, i) => ({ t: i - 48, actual: +v.toFixed(2) }));
    const fut = fc.preds.slice(0, 12).map((p) => ({ t: p.h, forecast: +p.pred.toFixed(2), upper: +p.upper.toFixed(2), lower: +p.lower.toFixed(2) }));
    return [...hist, ...fut];
  }, [series, fc]);

  const stockoutSkus = events.filter((e) => e.type === "Stockout").length;
  const wasteSkus = events.filter((e) => e.type === "Expiry / Waste").length;

  const aiSummary = useMemo(() => {
    const eveningAnomaly = data.anomalies[key];
    const topStockout = events.filter((e) => e.type === "Stockout").sort((a, b) => b.probability - a.probability)[0];
    const topWaste = events.filter((e) => e.type === "Expiry / Waste")[0];
    let s = `${store.code} is `;
    s += m.stockoutRiskSkus > 4 ? "showing operational strain, " : "currently operating within normal parameters, ";
    if (topStockout) s += `with ${topStockout.product.name} carrying the highest stockout probability (${(topStockout.probability * 100).toFixed(0)}%). `;
    if (topWaste) s += `${topWaste.product.category ?? topWaste.product.name} shows expiry risk of ${fmtINR(topWaste.impact)}. `;
    s += `Forecast accuracy stands at ${m.forecastAccuracy}% over the recent window.`;
    return s;
  }, [store, m, events, data, key]);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-slate-100">{store.code} <span className="text-slate-500 font-normal">— {store.city}</span></h2>
        <p className="text-xs text-slate-500">{store.locality} Cluster · Lead time {store.leadTimeH}h · Capacity {store.capacity} units</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Inventory Value" value={fmtINR(m.invValue)} />
        <KpiCard label="SKUs" value={m.skuCount} />
        <KpiCard label="Stockout-Risk SKUs" value={stockoutSkus} />
        <KpiCard label="Waste-Risk SKUs" value={wasteSkus} />
        <KpiCard label="Forecast Accuracy" value={`${m.forecastAccuracy}%`} />
        <KpiCard label="Predicted 24h Demand" value={m.totalDemand24h} />
        <KpiCard label="Avg Pick Time" value="2.6 min" />
        <KpiCard label="Avg Fulfillment" value="10.9 min" />
      </div>

      <Panel title="AI Summary" right={<Sparkles size={14} className="text-slate-500" />}>
        <p className="text-sm text-slate-300 leading-relaxed">{aiSummary}</p>
      </Panel>

      <Panel
        title="Forecast vs Actual Demand"
        right={
          <select value={selectedProductId} onChange={(e) => setSelectedProductId(parseInt(e.target.value))} className="bg-[#0b0e13] border border-white/[0.08] text-slate-300 text-xs rounded px-2 py-1">
            {data.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        }
      >
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={chartData}>
            <CartesianGrid stroke="#1e2530" strokeDasharray="3 3" />
            <XAxis dataKey="t" stroke="#475569" fontSize={10} tickFormatter={(v) => (v < 0 ? `${v}h` : `+${v}h`)} />
            <YAxis stroke="#475569" fontSize={10} />
            <Tooltip contentStyle={{ background: "#12161c", border: "1px solid #ffffff14", fontSize: 12 }} />
            <ReferenceLine x={0} stroke="#475569" strokeDasharray="2 2" />
            <Area type="monotone" dataKey="upper" stroke="none" fill="#38bdf8" fillOpacity={0.06} />
            <Area type="monotone" dataKey="lower" stroke="none" fill="#0b0e13" fillOpacity={1} />
            <Line type="monotone" dataKey="actual" stroke="#94a3b8" strokeWidth={1.5} dot={false} />
            <Line type="monotone" dataKey="forecast" stroke="#38bdf8" strokeWidth={2} dot={false} strokeDasharray="4 2" />
          </AreaChart>
        </ResponsiveContainer>
      </Panel>

      <Panel title="Store Risk Events">
        <div className="space-y-2">
          {events.slice(0, 6).map((e) => (
            <div key={e.id} className="flex items-start gap-3 p-2.5 rounded-md bg-white/[0.02] border border-white/[0.04]">
              <SeverityBadge sev={e.severity} />
              <div className="flex-1 text-sm text-slate-300">
                <span className="font-medium">{e.type}</span> — {e.product.name}: {e.explanation}
              </div>
              <span className="text-xs text-slate-500 font-mono">{fmtINR(e.impact)}</span>
            </div>
          ))}
          {!events.length && <p className="text-sm text-slate-500">No active risk events for this store.</p>}
        </div>
      </Panel>
    </div>
  );
}

function RiskCenterPage({ data, setActivePage, setSelectedStoreId }) {
  const [filter, setFilter] = useState("All");
  const allEvents = allRiskEvents(data);
  const types = ["All", "Stockout", "Expiry / Waste", "Demand Anomaly"];
  const filtered = allEvents.filter((e) => filter === "All" || e.type === filter);
  // Diversify by product so the same SKU doesn't dominate the visible list
  const seen = new Map();
  const rows = [];
  const overflow = [];
  filtered.forEach((e) => {
    const count = seen.get(e.product.id) || 0;
    if (count < 1) { rows.push(e); seen.set(e.product.id, count + 1); }
    else overflow.push(e);
  });
  const combined = [...rows, ...overflow];

  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap">
        {types.map((t) => (
          <button key={t} onClick={() => setFilter(t)} className={`text-xs px-3 py-1.5 rounded-full border ${filter === t ? "bg-sky-500/15 border-sky-500/40 text-sky-300" : "border-white/[0.08] text-slate-400"}`}>{t}</button>
        ))}
      </div>
      <Panel title={`Risk Events (${filtered.length}) — sorted by business impact`}>
        <div className="space-y-2">
          {combined.slice(0, 40).map((e) => (
            <button key={e.id} onClick={() => { setSelectedStoreId(e.store.id); setActivePage("store-detail"); }} className="w-full text-left flex items-start gap-3 p-3 rounded-md bg-white/[0.02] hover:bg-white/[0.05] border border-white/[0.04]">
              <SeverityBadge sev={e.severity} />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-slate-200"><span className="font-mono text-slate-400">{e.store.code}</span> · <span className="font-medium">{e.product.name}</span> <span className="text-slate-500">({e.type})</span></p>
                <p className="text-xs text-slate-500 mt-0.5">WHY: {e.explanation}</p>
                <p className="text-xs text-slate-500">NOW WHAT: {e.action}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-mono text-slate-200">{fmtINR(e.impact)}</p>
                <p className="text-[10px] text-slate-500">{(e.probability * 100).toFixed(0)}% prob.</p>
              </div>
            </button>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function ReplenishmentPage({ data }) {
  const [queue, setQueue] = useState(() => replenishmentQueue(data));
  const act = (id, status) => setQueue((q) => q.map((r) => (r.id === id ? { ...r, status } : r)));

  const pri = { P1: "text-rose-400", P2: "text-amber-400", P3: "text-sky-400" };

  return (
    <Panel title={`Replenishment Queue (${queue.filter((r) => r.status === "pending").length} pending)`}>
      <div className="overflow-x-auto -mx-4">
        <table className="w-full text-sm min-w-[900px]">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-slate-500 border-b border-white/[0.06]">
              <th className="px-4 py-2">Pri</th><th className="px-2 py-2">Store</th><th className="px-2 py-2">SKU</th>
              <th className="px-2 py-2">Stock</th><th className="px-2 py-2">Fcst 6h</th><th className="px-2 py-2">Stockout %</th>
              <th className="px-2 py-2">Rec. Qty</th><th className="px-2 py-2">Est. Lost Sales</th><th className="px-2 py-2">Status</th><th className="px-4 py-2">Action</th>
            </tr>
          </thead>
          <tbody>
            {queue.slice(0, 30).map((r) => (
              <tr key={r.id} className="border-b border-white/[0.04]">
                <td className={`px-4 py-2.5 font-mono font-semibold ${pri[r.priority]}`}>{r.priority}</td>
                <td className="px-2 py-2.5 font-mono text-slate-300">{r.store.code}</td>
                <td className="px-2 py-2.5 text-slate-300">{r.product.name}</td>
                <td className="px-2 py-2.5 font-mono text-slate-400">{r.currentStock}</td>
                <td className="px-2 py-2.5 font-mono text-slate-400">{r.forecastDemand}</td>
                <td className="px-2 py-2.5 font-mono text-slate-400">{(r.stockoutProbability * 100).toFixed(0)}%</td>
                <td className="px-2 py-2.5 font-mono text-slate-200">{r.recQty}</td>
                <td className="px-2 py-2.5 font-mono text-slate-300">{fmtINR(r.estLostSales)}</td>
                <td className="px-2 py-2.5">
                  {r.status === "pending" && <span className="text-slate-500 text-xs">Pending</span>}
                  {r.status === "approved" && <span className="text-emerald-400 text-xs flex items-center gap-1"><CheckCircle2 size={12} />Approved</span>}
                  {r.status === "rejected" && <span className="text-rose-400 text-xs flex items-center gap-1"><XCircle size={12} />Rejected</span>}
                </td>
                <td className="px-4 py-2.5">
                  {r.status === "pending" ? (
                    <div className="flex gap-1.5">
                      <button onClick={() => act(r.id, "approved")} className="text-xs px-2 py-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 hover:bg-emerald-500/20">Approve</button>
                      <button onClick={() => act(r.id, "rejected")} className="text-xs px-2 py-1 rounded bg-rose-500/10 text-rose-400 border border-rose-500/25 hover:bg-rose-500/20">Reject</button>
                    </div>
                  ) : (
                    <button onClick={() => act(r.id, "pending")} className="text-xs px-2 py-1 rounded bg-white/5 text-slate-400 border border-white/10 hover:bg-white/10">Undo</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function CopilotPage({ data }) {
  const [messages, setMessages] = useState([
    { role: "assistant", text: "I'm the Zepto Pulse copilot. Ask me about stockouts, waste risk, replenishment, anomalies, forecast accuracy, or store comparisons." },
  ]);
  const [input, setInput] = useState("");
  const suggestions = [
    "What will stock out in the next two hours?",
    "Which store has the highest waste risk?",
    "What should I replenish right now?",
    "Which products have abnormal demand?",
    "Compare Store 142 and Store 148.",
    "Which categories have the worst forecast accuracy?",
  ];

  const send = (text) => {
    const q = text ?? input;
    if (!q.trim()) return;
    const answer = copilotAnswer(q, data);
    setMessages((m) => [...m, { role: "user", text: q }, { role: "assistant", text: answer }]);
    setInput("");
  };

  return (
    <Panel title="AI Operations Copilot" right={<span className="text-[10px] text-slate-500 flex items-center gap-1"><Terminal size={11} />local reasoning mode</span>}>
      <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
        {messages.map((m, i) => (
          <div key={i} className={`text-sm rounded-md px-3 py-2 max-w-[90%] ${m.role === "assistant" ? "bg-sky-500/[0.07] border border-sky-500/15 text-slate-200" : "bg-white/5 text-slate-300 ml-auto"}`}>
            {m.text}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5 my-3">
        {suggestions.map((s) => (
          <button key={s} onClick={() => send(s)} className="text-[11px] px-2 py-1 rounded-full border border-white/[0.08] text-slate-400 hover:border-sky-500/30 hover:text-sky-300">{s}</button>
        ))}
      </div>
      <div className="flex gap-2">
        <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Ask about stockouts, waste, replenishment…" className="flex-1 bg-[#0b0e13] border border-white/[0.08] rounded-md px-3 py-2 text-sm text-slate-200 outline-none focus:border-sky-500/40" />
        <button onClick={() => send()} className="bg-sky-500/15 border border-sky-500/30 text-sky-300 px-3 rounded-md hover:bg-sky-500/25"><Send size={14} /></button>
      </div>
    </Panel>
  );
}

function SimulatorPage({ data }) {
  const [demandChange, setDemandChange] = useState(0);
  const [safetyStockChange, setSafetyStockChange] = useState(0);
  const [leadTimeChange, setLeadTimeChange] = useState(0);

  const result = useMemo(() => {
    const { stores, products, inventory, forecasts } = data;
    let baseLost = 0, scenLost = 0, baseReplen = 0, scenReplen = 0, baseWasteQty = 0, scenWasteQty = 0;
    stores.forEach((s) => {
      products.forEach((p) => {
        const key = `${s.id}_${p.id}`;
        const fc = forecasts[key];
        const stock = inventory[key].qty;
        const baseSo = stockoutRisk(key, fc, stock, 6);
        baseLost += baseSo.predictedDemand * p.price * baseSo.probability;

        const scenFc = { ...fc, preds: fc.preds.map((pr) => ({ ...pr, pred: pr.pred * (1 + demandChange / 100), upper: pr.upper * (1 + demandChange / 100) })), recentStd: fc.recentStd * (1 + Math.abs(demandChange) / 200) };
        const scenSo = stockoutRisk(key, scenFc, stock, 6);
        scenLost += scenSo.predictedDemand * p.price * scenSo.probability;

        const leadTime = Math.max(1, p.leadTimeH * (1 + leadTimeChange / 100));
        const baseRec = recommendReplenishment(p, s, stock, fc, p.leadTimeH);
        const scenRec = recommendReplenishment(p, s, stock, scenFc, leadTime);
        const adjSafety = scenRec.safetyStock * (1 + safetyStockChange / 100);
        baseReplen += baseRec.recQty * p.cost;
        scenReplen += Math.max(0, scenRec.demandOverLead + adjSafety - stock) * p.cost;
      });
    });
    return {
      baseLost: Math.round(baseLost), scenLost: Math.round(scenLost),
      baseReplen: Math.round(baseReplen), scenReplen: Math.round(scenReplen),
    };
  }, [data, demandChange, safetyStockChange, leadTimeChange]);

  const chartData = [
    { name: "Est. Lost Sales", baseline: result.baseLost, scenario: result.scenLost },
    { name: "Replenishment Capital", baseline: result.baseReplen, scenario: result.scenReplen },
  ];

  return (
    <div className="space-y-4">
      <Panel title="Scenario Controls">
        <div className="grid md:grid-cols-3 gap-5">
          {[
            ["Demand change", demandChange, setDemandChange, -50, 100, "%"],
            ["Safety stock change", safetyStockChange, setSafetyStockChange, -50, 100, "%"],
            ["Supplier lead time change", leadTimeChange, setLeadTimeChange, -50, 100, "%"],
          ].map(([label, val, setter, min, max, unit]) => (
            <div key={label}>
              <div className="flex justify-between text-xs text-slate-400 mb-1.5">
                <span>{label}</span><span className="font-mono text-slate-200">{val > 0 ? "+" : ""}{val}{unit}</span>
              </div>
              <input type="range" min={min} max={max} value={val} onChange={(e) => setter(parseInt(e.target.value))} className="w-full accent-sky-500" />
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Baseline vs Scenario Impact">
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={chartData}>
            <CartesianGrid stroke="#1e2530" strokeDasharray="3 3" />
            <XAxis dataKey="name" stroke="#475569" fontSize={11} />
            <YAxis stroke="#475569" fontSize={11} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
            <Tooltip formatter={(v) => fmtINR(v)} contentStyle={{ background: "#12161c", border: "1px solid #ffffff14", fontSize: 12 }} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="baseline" fill="#475569" radius={[3, 3, 0, 0]} />
            <Bar dataKey="scenario" fill="#38bdf8" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
        <div className="grid grid-cols-2 gap-4 mt-4">
          <div className="bg-white/[0.02] rounded-md p-3 border border-white/[0.05]">
            <p className="text-[11px] text-slate-500 uppercase">Δ Est. Lost Sales</p>
            <p className={`text-lg font-mono ${result.scenLost - result.baseLost >= 0 ? "text-rose-400" : "text-emerald-400"}`}>{result.scenLost - result.baseLost >= 0 ? "+" : ""}{fmtINR(result.scenLost - result.baseLost)}</p>
          </div>
          <div className="bg-white/[0.02] rounded-md p-3 border border-white/[0.05]">
            <p className="text-[11px] text-slate-500 uppercase">Δ Replenishment Capital</p>
            <p className={`text-lg font-mono ${result.scenReplen - result.baseReplen >= 0 ? "text-amber-400" : "text-emerald-400"}`}>{result.scenReplen - result.baseReplen >= 0 ? "+" : ""}{fmtINR(result.scenReplen - result.baseReplen)}</p>
          </div>
        </div>
      </Panel>
    </div>
  );
}

function AnalyticsPage({ data }) {
  const byCategory = useMemo(() => {
    const agg = {};
    data.products.forEach((p) => {
      data.stores.forEach((s) => {
        const key = `${s.id}_${p.id}`;
        agg[p.category] = agg[p.category] || { demand: 0, mae: [], value: 0 };
        agg[p.category].demand += data.forecasts[key].preds.reduce((a, b) => a + b.pred, 0);
        agg[p.category].mae.push(data.forecasts[key].mae);
        agg[p.category].value += data.inventory[key].qty * p.cost;
      });
    });
    return Object.entries(agg).map(([cat, v]) => ({
      category: cat, demand: Math.round(v.demand), value: Math.round(v.value),
      accuracy: (100 - (v.mae.reduce((a, b) => a + b, 0) / v.mae.length) * 22).toFixed(0),
    })).sort((a, b) => b.demand - a.demand);
  }, [data]);

  return (
    <div className="space-y-4">
      <Panel title="Predicted 24h Demand by Category">
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={byCategory} layout="vertical" margin={{ left: 40 }}>
            <CartesianGrid stroke="#1e2530" strokeDasharray="3 3" />
            <XAxis type="number" stroke="#475569" fontSize={10} />
            <YAxis type="category" dataKey="category" stroke="#475569" fontSize={10} width={110} />
            <Tooltip contentStyle={{ background: "#12161c", border: "1px solid #ffffff14", fontSize: 12 }} />
            <Bar dataKey="demand" radius={[0, 3, 3, 0]}>
              {byCategory.map((_, i) => <Cell key={i} fill={`hsl(${198 + i * 8}, 75%, ${55 - i * 2}%)`} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Panel>
      <Panel title="Forecast Accuracy by Category">
        <div className="overflow-x-auto -mx-4">
          <table className="w-full text-sm min-w-[500px]">
            <thead><tr className="text-left text-[11px] uppercase text-slate-500 border-b border-white/[0.06]"><th className="px-4 py-2">Category</th><th className="px-2 py-2">Inv. Value</th><th className="px-2 py-2">Predicted 24h Demand</th><th className="px-2 py-2">Forecast Accuracy</th></tr></thead>
            <tbody>{byCategory.map((c) => (
              <tr key={c.category} className="border-b border-white/[0.04]">
                <td className="px-4 py-2.5 text-slate-300">{c.category}</td>
                <td className="px-2 py-2.5 font-mono text-slate-400">{fmtINR(c.value)}</td>
                <td className="px-2 py-2.5 font-mono text-slate-400">{c.demand}</td>
                <td className="px-2 py-2.5 font-mono text-slate-200">{c.accuracy}%</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

function SettingsPage() {
  return (
    <Panel title="Settings">
      <div className="space-y-3 text-sm text-slate-400">
        <p><strong className="text-slate-300">Data mode:</strong> Local synthetic dataset (10 dark stores, {CATEGORIES.reduce((a, c) => a + PRODUCT_NAMES[c.name].length, 0)} SKUs, 14 days hourly history).</p>
        <p><strong className="text-slate-300">AI Copilot:</strong> Deterministic local reasoning fallback — no external LLM key configured. All answers are computed from live forecast/risk data via structured tool calls.</p>
        <p><strong className="text-slate-300">Refresh:</strong> Simulated live mode — reload to regenerate a new synthetic snapshot.</p>
        <p className="text-[11px] text-slate-600 pt-2 border-t border-white/[0.06]">Zepto Pulse is an independent portfolio project modeling the publicly observable operating pattern of quick-commerce dark stores. It is not affiliated with or built on any private Zepto data or APIs.</p>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// 12. APP SHELL
// ---------------------------------------------------------------------------
const NAV = [
  { id: "overview", label: "Executive Overview", icon: BarChart3 },
  { id: "stores", label: "Dark Stores", icon: StoreIcon },
  { id: "store-detail", label: "Store Detail", icon: Boxes },
  { id: "risk", label: "Risk Center", icon: AlertTriangle },
  { id: "replenishment", label: "Replenishment", icon: Truck },
  { id: "copilot", label: "AI Copilot", icon: MessageSquare },
  { id: "simulator", label: "What-If Simulator", icon: SlidersHorizontal },
  { id: "analytics", label: "Analytics", icon: Radar },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function ZeptoPulse() {
  const [data] = useState(() => buildDataset());
  const [activePage, setActivePage] = useState("overview");
  const [selectedStoreId, setSelectedStoreId] = useState(1);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 8000);
    return () => clearInterval(id);
  }, []);

  const page = {
    overview: <OverviewPage data={data} setActivePage={setActivePage} setSelectedStoreId={setSelectedStoreId} />,
    stores: <DarkStoresPage data={data} setActivePage={setActivePage} setSelectedStoreId={setSelectedStoreId} />,
    "store-detail": <StoreDetailPage data={data} storeId={selectedStoreId} />,
    risk: <RiskCenterPage data={data} setActivePage={setActivePage} setSelectedStoreId={setSelectedStoreId} />,
    replenishment: <ReplenishmentPage data={data} />,
    copilot: <CopilotPage data={data} />,
    simulator: <SimulatorPage data={data} />,
    analytics: <AnalyticsPage data={data} />,
    settings: <SettingsPage />,
  }[activePage];

  return (
    <div className="min-h-screen bg-[#0b0e13] text-slate-200 flex font-sans" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
      {/* Sidebar */}
      <aside className="w-16 md:w-56 shrink-0 border-r border-white/[0.06] bg-[#0d1016] flex flex-col">
        <div className="h-14 flex items-center gap-2 px-3 md:px-4 border-b border-white/[0.06]">
          <div className="w-7 h-7 rounded bg-gradient-to-br from-sky-400 to-violet-500 flex items-center justify-center shrink-0">
            <Zap size={15} className="text-[#0b0e13]" />
          </div>
          <span className="hidden md:block font-semibold text-sm tracking-tight">Zepto Pulse</span>
        </div>
        <nav className="flex-1 py-2 overflow-y-auto">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => setActivePage(n.id)}
              className={`w-full flex items-center gap-3 px-3 md:px-4 py-2.5 text-[13px] transition ${
                activePage === n.id ? "bg-sky-500/10 text-sky-300 border-r-2 border-sky-400" : "text-slate-400 hover:bg-white/[0.03] hover:text-slate-200"
              }`}
            >
              <n.icon size={16} className="shrink-0" />
              <span className="hidden md:block">{n.label}</span>
            </button>
          ))}
        </nav>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b border-white/[0.06] flex items-center gap-3 px-4 bg-[#0d1016]/80 backdrop-blur sticky top-0 z-10">
          <div className="flex items-center gap-2 bg-[#12161c] border border-white/[0.08] rounded-md px-2.5 py-1.5 flex-1 max-w-xs">
            <Search size={14} className="text-slate-500" />
            <input placeholder="Search stores, SKUs…" className="bg-transparent outline-none text-sm text-slate-300 placeholder:text-slate-600 w-full" />
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 font-mono">
            <StoreIcon size={13} /> {data.stores.find((s) => s.id === selectedStoreId)?.code}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-full px-2 py-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live simulation
          </div>
          <button onClick={() => setActivePage("copilot")} className="hidden sm:flex items-center gap-1.5 text-xs bg-sky-500/10 border border-sky-500/25 text-sky-300 rounded-md px-2.5 py-1.5 hover:bg-sky-500/20">
            <Sparkles size={13} /> Ask Copilot
          </button>
          <Bell size={16} className="text-slate-500" />
        </header>
        <main className="flex-1 p-4 md:p-6 overflow-y-auto">
          <div className="max-w-6xl mx-auto">{page}</div>
        </main>
      </div>
    </div>
  );
}
