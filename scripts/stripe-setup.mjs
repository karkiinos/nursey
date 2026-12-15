// One-time Stripe setup for Nursely (safe to run again; it reuses what already exists).
// Creates the "Future RN Pro" product, its two prices and the Customer Portal settings.
//   node scripts/stripe-setup.mjs
// Reads STRIPE_SECRET_KEY from .env.local. Use your TEST key (sk_test_...) until you go live.
import fs from "node:fs";
import Stripe from "stripe";

const env = Object.fromEntries(
  fs
    .readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const key = env.STRIPE_SECRET_KEY;
if (!key) {
  console.error("STRIPE_SECRET_KEY is empty in .env.local");
  process.exit(1);
}
const stripe = new Stripe(key);
console.log(key.startsWith("sk_test_") ? "Using Stripe TEST mode" : "WARNING: using a LIVE Stripe key");

const PRICES = [
  { lookup_key: "nursely_pro_monthly", unit_amount: 1299, interval: "month", nickname: "Pro monthly" },
  { lookup_key: "nursely_pro_yearly", unit_amount: 9900, interval: "year", nickname: "Pro yearly" },
];

const existing = await stripe.prices.list({
  lookup_keys: PRICES.map((p) => p.lookup_key),
  active: true,
  expand: ["data.product"],
});
let product = existing.data[0]?.product;
if (!product || typeof product === "string" || product.deleted) {
  const found = await stripe.products.search({ query: "metadata['app']:'nursely'" }).catch(() => ({ data: [] }));
  product =
    found.data[0] ||
    (await stripe.products.create({
      name: "Future RN Pro",
      description: "Every lecture, up to 100 NCLEX-style questions per lecture, Exam Review, Learn, Listen and more.",
      metadata: { app: "nursely" },
    }));
}
console.log("Product:", product.id, product.name);

const priceIds = [];
for (const p of PRICES) {
  let price = existing.data.find((x) => x.lookup_key === p.lookup_key);
  // Stripe prices can't be edited. When the amount changed, make a new price and move the lookup key
  // to it (transfer_lookup_key). Existing subscribers stay on their old price; new checkouts get the new one.
  if (!price || price.unit_amount !== p.unit_amount || price.recurring?.interval !== p.interval) {
    price = await stripe.prices.create({
      product: product.id,
      currency: "usd",
      unit_amount: p.unit_amount,
      recurring: { interval: p.interval },
      lookup_key: p.lookup_key,
      transfer_lookup_key: true,
      nickname: p.nickname,
    });
  }
  priceIds.push(price.id);
  console.log(`Price ${p.lookup_key}: ${price.id} ($${(price.unit_amount / 100).toFixed(2)}/${price.recurring.interval})`);
}

const portalSettings = {
  business_profile: { headline: "Manage your Nursely subscription" },
  features: {
    customer_update: { enabled: true, allowed_updates: ["email", "address"] },
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    subscription_cancel: {
      enabled: true,
      mode: "at_period_end",
      cancellation_reason: { enabled: true, options: ["too_expensive", "unused", "switched_service", "other"] },
    },
    subscription_update: {
      enabled: true,
      default_allowed_updates: ["price"],
      proration_behavior: "create_prorations",
      products: [{ product: product.id, prices: priceIds }],
    },
  },
  metadata: { app: "nursely" },
};
const configs = await stripe.billingPortal.configurations.list({ active: true, limit: 20 });
const ours = configs.data.find((c) => c.metadata?.app === "nursely");
const portal = ours
  ? await stripe.billingPortal.configurations.update(ours.id, portalSettings)
  : await stripe.billingPortal.configurations.create(portalSettings);
console.log("Customer Portal settings:", portal.id);
console.log("Done.");
