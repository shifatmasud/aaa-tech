import raw from "./concepts.json";

export const CATEGORIES = [
  "3D & rendering",
  "Game feel",
  "Physics & gameplay",
  "Optimization & architecture"
] as const;

export type Category = (typeof CATEGORIES)[number];

export type Concept = {
  id: string;
  title: string;
  subtitle: string;
  category: Category;
  definition: string;
  prompt: string;
  source?: string;
};

export const concepts = raw as Concept[];

export function conceptById(id: string): Concept | undefined {
  return concepts.find((c) => c.id === id);
}
