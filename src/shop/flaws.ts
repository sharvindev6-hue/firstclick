export const FLAWS = [
  { id: "jargon-category", where: "Navigation and product names", what: "Rain jackets are called “Shells”." },
  { id: "silent-size", where: "Product page", what: "Adding to the bag without a size does nothing and shows no message." },
  { id: "hidden-guest", where: "Checkout", what: "An account wall hides guest checkout behind small, faint text." },
  { id: "vague-form-error", where: "Checkout form", what: "Phone numbers with spaces are rejected without naming the field." },
  { id: "preticked-plan", where: "Checkout form", what: "A paid protection plan is ticked by default." },
] as const;
export type FlawId = (typeof FLAWS)[number]["id"];

// Slugs are neutral so that neither AI nor human testers can tell which version they are on.
export const VARIANTS = {
  a: [],
  b: FLAWS.map((f) => f.id),
} satisfies Record<string, FlawId[]>;
export type Variant = keyof typeof VARIANTS;

export const isVariant = (value: string): value is Variant => Object.hasOwn(VARIANTS, value);
export const hasFlaw = (variant: Variant, flaw: FlawId) =>
  (VARIANTS[variant] as readonly FlawId[]).includes(flaw);
