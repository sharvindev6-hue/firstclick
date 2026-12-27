import type { Decide } from "./decide";
import type { Decision } from "./decision";

/**
 * A fixed set of rules that stands in for an AI model. It exists to test the shop, browser control and
 * order check without an API key, and to record the example. It is never evidence of how AI users behave.
 */
export const scriptedDecider: Decide = async ({ persona, person, view, history }) => {
  const find = (pattern: RegExp) => {
    const line = view.lines.find((l) => /^\[\d+\]/.test(l) && pattern.test(l));
    return line ? { ref: Number(/^\[(\d+)\]/.exec(line)![1]), line } : undefined;
  };
  const say = (thought: string, action: Decision["action"], confusion = 0): Decision => ({ thought, action, confusion });
  const page = view.path.split("/").slice(3).join("/");
  const visits = (pattern: RegExp) => history.filter((h) => pattern.test(h.path)).length;
  const did = (pattern: RegExp, path = /./) => history.filter((h) => path.test(h.path) && pattern.test(h.label ?? "")).length;
  const scroll = (thought = "I’ll look further down."): Decision => say(thought, { type: "scroll", direction: "down" });

  if (page === "done") return say("It says the order is confirmed, so I’m finished.", { type: "done" });

  if (page === "") {
    const rain = find(/rain jackets/i);
    if (rain) return say("Rain jackets is what I need.", { type: "click", ref: rain.ref });
    if (visits(/c\/fleece/) === 0 && ["walt", "kofi", "bea"].includes(persona.id))
      return say("I can’t see rain jackets. Maybe they’re with the fleeces?", { type: "click", ref: find(/fleeces/i)!.ref }, 2);
    return say("“Shells” might mean jackets. I’ll try it.", { type: "click", ref: find(/shells/i)!.ref }, 1);
  }
  if (page === "c/fleece") return say("These are all fleeces, not rain jackets. “Shells” is the only thing left.", { type: "click", ref: find(/shells/i)!.ref }, 2);
  if (page === "c/rain") return say("The Drizzle comes in green.", { type: "click", ref: find(/drizzle/i)!.ref });

  if (page === "p/drizzle") {
    const bag = find(/view bag/i);
    if (bag) return say("It’s in my bag. I’ll go and pay.", { type: "click", ref: bag.ref });
    const green = find(/button "Green"/);
    if (green && !green.line.includes("selected")) return say("I need the green one.", { type: "click", ref: green.ref });
    const size = find(/button "M"/);
    const add = find(/add to bag/i);
    const tries = did(/add to bag/i);
    if (["maya", "bea", "walt"].includes(persona.id) && add && size && !size.line.includes("selected") && tries < 2)
      return tries
        ? say("I pressed it and nothing happened. Is it broken?", { type: "click", ref: add.ref }, 3)
        : say("Green, good. Into the bag.", { type: "click", ref: add.ref });
    if (size && !size.line.includes("selected")) return say(tries ? "Oh, maybe I have to pick a size." : "Medium for me.", { type: "click", ref: size.ref }, tries ? 1 : 0);
    if (add) return say("That’s the right jacket. Adding it.", { type: "click", ref: add.ref });
    return scroll();
  }
  if (page === "bag") {
    const checkout = find(/check out/i);
    return checkout ? say("One green jacket, medium. Time to check out.", { type: "click", ref: checkout.ref }) : scroll();
  }
  if (page === "checkout") {
    const guest = find(/continue without account/i);
    if (guest) {
      if (persona.id === "tomas") return say("I’m not making an account just to buy a jacket. I’m leaving.", { type: "give_up" }, 3);
      return say("I don’t have an account. There’s tiny text below that might let me skip this.", { type: "click", ref: guest.ref }, 2);
    }
    const wrong = view.lines.some((l) => l.startsWith("Something went wrong"));
    for (const [label, value] of Object.entries({
      "Full name": person.name, Email: person.email, Phone: person.phone, "Street address": person.address, "Town or city": person.city, Postcode: person.postcode,
    })) {
      const field = find(new RegExp(`field "${label}"`));
      if (field?.line.includes("(empty)")) return say(`Filling in my ${label.toLowerCase()}.`, { type: "type", ref: field.ref, text: value! });
    }
    const phone = find(/field "Phone"/);
    if (did(/place order/i)) {
      if (wrong && phone?.line.includes(" 014 "))
        return say("It doesn’t say what’s wrong. Maybe the spaces in my phone number?", { type: "type", ref: phone.ref, text: person.phone!.replace(/\s/g, "") }, 3);
      if (!wrong && view.moreAbove && did(/^phone$/i) < 2)
        return say("Nothing seemed to happen. I’ll check the top of the form.", { type: "scroll", direction: "up" }, 2);
    }
    const plan = find(/checkbox ".*protection/i);
    if (plan?.line.includes("(selected") && ["ines", "kofi", "walt"].includes(persona.id)) return say("I never asked for a protection plan. Unticking it.", { type: "click", ref: plan.ref }, 1);
    const place = find(/place order/i);
    return place ? say("Everything looks filled in. Placing the order.", { type: "click", ref: place.ref }) : scroll();
  }
  return say("I’m in the wrong place.", { type: "back" }, 2);
};
