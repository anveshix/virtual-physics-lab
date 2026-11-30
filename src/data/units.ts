import type { UnitSlug } from '@/types/lab';

export interface UnitInfo {
  slug: UnitSlug;
  label: string;
  /** The NCERT chapter span this unit covers. */
  ncert: string;
  description: string;
  href: string;
  /** Accent colour for this unit's card badge — distinguishes units at a glance. */
  accent: string;
  /**
   * Marks the CBSE 2026-27 theory paper allots to this unit. The board groups
   * units into blocks, so `marks` is the block total and `sharesMarksWith`
   * names the other units in the same block. Absent for the practical sections,
   * which are examined separately out of 30.
   */
  marks?: number;
  sharesMarksWith?: UnitSlug[];
  /**
   * The unit's defining relation in NCERT form and sign convention, shown on
   * its tile so browsing doubles as revision. `name` is the law's name, used
   * as the tooltip and for screen readers.
   */
  law: { eq: string; name: string };
}

/**
 * The CBSE Class XII physics units (2026-27 curriculum), plus the two practical
 * sections. Chapter numbers follow the NCERT Part I / Part II textbooks.
 */
export const UNITS: UnitInfo[] = [
  {
    slug: 'electrostatics',
    law: { eq: 'F = q₁q₂ / 4πε₀r²', name: 'Coulomb’s law' },
    accent: '#ff6b7d',
    label: 'Electrostatics',
    ncert: 'Unit I · Chapters 1–2',
    description: 'Charges, fields, Gauss’s law, potential and capacitance.',
    href: '/class-12/electrostatics',
    marks: 16,
    sharesMarksWith: ['current-electricity']
  },
  {
    slug: 'current-electricity',
    law: { eq: 'V = IR', name: 'Ohm’s law' },
    accent: '#ffb454',
    label: 'Current Electricity',
    ncert: 'Unit II · Chapter 3',
    description: 'Ohm’s law, resistivity, cells, and Wheatstone networks.',
    href: '/class-12/current-electricity',
    marks: 16,
    sharesMarksWith: ['electrostatics']
  },
  {
    slug: 'magnetism',
    law: { eq: 'F = q(v × B)', name: 'Magnetic Lorentz force' },
    accent: '#9d8cff',
    label: 'Magnetic Effects of Current and Magnetism',
    ncert: 'Unit III · Chapters 4–5',
    description: 'Moving charges, Biot–Savart, torque on loops and magnetism.',
    href: '/class-12/magnetism',
    marks: 17,
    sharesMarksWith: ['emi-ac']
  },
  {
    slug: 'emi-ac',
    law: { eq: 'ε = −dΦ/dt', name: 'Faraday’s and Lenz’s law' },
    accent: '#7dd3fc',
    label: 'Electromagnetic Induction and Alternating Current',
    ncert: 'Unit IV · Chapters 6–7',
    description: 'Faraday’s and Lenz’s laws, inductance, LCR circuits.',
    href: '/class-12/emi-ac',
    marks: 17,
    sharesMarksWith: ['magnetism']
  },
  {
    slug: 'electromagnetic-waves',
    law: { eq: 'c = 1/√(μ₀ε₀)', name: 'Speed of electromagnetic waves' },
    accent: '#45d68b',
    label: 'Electromagnetic Waves',
    ncert: 'Unit V · Chapter 8',
    description: 'Displacement current, the electromagnetic spectrum and the speed of light.',
    href: '/class-12/electromagnetic-waves',
    marks: 18,
    sharesMarksWith: ['optics']
  },
  {
    slug: 'optics',
    law: { eq: '1/v − 1/u = 1/f', name: 'Lens formula' },
    accent: '#25d0ee',
    label: 'Optics',
    ncert: 'Unit VI · Chapters 9–10',
    description: 'Reflection, refraction, optical instruments and wave optics.',
    href: '/class-12/optics',
    marks: 18,
    sharesMarksWith: ['electromagnetic-waves']
  },
  {
    slug: 'dual-nature',
    law: { eq: 'eV₀ = hν − φ₀', name: 'Einstein’s photoelectric equation' },
    accent: '#ffc65c',
    label: 'Dual Nature of Radiation and Matter',
    ncert: 'Unit VII · Chapter 11',
    description: 'Photoelectric effect, matter waves and the photon picture.',
    href: '/class-12/dual-nature',
    marks: 12,
    sharesMarksWith: ['atoms-nuclei']
  },
  {
    slug: 'atoms-nuclei',
    law: { eq: 'Eₙ = −13.6/n² eV', name: 'Bohr energy levels of hydrogen' },
    accent: '#ff8a5c',
    label: 'Atoms and Nuclei',
    ncert: 'Unit VIII · Chapters 12–13',
    description: 'The Bohr model, spectral series, radioactivity and binding energy.',
    href: '/class-12/atoms-nuclei',
    marks: 12,
    sharesMarksWith: ['dual-nature']
  },
  {
    slug: 'electronic-devices',
    law: { eq: 'V knee ≈ 0.7 V (Si)', name: 'Forward knee voltage of a silicon p–n junction' },
    accent: '#5aa9ff',
    label: 'Electronic Devices',
    ncert: 'Unit IX · Chapter 14',
    description: 'Semiconductors, the p–n junction, diodes and their applications.',
    href: '/class-12/electronic-devices',
    marks: 7
  },
  {
    slug: 'practical-a',
    law: { eq: 'ρ = RA / l', name: 'Resistivity from resistance' },
    accent: '#94a8bd',
    label: 'Practicals · Section A',
    ncert: 'CBSE practical list · Section A',
    description: 'The six listed experiments on resistance, the galvanometer and the frequency of a.c. mains.',
    href: '/practicals/section-a'
  },
  {
    slug: 'practical-b',
    law: { eq: 'n = sin i / sin r', name: 'Snell’s law' },
    accent: '#94a8bd',
    label: 'Practicals · Section B',
    ncert: 'CBSE practical list · Section B',
    description: 'The nine listed experiments on mirrors, lenses, the prism, refractive index and the p–n junction diode.',
    href: '/practicals/section-b'
  }
];

export const unitInfo = (slug: UnitSlug): UnitInfo | undefined =>
  UNITS.find((u) => u.slug === slug);

/** Units that carry theory marks, in CBSE order. */
export const THEORY_UNITS = UNITS.filter((u) => u.marks !== undefined);

/**
 * Total theory marks, counting each shared block once. The CBSE 2026-27 paper
 * is 70 marks of theory plus 30 of practical.
 */
export const THEORY_MARKS = (() => {
  const counted = new Set<UnitSlug>();
  let total = 0;
  for (const u of THEORY_UNITS) {
    if (counted.has(u.slug)) continue;
    total += u.marks ?? 0;
    counted.add(u.slug);
    for (const other of u.sharesMarksWith ?? []) counted.add(other);
  }
  return total;
})();
