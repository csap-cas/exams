import type { Col, Score, Term } from './rules.js';

// the reply of m_grades: visible terms only, attendance in date order
export type StudentTerm = {
  weights: [number, number, number];
  started: boolean; // someone in the class has a score
  columns: Partial<Record<Col, { title: string; max: number; source: string }>>;
  scores: Partial<Record<Col, Score>>;
  bonus: Partial<Record<Col, number>>;
  attendance: { date: string; mark: 'P' | 'L' | 'A' }[];
};
export type StudentGrades = {
  name: string;
  waiting?: true; // a teacher still has to approve gmail
  gmail?: string;
  classes: { subject: string; section: string; title: string; terms: Partial<Record<Term, StudentTerm>> }[];
};
export type Deps = { fetch?: typeof fetch; wait?: (ms: number) => Promise<unknown> };

export function call(name: string, token: string, body: object, opts?: Deps): Promise<any>;
export function renderGrades(root: HTMLElement, data: StudentGrades): void;
declare global { interface Window { API_URL: string } } // set by config.js
export function start(root: HTMLElement, deps?: Deps): void;
