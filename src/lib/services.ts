/*
 * Services catalogue (Services Redesign Blueprint).
 *
 * Ten core services and five optional extras, each with the full page
 * content from the blueprint: what we do, who it is for, what the customer
 * gets at handover, the five-step process, the safety note, the photo shot
 * list and FAQs. The short card data (title, blurb, icon) lives in
 * `serviceGroups` in ./site so forms and the assistant see the same list.
 *
 * Prices: the blueprint leaves every price blank for the owner to fill in.
 * Set `price` (GHS, a whole number) on a fixed-price job to show it; while it
 * is null the site says the price is confirmed in the quote. Never invent one.
 *
 * This file has no server-only imports so client components can use it.
 */
import { serviceGroups, type ServiceGroup } from "./site";

export type ServiceDetail = {
  id: string;
  number: string;
  tagline: string;
  intro: string;
  whatWeDo: string[];
  whoFor: string;
  handover: string[];
  process: string[];
  safety: string;
  /** Live-work gallery shots to capture (with customer permission). */
  shots: string[];
  faqs: { q: string; a: string }[];
  /**
   * Listed only where EELS has qualified staff or partners (blueprint launch
   * checklist). The page says the team confirms before quoting.
   */
  confirmFirst?: boolean;
  /** Shop department to link for the materials (shop `?dept=` id). */
  shopDept?: string;
  shopLabel?: string;
  /** Matching review category, so verified ratings show on the page. */
  reviewService?: "home" | "solar" | "commercial" | "emergency" | "testing";
  carePlan?: string;
};

export type FixedJob = {
  id: string;
  service: string;
  title: string;
  includes: string;
  time: string;
  /** GHS. Null until the owner sets a real price. */
  price: number | null;
  popular?: boolean;
};

/** Standard jobs that book in one tap (blueprint step 6). */
export const fixedJobs: FixedJob[] = [
  { id: "sockets", service: "home-electrical", title: "Replace sockets or switches (up to 5)", includes: "Supply, fit, test", time: "1-2 hrs", price: null, popular: true },
  { id: "ceiling-fan", service: "home-electrical", title: "Fit a ceiling fan", includes: "Fit, wire, regulator, test", time: "1-2 hrs", price: null, popular: true },
  { id: "db-upgrade", service: "home-electrical", title: "DB board upgrade (up to 12-way)", includes: "New board, breakers, labels, test", time: "4-6 hrs", price: null, popular: true },
  { id: "fault-finding", service: "home-electrical", title: "Fault finding visit", includes: "Find the fault, make safe, quote the fix", time: "1-2 hrs", price: null },
  { id: "security-light", service: "home-electrical", title: "Security or garden light", includes: "Fit and wire one fitting", time: "1-2 hrs", price: null, popular: true },
  { id: "shop-led", service: "commercial-industrial", title: "Shop LED lighting upgrade", includes: "Survey, supply, fit, test", time: "Quote", price: null },
  { id: "changeover", service: "solar-backup", title: "Generator changeover install", includes: "Switch, wiring, test", time: "4-6 hrs", price: null },
  { id: "solar-survey", service: "solar-backup", title: "Solar and inverter site survey", includes: "Visit, needs list, sizing, quote", time: "1-2 hrs", price: null, popular: true },
  { id: "battery-check", service: "solar-backup", title: "Battery health check", includes: "Voltage, capacity, report", time: "1-2 hrs", price: null },
  { id: "condition-report", service: "testing-safety", title: "Home electrical condition report", includes: "Tests, photos, report", time: "2-4 hrs", price: null, popular: true },
  { id: "landlord-check", service: "testing-safety", title: "Landlord pre-tenant check", includes: "Tests, report, fixes quote", time: "2-3 hrs", price: null },
  { id: "emergency-callout", service: "emergency", title: "Emergency call-out (first hour)", includes: "Make safe, diagnose", time: "1 hr", price: null },
  { id: "boq", service: "projects-contracts", title: "BOQ and fixed quote", includes: "Plans review, BOQ", time: "Quote", price: null },
  { id: "auto-pump", service: "automation-instrumentation", title: "Tank auto-pump controller", includes: "Panel, sensors, test", time: "4-6 hrs", price: null },
  { id: "smart-starter", service: "automation-instrumentation", title: "Smart-home starter", includes: "Hub, switches, set-up", time: "3-5 hrs", price: null },
  { id: "split-ac", service: "home-appliances", title: "AC installation (split)", includes: "Fit, circuit, test run", time: "3-5 hrs", price: null },
  { id: "water-heater", service: "home-appliances", title: "Water heater installation", includes: "Fit, circuit, safety test", time: "2-3 hrs", price: null },
  { id: "house-plan", service: "plan-drawing", title: "House electrical plan set", includes: "Layouts, schedule, BOQ", time: "3-5 days", price: null },
  { id: "sld", service: "plan-drawing", title: "Single-line diagram and load schedule", includes: "Drawing and calculations", time: "2-4 days", price: null },
  { id: "site-audit", service: "mining", title: "Site electrical audit visit", includes: "Walk-through and report", time: "Quote", price: null },
];

export function getFixedJob(id: string | null | undefined): FixedJob | undefined {
  return id ? fixedJobs.find((j) => j.id === id) : undefined;
}

export function jobsFor(serviceId: string): FixedJob[] {
  return fixedJobs.filter((j) => j.service === serviceId);
}

export function formatGhs(n: number): string {
  return `GHS ${n.toLocaleString("en-GH", { maximumFractionDigits: 0 })}`;
}

/** "From GHS 350" when any job in the service has a price, otherwise null. */
export function fromPrice(serviceId: string): string | null {
  const prices = jobsFor(serviceId)
    .map((j) => j.price)
    .filter((p): p is number => typeof p === "number" && p > 0);
  return prices.length ? `From ${formatGhs(Math.min(...prices))}` : null;
}

export function priceLabel(job: FixedJob): string {
  if (job.price && job.price > 0) return formatGhs(job.price);
  return job.time === "Quote" ? "Quote after survey" : "Price in your quote";
}

/** The five steps every job follows (hub page "How it works"). */
export const howItWorks = [
  { title: "Request", text: "Tell us what you need by form, photo, voice note or WhatsApp." },
  { title: "We review", text: "A person checks your photos and details and asks anything missing." },
  { title: "Approve price", text: "You see the quote and say yes before any work starts." },
  { title: "Work and test", text: "A named technician does the work and tests every circuit." },
  { title: "Handover pack", text: "Test results, photos and warranties, saved for you to keep." },
];

/** The EELS Promise, printed as proofs rather than slogans. */
export const promises = [
  { title: "A price you approve first", text: "You see the quote and say yes before any work starts. No hidden extras." },
  { title: "Tested before handover", text: "Every circuit is checked and the results are explained in plain words." },
  { title: "Real photos of your job", text: "Before, during and after, so you can see what was done behind the wall." },
  { title: "A named technician", text: "You know who is coming, and you can call or WhatsApp us about them." },
  { title: "A written handover pack", text: "Test results, photos, warranties and safety tips, saved for good." },
  { title: "We check back on you", text: "A follow-up after the job, and a care plan if you want us to keep watching." },
];

/** Guarantee ladder (blueprint page 19). */
export const guarantees = [
  "Workmanship warranty on every job, printed in your handover pack.",
  "If a fault is our mistake, we come back and fix it at no charge.",
  "Materials carry the manufacturer warranty shown on the shop product page.",
  "Every promise is written in the quote you approve.",
];

export type CarePlan = { id: string; name: string; bestFor: string; includes: string[] };

/** Care plans: suggested structure. The owner sets prices before launch. */
export const carePlans: CarePlan[] = [
  {
    id: "home-care",
    name: "Home Care",
    bestFor: "Families and landlords",
    includes: ["Yearly safety inspection", "Priority call-out", "Reminders before checks are due", "Saved documents for every visit"],
  },
  {
    id: "business-care",
    name: "Business Care",
    bestFor: "Shops, offices, clinics, schools",
    includes: ["Quarterly checks", "Board hot-spot scan where equipped", "Priority response", "Maintenance log"],
  },
  {
    id: "solar-care",
    name: "Solar Care",
    bestFor: "Solar and inverter owners",
    includes: ["Twice-yearly cleaning and health check", "Monitoring alerts where supported", "Battery report"],
  },
  {
    id: "industrial-care",
    name: "Industrial and Mining Care",
    bestFor: "Factories, farms, mines",
    includes: ["Monthly preventive maintenance", "Spares kit", "Shutdown planning", "Emergency line priority"],
  },
];

const BASE_FAQS = {
  price: {
    q: "Will I know the price before you start?",
    a: "Yes. Standard jobs have a set price. Anything else gets a written quote that you approve before any work starts. If something extra is found, we ask you first and nothing changes without your OK.",
  },
  warranty: {
    q: "What warranty do I get?",
    a: "Every job carries an EELS workmanship warranty, printed in your handover pack. Materials carry the manufacturer warranty. If a fault is our mistake, we come back and fix it at no charge.",
  },
  documents: {
    q: "What do I get when the job is finished?",
    a: "A handover pack with your approved quote, test results, before-and-after photos, materials and warranties. It has a QR code so anyone can check it is genuine.",
  },
};

export const serviceDetails: Record<string, ServiceDetail> = {
  "home-electrical": {
    id: "home-electrical",
    number: "01",
    tagline: "Safe, warm, well-lit homes, wired with the care you would give your own family.",
    intro:
      "From a single flickering bulb to the full wiring of a new house, EELS looks after the electrics behind every home in Greater Accra. We arrive on time, explain what we find in plain words, show you the price before we start, and leave your home clean and tested.",
    whatWeDo: [
      "Full house wiring for new builds: lighting, sockets, cooker, AC and water-heater circuits",
      "Rewiring of old or unsafe houses",
      "Fault finding: tripping breakers, dead sockets, flickering lights, burning smell, shocks",
      "Sockets, switches, dimmers, fan regulators and USB outlets: supply and fit",
      "Lighting design and fitting: LED, downlights, chandeliers, garden and security lights",
      "Distribution board (DB) and consumer-unit upgrades with every circuit labelled",
      "Circuit breaker, RCCB/RCBO and surge protection fitting",
      "Meter-point and meter-box wiring preparation",
      "Earthing and bonding checks and repairs",
      "Ceiling fan, extractor fan, water heater, cooker and AC point installation",
      "Outdoor, gate, fence and boundary lighting and wiring",
      "Generator changeover switch and inverter wiring",
      "Home safety inspection with written findings",
      "Landlord checks before tenants move in",
      "Pre-purchase or pre-sale electrical inspection",
      "Estates, flats and townhouses: multi-unit wiring",
      "Repairs after storm, flood or power-surge damage",
      "Tidy finish: neat cables, clear labels, clean site",
    ],
    whoFor: "Homeowners, landlords, tenants, estate developers, caretakers and property agents.",
    handover: [
      "Tested circuits and a labelled board",
      "Before and after photos",
      "Test results sheet",
      "Workmanship warranty note",
      "Safety tips and follow-up call",
    ],
    process: ["Request", "Review photos", "Quote approved", "Visit and work", "Test and hand over"],
    safety:
      "Premises wiring in Ghana falls under the Electrical Wiring Regulations, 2011 (L.I. 2008): wiring must be done by a person certified by the utility or the Energy Commission, using Ghana Standards-approved materials. EELS technicians doing premises wiring hold the right certification.",
    shots: ["Old board before", "New labelled board after", "Test meter reading", "Neat cable runs", "Finished lighting at night"],
    faqs: [
      { q: "My breaker keeps tripping. What should I do?", a: "Switch off and unplug what was on when it tripped, then reset once. If it trips again, leave it off and book a fault finding visit. Never hold a breaker on or replace it with a bigger one." },
      { q: "How long does a DB board upgrade take?", a: "Usually 4 to 6 hours for a home board up to 12 ways. Power is off for part of that time; we agree the time with you first." },
      BASE_FAQS.price,
      BASE_FAQS.warranty,
    ],
    shopDept: "cables",
    shopLabel: "Cables, sockets, switches and breakers",
    reviewService: "home",
    carePlan: "home-care",
  },
  "commercial-industrial": {
    id: "commercial-industrial",
    number: "02",
    tagline: "When your business cannot stop, neither can we.",
    intro:
      "Shops, offices, schools, clinics, hotels, factories and warehouses depend on steady, safe power. EELS plans, installs and maintains the electrics that keep your doors open, with minimal disruption and clear paperwork.",
    whatWeDo: [
      "Shop, office, restaurant, hotel and clinic wiring and fit-outs",
      "Main distribution boards, sub-boards and busbar systems",
      "Three-phase supply, load balancing and cable sizing",
      "Power factor correction and capacitor banks",
      "Motor control centres (MCC), starters, soft starters and VFDs",
      "Cable tray, trunking, armoured cable and conduit installations",
      "Commercial lighting: panels, high-bay, emergency and exit lighting",
      "Standby generators, ATS panels and UPS systems",
      "Machine and production-line power connections",
      "LED lighting upgrades for warehouses and factories (energy savings)",
      "Server-room power and data points",
      "Power circuits for fire alarm and emergency lighting (coordinated)",
      "Preventive maintenance schedules and call-out contracts",
      "Hot-spot checks of boards where thermal-imaging equipment is available",
      "After-hours and weekend work to avoid downtime",
      "Support for periodic inspections of commercial premises",
      "Safe isolation with lock-out and tag-out for shutdowns",
      "As-built drawings, panel schedules and asset registers",
    ],
    whoFor: "Business owners, facility and property managers, schools, clinics, hotels, factories, warehouses.",
    handover: [
      "As-built single-line drawing",
      "Panel schedule and test certificate",
      "Maintenance plan",
      "Asset list",
      "Photos of the finished work",
    ],
    process: ["Site survey", "Design and quote", "Planned work window", "Test and commission", "Maintenance plan"],
    safety:
      "Three-phase and industrial work is carried out only where EELS staff are qualified and equipped. Safe isolation, lock-out and tag-out are used on every live site. Materials follow Ghana Standards approval.",
    shots: ["Panel before and after", "Labelled breakers", "Cable tray complete", "Thermal image if available", "Team in PPE"],
    faqs: [
      { q: "Can you work outside our opening hours?", a: "Yes. After-hours and weekend work can be planned so trading is not interrupted. We agree the work window in the quote." },
      { q: "Do you offer maintenance contracts?", a: "Yes: preventive maintenance schedules and call-out contracts. See Business Care under care plans." },
      BASE_FAQS.price,
      BASE_FAQS.documents,
    ],
    shopDept: "protection",
    shopLabel: "Boards, breakers and protection",
    reviewService: "commercial",
    carePlan: "business-care",
  },
  "solar-backup": {
    id: "solar-backup",
    number: "03",
    tagline: "Let the sun keep your lights on, and let outages become just another day.",
    intro:
      "Power cuts cost homes comfort and businesses money. EELS sizes, supplies, installs and maintains solar, inverter, battery and generator systems that match your real needs and budget, so lights, fridges, pumps and machines keep running.",
    whatWeDo: [
      "Energy needs assessment: appliance list, daily kWh, peak load",
      "Solar PV design: roof or ground mount, string layout, shading check",
      "Hybrid, off-grid and grid-tie inverter installation",
      "Lithium (LiFePO4) and gel/tubular battery banks with proper protection",
      "MPPT charge controllers, DC isolators, breakers and surge protection",
      "Changeover and automatic transfer for generator, solar and grid",
      "Generator sizing, installation, ATS wiring and maintenance",
      "Solar water pumps and borehole pumping systems",
      "Solar street, garden and security lighting",
      "Solar for shops, offices, clinics, schools, farms and telecom sites",
      "Battery backup for CCTV, routers, tills and fridges",
      "Remote monitoring apps and alerts where supported",
      "Cleaning, health checks and yearly service plans",
      "Upgrades and expansion of existing systems",
      "Fault diagnosis on systems installed by others",
      "AC EV charger point installation on request",
      "Savings and payback estimate in plain GHS numbers",
    ],
    whoFor: "Homes, shops, offices, clinics, schools, farms, hotels, churches and estates.",
    handover: [
      "System diagram and serial numbers",
      "Commissioning test results",
      "Panel, inverter and battery warranties",
      "App set-up and safe-use guide",
      "Photos of the installation",
    ],
    process: ["Needs survey", "Design and quote", "Supply", "Install", "Commission and train"],
    safety:
      "DC wiring, earthing and isolation follow manufacturer instructions and recognised solar practice. Panels, inverters and batteries come from recognised brands with warranty documents, as shown in the EELS shop.",
    shots: ["Panels on roof", "Inverter and battery wall", "App showing live output", "DC isolator labels", "Finished roof wide shot"],
    faqs: [
      { q: "How long does installation take?", a: "A home system is usually installed in one to two days after the survey and quote. Larger business or farm systems are planned in stages." },
      { q: "Will it run my AC and fridge?", a: "It depends on the system size. The survey lists the appliances you want to keep running and sizes the inverter and batteries to match. Try the solar and backup calculators for a first estimate." },
      BASE_FAQS.warranty,
      BASE_FAQS.price,
    ],
    shopDept: "solar",
    shopLabel: "Panels, inverters and batteries",
    reviewService: "solar",
    carePlan: "solar-care",
  },
  "testing-safety": {
    id: "testing-safety",
    number: "04",
    tagline: "See the invisible risks before they become fires.",
    intro:
      "Many electrical fires start behind walls where nobody looks. EELS tests, measures and documents the safety of your installation, then explains the findings in plain words with a clear to-do list. Ghana's wiring regulations also provide for periodic inspection of installations as they age.",
    whatWeDo: [
      "Electrical condition report: visual inspection plus measurements",
      "Insulation resistance testing",
      "Earth continuity and earth-loop impedance checks",
      "RCD/RCCB trip-time and sensitivity tests",
      "Earth electrode resistance testing and earthing upgrades",
      "Polarity and phase-sequence checks",
      "Circuit breaker rating and protection checks",
      "Hot-spot scan of panels where thermal equipment is available",
      "Overloaded cable and loose-connection detection",
      "Surge and lightning protection checks",
      "Generator and changeover safety checks",
      "Pre-handover testing for new installations",
      "Support before applying for a new meter",
      "Periodic inspection for older premises",
      "Inspection reports for landlords, insurers and buyers",
      "Basic electrical safety talks for staff and families",
      "Findings ranked Urgent, Soon or Advisory",
      "Re-test after repairs and final sign-off",
    ],
    whoFor: "Homeowners, landlords, schools, hospitals, businesses, insurers, property managers.",
    handover: [
      "Written report with photos",
      "Risk-ranked to-do list",
      "Quote to fix any issue",
      "Test results sheet",
      "Re-inspection date",
    ],
    process: ["Book inspection", "Measure and photograph", "Report in plain words", "Fix what matters", "Re-test and sign off"],
    safety:
      "Where an official inspection certificate is required, it must come from a person certified for that purpose under L.I. 2008. Test instruments are calibrated and their records are kept.",
    shots: ["Instrument on test point", "Display reading", "Problem found (loose lug, burnt socket)", "Signed report"],
    faqs: [
      { q: "How are findings ranked?", a: "Every finding is marked Urgent, Soon or Advisory, so you know what to fix first. You get a quote for the fixes, and you choose what to go ahead with." },
      { q: "Is the report accepted by landlords and insurers?", a: "The report records the tests, readings and photos. Where an official certificate is required, it is issued by a person certified for that purpose." },
      BASE_FAQS.price,
      BASE_FAQS.documents,
    ],
    shopDept: "tools",
    shopLabel: "Testers and safety equipment",
    reviewService: "testing",
    carePlan: "home-care",
  },
  emergency: {
    id: "emergency",
    number: "05",
    tagline: "When it is dark and scary, we answer.",
    intro:
      "Sparks, a burning smell, no power on one circuit, a tripped main, a flooded board: these cannot wait. The EELS emergency line gives calm safety advice first, then sends help, subject to availability. Sunday is emergency line only.",
    whatWeDo: [
      "Emergency line with safe-isolation advice over the phone",
      "Quick triage: what, where, how dangerous",
      "Nearest available technician dispatched with an ETA by WhatsApp",
      "Power loss on part or all of the premises",
      "Burning smell, smoking sockets, sparking or buzzing boards",
      "Repeated tripping and overloaded circuits",
      "Shocks from appliances, taps or metal surfaces",
      "Flood and storm damage to wiring",
      "Stuck changeover switches and generator faults",
      "Make safe first, then repair properly",
      "Temporary power for businesses",
      "Emergency stock on the van: breakers, sockets, cable, bulbs",
      "Same-visit repair where possible, otherwise a clear plan and quote",
      "After-hours and Sunday emergency line",
      "Priority response for care-plan members",
      "Photo record of the fault for insurance",
      "Follow-up check within 48 hours",
    ],
    whoFor: "Anyone in Kasoa, Tema, Kpone, East Legon and wider Greater Accra with an urgent electrical fault.",
    handover: [
      "Make-safe note",
      "Photos of the fault and the fix",
      "What was done and what is still needed",
      "Quote for permanent repair",
      "Follow-up call",
    ],
    process: ["Call or WhatsApp", "Safety advice", "Technician dispatched", "Make safe and repair", "Follow-up check"],
    safety:
      "In a fire, with smoke, or if someone is being shocked, call 112 first. Never touch a person still in contact with live electricity. Switch off at the main only if you can reach it safely. Never use water on an electrical fire. EELS dispatch is subject to availability.",
    shots: ["Fault found", "Make-safe step", "Repaired result", "Van and technician arrival (no faces without consent)"],
    faqs: [
      { q: "What should I do right now?", a: "If there is fire, smoke or someone is hurt, call 112 first. Keep away from the fault and from water. Switch off at the main only if you can reach it safely and dry. Then call our emergency line." },
      { q: "Do you come on Sundays?", a: "Sunday is emergency line only. Call the line and we tell you honestly whether a technician is available and roughly when." },
      { q: "Will you fix it on the first visit?", a: "We make it safe first. We repair on the same visit where the parts are on the van; otherwise you get a clear plan and a quote." },
    ],
    reviewService: "emergency",
    carePlan: "home-care",
  },
  "projects-contracts": {
    id: "projects-contracts",
    number: "06",
    tagline: "From the first drawing to the final switch-on: one team, one promise.",
    intro:
      "Big builds need steady hands. EELS delivers complete electrical packages for new buildings, renovations, estates and multi-unit properties, with a clear plan, a clear budget and clear reporting from start to finish.",
    whatWeDo: [
      "New-build electrical packages: design, supply, install, test",
      "Renovation and refurbishment electrics",
      "Estates, apartments, townhouses, hostels",
      "Bill of quantities (BOQ) and price schedules",
      "Bulk materials from the EELS shop at agreed prices",
      "Procurement and scheduled delivery to site",
      "Coordination with architects, engineers, builders, plumbers, AC and fire teams",
      "Project timeline with milestones and weekly progress report",
      "Site supervision and quality checks",
      "Variation control: changes only with written approval",
      "Staged payments tied to finished milestones",
      "Safety plan and site induction for our crews",
      "Commissioning, testing and snag-list closure",
      "As-built drawings and operation manuals",
      "Support with utility connection and inspections",
      "Yearly maintenance agreements after handover",
      "Electrical subcontracting for other contractors",
      "Framework contracts for repeat clients and property managers",
    ],
    whoFor: "Developers, landlords, architects, contractors, estate managers, hotels, schools.",
    handover: [
      "As-built drawings",
      "Test certificates",
      "Warranties and O and M manual",
      "Snag-list sign-off",
      "Final account with all variations",
    ],
    process: ["Brief", "BOQ and fixed quote", "Mobilise", "Build and report weekly", "Commission and close"],
    safety:
      "Staged payments and variation approvals are recorded in writing. Materials follow Ghana Standards approval, and premises wiring follows L.I. 2008 certification rules.",
    shots: ["Site mobilised", "Progress at each milestone", "Commissioning day", "Final lit building"],
    faqs: [
      { q: "Can you price from our drawings?", a: "Yes. Send the drawings and we prepare a bill of quantities and a fixed quote. Bulk materials come from the EELS shop at agreed prices." },
      { q: "How are changes handled?", a: "Every change is a written variation that you approve before it is done, and it appears in the final account." },
      BASE_FAQS.documents,
    ],
    shopDept: "cables",
    shopLabel: "Bulk cables and materials",
    reviewService: "commercial",
  },
  "automation-instrumentation": {
    id: "automation-instrumentation",
    number: "07",
    tagline: "Smarter systems that watch, measure and decide, so people can do more.",
    intro:
      "Automation turns manual, error-prone work into reliable, repeatable control. EELS designs, builds and maintains control panels, sensors and smart systems that save water, power and time.",
    whatWeDo: [
      "Control panel design, build and wiring for motors, pumps and processes",
      "PLC programming and commissioning",
      "HMI touchscreens and SCADA monitoring",
      "Variable frequency drives (VFD) for pumps, fans and conveyors",
      "Automatic pump control: tank level, borehole, booster, irrigation",
      "Generator auto-start and automatic transfer (ATS)",
      "Sensors: level, flow, pressure, temperature, proximity, light",
      "Instrument installation, loop checks and calibration",
      "Energy meters and power-monitoring dashboards",
      "Fault and threshold alerts by SMS or WhatsApp",
      "Building automation: lighting schedules, HVAC control, occupancy sensors",
      "Smart home: scenes, voice control, smart switches, locks",
      "Access control, gate automation, intercom and CCTV integration",
      "Counting, batching and simple production-line automation",
      "Safety interlocks, emergency stops and light curtains",
      "IoT retrofits to monitor old machines without replacing them",
      "Wiring diagrams, I/O lists and program backups",
      "Operator training and support agreements",
    ],
    whoFor: "Factories, water and pump stations, farms, hotels, estates, bottling plants, cold rooms, smart-home owners.",
    handover: [
      "Wiring diagrams and I/O list",
      "Program backup",
      "Operator manual and training record",
      "Commissioning test log",
      "Support agreement option",
    ],
    process: ["Process study", "Design and quote", "Build panel", "Install and program", "Test and train"],
    safety:
      "Machine safety functions are tested and documented before handover. Automation work is carried out by qualified staff or partners; we confirm who will do your job before quoting.",
    shots: ["Panel interior", "HMI screen live", "Sensors in place", "Operator training"],
    faqs: [
      { q: "Can you automate my water pump?", a: "Yes. A tank auto-pump controller switches the pump on and off by tank level, with dry-run protection. It is one of our fixed-price jobs." },
      { q: "Do I get the program if you build a PLC panel?", a: "Yes. You receive a program backup, wiring diagrams and an I/O list in your handover pack." },
      BASE_FAQS.price,
    ],
    confirmFirst: true,
    shopDept: "motors",
    shopLabel: "Motors, drives and controls",
    reviewService: "commercial",
    carePlan: "industrial-care",
  },
  "home-appliances": {
    id: "home-appliances",
    number: "08",
    tagline: "Make everyday appliances work harder, last longer and cost less to run.",
    intro:
      "From the fridge that protects your food to the AC that keeps you cool, appliances depend on clean, correct power. EELS supplies, installs, diagnoses and repairs electrical home appliances and makes sure the supply behind them is safe.",
    whatWeDo: [
      "Appliance supply with warranty through the EELS shop",
      "Installation of split AC, cooker, water heater, washing machine, dishwasher and built-in oven",
      "Dedicated circuits with correct breaker size for each appliance",
      "Ceiling, extractor and standing fans: fitting and repair",
      "Fridge and freezer electrical diagnosis, voltage protection and stabiliser fitting",
      "Voltage stabilisers and surge protectors matched to the appliance",
      "Water heaters: thermostat, element and safety cut-out replacement",
      "Electric cookers and hobs: wiring, switches and element replacement",
      "Washing machines and dryers: electrical faults and wiring",
      "TV and sound systems: wall mounting and power set-up",
      "Small appliances: safety checks and repair where parts exist",
      "Water pumps, pressure pumps and tank controls",
      "Inverter-ready wiring so key appliances run in outages",
      "Energy-saving advice: efficient bulbs, timers, standby loss",
      "Appliance safety check: cable, plug, earth, overload",
      "Yearly service plans for AC and water heaters",
      "Spare-part sourcing",
      "Guidance on safe disposal of old appliances",
    ],
    whoFor: "Homeowners, landlords, restaurants, salons, small shops.",
    handover: [
      "Installation checklist",
      "Circuit and breaker note",
      "Warranty papers",
      "Usage and care tips",
      "Service reminder",
    ],
    process: ["Choose or bring appliance", "Check supply", "Install or diagnose", "Test run", "Hand over and advise"],
    safety:
      "We repair only what we have the tools and parts to fix; otherwise we refer you to the manufacturer service centre so the warranty is not lost. All new appliance circuits are protected and tested.",
    shots: ["Appliance installed", "Dedicated circuit and breaker", "Test run", "Stabiliser fitted"],
    faqs: [
      { q: "Will fitting an appliance affect its warranty?", a: "Correct installation protects the warranty. If a repair would void it, we refer you to the manufacturer service centre instead." },
      { q: "Does my AC need its own circuit?", a: "Most split ACs, cookers and water heaters need a dedicated circuit with the right breaker size. We check your supply before installing." },
      BASE_FAQS.price,
    ],
    shopDept: "fans",
    shopLabel: "Fans and appliance accessories",
    reviewService: "home",
    carePlan: "home-care",
  },
  "plan-drawing": {
    id: "plan-drawing",
    number: "09",
    tagline: "Great buildings start on paper. We draw the plan so the power works on day one.",
    intro:
      "Good drawings prevent costly mistakes, speed up approvals and make installers' work safer. EELS prepares clear electrical engineering drawings and calculations for homes, commercial buildings and industrial sites.",
    whatWeDo: [
      "Lighting layout and socket/power layout drawings",
      "Single-line (one-line) diagrams",
      "Distribution board schedules and circuit charts",
      "Load calculations and maximum demand assessment",
      "Cable sizing and voltage-drop calculations",
      "Breaker and protection selection",
      "Earthing and lightning-protection layouts",
      "Generator, solar PV and battery system designs",
      "Fire alarm, CCTV, data and access-control layouts (coordinated)",
      "Substation and transformer-room layouts where qualified",
      "Cable-route and plant plans for industrial sites where qualified",
      "Bill of quantities (BOQ) and cost estimates from drawings",
      "Drawings for permits, utility applications and inspections",
      "As-built drawings produced from site surveys",
      "PDF plus editable DWG files",
      "Second-opinion review of other designers' drawings",
      "Value engineering: lower cost without lowering safety",
      "Engineer sign-off where required, with revision log (v1, v2, v3)",
    ],
    whoFor: "Architects, developers, home builders, contractors, facility managers, factories.",
    handover: [
      "PDF and editable drawings",
      "Calculation sheet",
      "BOQ and cost estimate",
      "Revision log",
      "Signed approval where required",
    ],
    process: ["Brief", "Site survey", "Draft drawings", "Review and revise", "Issue and sign off"],
    safety:
      "Drawings that need a professional stamp are signed by a suitably licensed engineer. Calculations and sources are kept with each drawing set.",
    shots: ["Drawing set on screen", "Single-line diagram", "Marked-up site survey", "Signed issue copy"],
    faqs: [
      { q: "What files do I receive?", a: "PDF drawings plus editable DWG files, the calculation sheet, a BOQ and a revision log." },
      { q: "Can you sign drawings for a permit?", a: "Where a professional stamp is required, the drawings are signed by a suitably licensed engineer. We confirm this before quoting." },
      BASE_FAQS.price,
    ],
    confirmFirst: true,
  },
  mining: {
    id: "mining",
    number: "10",
    tagline: "Reliable power where the work is hardest.",
    intro:
      "Mines run on heavy equipment, long cable runs and zero tolerance for unsafe power. EELS supports mining and quarrying sites with installation, maintenance and testing, delivered by competent people under strict site safety rules.",
    whatWeDo: [
      "Site power distribution: substations, switchgear rooms, ring mains",
      "Motor control centres and starters for crushers, mills and conveyors",
      "Conveyor, crusher and screening plant electrical installation and maintenance",
      "Dewatering pump systems and automation",
      "Low-voltage cable laying, jointing and terminations",
      "Temporary and portable power: generator sets and mobile distribution",
      "Site, plant and haul-road lighting and light towers",
      "Workshop, camp, office and mess electrical services",
      "Earthing, bonding and lightning protection for plant and structures",
      "Power factor correction and energy monitoring",
      "Preventive maintenance and shutdown (turnaround) support",
      "Electrical testing: insulation, earth and protection relays where equipped",
      "Hazardous-area equipment checks and records where qualified",
      "Isolation, lock-out, tag-out and permit-to-work compliance",
      "Emergency breakdown response for plant",
      "Spares and consumables: breakers, contactors, cable, lamps",
      "Contractor induction, medicals and PPE compliance",
      "Daily logs, shutdown reports and safety statistics",
    ],
    whoFor: "Gold and bauxite mines, small-scale mining groups, quarries, sand and stone plants, mining contractors, camps.",
    handover: [
      "Shutdown and maintenance reports",
      "Test records and photos",
      "Isolation and permit records",
      "Spares list",
      "Daily logs and safety statistics",
    ],
    process: ["Site visit and induction", "Scope and quote", "Plan shutdown", "Execute safely", "Report and review"],
    safety:
      "Mining sites follow their own safety rules and the mining regulator. EELS takes on only work it is licensed, trained and insured to do, and completes site induction and medicals before any work.",
    shots: ["Substation and MCC work", "Conveyor motor control", "Lighting towers", "Isolation and permit boards"],
    faqs: [
      { q: "Do your crews complete site induction?", a: "Yes. Induction, medicals and PPE compliance are completed before any work, and every job follows the site's permit-to-work system." },
      { q: "Can you support a planned shutdown?", a: "Yes. We plan the shutdown with your team, execute it safely and hand over shutdown reports, test records and a spares list." },
    ],
    confirmFirst: true,
    shopDept: "motors",
    shopLabel: "Contactors, cable and spares",
    carePlan: "industrial-care",
  },
  "energy-audits": {
    id: "energy-audits",
    number: "11",
    tagline: "Cut the bill, with proof.",
    intro:
      "Find out where your power goes and what to change first. EELS reviews your bills, measures your load and gives you a payback report in plain GHS numbers.",
    whatWeDo: [
      "Bill review",
      "Load monitoring",
      "LED and efficiency upgrades",
      "Power factor correction",
      "Harmonics and voltage checks",
      "Payback report in GHS",
      "Before-and-after savings proof",
    ],
    whoFor: "Homes with high bills, shops, offices, hotels, factories.",
    handover: ["Measured load profile", "Payback report", "Ranked list of savings", "Before-and-after figures"],
    process: ["Bill review", "Measure", "Report", "Upgrade", "Prove the savings"],
    safety: "Measurements are taken with the right instruments by trained staff; no live work is done without safe isolation.",
    shots: ["Logger fitted", "Load graph", "LED upgrade done"],
    faqs: [BASE_FAQS.price],
    reviewService: "commercial",
  },
  "lightning-earthing": {
    id: "lightning-earthing",
    number: "12",
    tagline: "Protect people, buildings and equipment from strikes and surges.",
    intro:
      "A good earth and proper lightning protection keep people safe and stop surges destroying equipment. EELS assesses the risk, installs and tests, and gives you certificates for insurers.",
    whatWeDo: [
      "Risk assessment",
      "Air terminals and down conductors",
      "Earth pits and resistance tests",
      "Surge protectors",
      "Bonding of metal parts",
      "Yearly testing",
      "Certificates for insurers",
    ],
    whoFor: "Homes, schools, churches, telecom sites, factories, farms.",
    handover: ["Earth resistance readings", "Layout drawing", "Photos", "Test certificate", "Re-test date"],
    process: ["Survey", "Design and quote", "Install", "Test", "Certify"],
    safety: "Earthing and lightning protection are designed and tested to recognised practice, and every reading is recorded.",
    shots: ["Earth pit", "Down conductor", "Earth test reading"],
    faqs: [BASE_FAQS.price, BASE_FAQS.documents],
    reviewService: "testing",
  },
  "ev-charging": {
    id: "ev-charging",
    number: "13",
    tagline: "Charge at home, safely.",
    intro:
      "Home and workplace AC chargers on a dedicated, protected circuit, with solar-assisted charging where it fits.",
    whatWeDo: [
      "Home and workplace AC chargers",
      "Dedicated circuits and protection",
      "Solar-assisted charging",
      "Load management",
      "Charger supply from the shop",
      "User guide",
    ],
    whoFor: "Electric vehicle owners, offices, hotels, estates.",
    handover: ["Circuit and protection note", "Commissioning test", "Charger warranty", "User guide"],
    process: ["Survey", "Quote", "Supply", "Install", "Test and show you"],
    safety: "Chargers are installed on a dedicated circuit with the right protection, following the manufacturer instructions.",
    shots: ["Charger fitted", "Dedicated circuit", "First charge"],
    faqs: [BASE_FAQS.price],
    reviewService: "solar",
  },
  "smart-home-cctv": {
    id: "smart-home-cctv",
    number: "14",
    tagline: "Secure and smart, even in an outage.",
    intro:
      "Cameras, access control, alarms and smart switches, with battery backup so security stays on when the power goes.",
    whatWeDo: [
      "Cameras and recorders",
      "Gate and door access",
      "Intercoms",
      "Alarms and smoke detectors",
      "Smart switches and scenes",
      "Battery backup so security stays on in outages",
    ],
    whoFor: "Homes, shops, offices, estates, schools.",
    handover: ["Camera and device list", "App set-up", "Passwords handed to you only", "Warranties"],
    process: ["Survey", "Design and quote", "Install", "Set up apps", "Show you how"],
    safety: "Devices are powered from protected circuits; passwords are set by you and never kept by EELS.",
    shots: ["Camera mounted", "Recorder rack", "App view"],
    faqs: [BASE_FAQS.price],
    reviewService: "home",
  },
};

export function getServiceDetail(id: string): ServiceDetail | undefined {
  return serviceDetails[id];
}

export const coreServices = (): ServiceGroup[] => serviceGroups.filter((g) => g.tier === "core");
export const extraServices = (): ServiceGroup[] => serviceGroups.filter((g) => g.tier === "extra");

/** Words that should find a service even when the title does not contain them. */
const SEARCH_HINTS: Record<string, string> = {
  "home-electrical": "socket switch light bulb wiring rewire db board breaker trip fan house",
  "commercial-industrial": "shop office factory three phase 3-phase warehouse mcc vfd panel",
  "solar-backup": "solar inverter battery generator outage dumsor backup ups pv panel",
  "testing-safety": "test inspection report earth insulation rcd landlord safety check",
  emergency: "spark burning smell smoke shock fire no power urgent",
  "projects-contracts": "boq new build estate contractor renovation",
  "automation-instrumentation": "plc pump tank sensor scada hmi automation smart gate",
  "home-appliances": "ac air conditioner fridge cooker water heater washing machine stabiliser",
  "plan-drawing": "drawing plan single line diagram load calculation dwg design",
  mining: "mine quarry conveyor crusher substation",
  "energy-audits": "bill energy audit power factor savings",
  "lightning-earthing": "lightning earth earthing surge",
  "ev-charging": "ev electric vehicle car charger",
  "smart-home-cctv": "cctv camera alarm intercom access control smart",
};

export type SearchHit =
  | { kind: "service"; id: string; title: string; href: string }
  | { kind: "job"; id: string; title: string; href: string; service: string };

export function searchServices(query: string): SearchHit[] {
  const words = query.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  if (words.length === 0) return [];
  const hits: { hit: SearchHit; score: number }[] = [];
  for (const g of serviceGroups) {
    const hay = `${g.title} ${g.blurb} ${g.items.join(" ")} ${SEARCH_HINTS[g.id] ?? ""}`.toLowerCase();
    const score = words.filter((w) => hay.includes(w)).length;
    if (score) hits.push({ hit: { kind: "service", id: g.id, title: g.title, href: `/services/${g.id}` }, score: score + 0.5 });
  }
  for (const j of fixedJobs) {
    const hay = `${j.title} ${j.includes} ${SEARCH_HINTS[j.service] ?? ""}`.toLowerCase();
    const score = words.filter((w) => hay.includes(w)).length;
    if (score) {
      hits.push({
        hit: { kind: "job", id: j.id, title: j.title, href: `/book?job=${j.id}`, service: j.service },
        score: score + (j.title.toLowerCase().includes(words[0]) ? 1 : 0),
      });
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 8).map((h) => h.hit);
}
