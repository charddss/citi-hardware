// ---------------------------------------------------------------------------
// SAMPLE HARDWARE PRODUCT DATA - DEVELOPMENT / DEMONSTRATION ONLY.
// Clearly labeled sample records (products.is_sample = true in the database).
// Replace or supplement with authorized CitiHardware inventory records.
// Prices are illustrative Philippine-peso amounts, NOT official store prices.
//
// This module is the single source of truth for:
//   * supabase/migrations/0008_seed.sql  (via npm run seed:sql)
//   * the browser demo-mode backend (when Supabase keys are absent)
// ---------------------------------------------------------------------------

/**
 * Tuple: [categoryKey, name, brand, unit, price, stock, description, extra]
 * extra: { featured?: boolean, threshold?: number }
 */
const p = (category, name, brand, unit, price, stock, description, extra = {}) => ({
  category,
  name,
  brand,
  unit,
  price,
  stock,
  description,
  ...extra,
})

export const SEED_CATEGORIES = [
  { key: 'cement', name: 'Cement & Construction', description: 'Cement, grout, adhesives, aggregates, and masonry supplies.' },
  { key: 'paints', name: 'Paints & Painting Supplies', description: 'Interior and exterior paints, primers, thinners, rollers, and brushes.' },
  { key: 'lumber', name: 'Lumber & Wood Products', description: 'Boards, plywood, molding, and general carpentry lumber.' },
  { key: 'steel', name: 'Steel Bars & Metal Materials', description: 'Deformed and round bars, GI pipes, sheets, and angle bars.' },
  { key: 'electrical', name: 'Electrical Supplies', description: 'Wires, conduits, switches, outlets, breakers, and lighting.' },
  { key: 'plumbing', name: 'Plumbing Supplies', description: 'PVC and PPR pipes, fittings, faucets, and sealants.' },
  { key: 'handtools', name: 'Hand Tools', description: 'Hammers, pliers, wrenches, saws, measuring tools, and screwdrivers.' },
  { key: 'powertools', name: 'Power Tools', description: 'Drills, grinders, saws, and related power equipment.' },
  { key: 'safety', name: 'Safety Equipment', description: 'PPE for construction and workshop use.' },
  { key: 'accessories', name: 'Building Accessories', description: 'Hardware fittings, fasteners, sealants, and finishing accessories.' },
]

export const SEED_PRODUCTS = [
  // --- Cement & Construction -------------------------------------------------
  p('cement', 'Holcim Excel Premium Cement 40kg', 'Holcim', 'bag', 520, 120, 'Premium Portland cement for general concrete and masonry work.', { featured: true }),
  p('cement', 'Holcim Wallcrete Cement 40kg', 'Holcim', 'bag', 480, 80, 'Masonry cement formulated for plastering and block work.'),
  p('cement', 'Eagle Cement Advance 40kg', 'Eagle', 'bag', 455, 150, 'General-purpose Portland cement for concrete and mortar mixes.', { featured: true }),
  p('cement', 'Rex Portland Cement 40kg', 'Cemex', 'bag', 470, 60, 'Reliable Portland cement for structural concrete applications.'),
  p('cement', 'Tile Adhesive White 25kg', 'Pioneer', 'bag', 310, 40, 'Polymer-modified adhesive for ceramic and porcelain tile installation.'),
  p('cement', 'Bonding Agent 4L', 'Bondcrete', 'pail', 620, 25, 'Acrylic bonding agent for concrete repair and render adhesion.'),
  p('cement', 'Acrylic Grout White 2kg', 'Chateau', 'bag', 85, 70, 'Flexible tile grout for joints up to 3mm, white finish.'),
  p('cement', 'Skim Coat Compound 40kg', 'Durabond', 'bag', 480, 35, 'Ready-mix powder for smoothing interior wall and ceiling surfaces.'),
  p('cement', 'Crushed Gravel 3/4" (per sack)', 'Generic', 'sack', 250, 200, 'Coarse aggregate for concrete mixing. Delivered per sack.'),
  p('cement', 'Fine Sand (per sack)', 'Generic', 'sack', 180, 180, 'Washed fine sand for mortar and plastering mixes.'),

  // --- Paints & Painting Supplies -------------------------------------------
  p('paints', 'Permacoat Exterior Paint White 16L', 'Boysen', 'pail', 2850, 20, '100% acrylic exterior paint with weather protection.', { featured: true }),
  p('paints', 'Quick Drying Enamel Red 1L', 'Boysen', 'can', 285, 45, 'Gloss enamel for metal and wood surfaces, fast-drying.'),
  p('paints', 'Megacryl Solar Flex Red 4L', 'Davies', 'pail', 1150, 18, 'Elastomeric exterior coating that bridges hairline cracks.'),
  p('paints', 'Sun & Rain Glo-Gloss 16L', 'Davies', 'pail', 3200, 12, 'Premium exterior paint with UV and rain protection.'),
  p('paints', 'Odourless Interior White 4L', 'Nippon', 'pail', 1650, 22, 'Low-VOC interior emulsion with easy cleanup.'),
  p('paints', 'Acrylic Latex Wall Paint White 4L', 'Chateau', 'pail', 780, 30, 'Cost-effective interior wall paint with matte finish.'),
  p('paints', 'Paint Thinner 1L', 'Boysen', 'bottle', 165, 55, 'Thinner for oil-based paints and cleaning brushes.'),
  p('paints', 'Paint Roller 9" with Tray', 'Owl', 'set', 165, 60, 'Complete roller set for walls and ceilings.'),
  p('paints', 'Paint Brush 2"', 'Owl', 'piece', 75, 90, 'Synthetic bristle brush for latex and enamel paints.'),
  p('paints', 'Masking Tape 2" x 50m', 'Nippon', 'roll', 65, 80, 'Crepe paper masking tape for clean paint lines.'),

  // --- Lumber & Wood Products ------------------------------------------------
  p('lumber', 'Apitong Board 1" x 4" x 8\'', 'Ganto', 'piece', 285, 90, 'General-purpose Philippine hardwood board for framing and trim.', { featured: true }),
  p('lumber', 'Mahogany Board 1" x 6" x 12\'', 'Ganto', 'piece', 650, 40, 'Straight-grain mahogany board for furniture and finish work.'),
  p('lumber', 'Coco Lumber 2" x 3" x 10\'', 'Generic', 'piece', 320, 110, 'Coco lumber for scaffolding and temporary structures.'),
  p('lumber', 'Marine Plywood 1/2" 4\' x 8\'', 'Plymaster', 'sheet', 1450, 25, 'Boiling water-proof plywood for wet-area applications.'),
  p('lumber', 'Ordinary Plywood 3/4" 4\' x 8\'', 'Plymaster', 'sheet', 1150, 30, 'General construction plywood for forms and partitions.'),
  p('lumber', 'Baseboard Molding 1" x 2" x 8\'', 'Ganto', 'piece', 95, 120, 'Kiln-dried molding for interior finishing.'),
  p('lumber', 'Door Skin Panel 3/4" 2\' x 6\'', 'Ganto', 'piece', 480, 18, 'Panel wood for custom door fabrication.'),
  p('lumber', 'Trim Board 1" x 3" x 10\'', 'Ganto', 'piece', 195, 70, 'Trim board for cabinets and door jambs.'),

  // --- Steel Bars & Metal Materials ------------------------------------------
  p('steel', 'Deformed Bar 10mm x 6m', 'Steel Asia', 'piece', 210, 200, 'Grade 40 deformed reinforcement bar for light structures.', { featured: true }),
  p('steel', 'Deformed Bar 12mm x 6m', 'Steel Asia', 'piece', 295, 160, 'Grade 40 deformed bar for beams and columns.'),
  p('steel', 'Deformed Bar 16mm x 6m', 'Steel Asia', 'piece', 510, 90, 'Heavy-duty deformed bar for structural concrete work.'),
  p('steel', 'Round Bar 10mm x 6m', 'Steel Asia', 'piece', 190, 70, 'Plain round bar for stirrups and light fabrication.'),
  p('steel', 'GI Pipe 1/2" x 6m (Standard)', 'Ironcon', 'piece', 380, 60, 'Galvanized iron pipe for water lines and railings.'),
  p('steel', 'GI Sheet 26 Gauge 4\' x 8\'', 'Ironcon', 'sheet', 620, 45, 'Galvanized sheet for roofing and fabrication.'),
  p('steel', 'Angle Bar 1-1/4" x 1/8" x 6m', 'Steel Asia', 'piece', 340, 40, 'Equal angle bar for frames and supports.'),
  p('steel', 'Steel Channel 2" x 1" x 6m', 'Steel Asia', 'piece', 420, 30, 'C-channel for light structural framing.'),

  // --- Electrical Supplies ---------------------------------------------------
  p('electrical', 'House Wire #14 (100m roll)', 'Phoenix', 'roll', 780, 50, 'THHN copper house wire for branch circuits.', { featured: true }),
  p('electrical', 'House Wire #12 (100m roll)', 'Phoenix', 'roll', 1150, 35, 'Copper house wire for higher-load circuits.'),
  p('electrical', 'House Wire #16 (100m roll)', 'Phoenix', 'roll', 520, 55, 'Copper wire for lighting circuits.'),
  p('electrical', 'Flexible Conduit Pipe 16mm (50m)', 'Omnico', 'roll', 450, 25, 'Corrugated flexible conduit for concealed wiring.'),
  p('electrical', 'Plastic Utility Box', 'Omnico', 'piece', 45, 200, 'Utility box for surface-mounted outlets and switches.'),
  p('electrical', 'Convenience Outlet Twin 10A', 'Omni', 'piece', 65, 180, 'Duplex convenience outlet, standard Philippines type.'),
  p('electrical', 'Light Switch Single 10A', 'Omni', 'piece', 55, 190, 'Single-pole wall switch for lighting circuits.'),
  p('electrical', 'LED Bulb 9W (E27)', 'Firefly', 'piece', 85, 220, 'Energy-saving LED bulb, warm white.'),
  p('electrical', 'LED Downlight 7W Round', 'Firefly', 'piece', 150, 90, 'Recessed LED downlight for ceilings.'),
  p('electrical', 'Circuit Breaker 20A Single Pole', 'Koten', 'piece', 185, 60, 'Miniature circuit breaker for branch circuit protection.'),
  p('electrical', 'LED Rechargeable Flashlight', 'Firefly', 'piece', 320, 40, 'Portable rechargeable flashlight for home and jobsite.'),

  // --- Plumbing Supplies -----------------------------------------------------
  p('plumbing', 'PVC Pipe 1/2" x 10\' (Standard)', 'Rex', 'piece', 115, 150, 'Standard PVC pipe for cold water distribution.', { featured: true }),
  p('plumbing', 'PVC Pipe 3/4" x 10\' (Standard)', 'Rex', 'piece', 155, 120, 'Standard PVC pipe for main water lines.'),
  p('plumbing', 'PVC Pipe 1" x 10\' (Standard)', 'Rex', 'piece', 210, 80, 'Standard PVC pipe for larger-distribution lines.'),
  p('plumbing', 'PVC Elbow 1/2"', 'Rex', 'piece', 18, 300, '90-degree elbow fitting for 1/2" PVC pipe.'),
  p('plumbing', 'PVC Tee 1/2"', 'Rex', 'piece', 22, 250, 'Tee fitting for branching 1/2" PVC lines.'),
  p('plumbing', 'PPR Pipe Hot/Cold 1/2" x 4m', 'Rex', 'piece', 240, 60, 'Polypropylene pipe for hot and cold water systems.'),
  p('plumbing', 'Plastic Faucet Chrome', 'Rex', 'piece', 180, 70, 'Wall-mounted plastic faucet with chrome finish.'),
  p('plumbing', 'Hose Bibb 1/2"', 'Rex', 'piece', 220, 45, 'Outdoor hose bibb with quarter-turn valve.'),
  p('plumbing', 'Flexible Hose 1/2" 1.5m', 'Rex', 'piece', 120, 85, 'Braided stainless flexible connector for sinks.'),
  p('plumbing', 'PVC Pipe Cement 250ml', 'Rex', 'bottle', 145, 50, 'Solvent cement for PVC pipe jointing.'),

  // --- Hand Tools ------------------------------------------------------------
  p('handtools', 'Claw Hammer 16oz', 'Stanley', 'piece', 320, 40, 'Steel-handle claw hammer for framing and general use.', { featured: true }),
  p('handtools', 'Ball Peen Hammer 16oz', 'Stanley', 'piece', 350, 25, 'Ball peen hammer for metalworking.'),
  p('handtools', 'Combination Plier 8"', 'Stanley', 'piece', 250, 45, 'Cutter combination plier with cushion grip.'),
  p('handtools', 'Adjustable Wrench 10"', 'Stanley', 'piece', 380, 30, 'Chrome-vanadium adjustable wrench.'),
  p('handtools', 'Tape Measure 5m', 'Stanley', 'piece', 150, 60, 'Retractable steel tape measure with belt clip.'),
  p('handtools', 'Hand Saw 24"', 'Stanley', 'piece', 280, 35, 'Crosscut hand saw for lumber cutting.'),
  p('handtools', 'Screwdriver Set (6 pcs)', 'Stanley', 'set', 350, 28, 'Assorted Phillips and flat screwdrivers with rack.'),
  p('handtools', 'Locking Plier 10"', 'Stanley', 'piece', 420, 18, 'Locking C-clamp plier for hands-free gripping.'),

  // --- Power Tools -----------------------------------------------------------
  p('powertools', 'Electric Drill 1/2" 650W', 'Makita', 'piece', 2450, 12, 'Variable-speed impact drill with chuck key and side handle.', { featured: true }),
  p('powertools', 'Angle Grinder 4" 850W', 'Makita', 'piece', 1650, 15, 'Compact angle grinder for cutting and grinding metal.'),
  p('powertools', 'Circular Saw 7" 1400W', 'Makita', 'piece', 2950, 8, 'Circular saw for lumber and plywood cutting.'),
  p('powertools', 'Electric Jigsaw 450W', 'Makita', 'piece', 1850, 10, 'Jigsaw for curved and straight cuts in wood.'),
  p('powertools', 'Impact Driver 18V (Bare tool)', 'Makita', 'piece', 2850, 6, 'Cordless impact driver for fastening (battery sold separately).'),
  p('powertools', 'Bench Grinder 6"', 'Makita', 'piece', 2100, 5, 'Two-speed bench grinder for tool sharpening.'),

  // --- Safety Equipment ------------------------------------------------------
  p('safety', 'Safety Helmet (White)', 'MSafety', 'piece', 250, 50, 'ABS construction helmet with adjustable harness.', { featured: true }),
  p('safety', 'Safety Shoes Steel Toe', 'MSafety', 'pair', 890, 25, 'Steel-toe work shoes with slip-resistant sole.'),
  p('safety', 'Cotton Work Gloves', 'MSafety', 'pair', 85, 100, 'Knitted cotton gloves for general handling work.'),
  p('safety', 'Protective Goggles', 'MSafety', 'piece', 150, 60, 'Anti-fog safety goggles for cutting and grinding.'),
  p('safety', 'Dust Mask (Pack of 5)', 'MSafety', 'pack', 160, 70, 'Disposable dust masks for sanding and mixing work.'),
  p('safety', 'High-Visibility Vest', 'MSafety', 'piece', 280, 40, 'Reflective vest for jobsite visibility.'),

  // --- Building Accessories --------------------------------------------------
  p('accessories', 'Door Knob Privacy Set', 'Kwikset', 'set', 480, 30, 'Privacy door knob set for bedrooms and bathrooms.', { featured: true }),
  p('accessories', 'Butt Hinge 3" (Pair)', 'Kwikset', 'pair', 95, 80, 'Stamped steel butt hinges for doors and cabinets.'),
  p('accessories', 'Cabinet Slide 18" (Pair)', 'Kwikset', 'pair', 260, 35, 'Ball-bearing drawer slides, full extension.'),
  p('accessories', 'Padlock 40mm', 'Kwikset', 'piece', 280, 45, 'Hardened steel padlock with two keys.'),
  p('accessories', 'Common Nails 2" (1kg)', 'Generic', 'kg', 95, 120, 'General-purpose common nails for framing.'),
  p('accessories', 'Concrete Nails 2" (1kg)', 'Generic', 'kg', 130, 90, 'Hardened nails for fastening into concrete and masonry.'),
  p('accessories', 'Silicone Sealant 300ml', 'Dowsil', 'piece', 185, 55, 'Neutral-cure silicone sealant for gaps and joints.'),
  p('accessories', 'Roofing Screw with Washer (kg)', 'Generic', 'kg', 210, 40, 'Self-drilling roofing screws with neoprene washers.'),
  p('accessories', 'Wall Plug & Screw Assortment (50 pcs)', 'Kwikset', 'set', 195, 55, 'Assorted wall plugs and wood screws for mounting.'),
]

export const SEED_SETTINGS = {
  reservation_expiration_hours: ['48', 'Default hours before an unclaimed confirmed reservation expires.'],
  quotation_expiry_days: ['7', 'Days before an open quotation request expires.'],
  default_low_stock_threshold: ['5', 'Default low-stock threshold applied to new products.'],
  staff_registration_code: ['CITIHARD2026', 'Access code required to register as staff or admin.'],
  store_name: ['CitiHardware Iligan - Tibanga', 'Display name of the store.'],
  store_address: ['CitiHardware Iligan - Tibanga, Andres Bonifacio Ave, Iligan City, 9200 Lanao del Norte', 'Verified store address.'],
  store_phone: ['+63 9XX XXX XXXX (placeholder)', 'Store contact number.'],
  store_hours: ['Mon-Sat 8:00 AM - 6:00 PM (placeholder)', 'Store operating hours.'],
  store_latitude: ['8.2338621', 'Verified latitude (Citi Hardware, Andres Bonifacio Ave, Tibanga).'],
  store_longitude: ['124.2417299', 'Verified longitude (Citi Hardware, Andres Bonifacio Ave, Tibanga).'],
  promotions: [
    JSON.stringify([
      { title: 'Cement Sale', subtitle: 'Sample promo - bulk bag discounts', badge: 'Sample promo' },
      { title: 'Paint Refresh Week', subtitle: 'Sample promo - selected paints and primers', badge: 'Sample promo' },
      { title: 'Tools Clearance', subtitle: 'Sample promo - selected hand and power tools', badge: 'Sample promo' },
    ]),
    'Homepage promotions (JSON array of {title, subtitle, badge}). Admin-editable.',
  ],
}
