export type Categoria = 'Sopravvivenza' | 'Optional' | 'Cultura e svago' | 'Extra';
export const CATEGORIE: Categoria[] = ['Sopravvivenza', 'Optional', 'Cultura e svago', 'Extra'];

export interface Spesa { id?: number; data: string; importo: number; categoria: Categoria; nota?: string; }
export interface Mese { chiave: string; entrate: number; speseFisse: number; risparmio: number; }

export const oggi = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-GG in ora locale
