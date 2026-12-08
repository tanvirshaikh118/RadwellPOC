/**
 * Development seed data. Manufacturers and part numbers are fictional.
 * Run directly (`npm run seed`) to rebuild the local database from scratch.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { normalizePartNumber, openDatabase } from './db.ts';
import type { Condition } from './contract.ts';
import { nameplateIllustration, productIllustration } from './media/illustrations.ts';

const MANUFACTURERS = [
  { slug: 'voltrex', color: '#1c7ed6', name: 'Voltrex Automation', description: 'Programmable controllers, I/O and operator interfaces for discrete manufacturing.' },
  { slug: 'kinetica', color: '#e8590c', name: 'Kinetica Drives', description: 'AC drives and motion control for pumps, fans, conveyors and process lines.' },
  { slug: 'ardent', color: '#2b8a3e', name: 'Ardent Controls', description: 'Compact PLCs and HMI panels for OEM machine builders.' },
  { slug: 'northfield', color: '#6741d9', name: 'Northfield Sensing', description: 'Inductive, photoelectric and rotary sensing for factory automation.' },
  { slug: 'helix', color: '#0c8599', name: 'Helix Motion', description: 'Servo motors and servo drives for high-precision motion.' },
  { slug: 'corvane', color: '#c92a2a', name: 'Corvane Electric', description: 'Circuit protection, motor control and DIN-rail power supplies.' },
];

const CATEGORIES: { slug: string; name: string; children: { slug: string; name: string }[] }[] = [
  {
    slug: 'automation-controls', name: 'Automation & Controls', children: [
      { slug: 'plc-processors', name: 'PLC Processors' },
      { slug: 'io-modules', name: 'I/O Modules' },
      { slug: 'hmi-panels', name: 'HMI / Operator Panels' },
    ],
  },
  {
    slug: 'drives-motion', name: 'Drives & Motion', children: [
      { slug: 'variable-frequency-drives', name: 'Variable Frequency Drives' },
      { slug: 'servo-drives', name: 'Servo Drives' },
      { slug: 'servo-motors', name: 'Servo Motors' },
    ],
  },
  {
    slug: 'sensors', name: 'Sensors', children: [
      { slug: 'proximity-sensors', name: 'Proximity Sensors' },
      { slug: 'photoelectric-sensors', name: 'Photoelectric Sensors' },
      { slug: 'encoders', name: 'Encoders' },
    ],
  },
  {
    slug: 'power-distribution', name: 'Power & Distribution', children: [
      { slug: 'circuit-breakers', name: 'Circuit Breakers' },
      { slug: 'contactors', name: 'Contactors' },
      { slug: 'power-supplies', name: 'Power Supplies' },
    ],
  },
];

interface SeedProduct {
  manufacturer: string;
  category: string;
  partNumber: string;
  title: string;
  description: string;
  specs: Record<string, string>;
}

const P = (
  manufacturer: string, category: string, partNumber: string, title: string,
  specs: Record<string, string>, description?: string,
): SeedProduct => ({
  manufacturer, category, partNumber, title, specs,
  description: description ?? `${title}. Tested and inspected; ships with documentation of condition. Part number ${partNumber}.`,
});

const PRODUCTS: SeedProduct[] = [
  // PLC processors
  ...[1, 2, 4, 8].map((mb) =>
    P('voltrex', 'plc-processors', `VX-5L${mb}2`, `VX5000 Controller, ${mb} MB User Memory`, {
      'User Memory': `${mb} MB`, 'Max I/O': `${mb * 128} points`, 'Communication': 'EtherNet/IP, USB', 'Supply Voltage': '24 VDC',
    })),
  ...[16, 32, 64].map((k) =>
    P('ardent', 'plc-processors', `AC-CPU${k}E`, `Ardent Compact CPU, ${k} KB Program, Ethernet`, {
      'Program Memory': `${k} KB`, 'Onboard I/O': '14 DI / 10 DO', 'Communication': 'Modbus TCP, RS-485', 'Supply Voltage': '24 VDC',
    })),
  // I/O modules
  P('voltrex', 'io-modules', 'VX-IB16', 'VX5000 Digital Input Module, 16 Point, 24 VDC', { Channels: '16', Type: 'Sinking/Sourcing input', Voltage: '24 VDC' }),
  P('voltrex', 'io-modules', 'VX-OB16', 'VX5000 Digital Output Module, 16 Point, 24 VDC', { Channels: '16', Type: 'Sourcing output', 'Output Current': '0.5 A per point' }),
  P('voltrex', 'io-modules', 'VX-IF8', 'VX5000 Analog Input Module, 8 Channel', { Channels: '8', Signal: '4–20 mA / 0–10 V', Resolution: '16-bit' }),
  P('voltrex', 'io-modules', 'VX-OF4', 'VX5000 Analog Output Module, 4 Channel', { Channels: '4', Signal: '4–20 mA / 0–10 V', Resolution: '16-bit' }),
  P('ardent', 'io-modules', 'AC-DI32', 'Ardent Expansion Module, 32 Digital Inputs', { Channels: '32', Voltage: '24 VDC', Connection: 'Removable terminal block' }),
  P('ardent', 'io-modules', 'AC-RO8', 'Ardent Expansion Module, 8 Relay Outputs', { Channels: '8', 'Contact Rating': '2 A @ 250 VAC', Connection: 'Removable terminal block' }),
  // HMI
  ...[7, 10, 15].map((inch) =>
    P('ardent', 'hmi-panels', `AP-${String(inch).padStart(2, '0')}T`, `Ardent Touch Panel, ${inch}" Color TFT`, {
      'Display Size': `${inch} in`, Resolution: inch >= 10 ? '1280 × 800' : '800 × 480', Ports: 'Ethernet, USB, RS-232', Rating: 'IP65 front',
    })),
  P('voltrex', 'hmi-panels', 'VX-HMI-12', 'VX Operator Terminal, 12" Widescreen', { 'Display Size': '12.1 in', Resolution: '1280 × 800', Ports: 'Dual Ethernet, USB', Rating: 'IP66 front' }),
  // VFDs
  ...[1, 2, 5, 10, 25, 50].map((hp) =>
    P('kinetica', 'variable-frequency-drives', `KD-A${String(hp).padStart(3, '0')}-4`, `Kinetica A-Series AC Drive, ${hp} HP, 480 VAC`, {
      Power: `${hp} HP (${(hp * 0.746).toFixed(1)} kW)`, 'Input Voltage': '380–480 VAC, 3-phase', Enclosure: hp > 10 ? 'IP20 / Open' : 'IP20', Control: 'V/Hz, Sensorless Vector',
    })),
  ...[1, 3].map((hp) =>
    P('kinetica', 'variable-frequency-drives', `KD-C${String(hp).padStart(3, '0')}-2`, `Kinetica C-Series Micro Drive, ${hp} HP, 240 VAC`, {
      Power: `${hp} HP`, 'Input Voltage': '200–240 VAC, 1/3-phase', Enclosure: 'IP20', Control: 'V/Hz',
    })),
  // Servo drives
  ...['0.4', '0.75', '1.5', '3.0'].map((kw) =>
    P('helix', 'servo-drives', `HX-SD-${kw.replace('.', '')}`, `Helix Servo Amplifier, ${kw} kW`, {
      'Rated Output': `${kw} kW`, 'Input Voltage': '200–240 VAC', Feedback: '23-bit absolute encoder', Network: 'EtherCAT',
    })),
  P('kinetica', 'servo-drives', 'KS-200-06', 'Kinetica Servo Drive, 6 A Continuous', { 'Continuous Current': '6 A', 'Input Voltage': '200–240 VAC', Network: 'EtherNet/IP' }),
  // Servo motors
  ...[['060', '0.4', '3000'], ['080', '0.75', '3000'], ['130', '1.5', '2000'], ['180', '3.0', '2000']].map(([frame, kw, rpm]) =>
    P('helix', 'servo-motors', `HXM-${frame}-${kw!.replace('.', '')}`, `Helix AC Servo Motor, ${kw} kW, ${frame} mm Frame`, {
      'Rated Power': `${kw} kW`, 'Rated Speed': `${rpm} RPM`, Frame: `${frame} mm`, Brake: 'Without brake', Encoder: '23-bit absolute',
    })),
  // Proximity sensors
  ...[['M12', '4'], ['M18', '8'], ['M30', '15']].map(([thread, mm]) =>
    P('northfield', 'proximity-sensors', `NF-P${thread!.slice(1)}-${mm}PN`, `Northfield Inductive Sensor, ${thread}, ${mm} mm, PNP NO`, {
      Housing: `${thread} threaded, nickel-plated brass`, 'Sensing Range': `${mm} mm`, Output: 'PNP, Normally Open', Connection: 'M12 4-pin',
    })),
  // Photoelectric
  P('northfield', 'photoelectric-sensors', 'NF-PE-D300', 'Northfield Diffuse Photoelectric Sensor, 300 mm', { Mode: 'Diffuse', Range: '300 mm', Output: 'PNP/NPN selectable', Light: 'Red LED' }),
  P('northfield', 'photoelectric-sensors', 'NF-PE-R4M', 'Northfield Retroreflective Sensor, 4 m, Polarized', { Mode: 'Polarized retroreflective', Range: '4 m', Output: 'PNP', Light: 'Red LED' }),
  P('northfield', 'photoelectric-sensors', 'NF-PE-T20M', 'Northfield Through-Beam Sensor Pair, 20 m', { Mode: 'Through-beam', Range: '20 m', Output: 'PNP', Light: 'Infrared' }),
  // Encoders
  ...[360, 1024, 2048, 5000].map((ppr) =>
    P('northfield', 'encoders', `NF-E58-${ppr}`, `Northfield Incremental Encoder, 58 mm, ${ppr} PPR`, {
      Resolution: `${ppr} PPR`, Housing: '58 mm', Shaft: '10 mm solid', Output: 'Line driver (RS-422)',
    })),
  // Circuit breakers
  ...[15, 20, 30, 60, 100].map((a) =>
    P('corvane', 'circuit-breakers', `CB-3P-${a}`, `Corvane Molded Case Circuit Breaker, 3-Pole, ${a} A`, {
      'Current Rating': `${a} A`, Poles: '3', 'Voltage Rating': '480 VAC', 'Interrupt Rating': '25 kA',
    })),
  // Contactors
  ...[9, 18, 32, 65].map((a) =>
    P('corvane', 'contactors', `CC-${String(a).padStart(2, '0')}-24D`, `Corvane IEC Contactor, ${a} A, 24 VDC Coil`, {
      'Rated Current (AC-3)': `${a} A`, Poles: '3', 'Coil Voltage': '24 VDC', 'Auxiliary Contacts': '1 NO',
    })),
  // Power supplies
  ...[2.5, 5, 10, 20].map((a) =>
    P('corvane', 'power-supplies', `CPS-24-${String(a).replace('.', '')}`, `Corvane DIN-Rail Power Supply, 24 VDC, ${a} A`, {
      Output: `24 VDC, ${a} A`, Input: '100–240 VAC', Mounting: 'DIN rail', Efficiency: '91%',
    })),
  P('voltrex', 'power-supplies', 'VX-PS24-5', 'VX5000 Chassis Power Supply, 24 VDC, 5 A', { Output: '24 VDC, 5 A', Input: '120/240 VAC', Mounting: 'Chassis slot 0' }),
];

const CONDITIONS: { condition: Condition; suffix: string; warrantyMonths: number }[] = [
  { condition: 'NEW', suffix: 'N', warrantyMonths: 24 },
  { condition: 'NEW_SURPLUS', suffix: 'S', warrantyMonths: 24 },
  { condition: 'REFURBISHED', suffix: 'R', warrantyMonths: 12 },
];

/** Deterministic: product i gets a stable subset of conditions (always at least one). */
function conditionsFor(i: number) {
  const mask = [0b111, 0b101, 0b011, 0b110, 0b100, 0b001][i % 6]!;
  return CONDITIONS.filter((_, bit) => mask & (1 << (2 - bit)));
}

/**
 * Seeds the catalog. When `mediaDir` is given, image files are written there
 * (the dev stand-in for object storage); otherwise only image rows are created.
 */
export function seedCatalog(db: DatabaseSync, opts: { mediaDir?: string } = {}): { products: number; images: number } {
  let images = 0;
  db.exec('BEGIN');
  try {
    db.exec('DELETE FROM products_fts; DELETE FROM product_images; DELETE FROM skus; DELETE FROM products; DELETE FROM categories; DELETE FROM manufacturers;');

    const insMfr = db.prepare('INSERT INTO manufacturers (slug, name, description) VALUES (?, ?, ?)');
    const mfrIds = new Map<string, number>();
    for (const m of MANUFACTURERS) {
      mfrIds.set(m.slug, Number(insMfr.run(m.slug, m.name, m.description).lastInsertRowid));
    }

    const insCat = db.prepare('INSERT INTO categories (slug, name, parent_id, sort_order) VALUES (?, ?, ?, ?)');
    const catIds = new Map<string, number>();
    CATEGORIES.forEach((root, i) => {
      const rootId = Number(insCat.run(root.slug, root.name, null, i).lastInsertRowid);
      catIds.set(root.slug, rootId);
      root.children.forEach((child, j) => {
        catIds.set(child.slug, Number(insCat.run(child.slug, child.name, rootId, j).lastInsertRowid));
      });
    });

    const insProduct = db.prepare(
      `INSERT INTO products (manufacturer_id, category_id, part_number, part_number_norm, title, description, specifications)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    const insSku = db.prepare('INSERT INTO skus (product_id, sku, condition, warranty_months) VALUES (?, ?, ?, ?)');
    const insImage = db.prepare('INSERT INTO product_images (product_id, path, alt, sort_order) VALUES (?, ?, ?, ?)');
    const insFts = db.prepare('INSERT INTO products_fts (rowid, part_number, title, description, manufacturer) VALUES (?, ?, ?, ?, ?)');

    PRODUCTS.forEach((p, i) => {
      const specs = Object.entries(p.specs).map(([name, value]) => ({ name, value }));
      const id = Number(
        insProduct.run(
          mfrIds.get(p.manufacturer)!, catIds.get(p.category)!, p.partNumber,
          normalizePartNumber(p.partNumber), p.title, p.description, JSON.stringify(specs),
        ).lastInsertRowid,
      );
      for (const c of conditionsFor(i)) {
        insSku.run(id, `${normalizePartNumber(p.partNumber)}-${c.suffix}`, c.condition, c.warrantyMonths);
      }
      const mfr = MANUFACTURERS.find((m) => m.slug === p.manufacturer)!;
      insFts.run(id, p.partNumber, p.title, p.description, mfr.name);

      const input = { category: p.category, manufacturerName: mfr.name, partNumber: p.partNumber, title: p.title, specs, brandColor: mfr.color };
      const base = `products/${p.manufacturer}/${normalizePartNumber(p.partNumber).toLowerCase()}`;
      const views = [
        { path: `${base}-front.svg`, alt: `${mfr.name} ${p.partNumber} — product view`, svg: () => productIllustration(input) },
        { path: `${base}-nameplate.svg`, alt: `${mfr.name} ${p.partNumber} — nameplate`, svg: () => nameplateIllustration(input) },
      ];
      views.forEach((v, order) => {
        insImage.run(id, v.path, v.alt, order);
        images++;
        if (opts.mediaDir) {
          const file = path.join(opts.mediaDir, v.path);
          fs.mkdirSync(path.dirname(file), { recursive: true });
          fs.writeFileSync(file, v.svg());
        }
      });
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return { products: PRODUCTS.length, images };
}

export function isEmpty(db: DatabaseSync): boolean {
  return (db.prepare('SELECT COUNT(*) AS n FROM products').get() as { n: number }).n === 0;
}

/**
 * Startup seeding: only ever seeds an EMPTY database. Existing data is never touched,
 * whatever the state of the media directory (seedCatalog deletes all catalog rows).
 */
export function autoSeedIfEmpty(db: DatabaseSync, opts: { mediaDir?: string } = {}): { products: number; images: number } | null {
  return isEmpty(db) ? seedCatalog(db, opts) : null;
}

// CLI: `npm run seed`
if (import.meta.main) {
  const { config } = await import('./config.ts');
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(config.dbPath + suffix, { force: true });
  const db = openDatabase(config.dbPath);
  fs.rmSync(config.mediaDir, { recursive: true, force: true });
  const { products, images } = seedCatalog(db, { mediaDir: config.mediaDir });
  db.close();
  console.log(`Seeded ${products} products and ${images} images into ${config.dbPath} and ${config.mediaDir}`);
}
