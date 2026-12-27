"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DELIVERY, PROTECTION_PRICE, type Delivery } from "@/shop/catalog";
import { orderSchema, orderTotal } from "@/shop/order";
import { useShop } from "../shop-context";

const FIELDS = [
  { id: "name", label: "Full name", hint: "Enter your name." },
  { id: "email", label: "Email", hint: "Enter an email like name@example.com." },
  { id: "phone", label: "Phone", hint: "Enter a phone number." },
  { id: "address", label: "Street address", hint: "Enter your street address." },
  { id: "city", label: "Town or city", hint: "Enter your town or city." },
  { id: "postcode", label: "Postcode", hint: "Enter your postcode." },
] as const;
type Field = (typeof FIELDS)[number]["id"];

export default function CheckoutPage() {
  const { flawed, items, ready, base } = useShop();
  const [guest, setGuest] = useState(false);
  const [accountError, setAccountError] = useState(false);

  if (!ready) return <h1>Checkout</h1>;
  if (!items.length)
    return (
      <>
        <h1>Checkout</h1>
        <p>
          Your bag is empty. <Link href={base}>Keep shopping</Link>
        </p>
      </>
    );
  if (flawed("hidden-guest") && !guest)
    return (
      <form
        className="narrow stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setAccountError(true);
        }}
      >
        <h1>Sign in to continue</h1>
        <label>
          Email
          <input type="email" autoComplete="off" />
        </label>
        <label>
          Password
          <input type="password" autoComplete="off" />
        </label>
        {accountError && <p className="error" role="alert">We couldn’t find that account.</p>}
        <button className="button">Sign in</button>
        <button type="button" className="faint" onClick={() => setGuest(true)}>continue without account</button>
      </form>
    );
  return <DetailsForm />;
}

function DetailsForm() {
  const { base, clear, flawed, items, variant } = useShop();
  const router = useRouter();
  const [contact, setContact] = useState<Record<Field, string>>({ name: "", email: "", phone: "", address: "", city: "", postcode: "" });
  const [delivery, setDelivery] = useState<Delivery>("standard");
  const [protectionPlan, setProtectionPlan] = useState(flawed("preticked-plan"));
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState("");
  const [sending, setSending] = useState(false);
  const order = { variant, items, delivery, protectionPlan, contact };

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = orderSchema.safeParse(order);
    if (!parsed.success && parsed.error.issues.some(issue => issue.path[0] === "items")) {
      setFormError("Check your bag. You can order up to 20 different items and 10 of each.");
      return;
    }
    const invalid = new Set(parsed.success ? [] : parsed.error.issues.map((issue) => issue.path[1]));
    const strictPhone = flawed("vague-form-error");
    if (strictPhone && !/^\d+$/.test(contact.phone)) invalid.add("phone");
    if (invalid.size) {
      if (strictPhone) setFormError("Something went wrong. Check your details.");
      else setErrors(Object.fromEntries(FIELDS.filter((f) => invalid.has(f.id)).map((f) => [f.id, f.hint])));
      return;
    }
    setErrors({});
    setFormError("");
    setSending(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(order),
      });
      if (!response.ok) throw new Error();
      const { number } = (await response.json()) as { number: string };
      router.push(`${base}/done?order=${number}`);
      clear();
    } catch {
      setFormError("We couldn’t place your order. Try again.");
      setSending(false);
    }
  }

  return (
    <form className="narrow stack" noValidate onSubmit={submit}>
      <h1>Checkout</h1>
      {formError && <p className="error" role="alert">{formError}</p>}
      {FIELDS.map((f) => (
        <label key={f.id}>
          {f.label}
          <input
            type={f.id === "email" ? "email" : f.id === "phone" ? "tel" : "text"}
            autoComplete="off"
            value={contact[f.id]}
            aria-invalid={!!errors[f.id]}
            aria-describedby={errors[f.id] ? `${f.id}-error` : undefined}
            onChange={(e) => setContact({ ...contact, [f.id]: e.target.value })}
          />
          {errors[f.id] && <span id={`${f.id}-error`} className="error">{errors[f.id]}</span>}
        </label>
      ))}
      <fieldset>
        <legend>Delivery</legend>
        {(Object.keys(DELIVERY) as Delivery[]).map((d) => (
          <label key={d} className="check">
            <input type="radio" name="delivery" checked={d === delivery} onChange={() => setDelivery(d)} />
            {DELIVERY[d].label}, ${DELIVERY[d].price}
          </label>
        ))}
      </fieldset>
      <label className="check">
        <input type="checkbox" checked={protectionPlan} onChange={(e) => setProtectionPlan(e.target.checked)} />
        Add a protection plan, ${PROTECTION_PRICE}
      </label>
      <p className="total">
        <span>Total, paid on delivery</span>
        <strong>${orderTotal(order)}</strong>
      </p>
      <button className="button" disabled={sending}>{sending ? "Placing order…" : "Place order"}</button>
    </form>
  );
}
