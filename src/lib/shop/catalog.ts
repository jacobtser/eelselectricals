// Server-side only: imported by server components and API routes, never by client components.
import {
  brandList,
  categories,
  cleanText,
  collections,
  isPriced,
  products,
  type CategoryId,
  type CollectionId,
  type Product,
} from "@/lib/products";

/* -------------------------------------------------------------------------- */
/* Departments                                                                 */
/* The 16 departments from the shop blueprint. Each item is placed by its name */
/* (the catalogue data is not changed). A department with no items yet stays   */
/* hidden until products are added to it.                                      */
/* -------------------------------------------------------------------------- */

export type DepartmentId =
  | "motors"
  | "switches"
  | "protection"
  | "cables"
  | "conduit"
  | "lighting"
  | "solar"
  | "generators"
  | "meters"
  | "fans"
  | "pumps"
  | "security"
  | "tools"
  | "safety"
  | "industrial"
  | "packs";

type Sub = { id: string; label: string; match: RegExp };

type DepartmentDef = {
  id: DepartmentId;
  label: string;
  short: string;
  blurb: string;
  /** extra words that should find this department in search */
  keywords: string;
  subs: Sub[];
};

export const departmentDefs: DepartmentDef[] = [
  {
    id: "motors",
    label: "Motors and Drives",
    short: "Motors",
    blurb: "Drives, starters, contactors and overloads",
    keywords: "motor motors drive drives starter",
    subs: [
      { id: "drives", label: "Drives and soft starters", match: /\b(vfd|soft starter|servo drive)/i },
      { id: "starters", label: "Starters and MCC", match: /\b(star-delta|dol starter|motor control centre|mcc)\b/i },
      { id: "contactors", label: "Contactors and overloads", match: /\b(contactor|thermal overload|mpcb|motor protection)/i },
    ],
  },
  {
    id: "switches",
    label: "Switches and Sockets",
    short: "Switches",
    blurb: "Plate switches, sockets, cooker units and industrial plugs",
    keywords: "switch switches socket sockets outlet plug",
    subs: [
      { id: "light-switches", label: "Light switches", match: /\b(\d-gang .*(1-way|2-way|intermediate) switch|light switch|pull cord|ceiling switch|grid switch|key card|toggle|rocker|surface metal clad)/i },
      { id: "sockets", label: "Sockets and USB", match: /\b(13a|socket|floor socket|shaver)/i },
      { id: "cooker", label: "Cooker and DP switches", match: /\bcooker\b/i },
      { id: "dimmers", label: "Dimmers and fan regulators", match: /\b(dimmer|fan regulator)/i },
      { id: "industrial-plugs", label: "Industrial plugs and sockets", match: /\bindustrial (plug|socket)|trailing socket/i },
      { id: "bells", label: "Bells and data outlets", match: /\b(bell|data socket|tv \/ satellite|rj45)/i },
      { id: "weatherproof", label: "Weatherproof and hazardous", match: /\b(weatherproof|explosion proof switch)/i },
    ],
  },
  {
    id: "protection",
    label: "Circuit Protection",
    short: "Breakers",
    blurb: "MCBs, RCCBs, MCCBs, surge protection and boards",
    keywords: "breaker breakers protection trip",
    subs: [
      { id: "mcb", label: "MCBs", match: /\bmcb\b/i },
      { id: "mccb", label: "MCCBs", match: /\bmccb\b/i },
      { id: "rccb", label: "RCCBs and RCBOs", match: /\b(rccb|rcbo|rcd\b)/i },
      { id: "surge", label: "Surge and arc protection", match: /\b(spd|afdd|surge prot|varistor|mov\b|tvs diode)/i },
      { id: "fuses", label: "Fuses and isolators", match: /\b(fuse|isolator|switch disconnector)/i },
      { id: "boards", label: "Boards and enclosures", match: /\b(distribution board|consumer unit|enclosure|busbar|neutral bar)/i },
      { id: "mv", label: "Transformers and switchgear", match: /\b(ring main|switchgear|cast resin|distribution transformer|transformer oil)/i },
    ],
  },
  {
    id: "cables",
    label: "Cables and Wiring",
    short: "Cables",
    blurb: "House wiring, flexible, armoured, data and solar cable",
    keywords: "cable cables wire wiring",
    subs: [
      { id: "single-core", label: "Single-core cable", match: /\bsingle core\b/i },
      { id: "twin-earth", label: "Twin and earth", match: /\btwin (&|&amp;|and) earth\b/i },
      { id: "flexible", label: "Flexible cable", match: /\b(flexible cable|rubber flexible|ho7rn|welding cable)/i },
      { id: "armoured", label: "Armoured and power cable", match: /\b(armoured|swa|fire resistant|micc|aerial bundled|concentric|pump cable|trace heating)/i },
      { id: "data", label: "Data, coax and control", match: /\b(cat5e|cat6|coaxial|speaker cable|control cable|instrumentation cable)/i },
      { id: "solar-cable", label: "Solar and EV cable", match: /\b(pv cable|ev charging cable)/i },
      { id: "accessories", label: "Glands, lugs and joints", match: /\b(gland|lug\b|lugs|joint kit|termination|shear-bolt|cable cleat|cable tray|unistrut|channel nut|cable transit|cable tie|tie mounts)/i },
      { id: "underground", label: "Underground and duct", match: /\b(warning tape|protection tile|sub-duct|draw pit|manhole)/i },
    ],
  },
  {
    id: "conduit",
    label: "Conduit, Trunking and Accessories",
    short: "Conduit",
    blurb: "Conduit, boxes, holders, tape, fixings and consumables",
    keywords: "conduit trunking box accessories fixings",
    subs: [
      { id: "conduit", label: "Conduit and trunking", match: /\b(pvc conduit|conduit saddle|trunking|wiring duct|cable duct|spiral wrap)/i },
      { id: "boxes", label: "Boxes and roses", match: /\b(patress|dry lining|junction box|ceiling rose|lamp holder|weatherproof hood)/i },
      { id: "consumables", label: "Tape, heat-shrink and markers", match: /\b(tape|heat shrink|marker|ferrule|crimp terminal|identification)/i },
      { id: "fixings", label: "Fixings and supports", match: /\b(rawlplug|wall plug|screw assortment|machine screw|threaded rod|beam clamp|pipe clamp|anchor|expansion bolt|cable clip|spring nut|standoff|rubber feet|velcro|tray clamp)/i },
      { id: "fire", label: "Fire stopping", match: /\b(fire stopping|intumescent)/i },
      { id: "workshop", label: "Workshop consumables", match: /\b(lubricant|sealant|contact cleaner|corrosion inhibitor|varnish|solvent|desoldering|solder|flux|heat sink compound|isopropyl|air duster)/i },
    ],
  },
  {
    id: "lighting",
    label: "Lighting",
    short: "Lighting",
    blurb: "LED panels, battens, floodlights, street and emergency lights",
    keywords: "light lights lighting led lamp bulb",
    subs: [
      { id: "indoor", label: "Panels, downlights and battens", match: /\b(led panel|downlight|batten|tri-proof|track spotlight|clean room|medical examination)/i },
      { id: "high-bay", label: "High-bay and low-bay", match: /\b(high bay|low bay)\b/i },
      { id: "outdoor", label: "Floodlights and bulkheads", match: /\b(floodlight|bulkhead|wellglass|explosion proof lighting)/i },
      { id: "street", label: "Street lighting", match: /\b(street light|street column|lantern|outreach)/i },
      { id: "strips", label: "LED strips and drivers", match: /\b(led strip|led driver)/i },
      { id: "emergency", label: "Emergency and exit", match: /\b(emergency|exit sign|exit legend|photoluminescent|way guidance)/i },
      { id: "controls", label: "Lighting controls and sensors", match: /\b(photocell|occupancy|daylight sensor|presence detector|corridor function|time switch|lighting control|contactor for lighting|dali)/i },
    ],
  },
  {
    id: "solar",
    label: "Solar and Backup Power",
    short: "Solar",
    blurb: "Panels, inverters, batteries, charge controllers and EV charging",
    keywords: "solar backup power inverter battery batteries panel",
    subs: [
      { id: "panels", label: "Solar panels", match: /\b(solar panel|monocrystalline)/i },
      { id: "inverters", label: "Inverters and chargers", match: /\b(inverter|multiplus|quattro|easysolar|multi rs|charger|orion)/i },
      { id: "batteries", label: "Batteries", match: /\b(battery|lithium|agm|superpack)/i },
      { id: "controllers", label: "Charge controllers", match: /\b(mppt|charge controller)/i },
      { id: "monitoring", label: "Monitoring and accessories", match: /\b(cerbo|gx touch|globallink|lynx|bmv|smartshunt|ve\.direct|cyrix|batteryprotect)/i },
      { id: "changeover", label: "Changeover and ATS", match: /\b(changeover|ats\b|transfer switch)/i },
      { id: "ev", label: "EV charging", match: /\bev\b/i },
    ],
  },
  {
    id: "generators",
    label: "Generators, Stabilisers and UPS",
    short: "Generators",
    blurb: "Generators, stabilisers, AVRs and UPS",
    keywords: "generator stabiliser ups avr",
    subs: [{ id: "ups", label: "UPS", match: /\bups\b/i }],
  },
  {
    id: "meters",
    label: "Meters and Earthing",
    short: "Meters",
    blurb: "Energy meters, CTs, earth rods and lightning protection",
    keywords: "meter meters earthing earth lightning",
    subs: [
      { id: "energy", label: "Energy meters and monitoring", match: /\b(energy meter|energy monitoring|ct clamp|rogowski|data logger)/i },
      { id: "transformers", label: "Instrument transformers", match: /\b(current transformer|voltage transformer)/i },
      { id: "earthing", label: "Earthing", match: /\b(earth rod|earth pit|earth clamp|chemical electrode|copper tape|equipotential|earth terminal)/i },
      { id: "lightning", label: "Lightning protection", match: /\b(lightning|down conductor|surge counter)/i },
    ],
  },
  {
    id: "fans",
    label: "Fans, Cooling and Ventilation",
    short: "Fans",
    blurb: "Ceiling, standing and extractor fans",
    keywords: "fan fans cooling ventilation",
    subs: [{ id: "panel-cooling", label: "Panel cooling", match: /\b(filter fan|anti-condensation|thermostat for enclosure)/i }],
  },
  {
    id: "pumps",
    label: "Pumps and Water Controls",
    short: "Pumps",
    blurb: "Pumps, float switches and pressure controls",
    keywords: "pump pumps water float",
    subs: [],
  },
  {
    id: "security",
    label: "Security and Access",
    short: "Security",
    blurb: "CCTV, electric fence, intercoms and alarms",
    keywords: "security cctv camera alarm",
    subs: [],
  },
  {
    id: "tools",
    label: "Tools and Test Equipment",
    short: "Tools",
    blurb: "Multimeters, clamp meters, testers and VDE hand tools",
    keywords: "tool tools tester testers meter",
    subs: [
      { id: "testers", label: "Testers and meters", match: /\b(multimeter|clamp meter|insulation tester|earth tester|loop|rcd tester|installation tester|thermal camera|power quality|power analyser|cable locator|fault locator|phase rotation|non-contact voltage|laser distance)/i },
      { id: "hand-tools", label: "Hand tools", match: /\b(plier|screwdriver|spanner|wire stripper|cable cutter|torque|knockout)/i },
      { id: "install-tools", label: "Installation tools", match: /\b(crimper|fish tape|conduit bender|threader|heat gun|soldering station|label printer|cable sock|pulling grip|cable roller|duct rods)/i },
    ],
  },
  {
    id: "safety",
    label: "Safety and PPE",
    short: "Safety",
    blurb: "Insulated gloves, PPE, signs, lock-out and fire safety",
    keywords: "safety ppe gloves helmet",
    subs: [
      { id: "ppe", label: "PPE", match: /\b(insulated gloves|arc flash|helmet|safety glasses|goggles|hi-vis|knee pads|safety boots)/i },
      { id: "fire", label: "Fire and first aid", match: /\b(fire extinguisher|fire blanket|first aid)/i },
      { id: "signs", label: "Signs and lock-out", match: /\b(warning signs|lockout)/i },
      { id: "hv", label: "HV safety", match: /\b(voltage detector stick|temporary earthing)/i },
    ],
  },
  {
    id: "industrial",
    label: "Industrial Control",
    short: "Control",
    blurb: "Relays, sensors, PLCs, panel parts and electronics",
    keywords: "control industrial relay plc sensor automation",
    subs: [
      { id: "relays", label: "Relays and timers", match: /\b(relay|timer|ssr|pid temperature|protection relay)/i },
      { id: "sensors", label: "Sensors and limit switches", match: /\b(sensor|limit switch|float switch|pressure switch|level sensor|microswitch)/i },
      { id: "pilot", label: "Push buttons and pilot lights", match: /\b(push button|emergency stop|indicator light|selector switch|cam switch)/i },
      { id: "plc", label: "PLC, HMI and networking", match: /\b(plc|hmi|panel pc|protocol converter|ethernet switch|scada|iot gateway|smart relay)/i },
      { id: "panel", label: "Terminals and panel parts", match: /\b(terminal block|din rail|power supply|enclosure plastic)/i },
      { id: "power-quality", label: "Power factor and harmonics", match: /\b(power factor|apfc|harmonic)/i },
      { id: "electronics", label: "Electronics and maker parts", match: /\b(arduino|esp32|breadboard|dupont|pin header|module|stripboard|perfboard|resistor|capacitor electrolytic|thermistor|potentiometer|rotary encoder|buzzer|piezo|oled|lcd|stepper|dc motor|servo motor|optocoupler|usb to ttl|logic level|coin cell|battery holder|anti-static|esd bags|led 3\/5)/i },
    ],
  },
  {
    id: "packs",
    label: "Contractor and Bulk Packs",
    short: "Bulk packs",
    blurb: "Ready wiring packs and bulk quantities",
    keywords: "bulk pack contractor bundle",
    subs: [],
  },
];

/**
 * Order the rules are tried in. Specific departments go first so that, for
 * example, "Submersible Pump Cable" is a cable and "Indicator Light LED" is a
 * control part rather than lighting.
 */
const RULE_ORDER: DepartmentId[] = [
  "safety",
  "cables",
  "meters",
  "tools",
  "protection",
  "motors",
  "solar",
  "fans",
  "generators",
  "industrial",
  "lighting",
  "switches",
  "conduit",
];

const FALLBACK: Record<CategoryId, DepartmentId> = {
  breakers: "protection",
  cables: "cables",
  switches: "switches",
  conduits: "conduit",
  lighting: "lighting",
  solar: "solar",
  tools: "tools",
  accessories: "conduit",
};

export type Placement = { dept: DepartmentId; sub: string | null };

function place(p: Product): Placement {
  const name = cleanText(p.name);
  // Two older hand-made items are better placed by their category.
  if (p.category === "solar" && /\b(solar panel|inverter|battery|controller)\b/i.test(name)) {
    const def = departmentDefs.find((d) => d.id === "solar")!;
    const sub = def.subs.find((s) => s.match.test(name));
    return { dept: "solar", sub: sub?.id ?? null };
  }
  for (const id of RULE_ORDER) {
    const def = departmentDefs.find((d) => d.id === id)!;
    const sub = def.subs.find((s) => s.match.test(name));
    if (sub) return { dept: id, sub: sub.id };
  }
  return { dept: FALLBACK[p.category], sub: null };
}

const placements = new Map<string, Placement>(products.map((p) => [p.slug, place(p)]));

export function placementOf(p: Product): Placement {
  return placements.get(p.slug) ?? place(p);
}

export type DepartmentInfo = {
  id: DepartmentId;
  label: string;
  short: string;
  blurb: string;
  count: number;
  subs: { id: string; label: string; count: number }[];
};

/** Departments that have items, in blueprint order, with item counts. */
export const departments: DepartmentInfo[] = departmentDefs
  .map((d) => {
    const inDept = products.filter((p) => placementOf(p).dept === d.id);
    const subs = d.subs
      .map((s) => ({
        id: s.id,
        label: s.label,
        count: inDept.filter((p) => placementOf(p).sub === s.id).length,
      }))
      .filter((s) => s.count > 0);
    const other = inDept.filter((p) => placementOf(p).sub === null).length;
    if (other > 0 && subs.length > 0) subs.push({ id: "other", label: "Other", count: other });
    return { id: d.id, label: d.label, short: d.short, blurb: d.blurb, count: inDept.length, subs };
  })
  .filter((d) => d.count > 0);

export function getDepartment(id?: string | null): DepartmentInfo | undefined {
  const known = departments.find((d) => d.id === id);
  if (known) return known;
  const def = departmentDefs.find((d) => d.id === id);
  if (!def) return undefined;
  return {
    id: def.id,
    label: def.label,
    short: def.short,
    blurb: def.blurb,
    count: 0,
    subs: def.subs.map((s) => ({ id: s.id, label: s.label, count: 0 })),
  };
}

export function departmentLabel(id: DepartmentId): string {
  return departmentDefs.find((d) => d.id === id)?.label ?? id;
}

/* -------------------------------------------------------------------------- */
/* Brands                                                                      */
/* -------------------------------------------------------------------------- */

const brandsBySlug = new Map(products.map((p) => [p.slug, brandList(p)]));

function brandsOf(p: Product): string[] {
  return brandsBySlug.get(p.slug) ?? brandList(p);
}

export const shopBrands: { name: string; count: number }[] = (() => {
  const counts = new Map<string, number>();
  for (const p of products) for (const b of brandsBySlug.get(p.slug) ?? []) counts.set(b, (counts.get(b) ?? 0) + 1);
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
})();

/* -------------------------------------------------------------------------- */
/* Search                                                                      */
/* Matches every word of the query, allows small typos, and understands sizes  */
/* written with or without a space ("20 A", "20A", "2.5mm2", "2.5 mm²").       */
/* -------------------------------------------------------------------------- */

const UNIT = "(?:mm2|mm|a|ma|ka|kw|kva|kvar|va|w|v|kv|ah|m|way|gang|core|pole|p|in|inch)";
const STOP = new Set(["the", "and", "for", "with", "of", "to", "in", "on", "a", "an", "by", "my", "me", "i"]);

const SYNONYMS: Record<string, string[]> = {
  breaker: ["breaker", "mcb", "mccb", "rccb", "rcbo"],
  breakers: ["breaker", "mcb", "mccb", "rccb", "rcbo"],
  wire: ["wire", "cable"],
  wires: ["wire", "cable"],
  outlet: ["outlet", "socket"],
  plug: ["plug", "socket"],
  bulb: ["bulb", "led", "lamp"],
  bulbs: ["bulb", "led", "lamp"],
  light: ["light", "led", "lamp", "lighting"],
  lights: ["light", "led", "lamp", "lighting"],
  battery: ["battery", "batteries", "lithium", "agm"],
  batteries: ["battery", "batteries", "lithium", "agm"],
  panel: ["panel", "panels"],
  panels: ["panel", "panels"],
  tester: ["tester", "meter", "detector"],
  earthing: ["earthing", "earth"],
  db: ["db", "distribution", "board"],
  changeover: ["changeover", "ats", "transfer"],
};

export function normalize(text: string): string {
  return cleanText(text)
    .toLowerCase()
    .replace(/²/g, "2")
    .replace(/(\d)\s*×\s*(\d)/g, "$1x$2")
    .replace(/[–—]/g, "-")
    .replace(new RegExp(`(\\d(?:\\.\\d+)?)\\s+${UNIT}\\b`, "g"), (m) => m.replace(/\s+/g, ""))
    .replace(/(\d)mm2\b/g, "$1mm")
    .replace(/[^a-z0-9.+\-/ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(text: string): string[] {
  return normalize(text)
    .split(/[\s/]+/)
    .map((t) => t.replace(/^[.\-+]+|[.\-+]+$/g, ""))
    .filter((t) => t && !STOP.has(t));
}

type Indexed = { p: Product; index: number; fields: { tokens: string[]; weight: number }[] };

const indexed: Indexed[] = products.map((p, index) => {
  const place = placementOf(p);
  const def = departmentDefs.find((d) => d.id === place.dept)!;
  const sub = def.subs.find((s) => s.id === place.sub);
  return {
    p,
    index,
    fields: [
      { tokens: tokens(p.name), weight: 4 },
      { tokens: tokens(`${(brandsBySlug.get(p.slug) ?? []).join(" ")} ${p.sku}`), weight: 3 },
      { tokens: tokens(`${p.keySpec} ${def.label} ${def.keywords} ${sub?.label ?? ""}`), weight: 2 },
      { tokens: tokens(`${p.description} ${p.specs.map((s) => s.value).join(" ")}`), weight: 1 },
    ],
  };
});

function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** How well one query word matches one product word: 1 exact, 0.8 prefix, 0.6 typo, 0 none. */
function wordMatch(q: string, t: string, loose = false): number {
  if (q === t) return 1;
  const numeric = /^\d/.test(q);
  if (numeric) {
    // "20a" must not match "200a"; allow "2.5mm" to match "2.5mm" only, and a bare number to
    // match the same number with a unit ("20" finds "20a").
    if (/^\d+(\.\d+)?$/.test(q) && t.startsWith(q) && !/\d/.test(t[q.length] ?? "") && t[q.length] !== ".") return 0.8;
    return 0;
  }
  if (q.length >= 2 && t.startsWith(q)) return 0.8;
  if (q.length >= 4 && !/\d/.test(t)) {
    const max = q.length >= 8 || (loose && q.length >= 5) ? 2 : 1;
    if (editDistance(q, t, max) <= max) return 0.6;
  }
  return 0;
}

function synonymsFor(q: string, loose: boolean): string[] {
  if (SYNONYMS[q]) return SYNONYMS[q];
  if (q.length >= 5 && !/\d/.test(q)) {
    const max = loose ? 2 : 1;
    const key = Object.keys(SYNONYMS).find((k) => editDistance(q, k, max) <= max);
    if (key) return [q, ...SYNONYMS[key]];
  }
  return [q];
}

function scoreWord(q: string, item: Indexed, loose: boolean): number {
  const options = synonymsFor(q, loose);
  let best = 0;
  for (const option of options) {
    for (const field of item.fields) {
      for (const t of field.tokens) {
        const m = wordMatch(option, t, loose);
        if (m > 0) best = Math.max(best, m * field.weight * (option === q ? 1 : 0.9));
      }
    }
  }
  return best;
}

export type SearchHit = { p: Product; score: number };

/** True when every word of the query appears in the product's text (used for admin-added goods). */
export function matchesText(p: Product, query: string): boolean {
  const words = [...new Set(tokens(query))].slice(0, 8);
  if (words.length === 0) return true;
  const hayTokens = tokens(`${p.name} ${p.brand} ${p.sku} ${p.keySpec} ${p.description} ${p.category}`);
  return words.every((w) =>
    hayTokens.some((t) => {
      if (t === w || (w.length >= 2 && t.startsWith(w))) return true;
      if (w.length >= 4 && !/\d/.test(t)) {
        const max = w.length >= 8 ? 2 : 1;
        return editDistance(w, t, max) <= max;
      }
      return false;
    }),
  );
}

/** Rough relevance score for admin-added goods, similar in scale to the static search index. */
function customScore(p: Product, query: string): number {
  const words = [...new Set(tokens(query))].slice(0, 8);
  const name = tokens(p.name);
  const brand = tokens(p.brand);
  const rest = tokens(`${p.sku} ${p.keySpec} ${p.description} ${p.category}`);
  let total = 0;
  for (const w of words) {
    const m = (list: string[]) =>
      list.some((t) => t === w) ? 1 : list.some((t) => w.length >= 2 && t.startsWith(w)) ? 0.8 : 0;
    total += Math.max(m(name) * 4, m(brand) * 3, m(rest) * 1.5, 0.5);
  }
  return total;
}

/** Products matching a query, best first. `partial` means no item had every word. */
const searchCache = new Map<string, { hits: SearchHit[]; partial: boolean; words: string[] }>();

export function search(query: string): { hits: SearchHit[]; partial: boolean; words: string[] } {
  const key = normalize(query);
  const cached = searchCache.get(key);
  if (cached) return cached;
  let result = runSearch(query, false);
  // Nothing at all? Try again allowing bigger spelling mistakes.
  if (result.hits.length === 0) result = runSearch(query, true);
  if (searchCache.size > 500) searchCache.clear();
  searchCache.set(key, result);
  return result;
}

function runSearch(query: string, loose: boolean): { hits: SearchHit[]; partial: boolean; words: string[] } {
  const words = [...new Set(tokens(query))].slice(0, 8);
  if (words.length === 0) return { hits: [], partial: false, words };
  const scored = indexed.map((item) => {
    const per = words.map((w) => scoreWord(w, item, loose));
    return { item, matched: per.filter((s) => s > 0).length, score: per.reduce((a, b) => a + b, 0) };
  });
  let pool = scored.filter((s) => s.matched === words.length);
  let partial = false;
  if (pool.length === 0 && words.length > 1) {
    const most = Math.max(...scored.map((s) => s.matched));
    if (most > 0) {
      pool = scored.filter((s) => s.matched === most);
      partial = true;
    }
  }
  pool.sort((a, b) => b.score - a.score || a.item.index - b.item.index);
  return { hits: pool.map((s) => ({ p: s.item.p, score: s.score })), partial, words };
}

/* -------------------------------------------------------------------------- */
/* Listing                                                                     */
/* -------------------------------------------------------------------------- */

export const SORTS = [
  { id: "best", label: "Best match" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "name", label: "Name: A to Z" },
] as const;
export type SortId = (typeof SORTS)[number]["id"];

export const PAGE_SIZE = 24;

export type ListingQuery = {
  q?: string;
  dept?: string;
  sub?: string;
  brand?: string;
  /** legacy filters from older links: catalogue category and collection */
  category?: string;
  collection?: string;
  stock?: string; // "in" = in stock or low stock only
  priced?: string; // "1" = only items with an online price
  min?: string;
  max?: string;
  sort?: string;
  page?: string;
};

export type CleanQuery = {
  q: string;
  dept: DepartmentId | "";
  sub: string;
  brand: string;
  category: CategoryId | "";
  collection: CollectionId | "";
  stock: "in" | "";
  priced: boolean;
  min: number | null;
  max: number | null;
  sort: SortId;
  page: number;
};

function num(value?: string): number | null {
  if (!value) return null;
  const n = Number(value.replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n >= 0 && n < 10_000_000 ? Math.round(n) : null;
}

/** Accepts a brand as shown in filters, or an older full name such as "Schneider Electric". */
function matchBrand(raw?: string): string {
  if (!raw) return "";
  const exact = shopBrands.find((b) => b.name === raw);
  if (exact) return exact.name;
  const lower = raw.toLowerCase();
  const partial = shopBrands.find((b) => lower.startsWith(b.name.toLowerCase()));
  if (partial) return partial.name;
  return raw.trim().slice(0, 80);
}

export function cleanQuery(raw: ListingQuery): CleanQuery {
  const dept = getDepartment(raw.dept)?.id ?? "";
  const deptInfo = getDepartment(dept);
  const sub = deptInfo?.subs.some((s) => s.id === raw.sub) ? raw.sub ?? "" : "";
  const sort = SORTS.some((s) => s.id === raw.sort) ? (raw.sort as SortId) : "best";
  const page = Math.max(1, Math.min(1000, Math.floor(Number(raw.page) || 1)));
  return {
    q: (raw.q ?? "").slice(0, 80).trim(),
    dept,
    sub,
    brand: matchBrand(raw.brand),
    category: categories.some((c) => c.id === raw.category) ? (raw.category as CategoryId) : "",
    collection: collections.some((c) => c.id === raw.collection) ? (raw.collection as CollectionId) : "",
    stock: raw.stock === "in" ? "in" : "",
    priced: raw.priced === "1",
    min: num(raw.min),
    max: num(raw.max),
    sort,
    page,
  };
}

export function hasFilters(c: CleanQuery): boolean {
  return Boolean(
    c.q || c.dept || c.brand || c.category || c.collection || c.stock || c.priced || c.min !== null || c.max !== null,
  );
}

type Filter = (p: Product) => boolean;

function filtersFor(c: CleanQuery, skip?: "dept" | "brand"): Filter[] {
  const f: Filter[] = [];
  if (c.dept && skip !== "dept") {
    f.push((p) => placementOf(p).dept === c.dept);
    if (c.sub) f.push((p) => (placementOf(p).sub ?? "other") === c.sub);
  }
  if (c.brand && skip !== "brand") f.push((p) => brandsOf(p).includes(c.brand));
  if (c.category) f.push((p) => p.category === c.category);
  if (c.collection) f.push((p) => p.collections.includes(c.collection as CollectionId));
  if (c.stock) f.push((p) => p.stock === "in" || p.stock === "low");
  if (c.priced || c.min !== null || c.max !== null) f.push((p) => isPriced(p));
  if (c.min !== null) f.push((p) => (p.price ?? 0) >= c.min!);
  if (c.max !== null) f.push((p) => (p.price ?? 0) <= c.max!);
  return f;
}

export type Listing = {
  query: CleanQuery;
  items: Product[];
  total: number;
  pages: number;
  partial: boolean;
  deptCounts: { id: DepartmentId; label: string; count: number }[];
  subCounts: { id: string; label: string; count: number }[];
  brandCounts: { name: string; count: number }[];
};

/**
 * Lists products for the shop. `live` holds the published products with live
 * price and stock (see inventory.ts); items missing from it are hidden.
 */
export function list(raw: ListingQuery, live?: Map<string, Product>): Listing {
  const c = cleanQuery(raw);
  const found = c.q ? search(c.q) : null;
  const staticBase: { p: Product; score: number }[] = found
    ? found.hits
    : products.map((p) => ({ p, score: 0 }));
  // Admin-added goods (custom products) are merged in from the live catalogue.
  const customBase: { p: Product; score: number }[] = live
    ? [...live.values()]
        .filter((p) => !brandsBySlug.has(p.slug))
        .filter((p) => (c.q ? matchesText(p, c.q) : true))
        .map((p) => ({ p, score: c.q ? customScore(p, c.q) : 0 }))
    : [];
  // Newest admin-added goods come first so they are easy to find; with a
  // search query the results are sorted by score below anyway.
  const rawBase = [...customBase, ...staticBase];
  const base = live
    ? rawBase.flatMap((h) => {
        const lp = live.get(h.p.slug);
        return lp ? [{ p: lp, score: h.score }] : [];
      })
    : rawBase;
  const partial = found?.partial ?? false;

  const apply = (fs: Filter[]) => base.filter((h) => fs.every((f) => f(h.p)));
  const matched = apply(filtersFor(c));

  const sorted = [...matched];
  if (c.q && c.sort === "best") {
    // Keep the most relevant results on the first page, including admin-added goods.
    sorted.sort((a, b) => b.score - a.score);
  } else if (c.sort === "price-asc" || c.sort === "price-desc") {
    const dir = c.sort === "price-asc" ? 1 : -1;
    sorted.sort((a, b) => {
      const pa = isPriced(a.p) ? a.p.price : null;
      const pb = isPriced(b.p) ? b.p.price : null;
      if (pa === null && pb === null) return 0;
      if (pa === null) return 1; // items on request go last either way
      if (pb === null) return -1;
      return (pa - pb) * dir;
    });
  } else if (c.sort === "name") {
    sorted.sort((a, b) => cleanText(a.p.name).localeCompare(cleanText(b.p.name)));
  }

  const total = sorted.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(c.page, pages);
  const items = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((h) => h.p);

  const forDept = apply(filtersFor(c, "dept"));
  const deptCounts = departmentDefs
    .map((d) => ({ id: d.id, label: d.label, count: forDept.filter((h) => placementOf(h.p).dept === d.id).length }))
    .filter((d) => d.count > 0 || d.id === c.dept);

  const inDept = c.dept ? forDept.filter((h) => placementOf(h.p).dept === c.dept) : [];
  const deptDef = departmentDefs.find((d) => d.id === c.dept);
  const subCounts = (deptDef?.subs ?? [])
    .map((s) => ({ id: s.id, label: s.label, count: inDept.filter((h) => (placementOf(h.p).sub ?? "other") === s.id).length }))
    .filter((s) => s.count > 0 || s.id === c.sub);

  const forBrand = apply(filtersFor(c, "brand"));
  const brandMap = new Map<string, number>();
  for (const h of forBrand) for (const b of brandsOf(h.p)) brandMap.set(b, (brandMap.get(b) ?? 0) + 1);
  const brandCounts = [...brandMap.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  if (c.brand && !brandCounts.some((b) => b.name === c.brand)) brandCounts.unshift({ name: c.brand, count: 0 });

  return { query: { ...c, page }, items, total, pages, partial, deptCounts, subCounts, brandCounts };
}

/** Builds a /shop address from a query, changing some values. Page resets unless given. */
export function shopHref(c: CleanQuery, change: Partial<Record<keyof CleanQuery, string | number | boolean | null>> = {}): string {
  const merged: Record<string, unknown> = { ...c, page: 1, ...change };
  if ("dept" in change && !("sub" in change)) merged.sub = "";
  const params = new URLSearchParams();
  const order: (keyof CleanQuery)[] = ["q", "dept", "sub", "brand", "category", "collection", "stock", "priced", "min", "max", "sort", "page"];
  for (const key of order) {
    const v = merged[key];
    if (v === "" || v === null || v === undefined || v === false) continue;
    if (key === "sort" && v === "best") continue;
    if (key === "page" && v === 1) continue;
    params.set(key, v === true ? "1" : String(v));
  }
  const s = params.toString();
  return s ? `/shop?${s}` : "/shop";
}

/* -------------------------------------------------------------------------- */
/* Suggestions for the search box                                              */
/* -------------------------------------------------------------------------- */

export type Suggestion =
  | { kind: "product"; label: string; href: string; detail: string }
  | { kind: "department"; label: string; href: string; detail: string }
  | { kind: "brand"; label: string; href: string; detail: string };

export function suggest(query: string, extras: Product[] = []): Suggestion[] {
  const q = normalize(query);
  if (q.length < 2) return [];
  const out: Suggestion[] = [];
  for (const d of departments) {
    const def = departmentDefs.find((x) => x.id === d.id)!;
    if (normalize(`${d.label} ${def.keywords}`).split(" ").some((w) => w.startsWith(q))) {
      out.push({ kind: "department", label: d.label, href: `/shop?dept=${d.id}`, detail: `${d.count} items` });
    }
    if (out.length >= 2) break;
  }
  for (const b of shopBrands) {
    if (normalize(b.name).startsWith(q)) {
      out.push({ kind: "brand", label: b.name, href: `/shop?brand=${encodeURIComponent(b.name)}`, detail: `${b.count} items` });
      if (out.filter((s) => s.kind === "brand").length >= 2) break;
    }
  }
  const seen = new Set<string>();
  const hits: Product[] = [];
  for (const p of extras) {
    if (matchesText(p, query) && !seen.has(p.slug)) {
      seen.add(p.slug);
      hits.push(p);
    }
  }
  for (const hit of search(query).hits) {
    if (!seen.has(hit.p.slug)) {
      seen.add(hit.p.slug);
      hits.push(hit.p);
    }
  }
  for (const p of hits.slice(0, 6)) {
    out.push({
      kind: "product",
      label: cleanText(p.name),
      href: `/shop/${p.slug}`,
      detail: isPriced(p) ? `GHS ${p.price.toLocaleString("en-GH")}` : "Price on request",
    });
  }
  return out.slice(0, 9);
}
