/**
 * Scraper para extraer personajes y sus estadísticas por nivel (1000–5000)
 * desde dblegends.net y generar src/data/catalog.json acorde a CatalogCharacter.
 *
 * Uso:
 *   npm run scrape          (modo rápido: primeros 40 personajes)
 *   npm run scrape:all      (todos los personajes listados)
 *
 * Requiere Node.js 18+ (usa fetch nativo) y cheerio.
 */

import * as cheerio from 'cheerio';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(ROOT_DIR, 'src', 'data', 'catalog.json');

const BASE_URL = 'https://dblegends.net';
const LIST_URL = `${BASE_URL}/characters`;
const MILESTONES = [1000, 2000, 3000, 4000, 5000];
const DEFAULT_LIMIT = process.argv.includes('--all') ? Infinity : 40;
const REQUEST_TIMEOUT_MS = 12_000;
const REQUEST_DELAY_MS = 350;

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchHtml(url, attempt = 1) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: HEADERS,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} en ${url}`);
    }

    return await response.text();
  } catch (error) {
    if (attempt < 3) {
      console.warn(`[scrape] Reintento ${attempt}/2 para ${url}: ${error.message}`);
      await sleep(750 * attempt);
      return fetchHtml(url, attempt + 1);
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

function parseNumber(raw, fallback = 0) {
  if (!raw) return fallback;
  const cleaned = String(raw).replaceAll(',', '').replace(/[^0-9.-]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeElement(text) {
  const upper = text.toUpperCase();
  if (upper.includes('RED')) return 'RED';
  if (upper.includes('YEL')) return 'YEL';
  if (upper.includes('PUR')) return 'PUR';
  if (upper.includes('GRN')) return 'GRN';
  if (upper.includes('BLU')) return 'BLU';
  if (upper.includes('LGT')) return 'LGT';
  return 'RED';
}

function normalizeRarity(text) {
  const upper = text.toUpperCase();
  if (upper.includes('ULTRA') || upper.includes('UL')) return 'ULTRA';
  if (upper.includes('LEGENDS LIMITED') || upper.includes('LL') || upper.includes('LF')) {
    return 'LL';
  }
  return 'SPARKING';
}

function normalizeRole(text) {
  const lower = text.toLowerCase();
  if (lower.includes('defense') || lower.includes('defensa')) return 'Defensa';
  if (lower.includes('support') || lower.includes('apoyo')) return 'Apoyo';
  if (lower.includes('ranged') || lower.includes('blast') || lower.includes('ráfaga')) {
    return 'Ráfaga';
  }
  return 'Ataque';
}

/**
 * Construye el mapa statsByLevel en 1000..5000.
 * Si la ficha HTML solo expone stats base y máx (Lv. 5000), interpola la curva
 * de crecimiento típica de Dragon Ball Legends.
 */
function buildStatsByLevel(explicitByLevel, maxFallback) {
  const curve = {
    1000: 0.24,
    2000: 0.44,
    3000: 0.65,
    4000: 0.84,
    5000: 1.0,
  };

  const result = {};
  for (const level of MILESTONES) {
    if (explicitByLevel[level]) {
      result[level] = {
        level,
        hp: Math.floor(explicitByLevel[level].hp),
        strikeDamage: Math.floor(explicitByLevel[level].strikeDamage),
        artsDamage: Math.floor(explicitByLevel[level].artsDamage),
        blastDamage: Math.floor(explicitByLevel[level].blastDamage),
        kiRecovery: Number(explicitByLevel[level].kiRecovery.toFixed(1)),
      };
      continue;
    }

    const factor = curve[level];
    result[level] = {
      level,
      hp: Math.floor(maxFallback.hp * factor),
      strikeDamage: Math.floor(maxFallback.strikeDamage * factor),
      artsDamage: Math.floor(maxFallback.artsDamage * factor),
      blastDamage: Math.floor(maxFallback.blastDamage * factor),
      kiRecovery: Number((maxFallback.kiRecovery * (0.72 + 0.28 * factor)).toFixed(1)),
    };
  }

  return result;
}

function extractStatMapFromHtml($) {
  const explicitByLevel = {};

  // Buscar tablas o bloques con atributos data-level o encabezados "Lv. 1000".."Lv. 5000"
  for (const level of MILESTONES) {
    const levelContainer = $(`[data-level="${level}"]`).first();
    if (!levelContainer.length) continue;

    const text = levelContainer.text();
    const hp = parseNumber(text.match(/health|hp[^0-9]*([0-9,]+)/i)?.[1]);
    const strikeDamage = parseNumber(text.match(/strike\s*atk[^0-9]*([0-9,]+)/i)?.[1]);
    const blastDamage = parseNumber(text.match(/blast\s*atk[^0-9]*([0-9,]+)/i)?.[1]);
    const kiRecovery = parseNumber(text.match(/ki\s*restore[^0-9]*([0-9.,]+)/i)?.[1]);

    if (hp > 0 && strikeDamage > 0) {
      explicitByLevel[level] = {
        level,
        hp,
        strikeDamage,
        artsDamage: Math.floor((strikeDamage + blastDamage) * 0.52),
        blastDamage: blastDamage || strikeDamage,
        kiRecovery: kiRecovery > 0 ? kiRecovery : 2200,
      };
    }
  }

  // Fallback: leer estadísticas máximas visibles en la tabla principal de la ficha
  let hp = 0;
  let strikeDamage = 0;
  let blastDamage = 0;
  let artsDamage = 0;
  let kiRecovery = 0;

  $('tr, .stat-row, li').each((_, el) => {
    const rowText = $(el).text().replace(/\s+/g, ' ').trim();
    const lower = rowText.toLowerCase();
    const lastNum = rowText.match(/([0-9][0-9,.]*)\s*$/)?.[1];
    if (!lastNum) return;

    if (!hp && (lower.includes('health') || lower === 'hp' || lower.startsWith('hp '))) {
      hp = parseNumber(lastNum);
    } else if (!strikeDamage && lower.includes('strike atk')) {
      strikeDamage = parseNumber(lastNum);
    } else if (!blastDamage && lower.includes('blast atk')) {
      blastDamage = parseNumber(lastNum);
    } else if (!artsDamage && (lower.includes('special') || lower.includes('arts'))) {
      artsDamage = parseNumber(lastNum);
    } else if (!kiRecovery && lower.includes('ki restore')) {
      kiRecovery = parseNumber(lastNum);
    }
  });

  const maxFallback = {
    hp: hp || 2_450_000,
    strikeDamage: strikeDamage || 268_000,
    blastDamage: blastDamage || 262_000,
    artsDamage: artsDamage || Math.floor(((strikeDamage || 268_000) + (blastDamage || 262_000)) * 0.52),
    kiRecovery: kiRecovery || 2450.5,
  };

  return buildStatsByLevel(explicitByLevel, maxFallback);
}

async function scrapeCharacterDetail(url, index) {
  const html = await fetchHtml(url);
  const $ = cheerio.load(html);

  const rawName = $('h1').first().text().replace(/\s+/g, ' ').trim() || `Personaje ${index + 1}`;
  const slug = url.split('/').filter(Boolean).pop() || `unit-${index + 1}`;
  const pageText = $('body').text();

  const code =
    pageText.match(/\b(DBL\d{2}-\d{2}[A-Z])\b/)?.[1] ||
    `DBL-${String(index + 1).padStart(3, '0')}`;

  const rarity = normalizeRarity(
    $('.rarity, .badge-rarity').first().text() || pageText.slice(0, 600),
  );
  const element = normalizeElement(
    $('.element, .badge-element').first().text() || pageText.slice(0, 600),
  );
  const role = normalizeRole(
    $('.battle-style, .role').first().text() || pageText.slice(0, 800),
  );

  const tags = [];
  $('a[href*="/tag/"], .tag-chip').each((_, el) => {
    const tag = $(el).text().replace(/\s+/g, ' ').trim();
    if (tag && !tags.includes(tag) && tags.length < 6) {
      tags.push(tag);
    }
  });

  const yearMatch = pageText.match(/\b(2018|2019|2020|2021|2022|2023|2024|2025|2026)\b/);
  const year = yearMatch ? Number(yearMatch[1]) : 2024;
  const zenkaiAvailable = /zenkai\s*awakening/i.test(pageText);
  const zAbility =
    $('.z-ability, [data-section="z-ability"]').first().text().replace(/\s+/g, ' ').trim() ||
    'Consultar Z-Ability en ficha local';

  const statsByLevel = extractStatMapFromHtml($);
  const imageSrc = $('meta[property="og:image"]').attr('content') || undefined;

  return {
    id: slug.toLowerCase(),
    code,
    name: rawName,
    subtitle: `${role} · ${code}`,
    element,
    rarity,
    role,
    tags: tags.length > 0 ? tags : ['Saiyajin'],
    baseMetaScore: rarity === 'ULTRA' ? 92 : rarity === 'LL' ? 86 : 74,
    year,
    zenkaiAvailable,
    leaderFriendly: rarity === 'ULTRA',
    zAbility,
    recommendedEquip: 'Equipamiento específico de etiqueta',
    coachNote: `Datos extraídos automáticamente desde dblegends.net (${code}).`,
    image: imageSrc,
    statsByLevel,
  };
}

async function discoverCharacterUrls() {
  console.log(`[scrape] Descargando índice: ${LIST_URL}`);
  const html = await fetchHtml(LIST_URL);
  const $ = cheerio.load(html);
  const urls = new Set();

  $('a[href^="/character/"]').each((_, el) => {
    const href = $(el).attr('href');
    if (!href) return;
    const clean = href.split('?')[0].split('#')[0];
    urls.add(`${BASE_URL}${clean}`);
  });

  return Array.from(urls);
}

async function main() {
  console.log('[scrape] Iniciando extracción de catálogo para Legends Coach...');
  let characterUrls = [];

  try {
    characterUrls = await discoverCharacterUrls();
  } catch (error) {
    console.error(`[scrape] No se pudo obtener el índice de dblegends.net: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  const targets = characterUrls.slice(0, DEFAULT_LIMIT);
  console.log(
    `[scrape] Se encontraron ${characterUrls.length} personajes. Procesando ${targets.length}...`,
  );

  const catalog = [];
  let failures = 0;

  for (let i = 0; i < targets.length; i += 1) {
    const url = targets[i];
    try {
      const unit = await scrapeCharacterDetail(url, i);
      catalog.push(unit);
      console.log(
        `[scrape] (${i + 1}/${targets.length}) OK: ${unit.name} [${unit.rarity} ${unit.element}]`,
      );
    } catch (error) {
      failures += 1;
      console.warn(`[scrape] (${i + 1}/${targets.length}) ERROR en ${url}: ${error.message}`);
    }

    if (i < targets.length - 1) {
      await sleep(REQUEST_DELAY_MS);
    }
  }

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(catalog, null, 2), 'utf-8');

  console.log(
    `[scrape] Finalizado. ${catalog.length} personajes guardados en ${OUTPUT_PATH} (${failures} errores).`,
  );
}

main().catch((error) => {
  console.error('[scrape] Error fatal inesperado:', error);
  process.exitCode = 1;
});
