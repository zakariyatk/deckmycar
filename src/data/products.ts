import "server-only";

/* These records carry supplier names, SKUs, listing URLs and landed costs.
   The `server-only` import above makes any accidental client import a build
   error rather than a silent leak into the browser bundle. */

import type { CategorySlug, Fitment, Product, StockStatus } from "@/lib/types";

/* =========================================================================
   SAMPLE CATALOGUE
   -------------------------------------------------------------------------
   Every row below is seeded sample data (isDemo: true) used to build and
   test the storefront. It is NOT live inventory.

   Before launch, replace this file's contents with real products added
   through the admin, and set `demoCatalogue: false` in store settings.

   Rules this data follows, which real data must also follow:
   - `compareAtPrice` is only set where the item genuinely sold at that price.
     Sample rows that carry one are marked so the discount UI can be tested.
   - `unitsSold` is 0 everywhere. It is computed from real orders, never typed.
   - `fitment` is copied from a supplier spec sheet. Where we don't have one,
     kind is "unspecified" and the product page says so plainly.
   - Brand names here are house/placeholder names, not real manufacturers.
   - Performance figures are attributed to the manufacturer, never asserted
     by us as tested fact.
   ========================================================================= */

interface Seed {
  slug: string;
  name: string;
  nameAr: string;
  category: CategorySlug;
  brand: string;
  price: number;
  was?: number;
  short: string;
  shortAr: string;
  description: string;
  features: string[];
  specs: Array<[string, string]>;
  fitment: Fitment;
  stock?: StockStatus;
  daysAgo: number;
  featured?: boolean;
  bestSeller?: boolean;
  cost: number;
  supplierSku: string;
  supplierName?: string;
  leadTimeDays?: number;
}

const universal = (note: string): Fitment => ({
  kind: "universal",
  note,
  vehicles: [],
});

const unspecified = (): Fitment => ({ kind: "unspecified", note: null, vehicles: [] });

const specific = (note: string, vehicles: Fitment["vehicles"]): Fitment => ({
  kind: "vehicle_specific",
  note,
  vehicles,
});

function isoDaysAgo(days: number): string {
  const d = new Date("2026-12-20T09:00:00.000Z");
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

function build(seed: Seed, index: number): Product {
  return {
    // Sample products have no supplier, so no supplier reviews either.
    supplierReviews: [],
    id: `dmc-${String(index + 1).padStart(4, "0")}`,
    slug: seed.slug,
    name: seed.name,
    nameAr: seed.nameAr,
    category: seed.category,
    brand: seed.brand,
    price: seed.price,
    compareAtPrice: seed.was ?? null,
    shortDescription: seed.short,
    shortDescriptionAr: seed.shortAr,
    description: seed.description,
    features: seed.features,
    specs: seed.specs.map(([label, value]) => ({ label, value })),
    fitment: seed.fitment,
    images: [],
    video: null,
    stock: seed.stock ?? "in_stock",
    listedAt: isoDaysAgo(seed.daysAgo),
    featured: seed.featured ?? false,
    bestSeller: seed.bestSeller ?? false,
    unitsSold: 0,
    isDemo: true,
    supplier: {
      name: seed.supplierName ?? "Sample Supplier",
      sku: seed.supplierSku,
      url: null,
      costQar: seed.cost,
      leadTimeDays: seed.leadTimeDays ?? 12,
    },
  };
}

const SEEDS: Seed[] = [
  /* ----------------------------- Car Electronics ----------------------- */
  {
    slug: "vantage-4k-dual-dash-camera",
    name: "Vantage 4K Dual Dash Camera",
    nameAr: "كاميرا فانتاج 4K مزدوجة",
    category: "car-electronics",
    brand: "Vantage",
    price: 749,
    was: 899,
    short: "Front 4K and rear 1080p recording with parking surveillance.",
    shortAr: "تسجيل أمامي 4K وخلفي 1080p مع مراقبة أثناء الوقوف.",
    description:
      "A two-channel dash camera that records the road ahead in 4K and the road behind in Full HD at the same time. The capacitor-based design \u2014 rather than a lithium battery \u2014 is the right choice for Gulf summers, because capacitors tolerate sustained cabin heat far better. Parking mode keeps watch while the car is unattended and saves a clip when it detects an impact.",
    features: [
      "4K front channel, 1080p rear channel, recorded simultaneously",
      "Supercapacitor power instead of lithium \u2014 built for high cabin temperatures",
      "24-hour parking surveillance with impact-triggered clip saving",
      "Built-in Wi-Fi for reviewing and downloading footage on your phone",
      "Loop recording with automatic protection of event files",
    ],
    specs: [
      ["Front resolution", "3840 \u00d7 2160 at 30fps"],
      ["Rear resolution", "1920 \u00d7 1080 at 30fps"],
      ["Field of view", "170\u00b0 front, 150\u00b0 rear"],
      ["Power source", "Supercapacitor"],
      ["Operating temperature", "-10\u00b0C to 70\u00b0C"],
      ["Storage", "microSD up to 256GB (not included)"],
      ["Connectivity", "Wi-Fi, app control"],
    ],
    fitment: universal("Fits any 12V vehicle. Hardwiring kit required for parking mode."),
    daysAgo: 12,
    featured: true,
    bestSeller: true,
    cost: 402,
    supplierSku: "VTG-DC4K-02",
  },
  {
    slug: "soundstage-9-carplay-display",
    name: 'SoundStage 9" Wireless CarPlay Display',
    nameAr: "شاشة ساوند ستيج 9 بوصة بنظام CarPlay لاسلكي",
    category: "car-electronics",
    brand: "SoundStage",
    price: 989,
    short: "Portable touchscreen adding wireless CarPlay and Android Auto.",
    shortAr: "شاشة لمس محمولة تضيف CarPlay وAndroid Auto لاسلكياً.",
    description:
      "Adds wireless Apple CarPlay and Android Auto to a car that never shipped with it, without cutting into the dashboard. It mounts on the dash or windscreen and draws power from a single USB-C cable, so it can be moved between cars. Useful if you want navigation and music on a proper screen but don't want to replace the factory head unit.",
    features: [
      "Wireless Apple CarPlay and Android Auto",
      "9-inch 1280 \u00d7 720 IPS touchscreen with anti-glare coating",
      "No dashboard cutting \u2014 dash or windscreen mounted",
      "Single USB-C power cable, movable between vehicles",
      "Audio out via Bluetooth, FM transmitter or 3.5mm jack",
    ],
    specs: [
      ["Screen size", "9 inches"],
      ["Resolution", "1280 \u00d7 720 IPS"],
      ["Connectivity", "Wi-Fi, Bluetooth 5.0"],
      ["Audio output", "Bluetooth / FM / 3.5mm"],
      ["Power input", "USB-C, 5V 2A"],
      ["Mounting", "Adhesive dash pad and suction mount included"],
    ],
    fitment: universal("Works with any vehicle. Requires a 12V socket or USB power outlet."),
    daysAgo: 30,
    featured: true,
    cost: 538,
    supplierSku: "SS-CP9W-11",
  },
  {
    slug: "pulse-hd-wireless-reverse-camera",
    name: 'Pulse HD Wireless Reverse Camera Kit',
    nameAr: "طقم كاميرا رجوع لاسلكية بولس HD",
    category: "car-electronics",
    brand: "Pulse",
    price: 329,
    was: 419,
    short: 'Digital wireless reversing camera with 5" monitor.',
    shortAr: "كاميرا رجوع لاسلكية رقمية مع شاشة 5 بوصة.",
    description:
      "A reversing camera kit that uses a digital wireless link rather than analogue, which means a stable picture without the interference older kits suffer from. The camera wires into the reverse light so it powers up only when you select reverse, and the monitor sits on the dash.",
    features: [
      "Digital wireless transmission \u2014 no long video cable to run",
      "5-inch dash monitor with adjustable parking guide lines",
      "IP69K-rated camera housing",
      "Powers from the reverse light circuit",
      "Night vision via six infrared LEDs",
    ],
    specs: [
      ["Camera resolution", "1280 \u00d7 720"],
      ["Monitor size", "5 inches"],
      ["Waterproof rating", "IP69K"],
      ["Viewing angle", "150\u00b0"],
      ["Transmission range", "Up to 10 metres"],
    ],
    fitment: universal("Fits most cars, SUVs and pickups with a 12V reverse light circuit."),
    daysAgo: 45,
    bestSeller: true,
    cost: 172,
    supplierSku: "PLS-RC5W-07",
  },
  {
    slug: "soundstage-under-seat-subwoofer",
    name: "SoundStage Under-Seat Active Subwoofer",
    nameAr: "مضخم صوت ساوند ستيج أسفل المقعد",
    category: "car-electronics",
    brand: "SoundStage",
    price: 849,
    short: 'Slim 8" powered subwoofer that fits beneath a front seat.',
    shortAr: "مضخم صوت نحيف 8 بوصة يُركّب أسفل المقعد الأمامي.",
    description:
      "A self-amplified subwoofer slim enough to slide under most front seats, which adds low end without surrendering boot space. It accepts both high-level inputs from a factory head unit and RCA line level, so it works with a stock stereo as well as an aftermarket one.",
    features: [
      "8-inch driver in a 70mm-tall sealed enclosure",
      "Built-in Class D amplifier, 150W RMS",
      "High-level and RCA line-level inputs for factory or aftermarket stereos",
      "Wired bass remote for the cabin",
      "Adjustable low-pass filter and phase switch",
    ],
    specs: [
      ["Driver", "8-inch"],
      ["RMS power", "150W"],
      ["Peak power", "400W"],
      ["Enclosure height", "70mm"],
      ["Frequency response", "35Hz \u2013 150Hz"],
      ["Inputs", "High-level, RCA"],
    ],
    fitment: unspecified(),
    stock: "low_stock",
    daysAgo: 58,
    cost: 471,
    supplierSku: "SS-SUB8A-03",
  },

  /* --------------------------- Interior Accessories -------------------- */
  {
    slug: "cabincraft-all-weather-floor-liners",
    name: "CabinCraft All-Weather Floor Liners",
    nameAr: "دواسات كابين كرافت لجميع الأجواء",
    category: "interior-accessories",
    brand: "CabinCraft",
    price: 299,
    short: "Laser-measured TPE liners with raised edges.",
    shortAr: "دواسات TPE مقاسة بدقة بحواف مرتفعة.",
    description:
      "Deep-dish floor liners moulded from thermoplastic elastomer, which stays flexible in cold air conditioning and doesn't go brittle or smell in heat the way cheap PVC does. The raised lip holds sand and spilled liquid rather than letting it run onto the carpet \u2014 genuinely useful after a trip to the dunes.",
    features: [
      "Laser-measured per vehicle for an edge-to-edge fit",
      "Raised 40mm lip contains sand, water and spills",
      "Odourless TPE \u2014 no PVC smell in a hot cabin",
      "Anti-slip underside with factory retention clips",
      "Hose down and air dry",
    ],
    specs: [
      ["Material", "Thermoplastic elastomer (TPE)"],
      ["Set contents", "Driver, front passenger, rear one-piece"],
      ["Lip height", "40mm"],
      ["Cleaning", "Rinse with water"],
      ["Colour", "Black"],
    ],
    fitment: specific("Select your vehicle before ordering \u2014 liners are moulded per model.", [
      { make: "Toyota", model: "Land Cruiser", yearFrom: 2022, yearTo: 2026 },
      { make: "Toyota", model: "Prado", yearFrom: 2018, yearTo: 2026 },
      { make: "Nissan", model: "Patrol", yearFrom: 2020, yearTo: 2026 },
      { make: "Lexus", model: "LX", yearFrom: 2022, yearTo: 2026 },
      { make: "Mitsubishi", model: "Pajero", yearFrom: 2016, yearTo: 2024 },
    ]),
    daysAgo: 20,
    featured: true,
    bestSeller: true,
    cost: 148,
    supplierSku: "CC-FL-TPE-21",
  },
  {
    slug: "cabincraft-nappa-seat-cover-set",
    name: "CabinCraft Nappa-Style Seat Cover Set",
    nameAr: "طقم أغطية مقاعد كابين كرافت بنمط النابا",
    category: "interior-accessories",
    brand: "CabinCraft",
    price: 1249,
    was: 1549,
    short: "Full set of perforated leatherette covers with airbag channels.",
    shortAr: "طقم كامل من الجلد الصناعي المثقب مع فتحات الوسائد الهوائية.",
    description:
      "A tailored set of perforated leatherette covers that lifts a worn interior without the cost of retrimming. The perforation matters in this climate: solid vinyl traps heat against your back, while perforated panels let the seat breathe. Side-airbag channels are stitched in so the airbag deploys through the cover as designed.",
    features: [
      "Perforated centre panels so seats breathe in summer",
      "Stitched side-airbag deployment channels",
      "Pre-cut openings for seat controls and headrest posts",
      "Full set: two fronts, rear bench, headrests and armrest",
      "Hook-and-loop plus elastic retention, no adhesive",
    ],
    specs: [
      ["Material", "Perforated PU leatherette over foam backing"],
      ["Set contents", "2 front, rear bench, 5 headrests, armrest cover"],
      ["Airbag compatible", "Yes \u2014 side-airbag channels stitched"],
      ["Colours", "Black with tan or grey stitching"],
      ["Fitting time", "Approximately 60\u201390 minutes"],
    ],
    fitment: specific("Tailored per model. Confirm your car before ordering.", [
      { make: "Toyota", model: "Land Cruiser", yearFrom: 2016, yearTo: 2026 },
      { make: "Nissan", model: "Patrol", yearFrom: 2018, yearTo: 2026 },
      { make: "Toyota", model: "Camry", yearFrom: 2018, yearTo: 2026 },
      { make: "Honda", model: "Accord", yearFrom: 2018, yearTo: 2025 },
    ]),
    daysAgo: 52,
    cost: 702,
    supplierSku: "CC-SC-NPA-44",
  },
  {
    slug: "cabincraft-magnetic-sun-shade-set",
    name: "CabinCraft Magnetic Sun Shade Set",
    nameAr: "طقم ستائر شمسية مغناطيسية كابين كرافت",
    category: "interior-accessories",
    brand: "CabinCraft",
    price: 159,
    short: "Custom-cut mesh shades that clip to the door frame magnetically.",
    shortAr: "ستائر شبكية مقصوصة حسب النوافذ تثبت مغناطيسياً.",
    description:
      "Mesh shades cut to the shape of each side window and held by magnets sewn into the border, so they attach to the painted door frame in seconds and come off just as fast. They cut glare and surface heat on rear passengers while still letting you see out \u2014 more practical day to day than a stick-on film.",
    features: [
      "Double-layer mesh blocks glare while keeping outward visibility",
      "Magnets sewn into the border \u2014 no suction cups to fall off",
      "Cut to each window's shape, covers the glass fully",
      "Windows still open and close with shades fitted",
      "Folds flat into the supplied pouch",
    ],
    specs: [
      ["Material", "Double-layer polyester mesh"],
      ["Attachment", "Sewn-in neodymium magnets"],
      ["Set contents", "4 side window shades, storage pouch"],
      ["Light reduction", "Manufacturer states up to 80% glare reduction"],
    ],
    fitment: specific("Cut per model so the mesh covers the whole window.", [
      { make: "Toyota", model: "Land Cruiser", yearFrom: 2016, yearTo: 2026 },
      { make: "Nissan", model: "Patrol", yearFrom: 2018, yearTo: 2026 },
      { make: "Toyota", model: "Prado", yearFrom: 2018, yearTo: 2026 },
    ]),
    daysAgo: 8,
    cost: 72,
    supplierSku: "CC-SH-MAG-09",
  },
  {
    slug: "cabincraft-memory-foam-lumbar-cushion",
    name: "CabinCraft Memory Foam Lumbar Cushion",
    nameAr: "وسادة دعم أسفل الظهر كابين كرافت",
    category: "interior-accessories",
    brand: "CabinCraft",
    price: 129,
    short: "Contoured lower-back support for long commutes.",
    shortAr: "دعامة مريحة لأسفل الظهر للرحلات الطويلة.",
    description:
      "A contoured memory-foam cushion that fills the gap between a car seat's backrest and the curve of your lower spine. If your commute involves sitting in traffic on the Corniche for an hour, this is the cheapest meaningful comfort upgrade available.",
    features: [
      "High-density memory foam holds its shape",
      "Breathable 3D mesh cover, removable and washable",
      "Adjustable strap fits most seat backs",
      "Works in the car, at a desk or on a flight",
    ],
    specs: [
      ["Material", "Memory foam with 3D mesh cover"],
      ["Dimensions", "36 \u00d7 33 \u00d7 10cm"],
      ["Cover", "Removable, machine washable"],
      ["Weight", "0.6kg"],
    ],
    fitment: universal("Fits any seat with a backrest and headrest posts."),
    daysAgo: 5,
    cost: 48,
    supplierSku: "CC-LC-MF-02",
  },

  /* --------------------------- Exterior Accessories -------------------- */
  {
    slug: "aeroline-all-season-car-cover",
    name: "Aeroline All-Season Car Cover",
    nameAr: "غطاء سيارة إيرولاين لجميع الفصول",
    category: "exterior-accessories",
    brand: "Aeroline",
    price: 389,
    short: "Breathable six-layer cover with UV-reflective outer shell.",
    shortAr: "غطاء من ست طبقات بسطح عاكس للأشعة فوق البنفسجية.",
    description:
      "A six-layer outdoor cover with a reflective outer face to reduce the surface temperature of paint parked in direct sun, and a soft inner fleece that won't mar clear coat. Breathable fabric is important here \u2014 a sealed plastic cover traps condensation against the paint, which is worse than no cover at all.",
    features: [
      "UV-reflective outer layer reduces paint surface temperature",
      "Breathable construction prevents trapped condensation",
      "Soft fleece lining, safe on clear coat",
      "Elasticated hem with underbody straps and lock grommets",
      "Packs into the supplied carry bag",
    ],
    specs: [
      ["Layers", "6"],
      ["Outer material", "UV-reflective polyester taffeta"],
      ["Lining", "Non-woven fleece"],
      ["Securing", "Elastic hem, 2 underbody straps, lock grommets"],
      ["Sizes", "Sedan, mid SUV, full-size SUV"],
    ],
    fitment: universal("Choose the size band that matches your vehicle's length."),
    daysAgo: 38,
    cost: 196,
    supplierSku: "AL-CC-6L-18",
  },
  {
    slug: "aeroline-carbon-look-mirror-caps",
    name: "Aeroline Carbon-Look Mirror Caps",
    nameAr: "أغطية مرايا إيرولاين بمظهر الكربون",
    category: "exterior-accessories",
    brand: "Aeroline",
    price: 249,
    short: "Clip-over mirror housings in hydro-dipped carbon finish.",
    shortAr: "أغطية مرايا بتقنية الطباعة المائية بمظهر الكربون.",
    description:
      "Clip-over caps that sit on top of the existing mirror housing, so nothing is cut or permanently changed and the original parts can go back on at resale. The carbon pattern is hydro-dipped and clear-coated rather than a printed vinyl wrap, so it doesn't lift at the edges.",
    features: [
      "Clips over the factory housing \u2014 fully reversible",
      "Hydro-dipped carbon pattern under UV clear coat",
      "No drilling, no adhesive on paint",
      "Sold as a left and right pair",
    ],
    specs: [
      ["Material", "ABS with hydro-dipped finish"],
      ["Finish", "Gloss carbon pattern, UV clear coat"],
      ["Fitting", "Clip-over, no tools"],
      ["Contents", "2 caps (left and right)"],
    ],
    fitment: specific("Model-specific mouldings. Confirm your car before ordering.", [
      { make: "Toyota", model: "Land Cruiser", yearFrom: 2022, yearTo: 2026 },
      { make: "Nissan", model: "Patrol", yearFrom: 2020, yearTo: 2026 },
    ]),
    stock: "low_stock",
    daysAgo: 64,
    cost: 118,
    supplierSku: "AL-MC-CF-30",
  },
  {
    slug: "aeroline-door-edge-guard-roll",
    name: "Aeroline Door Edge Guard Roll",
    nameAr: "شريط حماية حواف الأبواب إيرولاين",
    category: "exterior-accessories",
    brand: "Aeroline",
    price: 69,
    short: "5-metre U-channel trim that protects door edges in car parks.",
    shortAr: "شريط حماية بطول ٥ أمتار لحواف الأبواب في المواقف.",
    description:
      "A U-channel rubber trim that presses onto the edge of each door and absorbs the knock when a door swings into a wall or the car beside you. Five metres covers four doors on most cars. It's the cheapest way to avoid the paint chips that mount up in multi-storey parking.",
    features: [
      "5-metre roll covers four doors on most vehicles",
      "Push-on U-channel with internal metal core for grip",
      "Trims to length with scissors",
      "No adhesive on paint",
    ],
    specs: [
      ["Length", "5 metres"],
      ["Channel width", "Fits panel edges 0.8\u20132.0mm"],
      ["Material", "EPDM rubber with steel core"],
      ["Colours", "Black, carbon pattern, chrome"],
    ],
    fitment: universal("Fits any vehicle with standard-gauge door edges."),
    daysAgo: 25,
    cost: 22,
    supplierSku: "AL-DG-5M-04",
  },

  /* ------------------------------ Car Lighting ------------------------- */
  {
    slug: "lumenix-h11-led-headlight-pair",
    name: "Lumenix H11 LED Headlight Bulbs (Pair)",
    nameAr: "لمبات ليد لومينكس H11 (زوج)",
    category: "car-lighting",
    brand: "Lumenix",
    price: 299,
    was: 379,
    short: "6000K LED upgrade with active fan cooling.",
    shortAr: "ترقية ليد بدرجة 6000K مع تبريد نشط بمروحة.",
    description:
      "An LED replacement for H11 halogen bulbs, with a ball-bearing fan rather than passive heatsink fins. Active cooling is what keeps LED output stable in 45\u00b0C ambient air \u2014 passive bulbs dim measurably once the headlight housing heats up. Beam cut-off is maintained by matching the LED chip position to the original filament position.",
    features: [
      "6000K white output, manufacturer-stated 12,000 lumens per pair",
      "Ball-bearing cooling fan rated 50,000 hours",
      "LED chips positioned to match halogen filament geometry",
      "CANbus-ready driver reduces dashboard error warnings",
      "Plug-and-play into the factory H11 socket",
    ],
    specs: [
      ["Fitting", "H11"],
      ["Colour temperature", "6000K"],
      ["Stated output", "12,000 lumens per pair"],
      ["Cooling", "Active ball-bearing fan"],
      ["Voltage", "9\u201332V DC"],
      ["Stated lifespan", "50,000 hours"],
    ],
    fitment: universal(
      "Fits vehicles using H11 low or high beam. Check your bulb size before ordering \u2014 projector housings give the cleanest beam pattern.",
    ),
    daysAgo: 15,
    featured: true,
    bestSeller: true,
    cost: 142,
    supplierSku: "LMX-H11-6K-12",
  },
  {
    slug: "lumenix-ambient-fibre-optic-kit",
    name: "Lumenix Ambient Fibre-Optic Kit",
    nameAr: "طقم إضاءة محيطية بالألياف الضوئية لومينكس",
    category: "car-lighting",
    brand: "Lumenix",
    price: 219,
    short: "App-controlled RGB fibre strip for dash and door trims.",
    shortAr: "شريط ألياف RGB يُتحكم به عبر التطبيق للطبلون والأبواب.",
    description:
      "A fibre-optic strand tucked into the gap between dashboard and door trims, lit from one end by an RGB module. Because the light source sits in a single hidden box, there are no visible LED hot spots along the run \u2014 it reads as a continuous line, which is what makes factory ambient lighting look expensive.",
    features: [
      "6 metres of fibre strand, enough for dash and all four doors",
      "App and remote control over colour, brightness and effects",
      "Music-reactive mode driven by the cabin microphone",
      "Single hidden light module \u2014 no visible LED dots",
      "USB powered",
    ],
    specs: [
      ["Fibre length", "6 metres"],
      ["Control", "Bluetooth app and IR remote"],
      ["Power", "USB-A, 5V"],
      ["Colours", "16 million RGB"],
      ["Modes", "Static, breathe, music-reactive"],
    ],
    fitment: universal("Fits any interior with trim seams. Tucks in with the supplied tool."),
    daysAgo: 18,
    featured: true,
    cost: 95,
    supplierSku: "LMX-AMB-FO6-21",
  },
  {
    slug: "lumenix-22-inch-led-light-bar",
    name: 'Lumenix 22" Dual-Row LED Light Bar',
    nameAr: "كشاف ليد لومينكس 22 بوصة بصفين",
    category: "car-lighting",
    brand: "Lumenix",
    price: 549,
    short: "Combo spot and flood bar for off-road night driving.",
    shortAr: "كشاف مزدوج للإضاءة البعيدة والواسعة للقيادة الليلية الوعرة.",
    description:
      "A dual-row bar with spot optics in the centre and flood optics at the ends, which is the combination that actually works in the desert: distance down the track plus width to pick up a dune edge at the sides. The housing is die-cast aluminium so it sheds heat, and the lens is polycarbonate so a stone chip doesn't shatter it.",
    features: [
      "Combo beam \u2014 spot centre, flood outer",
      "Die-cast aluminium housing with cooling fins",
      "IP68-rated against dust and water ingress",
      "Adjustable steel mounting brackets",
      "Wiring harness with relay, fuse and switch included",
    ],
    specs: [
      ["Length", "22 inches"],
      ["Stated output", "12,000 lumens"],
      ["Power draw", "120W"],
      ["Beam pattern", "Combo (spot + flood)"],
      ["Voltage", "10\u201330V DC"],
      ["Ingress rating", "IP68"],
    ],
    fitment: universal(
      "Universal brackets suit most bull bars and roof racks. Check local regulations \u2014 auxiliary driving lights must be covered or switched off on public roads.",
    ),
    daysAgo: 70,
    cost: 298,
    supplierSku: "LMX-LB22-DR-55",
  },

  /* ---------------------------- Phone & Charging ----------------------- */
  {
    slug: "gripwave-magsafe-vent-mount",
    name: "GripWave MagSafe Vent Mount",
    nameAr: "حامل جريب ويف المغناطيسي لفتحة التكييف",
    category: "phone-charging",
    brand: "GripWave",
    price: 119,
    short: "Magnetic phone mount with a reinforced vent clamp.",
    shortAr: "حامل هاتف مغناطيسي بمشبك معزز لفتحة التكييف.",
    description:
      "A magnet array strong enough to hold a large phone over speed bumps, on a clamp that grips the vent blade from both sides rather than hanging off it. The common failure of cheap vent mounts is the clamp levering a blade out of its socket; the twin-jaw design here spreads that load.",
    features: [
      "N52 magnet array compatible with MagSafe and magnetic cases",
      "Twin-jaw vent clamp spreads load across the blade",
      "360\u00b0 rotation for portrait or landscape",
      "Aluminium body with silicone contact pads",
      "Holds phones up to 7 inches",
    ],
    specs: [
      ["Magnet type", "N52 neodymium array"],
      ["Compatibility", "MagSafe iPhones, or any phone with a magnetic ring"],
      ["Rotation", "360\u00b0"],
      ["Material", "Aluminium with silicone pads"],
      ["Max phone size", "7 inches"],
    ],
    fitment: universal("Fits horizontal or vertical vent blades up to 8mm thick."),
    daysAgo: 10,
    featured: true,
    bestSeller: true,
    cost: 41,
    supplierSku: "GW-MSV-01",
  },
  {
    slug: "voltiq-67w-dual-usbc-charger",
    name: "Voltiq 67W Dual USB-C Car Charger",
    nameAr: "شاحن فولتيك 67 واط بمنفذين USB-C",
    category: "phone-charging",
    brand: "Voltiq",
    price: 139,
    was: 169,
    short: "Charges a laptop and a phone from one 12V socket.",
    shortAr: "يشحن حاسوباً محمولاً وهاتفاً من مقبس 12 فولت واحد.",
    description:
      "A gallium-nitride charger that delivers a genuine 67W, enough to charge a laptop at useful speed from the car while a phone fast-charges alongside. GaN internals run cooler and smaller than silicon, which matters in a device sitting in a hot cabin.",
    features: [
      "67W total: 45W + 22W, or 67W from a single port",
      "GaN internals run cooler than conventional chargers",
      "Supports USB Power Delivery 3.0 and PPS",
      "Over-current, over-voltage and thermal protection",
      "Low-profile body sits almost flush with the socket",
    ],
    specs: [
      ["Total output", "67W"],
      ["Ports", "2 \u00d7 USB-C"],
      ["Protocols", "USB PD 3.0, PPS, QC 4+"],
      ["Input", "12\u201324V DC"],
      ["Technology", "Gallium nitride (GaN)"],
    ],
    fitment: universal("Fits any 12V or 24V cigarette-lighter socket."),
    daysAgo: 22,
    bestSeller: true,
    cost: 54,
    supplierSku: "VQ-C67-2C-08",
  },
  {
    slug: "voltiq-braided-usbc-cable-2m",
    name: "Voltiq Braided USB-C Cable 2m",
    nameAr: "كابل فولتيك مجدول USB-C بطول مترين",
    category: "phone-charging",
    brand: "Voltiq",
    price: 59,
    short: "100W-rated nylon-braided cable, long enough for rear seats.",
    shortAr: "كابل مجدول بتحمل 100 واط، بطول يكفي المقاعد الخلفية.",
    description:
      "A two-metre braided cable rated for 100W charging and 480Mbps data. Two metres is the length that actually reaches a rear passenger from a front socket, which is the reason most one-metre cables end up replaced.",
    features: [
      "100W / 5A rated with built-in E-marker chip",
      "Nylon braid with reinforced strain relief",
      "2 metres \u2014 reaches rear seats from a front socket",
      "480Mbps data transfer",
    ],
    specs: [
      ["Length", "2 metres"],
      ["Max power", "100W (20V / 5A)"],
      ["Data rate", "480Mbps"],
      ["Connectors", "USB-C to USB-C"],
      ["Jacket", "Nylon braid"],
    ],
    fitment: universal("Works with any USB-C device and USB-C charger."),
    daysAgo: 3,
    cost: 18,
    supplierSku: "VQ-CBL-2M-C",
  },
  {
    slug: "gripwave-wireless-charging-cradle",
    name: "GripWave 15W Auto-Clamp Charging Cradle",
    nameAr: "حامل شحن لاسلكي جريب ويف 15 واط بإغلاق تلقائي",
    category: "phone-charging",
    brand: "GripWave",
    price: 229,
    short: "Motorised arms close on your phone and charge at 15W.",
    shortAr: "أذرع آلية تُطبق على الهاتف وتشحنه بقوة 15 واط.",
    description:
      "Infrared sensors detect your hand approaching, the arms open, and they close again once the phone is seated \u2014 so you can dock one-handed without looking away from the road. Charging is 15W Qi with a cooling fan behind the pad to stop the phone throttling in summer.",
    features: [
      "Motorised auto-clamping arms with infrared hand detection",
      "15W Qi fast wireless charging",
      "Internal cooling fan reduces heat throttling",
      "Vent, dash and windscreen mounts all included",
      "Foreign-object detection shuts off on metal contact",
    ],
    specs: [
      ["Charging output", "15W / 10W / 7.5W / 5W"],
      ["Input", "USB-C, 9V 2A minimum"],
      ["Clamping", "Motorised, infrared triggered"],
      ["Cooling", "Internal fan"],
      ["Mounts included", "Vent clip, adhesive dash base, suction cup"],
    ],
    fitment: universal("Fits Qi-compatible phones 58\u201389mm wide, cases up to 5mm."),
    daysAgo: 33,
    cost: 102,
    supplierSku: "GW-WC15A-14",
  },

  /* ------------------------ Car Cleaning & Care ------------------------ */
  {
    slug: "pristine-ceramic-coating-kit",
    name: "Pristine 9H Ceramic Coating Kit",
    nameAr: "طقم طلاء سيراميك بريستين 9H",
    category: "car-cleaning-care",
    brand: "Pristine",
    price: 419,
    short: "SiO2 coating with prep spray, applicator and cloths.",
    shortAr: "طلاء SiO2 مع بخاخ تحضير وأداة تطبيق وفوط.",
    description:
      "A silicon-dioxide coating that cures to a hard hydrophobic layer over your clear coat, so dust rinses off instead of bonding. In a climate where cars are washed constantly and still look dusty by afternoon, the practical gain is that each wash gets much quicker.",
    features: [
      "SiO2 formula, manufacturer-stated 9H cured hardness",
      "Strong water and dust beading reduces wash frequency",
      "Complete kit \u2014 prep spray, coating, block applicator, suede and buff cloths",
      "Manufacturer states up to 24 months durability with correct prep",
      "Safe on paint, glass, wheels and trim",
    ],
    specs: [
      ["Coating volume", "50ml \u2014 covers one mid-size vehicle"],
      ["Stated hardness", "9H"],
      ["Stated durability", "Up to 24 months"],
      ["Cure time", "Touch dry 1 hour, full cure 24 hours"],
      [
        "Kit contents",
        "Coating, prep spray, applicator block, 6 suede cloths, 2 buff towels",
      ],
    ],
    fitment: universal("Safe on all automotive clear coats, glass and plastic trim."),
    daysAgo: 28,
    featured: true,
    cost: 206,
    supplierSku: "PR-CC9H-50",
  },
  {
    slug: "pristine-cordless-car-vacuum",
    name: "Pristine Cordless Car Vacuum 16kPa",
    nameAr: "مكنسة بريستين اللاسلكية للسيارة 16 كيلوباسكال",
    category: "car-cleaning-care",
    brand: "Pristine",
    price: 269,
    was: 329,
    short: "Handheld vacuum with crevice and brush tools.",
    shortAr: "مكنسة يدوية مع فوهة ضيقة وفرشاة.",
    description:
      "A handheld vacuum with enough suction to lift sand out of carpet pile, which is the only test that matters here. It runs cordless off a removable battery and the filter rinses under a tap rather than needing replacement bags.",
    features: [
      "16kPa suction lifts embedded sand from carpet",
      "Removable 2000mAh battery, roughly 25 minutes of run time",
      "Washable HEPA filter \u2014 no bags to buy",
      "Crevice tool, brush head and extension hose included",
      "LED work light in the nozzle",
    ],
    specs: [
      ["Suction", "16kPa"],
      ["Battery", "2000mAh removable"],
      ["Run time", "Approximately 25 minutes"],
      ["Charge time", "3 hours via USB-C"],
      ["Dust capacity", "500ml"],
      ["Filter", "Washable HEPA"],
    ],
    fitment: universal("Not vehicle-specific."),
    daysAgo: 41,
    bestSeller: true,
    cost: 128,
    supplierSku: "PR-VAC16-03",
  },
  {
    slug: "pristine-interior-detailing-bundle",
    name: "Pristine Interior Detailing Bundle",
    nameAr: "حزمة بريستين للعناية الداخلية",
    category: "car-cleaning-care",
    brand: "Pristine",
    price: 189,
    short: "Cleaner, leather conditioner, glass spray and microfibres.",
    shortAr: "منظف، ملمّع جلد، منظف زجاج وفوط ميكروفايبر.",
    description:
      "A sensible interior set: an all-purpose cleaner for plastics, a conditioner for leather and leatherette, a streak-free glass spray and four microfibre cloths. The dressings are matte-finish, so the dashboard doesn't end up glossy enough to reflect into the windscreen.",
    features: [
      "Matte finish \u2014 no windscreen glare from a glossy dash",
      "pH-balanced leather conditioner with UV inhibitors",
      "Ammonia-free glass cleaner, safe on tinted film",
      "Four colour-coded microfibre cloths and a detailing brush",
    ],
    specs: [
      ["Contents", "500ml APC, 250ml leather conditioner, 500ml glass cleaner"],
      ["Cloths", "4 \u00d7 400gsm microfibre, 1 detailing brush"],
      ["Finish", "Matte"],
      ["Tint safe", "Yes \u2014 ammonia free"],
    ],
    fitment: universal("Safe on plastic, vinyl, leatherette, leather and tinted glass."),
    daysAgo: 48,
    cost: 88,
    supplierSku: "PR-INT-BDL-07",
  },

  /* ------------------------------ 4x4 & Off-Road ----------------------- */
  {
    slug: "trailforge-recovery-tracks-pair",
    name: "TrailForge Recovery Tracks (Pair)",
    nameAr: "ألواح إنقاذ تريل فورج (زوج)",
    category: "offroad-4x4",
    brand: "TrailForge",
    price: 599,
    short: "Nylon sand ladders with replaceable traction lugs.",
    shortAr: "ألواح رملية من النايلون بأسنان جر قابلة للاستبدال.",
    description:
      "Reinforced nylon tracks for getting a bogged vehicle out of soft sand. These are the single most useful thing to carry on a dune trip \u2014 more useful than a winch for most people, because they work alone with no second vehicle and no anchor point. The lugs are replaceable, so a spun tyre doesn't write off the whole board.",
    features: [
      "Glass-reinforced nylon \u2014 flexes rather than snapping in heat",
      "Replaceable traction lugs",
      "Nestable pair with carry handles",
      "Manufacturer-stated 4-tonne load rating per track",
      "Mounting holes for roof rack or bar-mount pins",
    ],
    specs: [
      ["Length", "1150mm"],
      ["Width", "330mm"],
      ["Stated load rating", "4 tonnes per track"],
      ["Material", "Glass-reinforced nylon"],
      ["Weight", "3.6kg each"],
      ["Contents", "2 tracks, carry handles"],
    ],
    fitment: universal("Not vehicle-specific. Suits any 4x4, SUV or van."),
    daysAgo: 35,
    featured: true,
    bestSeller: true,
    cost: 318,
    supplierSku: "TF-RT1150-02",
  },
  {
    slug: "trailforge-digital-tyre-deflator",
    name: "TrailForge Digital Tyre Deflator",
    nameAr: "جهاز تفريغ إطارات رقمي تريل فورج",
    category: "offroad-4x4",
    brand: "TrailForge",
    price: 179,
    short: "Deflates to a preset pressure and stops automatically.",
    shortAr: "يفرّغ الإطار حتى ضغط محدد ثم يتوقف تلقائياً.",
    description:
      "Screw it onto the valve, set the target pressure, and it bleeds the tyre down and stops on its own \u2014 so you can work around four tyres instead of crouching at each one with a gauge. Airing down before driving on sand is the difference between floating over it and digging into it.",
    features: [
      "Set a target pressure and it stops there automatically",
      "Digital gauge reading in PSI, BAR and kPa",
      "Brass valve body with knurled grip",
      "Deflates a 33-inch tyre from 35 to 18 PSI in roughly 40 seconds",
      "Hard storage case included",
    ],
    specs: [
      ["Pressure range", "0\u201360 PSI"],
      ["Accuracy", "\u00b10.5 PSI (manufacturer stated)"],
      ["Units", "PSI / BAR / kPa"],
      ["Body", "Brass with ABS housing"],
      ["Power", "2 \u00d7 AAA batteries (included)"],
    ],
    fitment: universal("Fits standard Schrader valves."),
    daysAgo: 16,
    cost: 76,
    supplierSku: "TF-DEF-D60-05",
  },
  {
    slug: "trailforge-snatch-strap-9t",
    name: "TrailForge 9T Kinetic Snatch Strap",
    nameAr: "حبل سحب حركي تريل فورج 9 طن",
    category: "offroad-4x4",
    brand: "TrailForge",
    price: 349,
    short: "9-metre elasticated recovery strap with reinforced eyes.",
    shortAr: "حبل إنقاذ مطاطي بطول ٩ أمتار بعيون معززة.",
    description:
      "An elasticated nylon strap that stores energy as the recovery vehicle pulls away and releases it to free a stuck vehicle. It must be used with rated recovery points \u2014 never a tow ball or a tie-down eye \u2014 because a strap failing under load is genuinely dangerous. A safety guide is included in the pack.",
    features: [
      "Manufacturer-stated 9-tonne minimum breaking strength",
      "9 metres long with 20% elongation under load",
      "Reinforced protective sleeves at both eyes",
      "Heavy-duty storage bag with printed safety guidance",
    ],
    specs: [
      ["Stated breaking strength", "9,000kg"],
      ["Length", "9 metres"],
      ["Width", "60mm"],
      ["Elongation", "Approximately 20%"],
      ["Material", "Nylon webbing"],
    ],
    fitment: universal(
      "For use only with rated recovery points. Never attach to a tow ball, tie-down point or towing eye not rated for recovery.",
    ),
    stock: "low_stock",
    daysAgo: 62,
    cost: 186,
    supplierSku: "TF-SS9T-09",
  },
  {
    slug: "trailforge-roof-cargo-basket",
    name: "TrailForge Steel Roof Cargo Basket",
    nameAr: "حمّالة سقف فولاذية تريل فورج",
    category: "offroad-4x4",
    brand: "TrailForge",
    price: 1189,
    short: "Powder-coated luggage basket with wind fairing.",
    shortAr: "حمّالة أمتعة مطلية بالبودرة مع عاكس هواء.",
    description:
      "A welded steel basket for roof-mounted luggage, with a front fairing that cuts the wind noise an open basket otherwise generates at highway speed. Powder coating over the welds is what keeps it from rusting at the joints, which is where cheap baskets fail first.",
    features: [
      "Welded steel with powder-coated finish over the welds",
      "Front wind fairing reduces highway noise",
      "Manufacturer-stated 68kg dynamic load rating",
      "Fits most factory crossbars and roof rails",
      "Tie-down points along all four sides",
    ],
    specs: [
      ["Dimensions", "1270 \u00d7 1016 \u00d7 165mm"],
      ["Stated load rating", "68kg dynamic"],
      ["Material", "Powder-coated steel"],
      ["Weight", "19kg"],
      ["Fitting", "U-bolts for crossbars 25\u201375mm"],
    ],
    fitment: universal(
      "Fits most crossbars 25\u201375mm wide. Always check your vehicle's own roof load limit \u2014 it is usually lower than the basket's rating.",
    ),
    daysAgo: 75,
    cost: 672,
    supplierSku: "TF-RB1270-01",
  },

  /* -------------------------- Smart Car Gadgets ------------------------ */
  {
    slug: "sentinel-gps-vehicle-tracker",
    name: "Sentinel GPS Vehicle Tracker",
    nameAr: "جهاز تتبع سنتينل GPS",
    category: "smart-car-gadgets",
    brand: "Sentinel",
    price: 399,
    short: "Hardwired tracker with live location and geofence alerts.",
    shortAr: "جهاز تتبع موصول بالكهرباء مع تنبيهات المواقع الجغرافية.",
    description:
      "A hardwired GPS tracker that reports live position to a phone app and raises an alert when the vehicle leaves or enters an area you've drawn. Because it's wired into the ignition circuit rather than battery-powered, it doesn't need recharging and keeps reporting if the vehicle is moved without the key.",
    features: [
      "Live location tracking with 10-second refresh",
      "Draw geofences and get entry and exit alerts",
      "90-day trip history",
      "Backup battery keeps reporting if main power is cut",
      "Ignition, over-speed and tow-away alerts",
    ],
    specs: [
      ["Positioning", "GPS + GLONASS"],
      ["Network", "4G LTE with 2G fallback"],
      ["Refresh rate", "10 seconds while moving"],
      ["Backup battery", "500mAh"],
      ["Installation", "Hardwired to 12V ignition circuit"],
      ["Subscription", "SIM data plan required, sold separately"],
    ],
    fitment: universal(
      "Fits any 12V/24V vehicle. Professional installation recommended. Requires a local data SIM, which is not included.",
    ),
    daysAgo: 26,
    featured: true,
    cost: 212,
    supplierSku: "SNT-GPS4G-11",
  },
  {
    slug: "sentinel-obd2-diagnostic-reader",
    name: "Sentinel OBD2 Bluetooth Diagnostic Reader",
    nameAr: "جهاز فحص سنتينل OBD2 بالبلوتوث",
    category: "smart-car-gadgets",
    brand: "Sentinel",
    price: 149,
    was: 199,
    short: "Reads and clears fault codes from your phone.",
    shortAr: "يقرأ أكواد الأعطال ويمسحها من هاتفك.",
    description:
      "Plugs into the OBD2 port under the dashboard and pairs with a phone app to read the fault code behind a check-engine light, clear it once fixed, and show live engine data. Worth having before a workshop visit, so you arrive knowing roughly what the code is.",
    features: [
      "Reads and clears engine fault codes",
      "Live data: coolant temperature, RPM, fuel trim, battery voltage",
      "Emissions readiness check",
      "Works with common free OBD2 apps on iOS and Android",
      "Low-draw sleep mode when the engine is off",
    ],
    specs: [
      ["Protocol support", "All OBD2 protocols including CAN"],
      ["Connection", "Bluetooth 4.0 LE"],
      ["Compatibility", "iOS and Android"],
      ["Port", "16-pin OBD2"],
      ["Standby draw", "Under 10mA"],
    ],
    fitment: universal(
      "Fits petrol vehicles from 2001 and diesel vehicles from 2004 onward, which is when the OBD2 port became standard. Some manufacturer-specific systems need the brand's own tool.",
    ),
    daysAgo: 14,
    bestSeller: true,
    cost: 52,
    supplierSku: "SNT-OBD-BT4-06",
  },
  {
    slug: "sentinel-hud-speed-projector",
    name: "Sentinel HUD Speed Projector",
    nameAr: "عارض سرعة سنتينل على الزجاج الأمامي",
    category: "smart-car-gadgets",
    brand: "Sentinel",
    price: 259,
    short: "Projects speed and RPM onto the windscreen from the OBD2 port.",
    shortAr: "يعرض السرعة ودورات المحرك على الزجاج الأمامي عبر منفذ OBD2.",
    description:
      "A head-up display that takes speed and engine data straight from the OBD2 port and projects it into your line of sight, so checking your speed doesn't mean looking down. Auto-dimming keeps it readable in full sun without being blinding after dark.",
    features: [
      "Reads true speed from the OBD2 port, not GPS",
      "Shows speed, RPM, coolant temperature and battery voltage",
      "Ambient light sensor dims the display automatically",
      "Over-speed alarm with adjustable threshold",
      "Reflective film included for non-coated windscreens",
    ],
    specs: [
      ["Data source", "OBD2 port"],
      ["Display", "5.5-inch projected area"],
      ["Brightness", "Auto-dimming via ambient sensor"],
      ["Readouts", "Speed, RPM, coolant temp, voltage, trip distance"],
      ["Power", "OBD2 port"],
    ],
    fitment: universal("Fits OBD2-equipped vehicles \u2014 petrol from 2001, diesel from 2004."),
    stock: "preorder",
    daysAgo: 6,
    cost: 108,
    supplierSku: "SNT-HUD-OB5-02",
  },

  /* ---------------------------- Car Organizers ------------------------- */
  {
    slug: "stowkit-collapsible-boot-organiser",
    name: "StowKit Collapsible Boot Organiser",
    nameAr: "منظم صندوق قابل للطي ستو كيت",
    category: "car-organizers",
    brand: "StowKit",
    price: 139,
    short: "Three-compartment boot box that folds flat.",
    shortAr: "صندوق تنظيم بثلاث حجرات يُطوى بالكامل.",
    description:
      "A stiffened fabric box with movable dividers that stops shopping sliding around the boot, and folds flat against the side when you need the full load space back. The base is non-slip, so it stays where you put it.",
    features: [
      "Three compartments with repositionable dividers",
      "Folds flat when not needed",
      "Non-slip base plus hook-and-loop floor anchors",
      "Side mesh pockets and a reinforced carry handle",
      "Wipe-clean 600D fabric",
    ],
    specs: [
      ["Dimensions", "60 \u00d7 35 \u00d7 30cm"],
      ["Folded depth", "6cm"],
      ["Material", "600D polyester with stiffened panels"],
      ["Load capacity", "25kg"],
    ],
    fitment: universal("Fits any boot wider than 62cm."),
    daysAgo: 19,
    cost: 46,
    supplierSku: "SK-BO-3C-04",
  },
  {
    slug: "stowkit-seat-gap-filler-pair",
    name: "StowKit Seat Gap Filler (Pair)",
    nameAr: "سادّ فجوة المقعد ستو كيت (زوج)",
    category: "car-organizers",
    brand: "StowKit",
    price: 79,
    short: "Blocks the gap beside the seat and adds a side pocket.",
    shortAr: "يسد الفجوة بجانب المقعد ويضيف جيباً جانبياً.",
    description:
      "Fills the slot between seat and centre console where phones and cards disappear, and adds a small lined pocket on top. It is a small problem that costs a lot of fishing-around time, and this is the fix.",
    features: [
      "Blocks the seat-to-console gap on both sides",
      "Lined pocket for a phone, cards or sunglasses",
      "PU leather finish matches most dark interiors",
      "Slides in without tools",
    ],
    specs: [
      ["Contents", "2 fillers (left and right)"],
      ["Length", "58cm each"],
      ["Material", "PU leather over foam core"],
      ["Colour", "Black"],
    ],
    fitment: universal(
      "Fits most front seats. Not suitable where a seat-mounted airbag sits in the inner bolster \u2014 check your seat labels.",
    ),
    daysAgo: 11,
    cost: 24,
    supplierSku: "SK-GF-2PK-01",
  },
  {
    slug: "stowkit-headrest-hook-organiser",
    name: "StowKit Headrest Hook Organiser",
    nameAr: "منظم معلق على مسند الرأس ستو كيت",
    category: "car-organizers",
    brand: "StowKit",
    price: 95,
    short: "Rear-seat caddy with tablet holder and bag hooks.",
    shortAr: "حقيبة للمقعد الخلفي مع حامل جهاز لوحي وخطافات.",
    description:
      "Hangs off the front headrest posts to give rear passengers somewhere to put bottles, tissues and a tablet. The tablet sleeve has a clear window so a film can be watched through it \u2014 which, on a drive to Al Khor with kids in the back, earns its place.",
    features: [
      "Clear-window tablet sleeve for screens up to 11 inches",
      "Insulated bottle pockets and tissue slot",
      "Two load-bearing bag hooks",
      "Adjustable straps fit most headrest posts",
      "Wipe-clean lining",
    ],
    specs: [
      ["Tablet size", "Up to 11 inches"],
      ["Pockets", "6 including 2 insulated bottle pockets"],
      ["Hook rating", "5kg per hook"],
      ["Material", "Water-resistant Oxford fabric"],
    ],
    fitment: universal("Fits vehicles with removable or post-mounted headrests."),
    daysAgo: 29,
    cost: 31,
    supplierSku: "SK-HR-ORG-12",
  },

  /* -------------------------- Safety & Emergency ----------------------- */
  {
    slug: "guardian-2000a-jump-starter",
    name: "Guardian 2000A Jump Starter & Power Bank",
    nameAr: "جهاز تشغيل جارديان 2000 أمبير وبنك طاقة",
    category: "safety-emergency",
    brand: "Guardian",
    price: 459,
    was: 549,
    short: "Starts petrol and diesel engines, charges phones, lights the way.",
    shortAr: "يشغّل محركات البنزين والديزل، يشحن الهواتف ويضيء.",
    description:
      "A 2000A lithium jump starter that will turn over a large petrol V8 or a diesel from flat, which covers the Land Cruisers and Patrols most people here are driving. It doubles as a 20,000mAh power bank with an LED work light, and the clamps have reverse-polarity protection so a wrong connection beeps instead of sparking.",
    features: [
      "2000A peak \u2014 starts petrol up to 8.0L and diesel up to 6.5L",
      "20,000mAh power bank with USB-C in and out",
      "Reverse-polarity and short-circuit protected clamps",
      "LED work light with strobe and SOS modes",
      "Holds charge for months between uses",
    ],
    specs: [
      ["Peak current", "2000A"],
      ["Capacity", "20,000mAh / 74Wh"],
      ["Engine rating", "Petrol up to 8.0L, diesel up to 6.5L"],
      ["Outputs", "USB-C PD 60W, USB-A QC 3.0, 12V jump port"],
      ["Recharge time", "Approximately 3 hours via USB-C"],
      ["Operating temperature", "-20\u00b0C to 60\u00b0C"],
    ],
    fitment: universal("Fits any 12V petrol or diesel vehicle within the stated engine sizes."),
    daysAgo: 9,
    featured: true,
    bestSeller: true,
    cost: 248,
    supplierSku: "GD-JS2000-08",
  },
  {
    slug: "guardian-digital-tyre-inflator",
    name: "Guardian Digital Tyre Inflator",
    nameAr: "منفاخ إطارات رقمي جارديان",
    category: "safety-emergency",
    brand: "Guardian",
    price: 239,
    short: "Preset-pressure compressor that shuts off on its own.",
    shortAr: "ضاغط هواء بضغط محدد مسبقاً يتوقف تلقائياً.",
    description:
      "Set the pressure you want, press start, and it fills the tyre and stops. The metal cylinder head is the detail that matters \u2014 plastic-bodied compressors overheat and cut out partway through a second tyre, which is exactly when you need them.",
    features: [
      "Set a target pressure and it shuts off automatically",
      "Metal cylinder head resists heat soak across multiple tyres",
      "Inflates a 265/65R17 from 20 to 35 PSI in roughly 4 minutes",
      "Built-in LED light and 3.5m power cable",
      "Ball, bike and inflatable nozzles included",
    ],
    specs: [
      ["Max pressure", "150 PSI"],
      ["Flow rate", "35 litres per minute"],
      ["Power", "12V DC via cigarette socket, 120W"],
      ["Cable length", "3.5 metres"],
      ["Display", "Digital, PSI / BAR / kPa / KG/CM\u00b2"],
    ],
    fitment: universal("Fits any 12V socket. Not suitable for truck tyres above 150 PSI."),
    daysAgo: 24,
    bestSeller: true,
    cost: 112,
    supplierSku: "GD-INF-150-02",
  },
  {
    slug: "guardian-roadside-emergency-kit",
    name: "Guardian Roadside Emergency Kit",
    nameAr: "طقم طوارئ الطريق جارديان",
    category: "safety-emergency",
    brand: "Guardian",
    price: 199,
    short: "Triangle, first-aid, jumper leads, torch and tools in one bag.",
    shortAr: "مثلث، إسعافات أولية، كابلات، كشاف وأدوات في حقيبة واحدة.",
    description:
      "A single bag holding the things you only want once: a reflective warning triangle, a first-aid pouch, jumper leads, a torch, gloves, a tow rope and a combined seatbelt cutter and window breaker. Keep it in the boot and forget about it.",
    features: [
      "Reflective warning triangle and high-visibility vest",
      "First-aid pouch with dressings, wipes and tape",
      "2.5m jumper leads and a 3-tonne tow rope",
      "Seatbelt cutter and window-breaking hammer",
      "LED torch, gloves, cable ties and a tyre gauge",
    ],
    specs: [
      ["Pieces", "48"],
      ["Bag dimensions", "38 \u00d7 25 \u00d7 15cm"],
      ["Jumper leads", "2.5m, 300A"],
      ["Tow rope", "3 tonne"],
      ["Torch", "LED, 3 \u00d7 AAA (included)"],
    ],
    fitment: universal("Not vehicle-specific."),
    daysAgo: 55,
    cost: 92,
    supplierSku: "GD-EK48-01",
  },
  {
    slug: "guardian-window-breaker-keychain",
    name: "Guardian Window Breaker Keychain",
    nameAr: "ميدالية كسر الزجاج جارديان",
    category: "safety-emergency",
    brand: "Guardian",
    price: 45,
    short: "Spring-loaded glass punch and seatbelt cutter on a keyring.",
    shortAr: "أداة كسر زجاج بزنبرك وقاطع حزام على ميدالية.",
    description:
      "A spring-loaded punch that shatters tempered side glass with a press rather than a swing, plus a recessed blade for cutting a jammed seatbelt. Small enough to live on a keyring, which is the point \u2014 a tool in the boot is no use to someone sitting in the driver's seat.",
    features: [
      "Spring-loaded tungsten punch \u2014 works with one hand, no swing needed",
      "Recessed seatbelt blade stays safe to carry",
      "Fits on a keyring so it is always within reach",
      "Aluminium body, 38g",
    ],
    specs: [
      ["Punch tip", "Tungsten carbide, spring loaded"],
      ["Cutter", "Recessed stainless blade"],
      ["Body", "Anodised aluminium"],
      ["Weight", "38g"],
    ],
    fitment: universal(
      "Works on tempered side and rear glass only. Laminated windscreens \u2014 and some laminated side windows on newer cars \u2014 cannot be broken this way.",
    ),
    daysAgo: 2,
    cost: 14,
    supplierSku: "GD-WB-KC-03",
  },
];

export const PRODUCTS: Product[] = SEEDS.map(build);

export const PRODUCT_BY_SLUG = new Map(PRODUCTS.map((p) => [p.slug, p]));
export const PRODUCT_BY_ID = new Map(PRODUCTS.map((p) => [p.id, p]));

export const BRANDS: string[] = Array.from(new Set(PRODUCTS.map((p) => p.brand))).sort();

export const PRICE_BOUNDS = {
  min: Math.min(...PRODUCTS.map((p) => p.price)),
  max: Math.max(...PRODUCTS.map((p) => p.price)),
};
