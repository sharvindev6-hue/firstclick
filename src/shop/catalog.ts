export const COLOURS = {
  moss: { label: "Green", hex: "#5b7350" },
  ink: { label: "Navy", hex: "#2f3f5c" },
  clay: { label: "Rust", hex: "#a9583a" },
  stone: { label: "Grey", hex: "#8d8f8a" },
} as const;
export type Colour = keyof typeof COLOURS;

export const CATEGORIES = {
  rain: "Rain jackets",
  fleece: "Fleeces",
  packs: "Backpacks",
} as const;
export type Category = keyof typeof CATEGORIES;

export type Shape = "jacket" | "fleece" | "pack";

export interface Product {
  id: string;
  name: string;
  category: Category;
  shape: Shape;
  price: number;
  blurb: string;
  colours: Colour[];
  sizes: string[];
}

const CLOTHING = ["S", "M", "L", "XL"];

export const PRODUCTS: Product[] = [
  { id: "drizzle", name: "Drizzle Rain Jacket", category: "rain", shape: "jacket", price: 118, blurb: "Waterproof, with taped seams and a hood that fits over a cap.", colours: ["ink", "moss", "clay"], sizes: CLOTHING },
  { id: "downpour", name: "Downpour Rain Jacket", category: "rain", shape: "jacket", price: 189, blurb: "Three-layer fabric for full days in heavy rain.", colours: ["ink", "stone"], sizes: CLOTHING },
  { id: "hearth", name: "Hearth Fleece", category: "fleece", shape: "fleece", price: 74, blurb: "Mid-weight recycled fleece with a high collar.", colours: ["clay", "moss"], sizes: CLOTHING },
  { id: "ember", name: "Ember Fleece", category: "fleece", shape: "fleece", price: 58, blurb: "A light layer that packs into its own pocket.", colours: ["stone", "ink"], sizes: CLOTHING },
  { id: "daytrip", name: "Daytrip Pack", category: "packs", shape: "pack", price: 86, blurb: "18 litres, with a side pocket that holds a one-litre bottle.", colours: ["moss", "ink"], sizes: ["18 L"] },
  { id: "overnight", name: "Overnight Pack", category: "packs", shape: "pack", price: 132, blurb: "34 litres, with a padded hip belt.", colours: ["clay", "stone"], sizes: ["34 L"] },
];

export const DELIVERY = {
  standard: { label: "Standard, 3 to 5 days", price: 5 },
  express: { label: "Express, next day", price: 16 },
} as const;
export type Delivery = keyof typeof DELIVERY;

export const PROTECTION_PRICE = 9;

export const findProduct = (id: string) => PRODUCTS.find((p) => p.id === id);
export const isCategory = (value: string): value is Category => value in CATEGORIES;
