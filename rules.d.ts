export type Term = 'prelim' | 'midterm' | 'semi' | 'final';
export type Col = 'C' | 'D' | 'E' | 'F' | 'G' | 'L' | 'M' | 'N' | 'S';
export type Score = number | string; // string = a note such as "INC"; blank = key absent

export type TermInput = {
  weights: [number, number, number]; // class standing, performance task, major exam, as fractions
  columns: Partial<Record<Col, { max: number }>>;
  scores: Partial<Record<Col, Score>>;
  bonus: Partial<Record<Col, number>>;
};
export type Part = { sum: number; max: number; pct: number; grade: number; weighted: number };
export type TermResult = {
  parts: { cs: Part | null; pt: Part | null; me: Part | null };
  grade: number | null;
};

export const SCALE: [number, number][];
export const TERMS: Term[];
export const CS: Col[];
export const PT: Col[];
export const ME: Col[];
export function gradeOf(pct: number): number;
export function effective(score: Score | undefined, bonus?: number): Score | undefined;
export function computeTerm(t: TermInput): TermResult;
export function computeTerms(
  terms: Partial<Record<Term, TermInput & { started: boolean }>>,
): Partial<Record<Term, TermResult & { running: number | null; started: boolean }>>;
export function remarks(rating: number): 'Passed' | 'Failed';
export function show2(x: number): string;
export function pointsOf(attendance: Record<string, Record<string, string>>, sid: string): number;
export function bonusFor(t: { columns: Partial<Record<Col, { max: number }>>; grades: Record<string, { scores: Partial<Record<Col, Score>>; bonus: Partial<Record<Col, number>> }>; attendance: Record<string, Record<string, string>> }, sid: string, col: Col, limit?: number | null): number;
