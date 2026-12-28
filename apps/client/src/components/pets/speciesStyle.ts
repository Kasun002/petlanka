interface SpeciesStyle {
  bg: string;
  stroke: string;
}

const OTHER: SpeciesStyle = { bg: '#F3F4F6', stroke: '#6B7280' };

const STYLES: Record<string, SpeciesStyle> = {
  Cat: { bg: '#E3F2ED', stroke: '#0F7A63' },
  Dog: { bg: '#FCF0DA', stroke: '#B4740C' },
  Bird: { bg: '#EAF2FB', stroke: '#2461C7' },
  Rabbit: { bg: '#EFEAFB', stroke: '#5B3FA8' },
  Other: OTHER,
};

export const speciesStyle = (species: string): SpeciesStyle => STYLES[species] ?? OTHER;
