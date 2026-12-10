/**
 * ============================================================================
 *  ChemistryEngine.js — 118-Element Periodic Table, Molar Mass Parser &
 *  Exact Rational Null-Space Chemical Equation Balancer
 * ============================================================================
 *  100% client-side, offline-ready, zero external dependencies.
 * ============================================================================
 */

// Compact tuple: [Z, symbol, name, mass, row(1-9), col(1-18), category, phase]
const RAW_ELEMENTS = [
  [1,'H','Hydrogen',1.008,1,1,'nonmetal','Gas'],
  [2,'He','Helium',4.0026,1,18,'noble','Gas'],
  [3,'Li','Lithium',6.94,2,1,'alkali','Solid'],
  [4,'Be','Beryllium',9.0122,2,2,'alkaline','Solid'],
  [5,'B','Boron',10.81,2,13,'metalloid','Solid'],
  [6,'C','Carbon',12.011,2,14,'nonmetal','Solid'],
  [7,'N','Nitrogen',14.007,2,15,'nonmetal','Gas'],
  [8,'O','Oxygen',15.999,2,16,'nonmetal','Gas'],
  [9,'F','Fluorine',18.998,2,17,'halogen','Gas'],
  [10,'Ne','Neon',20.18,2,18,'noble','Gas'],
  [11,'Na','Sodium',22.99,3,1,'alkali','Solid'],
  [12,'Mg','Magnesium',24.305,3,2,'alkaline','Solid'],
  [13,'Al','Aluminum',26.982,3,13,'post','Solid'],
  [14,'Si','Silicon',28.085,3,14,'metalloid','Solid'],
  [15,'P','Phosphorus',30.974,3,15,'nonmetal','Solid'],
  [16,'S','Sulfur',32.06,3,16,'nonmetal','Solid'],
  [17,'Cl','Chlorine',35.45,3,17,'halogen','Gas'],
  [18,'Ar','Argon',39.948,3,18,'noble','Gas'],
  [19,'K','Potassium',39.098,4,1,'alkali','Solid'],
  [20,'Ca','Calcium',40.078,4,2,'alkaline','Solid'],
  [21,'Sc','Scandium',44.956,4,3,'transition','Solid'],
  [22,'Ti','Titanium',47.867,4,4,'transition','Solid'],
  [23,'V','Vanadium',50.942,4,5,'transition','Solid'],
  [24,'Cr','Chromium',51.996,4,6,'transition','Solid'],
  [25,'Mn','Manganese',54.938,4,7,'transition','Solid'],
  [26,'Fe','Iron',55.845,4,8,'transition','Solid'],
  [27,'Co','Cobalt',58.933,4,9,'transition','Solid'],
  [28,'Ni','Nickel',58.693,4,10,'transition','Solid'],
  [29,'Cu','Copper',63.546,4,11,'transition','Solid'],
  [30,'Zn','Zinc',65.38,4,12,'transition','Solid'],
  [31,'Ga','Gallium',69.723,4,13,'post','Solid'],
  [32,'Ge','Germanium',72.63,4,14,'metalloid','Solid'],
  [33,'As','Arsenic',74.922,4,15,'metalloid','Solid'],
  [34,'Se','Selenium',78.971,4,16,'nonmetal','Solid'],
  [35,'Br','Bromine',79.904,4,17,'halogen','Liquid'],
  [36,'Kr','Krypton',83.798,4,18,'noble','Gas'],
  [37,'Rb','Rubidium',85.468,5,1,'alkali','Solid'],
  [38,'Sr','Strontium',87.62,5,2,'alkaline','Solid'],
  [39,'Y','Yttrium',88.906,5,3,'transition','Solid'],
  [40,'Zr','Zirconium',91.224,5,4,'transition','Solid'],
  [41,'Nb','Niobium',92.906,5,5,'transition','Solid'],
  [42,'Mo','Molybdenum',95.95,5,6,'transition','Solid'],
  [43,'Tc','Technetium',98,5,7,'transition','Solid'],
  [44,'Ru','Ruthenium',101.07,5,8,'transition','Solid'],
  [45,'Rh','Rhodium',102.91,5,9,'transition','Solid'],
  [46,'Pd','Palladium',106.42,5,10,'transition','Solid'],
  [47,'Ag','Silver',107.87,5,11,'transition','Solid'],
  [48,'Cd','Cadmium',112.41,5,12,'transition','Solid'],
  [49,'In','Indium',114.82,5,13,'post','Solid'],
  [50,'Sn','Tin',118.71,5,14,'post','Solid'],
  [51,'Sb','Antimony',121.76,5,15,'metalloid','Solid'],
  [52,'Te','Tellurium',127.6,5,16,'metalloid','Solid'],
  [53,'I','Iodine',126.9,5,17,'halogen','Solid'],
  [54,'Xe','Xenon',131.29,5,18,'noble','Gas'],
  [55,'Cs','Cesium',132.91,6,1,'alkali','Solid'],
  [56,'Ba','Barium',137.33,6,2,'alkaline','Solid'],
  [57,'La','Lanthanum',138.91,8,4,'lanthanide','Solid'],
  [58,'Ce','Cerium',140.12,8,5,'lanthanide','Solid'],
  [59,'Pr','Praseodymium',140.91,8,6,'lanthanide','Solid'],
  [60,'Nd','Neodymium',144.24,8,7,'lanthanide','Solid'],
  [61,'Pm','Promethium',145,8,8,'lanthanide','Solid'],
  [62,'Sm','Samarium',150.36,8,9,'lanthanide','Solid'],
  [63,'Eu','Europium',151.96,8,10,'lanthanide','Solid'],
  [64,'Gd','Gadolinium',157.25,8,11,'lanthanide','Solid'],
  [65,'Tb','Terbium',158.93,8,12,'lanthanide','Solid'],
  [66,'Dy','Dysprosium',162.5,8,13,'lanthanide','Solid'],
  [67,'Ho','Holmium',164.93,8,14,'lanthanide','Solid'],
  [68,'Er','Erbium',167.26,8,15,'lanthanide','Solid'],
  [69,'Tm','Thulium',168.93,8,16,'lanthanide','Solid'],
  [70,'Yb','Ytterbium',173.05,8,17,'lanthanide','Solid'],
  [71,'Lu','Lutetium',174.97,8,18,'lanthanide','Solid'],
  [72,'Hf','Hafnium',178.49,6,4,'transition','Solid'],
  [73,'Ta','Tantalum',180.95,6,5,'transition','Solid'],
  [74,'W','Tungsten',183.84,6,6,'transition','Solid'],
  [75,'Re','Rhenium',186.21,6,7,'transition','Solid'],
  [76,'Os','Osmium',190.23,6,8,'transition','Solid'],
  [77,'Ir','Iridium',192.22,6,9,'transition','Solid'],
  [78,'Pt','Platinum',195.08,6,10,'transition','Solid'],
  [79,'Au','Gold',196.97,6,11,'transition','Solid'],
  [80,'Hg','Mercury',200.59,6,12,'transition','Liquid'],
  [81,'Tl','Thallium',204.38,6,13,'post','Solid'],
  [82,'Pb','Lead',207.2,6,14,'post','Solid'],
  [83,'Bi','Bismuth',208.98,6,15,'post','Solid'],
  [84,'Po','Polonium',209,6,16,'metalloid','Solid'],
  [85,'At','Astatine',210,6,17,'halogen','Solid'],
  [86,'Rn','Radon',222,6,18,'noble','Gas'],
  [87,'Fr','Francium',223,7,1,'alkali','Solid'],
  [88,'Ra','Radium',226,7,2,'alkaline','Solid'],
  [89,'Ac','Actinium',227,9,4,'actinide','Solid'],
  [90,'Th','Thorium',232.04,9,5,'actinide','Solid'],
  [91,'Pa','Protactinium',231.04,9,6,'actinide','Solid'],
  [92,'U','Uranium',238.03,9,7,'actinide','Solid'],
  [93,'Np','Neptunium',237,9,8,'actinide','Solid'],
  [94,'Pu','Plutonium',244,9,9,'actinide','Solid'],
  [95,'Am','Americium',243,9,10,'actinide','Solid'],
  [96,'Cm','Curium',247,9,11,'actinide','Solid'],
  [97,'Bk','Berkelium',247,9,12,'actinide','Solid'],
  [98,'Cf','Californium',251,9,13,'actinide','Solid'],
  [99,'Es','Einsteinium',252,9,14,'actinide','Solid'],
  [100,'Fm','Fermium',257,9,15,'actinide','Solid'],
  [101,'Md','Mendelevium',258,9,16,'actinide','Solid'],
  [102,'No','Nobelium',259,9,17,'actinide','Solid'],
  [103,'Lr','Lawrencium',266,9,18,'actinide','Solid'],
  [104,'Rf','Rutherfordium',267,7,4,'transition','Solid'],
  [105,'Db','Dubnium',268,7,5,'transition','Solid'],
  [106,'Sg','Seaborgium',269,7,6,'transition','Solid'],
  [107,'Bh','Bohrium',270,7,7,'transition','Solid'],
  [108,'Hs','Hassium',277,7,8,'transition','Solid'],
  [109,'Mt','Meitnerium',278,7,9,'transition','Solid'],
  [110,'Ds','Darmstadtium',281,7,10,'transition','Solid'],
  [111,'Rg','Roentgenium',282,7,11,'transition','Solid'],
  [112,'Cn','Copernicium',285,7,12,'transition','Solid'],
  [113,'Nh','Nihonium',286,7,13,'post','Solid'],
  [114,'Fl','Flerovium',289,7,14,'post','Solid'],
  [115,'Mc','Moscovium',290,7,15,'post','Solid'],
  [116,'Lv','Livermorium',293,7,16,'post','Solid'],
  [117,'Ts','Tennessine',294,7,17,'halogen','Solid'],
  [118,'Og','Oganesson',294,7,18,'noble','Gas']
];

export const ELEMENT_CATEGORIES = {
  alkali: { label: 'Alkali Metal', color: '#ef4444' },
  alkaline: { label: 'Alkaline Earth', color: '#f97316' },
  transition: { label: 'Transition Metal', color: '#eab308' },
  post: { label: 'Post-Transition', color: '#84cc16' },
  metalloid: { label: 'Metalloid', color: '#14b8a6' },
  nonmetal: { label: 'Reactive Nonmetal', color: '#0ea5e9' },
  halogen: { label: 'Halogen', color: '#6366f1' },
  noble: { label: 'Noble Gas', color: '#a855f7' },
  lanthanide: { label: 'Lanthanide', color: '#ec4899' },
  actinide: { label: 'Actinide', color: '#f43f5e' }
};

function computeElectronConfig(z) {
  const orbitals = [
    ['1s', 2], ['2s', 2], ['2p', 6], ['3s', 2], ['3p', 6],
    ['4s', 2], ['3d', 10], ['4p', 6], ['5s', 2], ['4d', 10],
    ['5p', 6], ['6s', 2], ['4f', 14], ['5d', 10], ['6p', 6],
    ['7s', 2], ['5f', 14], ['6d', 10], ['7p', 6]
  ];
  const sup = (n) => String(n).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]);
  let rem = z;
  const parts = [];
  for (const [orb, cap] of orbitals) {
    if (rem <= 0) break;
    const take = Math.min(rem, cap);
    parts.push(`${orb}${sup(take)}`);
    rem -= take;
  }
  return parts.join(' ');
}

export const ELEMENTS = RAW_ELEMENTS.map(([z, symbol, name, mass, row, col, category, phase]) => ({
  z,
  symbol,
  name,
  mass,
  row,
  col,
  category,
  phase,
  config: computeElectronConfig(z)
}));

export const ELEMENT_BY_SYMBOL = new Map(ELEMENTS.map((e) => [e.symbol, e]));

/**
 * Parses a chemical formula like `Ca(OH)2`, `Al2(SO4)3`, `CuSO4·5H2O`
 * into an object `{ Ca: 1, O: 2, H: 2 }`.
 */
export function parseChemicalFormula(rawFormula) {
  const clean = String(rawFormula || '').trim().replace(/\s+/g, '');
  if (!clean) throw new Error('Enter a chemical formula (e.g., H2O or Ca(OH)2).');

  // Support hydrates split by · or *
  const hydrateParts = clean.split(/[·*]/);
  const total = {};

  for (const part of hydrateParts) {
    const leadMatch = part.match(/^(\d+)(.+)$/);
    const partMult = leadMatch ? Number(leadMatch[1]) : 1;
    const body = leadMatch ? leadMatch[2] : part;
    const stack = [{}];
    let i = 0;

    while (i < body.length) {
      const ch = body[i];
      if (ch === '(' || ch === '[') {
        stack.push({});
        i++;
      } else if (ch === ')' || ch === ']') {
        if (stack.length === 1) throw new Error('Unmatched closing parenthesis.');
        i++;
        let numStr = '';
        while (i < body.length && /\d/.test(body[i])) numStr += body[i++];
        const mult = numStr ? Number(numStr) : 1;
        const popped = stack.pop();
        const top = stack[stack.length - 1];
        for (const [el, cnt] of Object.entries(popped)) {
          top[el] = (top[el] || 0) + cnt * mult;
        }
      } else if (/[A-Z]/.test(ch)) {
        let sym = ch;
        i++;
        while (i < body.length && /[a-z]/.test(body[i])) sym += body[i++];
        if (!ELEMENT_BY_SYMBOL.has(sym)) {
          throw new Error(`Unknown element symbol "${sym}".`);
        }
        let numStr = '';
        while (i < body.length && /\d/.test(body[i])) numStr += body[i++];
        const cnt = numStr ? Number(numStr) : 1;
        const top = stack[stack.length - 1];
        top[sym] = (top[sym] || 0) + cnt;
      } else {
        throw new Error(`Unexpected character "${ch}" in formula.`);
      }
    }

    if (stack.length !== 1) throw new Error('Unclosed parenthesis in formula.');
    for (const [el, cnt] of Object.entries(stack[0])) {
      total[el] = (total[el] || 0) + cnt * partMult;
    }
  }

  return total;
}

export function calculateMolarMass(formula) {
  const counts = parseChemicalFormula(formula);
  let totalMass = 0;
  const breakdown = [];
  for (const [sym, count] of Object.entries(counts)) {
    const el = ELEMENT_BY_SYMBOL.get(sym);
    const subMass = el.mass * count;
    totalMass += subMass;
    breakdown.push({ symbol: sym, name: el.name, count, atomicMass: el.mass, subMass });
  }
  for (const row of breakdown) {
    row.pct = totalMass > 0 ? (row.subMass / totalMass) * 100 : 0;
  }
  return { totalMass, counts, breakdown };
}

// ── Exact Rational Fraction Arithmetic for Chemical Equation Balancing ─────

function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) { [a, b] = [b, a % b]; }
  return a || 1;
}

function lcm(a, b) {
  return Math.abs(a * b) / gcd(a, b);
}

function frac(n, d = 1) {
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
}
const fAdd = (a, b) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
const fSub = (a, b) => frac(a.n * b.d - b.n * a.d, a.d * b.d);
const fMul = (a, b) => frac(a.n * b.n, a.d * b.d);
const fDiv = (a, b) => frac(a.n * b.d, a.d * b.n);

/**
 * Balances a chemical equation string like `Fe + O2 -> Fe2O3`
 */
export function balanceChemicalEquation(rawEq) {
  const cleaned = String(rawEq || '').trim().replace(/=>|==|→|=/g, '->');
  const sides = cleaned.split('->');
  if (sides.length !== 2) {
    throw new Error('Separate reactants and products with "->" or "=" (e.g., Fe + O2 -> Fe2O3).');
  }

  const parseSide = (str) =>
    str
      .split('+')
      .map((s) => s.trim().replace(/^\d+\s*/, ''))
      .filter(Boolean);

  const reactants = parseSide(sides[0]);
  const products = parseSide(sides[1]);
  if (reactants.length === 0 || products.length === 0) {
    throw new Error('Provide at least one reactant and one product.');
  }

  const species = [...reactants, ...products];
  const parsed = species.map((sp) => parseChemicalFormula(sp));
  const elements = [...new Set(parsed.flatMap((m) => Object.keys(m)))];

  const rows = elements.length;
  const cols = species.length;
  const mat = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      const count = parsed[c][elements[r]] || 0;
      return frac(c < reactants.length ? count : -count, 1);
    })
  );

  // Reduced Row Echelon Form (RREF)
  let lead = 0;
  const pivotCols = [];
  for (let r = 0; r < rows && lead < cols; r++) {
    let i = r;
    while (i < rows && mat[i][lead].n === 0) i++;
    if (i === rows) {
      lead++;
      r--;
      continue;
    }
    [mat[i], mat[r]] = [mat[r], mat[i]];
    const lv = mat[r][lead];
    for (let j = 0; j < cols; j++) mat[r][j] = fDiv(mat[r][j], lv);
    for (let k = 0; k < rows; k++) {
      if (k !== r && mat[k][lead].n !== 0) {
        const factor = mat[k][lead];
        for (let j = 0; j < cols; j++) {
          mat[k][j] = fSub(mat[k][j], fMul(factor, mat[r][j]));
        }
      }
    }
    pivotCols.push(lead);
    lead++;
  }

  const freeCols = [];
  for (let c = 0; c < cols; c++) {
    if (!pivotCols.includes(c)) freeCols.push(c);
  }
  if (freeCols.length === 0) {
    throw new Error('No non-trivial balance exists for these species (check element symbols on both sides).');
  }

  // Assign 1 to all free variables and back-substitute
  const vec = Array.from({ length: cols }, () => frac(0, 1));
  for (const fc of freeCols) vec[fc] = frac(1, 1);
  for (let r = 0; r < pivotCols.length; r++) {
    const pc = pivotCols[r];
    let sum = frac(0, 1);
    for (const fc of freeCols) {
      sum = fAdd(sum, fMul(mat[r][fc], vec[fc]));
    }
    vec[pc] = frac(-sum.n, sum.d);
  }

  // Scale to smallest positive integers
  let denomLcm = 1;
  for (const v of vec) denomLcm = lcm(denomLcm, v.d);
  let ints = vec.map((v) => Math.round((v.n * denomLcm) / v.d));
  if (ints.every((x) => x < 0)) ints = ints.map((x) => -x);
  if (ints.some((x) => x <= 0)) {
    throw new Error('Could not find positive integer coefficients — verify reactants and products.');
  }
  const common = ints.reduce((a, b) => gcd(a, b));
  ints = ints.map((x) => x / common);

  const fmtTerm = (coef, sp) => `${coef > 1 ? coef : ''}${sp}`;
  const leftStr = reactants.map((s, i) => fmtTerm(ints[i], s)).join(' + ');
  const rightStr = products.map((s, i) => fmtTerm(ints[reactants.length + i], s)).join(' + ');

  return {
    reactants: reactants.map((formula, i) => ({ formula, coef: ints[i], molarMass: calculateMolarMass(formula).totalMass })),
    products: products.map((formula, i) => ({ formula, coef: ints[reactants.length + i], molarMass: calculateMolarMass(formula).totalMass })),
    formatted: `${leftStr} → ${rightStr}`
  };
}
