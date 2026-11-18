export type StudioSectionTab = 'LINKS' | 'THEMES' | 'PROFILE';

export interface StudioSectionTabItem {
  readonly id: StudioSectionTab;
  readonly label: string;
}

export const STUDIO_SECTION_TABS: readonly StudioSectionTabItem[] = [
  { id: 'LINKS', label: 'Árbol de enlaces' },
  { id: 'THEMES', label: 'Catálogo de temas' },
  { id: 'PROFILE', label: 'Perfil y redes' },
];
