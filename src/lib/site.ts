const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") ||
  "https://eelselectricals.vercel.app";

export const site = {
  name: "EELS Electrical Service & Power Solutions",
  shortName: "EELS",
  tagline: "Power done right, every single time.",
  description:
    "EELS Electrical Service & Power Solutions delivers residential, commercial and backup-power electrical work across Greater Accra. Safety-first, code-compliant and done right the first time.",
  url: siteUrl,
  /** Bare host shown in the footer, e.g. "your-site.vercel.app". */
  domain: siteUrl.replace(/^https?:\/\//, ""),
  /**
   * Public contact email. Overridable with NEXT_PUBLIC_CONTACT_EMAIL when the
   * business moves to a different mailbox.
   */
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "eelselectricalservice@gmail.com",
  phones: [
    { label: "+233 55 281 3116", tel: "+233552813116" },
    { label: "+233 24 590 9523", tel: "+233245909523" },
  ],
  /** Emergency line — publish as "call to check availability" unless 24/7 is genuinely staffed. */
  emergencyPhone: { label: "+233 24 722 7789", tel: "+233247227789" },
  whatsapp: process.env.NEXT_PUBLIC_OWNER_WHATSAPP || "233552813116",
  whatsappAlt: "233245909523",
  /** Public WhatsApp Channel for news and service updates. */
  whatsappChannel: {
    url: "https://whatsapp.com/channel/0029VbAAgVb5a23wjefSkC1k",
    name: "EEL ELECTRICAL SERVICE & POWER SOLUTIONS",
  },
  /** Solar & backup-power enquiries have their own WhatsApp line. */
  solarEv: {
    whatsapp: process.env.NEXT_PUBLIC_SOLAR_WHATSAPP || "233592760553",
    label: "+233 59 276 0553",
  },
  /** Payment details shown after an order/quote is confirmed. */
  payments: {
    mobileMoney: {
      label: "+233 59 276 0553",
      tel: "+233592760553",
      whatsapp: process.env.NEXT_PUBLIC_PAYMENT_WHATSAPP || "233592760553",
    },
    methods: [
      "Card / Mobile Money via Paystack",
      "Mobile Money",
      "Bank transfer",
      "Cash on delivery / pickup",
    ],
  },
  location: "Greater Accra, Ghana",
  serviceArea: "Kasoa, Tema, Kpone, East Legon and wider Greater Accra",
  /** Emergency availability wording — not a 24/7 guarantee. */
  emergency: "Emergency line — call to check availability",
  hours: [
    { day: "Monday – Friday", time: "7:00 AM – 7:00 PM" },
    { day: "Saturday", time: "8:00 AM – 6:00 PM" },
    { day: "Sunday", time: "Closed — emergency line only" },
  ],
} as const;

export type ServiceGroup = {
  id: string;
  title: string;
  short: string;
  blurb: string;
  icon:
    | "home"
    | "building"
    | "battery"
    | "gauge"
    | "bolt"
    | "briefcase"
    | "cpu"
    | "plug"
    | "ruler"
    | "hardhat"
    | "chart"
    | "cloudbolt"
    | "car"
    | "camera";
  /** Ten core services, five optional extras (Services Redesign Blueprint). */
  tier: "core" | "extra";
  items: string[];
  /** Typical reasons a customer asks for this service. */
  reasons: string[];
  /** What the team needs from the customer to prepare a quote. */
  quoteNeeds: string[];
};

export function getServiceGroup(id: string): ServiceGroup | undefined {
  return serviceGroups.find((g) => g.id === id);
}

/** Ten core service lines and the optional extras (Services Redesign Blueprint). */
export const serviceGroups: ServiceGroup[] = [
  {
    id: "home-electrical",
    title: "Home Electrical Services",
    short: "Homes",
    blurb:
      "House wiring and rewiring, fault diagnosis, socket, switch and lighting work, distribution boards, repairs, inspections and maintenance.",
    icon: "home",
    tier: "core",
    items: [
      "House wiring and rewiring",
      "Fault diagnosis and repairs",
      "Sockets, switches and lighting",
      "Distribution board work",
      "Periodic inspection and maintenance",
      "New build and renovation wiring",
    ],
    reasons: [
      "Sockets, switches or lights not working",
      "Breakers or RCDs tripping repeatedly",
      "Moving in, renovating or extending a home",
      "Old or damaged wiring you want checked",
    ],
    quoteNeeds: [
      "Your area or address in Greater Accra",
      "What is happening, and since when",
      "Photos of the board, socket or fitting (optional)",
      "A preferred day and time for a visit",
    ],
  },
  {
    id: "commercial-industrial",
    title: "Commercial & Industrial",
    short: "Business",
    blurb:
      "Shops, offices and commercial premises — distribution and wiring, maintenance and three-phase work where qualified.",
    icon: "building",
    tier: "core",
    items: [
      "Shops, offices and commercial premises",
      "Distribution and wiring",
      "Planned maintenance",
      "Three-phase work (where qualified)",
      "Control panels and industrial faults",
      "Tenant fit-outs and alterations",
    ],
    reasons: [
      "Fitting out or altering a shop or office",
      "Faults affecting trading or equipment",
      "Planned maintenance for a commercial site",
      "Three-phase supply or distribution changes",
    ],
    quoteNeeds: [
      "Type of premises and rough floor area",
      "The equipment or areas involved",
      "Any existing drawings or board schedules",
      "Times when work can be done with least disruption",
    ],
  },
  {
    id: "solar-backup",
    title: "Solar & Backup Power",
    short: "Solar & backup",
    blurb:
      "Solar, inverter, battery and generator systems — planned, installed and maintained so outages never stop you.",
    icon: "battery",
    tier: "core",
    items: [
      "Site assessment and system planning",
      "Solar / inverter / battery installation",
      "Generator and changeover systems",
      "Backup-power troubleshooting",
      "Battery and inverter maintenance",
      "Load and consumption review",
    ],
    reasons: [
      "Frequent outages disrupting home or business",
      "Planning solar, inverter or battery backup",
      "An existing system that is underperforming",
      "Adding a generator or changeover",
    ],
    quoteNeeds: [
      "The appliances you want to keep running",
      "Recent electricity bills or usage, if available",
      "Roof or installation space details",
      "Any existing inverter, battery or generator",
    ],
  },
  {
    id: "testing-safety",
    title: "Testing & Safety",
    short: "Testing",
    blurb:
      "Electrical condition assessments, protective-device checks, earthing and bonding checks, with written findings.",
    icon: "gauge",
    tier: "core",
    items: [
      "Electrical condition assessments",
      "Protective-device checks",
      "Earthing and bonding checks",
      "Insulation resistance testing",
      "Written findings report",
      "Remedial recommendations",
    ],
    reasons: [
      "Buying, selling or letting a property",
      "Shocks, burning smells or warm fittings",
      "Checking earthing after building work",
      "A written record of the installation's condition",
    ],
    quoteNeeds: [
      "Property type and number of circuits or boards",
      "Why the test is needed",
      "Any previous reports or certificates",
      "Access arrangements on the day",
    ],
  },
  {
    id: "emergency",
    title: "Emergency Assistance",
    short: "Emergency",
    blurb:
      "Urgent electrical-fault enquiries, safe isolation guidance and dispatch subject to availability.",
    icon: "bolt",
    tier: "core",
    items: [
      "Urgent fault enquiries",
      "Safe isolation guidance",
      "Dispatch subject to availability",
      "Suspected network or upstream faults",
      "Water ingress and fire damage",
      "Keep away from sparking or live equipment",
    ],
    reasons: [
      "Sparking, burning smell or smoke from equipment",
      "Total loss of power affecting the whole property",
      "Water getting into electrical fittings",
      "Damaged cables after an accident or storm",
    ],
    quoteNeeds: [
      "Your exact location and a safe call-back number",
      "What you can see, hear or smell — from a safe distance",
      "Whether neighbours also have no power",
      "Whether anyone is at risk right now",
    ],
  },
  {
    id: "projects-contracts",
    title: "Projects & Contracts",
    short: "Projects",
    blurb:
      "New builds, renovations, multi-unit properties, bulk materials supply, contractor coordination and maintenance agreements.",
    icon: "briefcase",
    tier: "core",
    items: [
      "New builds and renovations",
      "Multi-unit and estate properties",
      "Bulk materials supply",
      "Contractor coordination",
      "Scheduled maintenance agreements",
      "Phased project wiring",
    ],
    reasons: [
      "New builds and major renovations",
      "Multi-unit or estate properties",
      "Bulk materials for a project",
      "Ongoing maintenance for several sites",
    ],
    quoteNeeds: [
      "Drawings, plans or a scope of work",
      "Project location and timeline",
      "Number of units or sites",
      "Who the main contractor or site contact is",
    ],
  },
  {
    id: "automation-instrumentation",
    title: "Automation & Instrumentation",
    short: "Automation",
    blurb:
      "Control panels, PLCs, sensors, automatic pump control and smart systems that save water, power and time.",
    icon: "cpu",
    tier: "core",
    items: [
      "Tank auto-pump controller",
      "Control panel design and build",
      "PLC programming and commissioning",
      "VFDs for pumps, fans and conveyors",
      "Sensors, alarms and monitoring",
      "Smart-home starter",
    ],
    reasons: [
      "A pump you switch on and off by hand",
      "A machine or process you want to control automatically",
      "Alerts when a tank, pressure or temperature goes wrong",
      "Lighting, gates or AC you want on a schedule",
    ],
    quoteNeeds: [
      "What the system should do, in your own words",
      "Photos of the pump, machine or panel",
      "Motor or pump ratings if you have them",
      "Your area in Greater Accra or the site location",
    ],
  },
  {
    id: "home-appliances",
    title: "Electrical Home Appliances",
    short: "Appliances",
    blurb:
      "Supply, installation, diagnosis and repair of ACs, cookers, water heaters, fridges and fans, with the right circuit behind each.",
    icon: "plug",
    tier: "core",
    items: [
      "AC installation (split)",
      "Water heater installation",
      "Cooker and oven wiring",
      "Fridge and freezer electrical faults",
      "Voltage stabilisers and surge protection",
      "Appliance safety check",
    ],
    reasons: [
      "A new AC, cooker or water heater to install",
      "An appliance that trips the breaker or will not start",
      "Appliances damaged by voltage swings",
      "Getting key appliances to run during outages",
    ],
    quoteNeeds: [
      "The appliance make, model and rating",
      "Where it will go, with a photo of the space",
      "A photo of your distribution board",
      "Your area in Greater Accra",
    ],
  },
  {
    id: "plan-drawing",
    title: "Electrical Plan Drawing",
    short: "Plan drawing",
    blurb:
      "Lighting and power layouts, single-line diagrams, load calculations, cable sizing and BOQs, in PDF and editable DWG.",
    icon: "ruler",
    tier: "core",
    items: [
      "House electrical plan set",
      "Single-line diagram and load schedule",
      "Load and cable-size calculations",
      "Board schedules and circuit charts",
      "BOQ and cost estimate",
      "Drawings for permits and inspections",
    ],
    reasons: [
      "Planning a new house or building",
      "Drawings needed for a permit or utility application",
      "A contractor's drawings you want checked",
      "As-built drawings of an existing site",
    ],
    quoteNeeds: [
      "Architectural drawings, if you have them",
      "Building type, floors and rough floor area",
      "What the drawings are for (build, permit, tender)",
      "When you need them",
    ],
  },
  {
    id: "mining",
    title: "Mining Electrical Support",
    short: "Mining",
    blurb:
      "Site power distribution, motor control, conveyors, dewatering pumps, lighting and shutdown support under strict site safety rules.",
    icon: "hardhat",
    tier: "core",
    items: [
      "Site power distribution",
      "Motor control for crushers, mills and conveyors",
      "Dewatering pump systems",
      "Site and plant lighting",
      "Preventive maintenance and shutdowns",
      "Electrical testing and records",
    ],
    reasons: [
      "Planned shutdown or maintenance window",
      "Plant breakdowns stopping production",
      "New plant or camp power",
      "Testing and records for site compliance",
    ],
    quoteNeeds: [
      "Site location and access arrangements",
      "Scope of work and equipment involved",
      "Induction, medical and PPE requirements",
      "Shutdown dates, if planned",
    ],
  },
  {
    id: "energy-audits",
    title: "Energy Audits & Power Quality",
    short: "Energy audits",
    blurb: "Bill review, load monitoring, efficiency upgrades and a payback report in plain GHS numbers.",
    icon: "chart",
    tier: "extra",
    items: ["Bill review", "Load monitoring", "LED and efficiency upgrades", "Power factor correction", "Payback report in GHS"],
    reasons: ["Electricity bills that keep rising", "Planning solar and wanting the right size", "Voltage problems damaging equipment"],
    quoteNeeds: ["Recent electricity bills", "Type of premises", "Main equipment and appliances"],
  },
  {
    id: "lightning-earthing",
    title: "Lightning Protection & Earthing",
    short: "Earthing",
    blurb: "Earth pits, resistance tests, air terminals, surge protection and certificates for insurers.",
    icon: "cloudbolt",
    tier: "extra",
    items: ["Risk assessment", "Air terminals and down conductors", "Earth pits and resistance tests", "Surge protectors", "Yearly testing and certificates"],
    reasons: ["Equipment damaged in storms", "Shocks from metal parts", "An insurer asking for an earthing certificate"],
    quoteNeeds: ["Building type and height", "Any existing earthing or lightning protection", "Photos of the roof and board"],
  },
  {
    id: "ev-charging",
    title: "EV Charging",
    short: "EV charging",
    blurb: "Home and workplace AC chargers on a dedicated, protected circuit, with solar-assisted charging where it fits.",
    icon: "car",
    tier: "extra",
    items: ["Home and workplace AC chargers", "Dedicated circuit and protection", "Solar-assisted charging", "Load management", "User guide"],
    reasons: ["A new electric vehicle", "Chargers for staff or guests", "Charging from solar"],
    quoteNeeds: ["Vehicle and charger model", "Where the charger will go", "A photo of your distribution board"],
  },
  {
    id: "smart-home-cctv",
    title: "Smart Home & CCTV",
    short: "Smart & CCTV",
    blurb: "Cameras, access control, alarms and smart switches, with battery backup so security stays on in outages.",
    icon: "camera",
    tier: "extra",
    items: ["Cameras and recorders", "Gate and door access", "Intercoms", "Alarms and smoke detectors", "Smart switches and scenes"],
    reasons: ["Securing a home, shop or estate", "Cameras that go off in power cuts", "Controlling lights and gates from a phone"],
    quoteNeeds: ["Property type and number of entrances", "Areas you want covered", "Any existing cameras or alarms"],
  },
];

export const nav = [
  { href: "/", label: "Home" },
  { href: "/services", label: "Services" },
  { href: "/shop", label: "Shop" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

/** Header navigation — includes the Projects section called for in the specification. */
export const headerNav = [
  { href: "/", label: "Home" },
  { href: "/services", label: "Services" },
  { href: "/services/projects-contracts", label: "Projects" },
  { href: "/shop", label: "Shop" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function waLink(message: string, number: string = site.whatsapp) {
  const to = number.replace(/\D/g, "");
  return `https://wa.me/${to}?text=${encodeURIComponent(message)}`;
}

/** WhatsApp link for solar, inverter, battery and EV-charging enquiries. */
export function solarEvWaLink(message: string) {
  return waLink(message, site.solarEv.whatsapp);
}

/** True when a request relates to solar/backup power or EV charging. */
export function isSolarOrEvRequest(...values: Array<string | null | undefined>) {
  const text = values.filter(Boolean).join(" ").toLowerCase();
  return /solar|photovoltaic|inverter|battery|backup power|ev\b|electric vehicle|ev charger|ev charging/.test(
    text,
  );
}

/**
 * Link to the Google Business Profile "write a review" page, set by the owner
 * once the profile is claimed (NEXT_PUBLIC_GOOGLE_REVIEW_URL). Null until then.
 */
export function googleReviewUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_GOOGLE_REVIEW_URL?.trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && /(^|\.)(google\.com|g\.page)$/.test(u.hostname) ? u.toString() : null;
  } catch {
    return null;
  }
}
