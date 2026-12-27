"use client";

import Link from "next/link";
import { useState } from "react";
import { COLOURS, type Product } from "@/shop/catalog";
import { ProductArt } from "../../product-art";
import { useShop } from "../../shop-context";

export function ProductDetails({ product }: { product: Product }) {
  const { add, base, flawed, productName } = useShop();
  const [colour, setColour] = useState(product.colours[0]!);
  const [size, setSize] = useState(product.sizes.length === 1 ? product.sizes[0] : undefined);
  const [message, setMessage] = useState<"added" | "size">();

  function addToBag() {
    if (!size) {
      if (!flawed("silent-size")) setMessage("size");
      return;
    }
    add({ productId: product.id, colour, size, quantity: 1 });
    setMessage("added");
  }

  return (
    <div className="product">
      <ProductArt shape={product.shape} hex={COLOURS[colour].hex} />
      <div>
        <h1>{productName(product)}</h1>
        <p className="price">${product.price}</p>
        <p>{product.blurb}</p>
        <fieldset>
          <legend>Colour: {COLOURS[colour].label}</legend>
          <div className="row">
            {product.colours.map((c) => (
              <button key={c} type="button" className="choice" aria-pressed={c === colour} onClick={() => setColour(c)}>
                <i className="swatch" style={{ background: COLOURS[c].hex }} />
                {COLOURS[c].label}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Size</legend>
          <div className="row">
            {product.sizes.map((s) => (
              <button
                key={s}
                type="button"
                className="choice"
                aria-pressed={s === size}
                onClick={() => {
                  setSize(s);
                  setMessage(undefined);
                }}
              >
                {s}
              </button>
            ))}
          </div>
        </fieldset>
        <button type="button" className="button" onClick={addToBag}>Add to bag</button>
        <div role="status">
          {message === "size" && <p className="error">Choose a size first.</p>}
          {message === "added" && (
            <p>
              Added to your bag. <Link href={`${base}/bag`}>View bag</Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
