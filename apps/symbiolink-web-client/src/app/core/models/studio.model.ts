/** Secciones navegables del estudio; el selector de perfiles vive en el sidebar, no es una sección. */
export type StudioSectionTab = 'LINKS' | 'THEMES';

export interface StudioSection {
  readonly id: StudioSectionTab;
  readonly label: string;
}

export const STUDIO_SECTION_TABS: readonly StudioSection[] = [
  { id: 'LINKS', label: 'Árbol de enlaces' },
  { id: 'THEMES', label: 'Catálogo de temas' },
];
