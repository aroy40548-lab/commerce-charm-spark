/**
 * How every ZANKYO email looks. Mail programs know very little CSS, so this is made of tables and inline styles,
 * and the big words are pictures (public/email, drawn by the owner's design script). All words are readable without pictures too.
 */
const SITE = "https://zankyo.in", INK = "#131315", PAPER = "#f2efe6", RED = "#c8141d", SOFT = "#5a5a60", LINE = "#d8d3c6";
const BODY = "Archivo,'Helvetica Neue',Helvetica,Arial,sans-serif", LOUD = "Anton,Impact,'Arial Narrow Bold','Helvetica Neue',Arial,sans-serif";

export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
/** Only real web addresses may become links or pictures. */
const url = (u: string | null | undefined) => (!u ? "" : u.startsWith("/") && !u.startsWith("//") ? `${SITE}${u}` : /^https:\/\//.test(u) ? u : "");

export type Mail = { subject: string; html: string; text: string };
type Hero = "confirmed" | "packed" | "shipped" | "out_for_delivery" | "delivered" | "cancelled" | "refunded" | "gift" | "team";
const HERO_WORDS: Record<Hero, string> = { confirmed: "We've got it", packed: "It's packed", shipped: "On its way", out_for_delivery: "Today's the day", delivered: "It's yours", cancelled: "Order cancelled", refunded: "Money's on its way", gift: "Made for you", team: "You're on the team" };

const row = (html: string, pad = "0 36px 26px") => `<tr><td class="p" style="padding:${pad};font-family:${BODY};color:${INK};font-size:16px;line-height:1.6">${html}</td></tr>`;
const big = (s: string) => `<p style="margin:0 0 10px;font-family:${BODY};font-size:23px;line-height:1.3;font-weight:800;color:${INK}">${s}</p>`;
const p = (s: string, last = true) => `<p style="margin:0 0 ${last ? 0 : 14}px;font-size:16px;line-height:1.6;color:${SOFT}">${s}</p>`;
/** A button that also works in Outlook, because its colour sits on the table cell. */
const button = (href: string, label: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="${RED}" style="background:${RED}"><a href="${esc(href)}" style="display:block;padding:18px 24px;font-family:${LOUD};font-size:21px;line-height:1.1;color:#ffffff;text-decoration:none;letter-spacing:.3px">${esc(label)}</a></td></tr></table>`;
const title = (s: string) => `<p style="margin:0 0 12px;font-size:16px;font-weight:800;color:${INK}">${esc(s)}</p>`;

function page(o: { hero: Hero; pre: string; rows: string; why: string; link?: string }) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>ZANKYO</title><style>@media(max-width:620px){.w{width:100%!important}.p{padding-left:22px!important;padding-right:22px!important}.f{padding:26px 22px!important}}a{color:${RED}}</style></head>
<body style="margin:0;padding:0;background:#e4e0d5;-webkit-text-size-adjust:100%"><div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.pre)}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#e4e0d5"><tr><td align="center" style="padding:0">
<table role="presentation" class="w" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="${PAPER}" style="width:600px;max-width:600px;background:${PAPER}">
<tr><td bgcolor="${INK}" style="background:${INK}"><a href="${esc(o.link ?? SITE)}" style="text-decoration:none"><img src="${SITE}/email/${o.hero}.jpg" width="600" alt="${esc(HERO_WORDS[o.hero])}" style="display:block;width:100%;height:auto;border:0;font-family:${LOUD};font-size:44px;line-height:1.1;color:#f1eee6"></a></td></tr>
<tr><td style="font-size:0;line-height:0;height:32px">&nbsp;</td></tr>
${o.rows}
<tr><td class="f" bgcolor="#0b0b0d" style="background:#0b0b0d;padding:32px 36px;font-family:${BODY};font-size:14px;line-height:1.7;color:#b9b6ae">
<a href="${SITE}" style="text-decoration:none"><img src="${SITE}/email/word.png" width="150" height="20" alt="ZANKYO" style="display:block;border:0;color:#f1eee6;font-size:20px"></a>
<p style="margin:18px 0 0;color:#f1eee6">Something not right? Reply to this email or write to <a href="mailto:help@zankyo.in" style="color:#f1eee6">help@zankyo.in</a>.</p>
<p style="margin:12px 0 0"><a href="${SITE}/shop" style="color:#b9b6ae">Shop</a> &nbsp;&nbsp; <a href="${SITE}/account" style="color:#b9b6ae">Your orders</a> &nbsp;&nbsp; <a href="${SITE}/returns" style="color:#b9b6ae">Returns</a> &nbsp;&nbsp; <a href="${SITE}/privacy" style="color:#b9b6ae">Privacy</a></p>
<p style="margin:12px 0 0;font-size:13px;color:#8d8a83">${esc(o.why)}</p></td></tr>
</table></td></tr></table></body></html>`;
}

export type OrderKind = "confirmed" | "packed" | "shipped" | "out_for_delivery" | "delivered" | "cancelled" | "refunded";
export type OrderForMail = {
  order_number: number | string; customer_name?: string | null; payment_method?: string | null; paid_at?: string | null;
  subtotal: number; discount: number; shipping: number; cod_fee?: number | null; gift_card_amount?: number | null; donation?: number | null; total: number;
  courier_name?: string | null; awb_code?: string | null; tracking_url?: string | null; cancel_reason?: string | null; shipping_address?: unknown;
  order_items: ReadonlyArray<{ title: string; variant_title?: string | null; quantity: number; price: number; image_url?: string | null }>;
};

const STEPS: ReadonlyArray<[OrderKind, string]> = [["confirmed", "Placed"], ["packed", "Packed"], ["shipped", "Shipped"], ["out_for_delivery", "Today"], ["delivered", "Yours"]];

/** Five bars; the ones already done are red. */
function progress(kind: OrderKind) {
  const at = STEPS.findIndex(([k]) => k === kind);
  if (at < 0) return "";
  return row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${STEPS.map(([, label], i) => `<td width="20%" style="padding-right:${i < 4 ? 6 : 0}px" valign="top"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="8" bgcolor="${i <= at ? RED : LINE}" style="background:${i <= at ? RED : LINE};height:8px;font-size:0;line-height:0">&nbsp;</td></tr></table><p style="margin:8px 0 0;font-size:13px;line-height:1.2;font-weight:${i === at ? 800 : 500};color:${i <= at ? INK : "#77746c"}">${label}</p></td>`).join("")}</tr></table>`);
}

/** Courier and tracking number as text too, for people who want to copy it. */
function parcel(o: OrderForMail) {
  if (!o.awb_code) return "";
  return row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#0b0b0d" style="background:#0b0b0d;padding:20px 24px;font-family:${BODY};color:#b9b6ae;font-size:15px;line-height:1.5">${esc(o.courier_name || "Courier")} tracking number<br><span style="font-family:'JetBrains Mono',Consolas,Menlo,monospace;font-size:21px;font-weight:700;color:#f1eee6;word-break:break-all">${esc(o.awb_code)}</span></td></tr></table>`, "0 36px 14px");
}

function items(o: OrderForMail) {
  return row(`${title("What you ordered")}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${o.order_items.map((i) => {
    const img = url(i.image_url);
    return `<tr><td width="76" valign="top" style="padding:12px 16px 12px 0;border-top:1px solid ${LINE}">${img ? `<img src="${esc(img)}" width="76" height="95" alt="" style="display:block;width:76px;height:95px;object-fit:cover;border:0;background:#ddd8cb">` : ""}</td><td valign="top" style="padding:12px 0;border-top:1px solid ${LINE};font-family:${BODY};font-size:16px;line-height:1.45;color:${INK}"><b>${esc(i.title)}</b><br><span style="color:${SOFT}">${i.variant_title ? `Size ${esc(i.variant_title)}, ` : ""}${i.quantity} ${i.quantity === 1 ? "piece" : "pieces"}</span></td><td valign="top" align="right" style="padding:12px 0;border-top:1px solid ${LINE};font-family:${BODY};font-size:16px;color:${INK};white-space:nowrap">${rupees(Number(i.price) * i.quantity)}</td></tr>`;
  }).join("")}</table>`);
}

function sums(o: OrderForMail) {
  const n = (v: unknown) => Number(v ?? 0);
  const lines: Array<[string, string]> = [["Subtotal", rupees(n(o.subtotal))]];
  if (n(o.discount) > 0) lines.push(["You saved", `−${rupees(n(o.discount))}`]);
  lines.push(["Shipping", n(o.shipping) > 0 ? rupees(n(o.shipping)) : "Free"]);
  if (n(o.cod_fee) > 0) lines.push(["Cash on delivery fee", rupees(n(o.cod_fee))]);
  if (n(o.donation) > 0) lines.push(["One meal for someone", rupees(n(o.donation))]);
  if (n(o.gift_card_amount) > 0) lines.push(["Gift card", `−${rupees(n(o.gift_card_amount))}`]);
  const line = ([a, b]: [string, string]) => `<tr><td style="padding:4px 0;font-family:${BODY};font-size:16px;color:${SOFT}">${a}</td><td align="right" style="padding:4px 0;font-family:${BODY};font-size:16px;color:${INK}">${b}</td></tr>`;
  return row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:3px solid ${INK}"><tr><td colspan="2" style="height:10px;font-size:0;line-height:0">&nbsp;</td></tr>${lines.map(line).join("")}<tr><td style="padding:12px 0 0;font-family:${BODY};font-size:18px;font-weight:800;color:${INK}">Total</td><td align="right" style="padding:8px 0 0;font-family:${LOUD};font-size:32px;line-height:1;color:${INK}">${rupees(n(o.total))}</td></tr></table>`);
}

function address(a: unknown) {
  const v = (a && typeof a === "object" ? a : {}) as Record<string, unknown>;
  const lines = [v["full_name"], v["address1"], v["address2"], [v["city"], v["state"], v["pincode"]].filter(Boolean).join(", ")].filter((x) => typeof x === "string" && x.trim());
  return lines.length > 1 ? row(`${title("Going to")}${p(lines.map(esc).join("<br>"))}`) : "";
}

/** One email for each step of an order. */
export function orderMail(o: OrderForMail, kind: OrderKind): Mail {
  const no = `ZK${o.order_number}`, name = (o.customer_name ?? "").trim().split(/\s+/)[0] ?? "", hi = name ? `${name}, ` : "", total = rupees(Number(o.total)), cod = o.payment_method === "cod", unpaid = cod && !o.paid_at;
  const cap = (s: string) => (hi ? s : s.charAt(0).toUpperCase() + s.slice(1));
  const S: Record<OrderKind, { subject: string; head: string; text: string; label: string }> = {
    confirmed: { subject: `We've got your order ${no}`, head: `${hi}${cap("thank you for your trust.")}`, text: cod ? "Your order is in, and you pay in cash when it arrives. We are packing it now." : "Your payment has arrived and your order is in. We are packing it now.", label: "See your order" },
    packed: { subject: `Your order ${no} is packed`, head: `${hi}${cap("your order is packed.")}`, text: "It is waiting for the courier. We'll write again the moment it leaves us.", label: "See your order" },
    shipped: { subject: `Your order ${no} is on its way`, head: `${hi}${cap("your order is on its way.")}`, text: `${o.courier_name ? `${o.courier_name} is bringing it to you.` : "Our delivery partner is bringing it to you."} Tracking starts when they scan the parcel, usually within a day.`, label: "Track it" },
    out_for_delivery: { subject: `Your order ${no} arrives today`, head: `${hi}${cap("keep your phone close.")}`, text: `Your order is out for delivery and should reach you today.${unpaid ? ` Please keep ${total} ready in cash.` : ""}`, label: "Track it" },
    delivered: { subject: `Your order ${no} was delivered`, head: `${hi}${cap("enjoy your fit.")}`, text: "Wear it your way. A photo review on the product page helps the next person pick their size. If something isn't right, tell us soon, so we can sort it out.", label: "Review your pieces" },
    cancelled: { subject: `Your order ${no} was cancelled`, head: `${hi}${cap("your order was cancelled.")}`, text: `${o.cancel_reason ? `Reason: ${o.cancel_reason.replace(/[.\s]+$/, "")}. ` : ""}${o.paid_at ? "What you paid goes back to the way you paid with." : "No money was taken for it."}`, label: "See your order" },
    refunded: { subject: `Your refund for order ${no}`, head: `${hi}${cap("your refund is on its way.")}`, text: `${total} is going back to the way you paid with. Banks can take 5 to 7 working days to show it.`, label: "See your order" },
  };
  const s = S[kind], track = kind === "shipped" || kind === "out_for_delivery" ? url(o.tracking_url) : "", link = track || `${SITE}/account`;
  const meal = kind === "confirmed" && Number(o.donation ?? 0) > 0 ? row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${INK}" style="background:${INK};padding:22px 24px;font-family:${BODY};color:#f1eee6;font-size:16px;line-height:1.55"><span style="font-family:${LOUD};font-size:25px;line-height:1.2">Someone will eat because of you.</span><br>Your ${rupees(Number(o.donation))} pays for a meal for a hungry or homeless person. We show what it did on ZANKYO Social and Instagram.</td></tr></table>`) : "";
  const rows = [row(`${big(esc(s.head))}${p(esc(s.text))}`), progress(kind), kind === "shipped" || kind === "out_for_delivery" ? parcel(o) : "", row(button(link, s.label), "0 36px 34px"), meal, items(o), sums(o), kind === "cancelled" || kind === "refunded" || kind === "delivered" ? "" : address(o.shipping_address), row(p(`Order ${no}`), "0 36px 30px")].join("\n");
  const text = [s.head, s.text, ...(o.awb_code && (kind === "shipped" || kind === "out_for_delivery") ? [`Tracking number: ${o.awb_code}`] : []), "", ...o.order_items.map((i) => `${i.title}${i.variant_title ? ` (${i.variant_title})` : ""} x ${i.quantity}: ${rupees(Number(i.price) * i.quantity)}`), `Total: ${total}`, "", `${s.label}: ${link}`, "", "Something not right? Write to help@zankyo.in."].join("\n");
  return { subject: s.subject, html: page({ hero: kind, pre: s.text, rows, link, why: `You get this email because you ordered at zankyo.in. Order ${no}.` }), text };
}

export function giftMail(g: { code: string; value: number; until?: string; link?: string; toName?: string; fromName?: string; message?: string }): Mail {
  const subject = g.fromName ? `${g.fromName} sent you a ZANKYO gift card: ${rupees(g.value)}` : `Your ZANKYO gift card: ${rupees(g.value)}`;
  const head = `${g.toName ? `${g.toName}, ` : ""}${g.fromName ? `${g.toName ? "" : ""}${g.fromName} got you something.` : g.toName ? "this one is for you." : "Your gift card is ready."}`;
  const how = `Type the code into "Gift card" at checkout. What you don't use stays on the card.${g.until ? ` It works until ${g.until}.` : ""} Anyone who has the code can use it, so keep it safe.`;
  const card = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#0b0b0d" style="background:#0b0b0d;padding:26px 26px 22px"><p style="margin:0;font-family:${BODY};font-size:15px;color:#b9b6ae">On the card</p><p style="margin:2px 0 18px;font-family:${LOUD};font-size:58px;line-height:1.1;color:#f1eee6">${rupees(g.value)}</p><p style="margin:0;padding:14px 0 0;border-top:3px solid ${RED};font-family:'JetBrains Mono',Consolas,Menlo,monospace;font-size:17px;line-height:1.5;font-weight:700;color:#f1eee6;word-break:break-all">${esc(g.code)}</p></td></tr></table>`;
  const rows = [row(`${big(esc(head))}${g.message ? `<p style="margin:4px 0 0;padding-left:16px;border-left:4px solid ${RED};font-size:20px;line-height:1.5;color:${INK}">${esc(g.message)}</p>` : ""}`), row(card), row(button(g.link ?? `${SITE}/shop`, g.link ? "Cut the card open" : "Shop with it"), "0 36px 26px"), row(p(esc(how)), "0 36px 34px")].join("\n");
  const text = [head, g.message ?? "", `${rupees(g.value)}`, `Code: ${g.code}`, g.link ?? SITE, "", how].filter(Boolean).join("\n");
  return { subject, html: page({ hero: "gift", pre: `${rupees(g.value)} to spend at zankyo.in`, rows, link: g.link ?? SITE, why: g.fromName ? `You get this email because ${g.fromName} sent you a gift card.` : "You get this email because this gift card was made for you." }), text };
}

export function teamMail(t: { email: string; name?: string; role?: string; can?: string[]; changed?: boolean }): Mail {
  const link = "https://admin.zankyo.in/admin", first = (t.name ?? "").trim().split(/\s+/)[0] ?? "";
  const say = t.changed ? "ZANKYO Admin changed your access to the admin panel." : `ZANKYO Admin gave you access to the admin panel. Sign in with Google, with this address: ${t.email}`;
  const what = t.can?.length ? `You can see every page and change: ${t.can.join(", ")}.` : "You can see every page, but not change anything.";
  const rows = [row(`${big(esc(t.changed ? `${first ? `${first}, your` : "Your"} access has changed.` : `Welcome in${first ? `, ${first}` : ""}.`))}${p(esc(say))}`), row(`${title(t.role ? `Your role: ${t.role}` : "Your role: view only")}${p(esc(what))}`), row(button(link, "Open the admin"), "0 36px 36px")].join("\n");
  return { subject: t.changed ? "Your ZANKYO admin access has changed" : "You've been added to the ZANKYO team", html: page({ hero: "team", pre: say, rows, link, why: "If you don't know why you got this, you can ignore it." }), text: `${say}\n${what}\n${link}` };
}

export type PrebookMailKind = "paid" | "refunded" | "making" | "shipped" | "delivered";
export function prebookMail(b: { id: string; name: string; size: string; price: number; paid: number; track?: string | null }, kind: PrebookMailKind): Mail {
  const no = `PB-${b.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`, first = b.name.trim().split(/\s+/)[0] ?? "", back = kind === "refunded";
  const head = back ? `${first}, your ${rupees(b.paid)} is on its way back.` : `${first}, your pair is booked.`;
  const say = back ? `We refunded booking ${no}. Banks usually need 5 to 7 working days to show it.` : "ZANKYO Black Raw Denim. The delivery date isn't fixed yet. You get it by email before everybody else, and we ask for your address then. You can cancel within 7 days for a full refund. After delivery you have 4 days to return it, conditions apply.";
  if (kind === "making" || kind === "shipped" || kind === "delivered") {
    const [h, t] = { making: ["your pair is being made.", "We write again when it is on the way."], shipped: ["your pair is on the way.", b.track ? "Follow it with the button below." : "We write again when it is delivered."], delivered: ["your pair is delivered.", "You have 4 days from today to return it, conditions apply. Write to help@zankyo.in with your booking number."] }[kind] as [string, string];
    const top = `${first}, ${h}`, msg = `ZANKYO Black Raw Denim, waist ${b.size}, booking ${no}. ${t}`, url = kind === "shipped" && b.track ? b.track : `${SITE}/account`;
    return { subject: `${{ making: "Being made", shipped: "On the way", delivered: "Delivered" }[kind]}: booking ${no}`, html: page({ hero: kind === "making" ? "confirmed" : kind, pre: msg, rows: [row(`${big(esc(top))}${p(esc(msg))}`), row(button(url, url === b.track ? "Track your pair" : "See your booking"), "0 36px 36px")].join("\n"), why: `You get this email because you pre-booked at zankyo.in. Booking ${no}.` }), text: `${top}\n${msg}\n\n${url}` };
  }
  const line = (l: string, v: string) => `<tr><td style="padding:9px 0;border-bottom:1px solid ${LINE};font-family:${BODY};font-size:16px;color:${SOFT}">${esc(l)}</td><td align="right" style="padding:9px 0;border-bottom:1px solid ${LINE};font-family:${BODY};font-size:16px;font-weight:800;color:${INK}">${esc(v)}</td></tr>`;
  const sum: Array<[string, string]> = back ? [["Booking", no], ["Waist", b.size], ["Refunded", rupees(b.paid)]] : [["Booking", no], ["Waist", b.size], ["Price", rupees(b.price)], ["Paid now", rupees(b.paid)], ["To pay before shipping", rupees(b.price - b.paid)]];
  const rows = [row(`${big(esc(head))}${p(esc(say))}`), row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${sum.map(([l, v]) => line(l, v)).join("")}</table>`), row(button(back ? SITE : `${SITE}/account`, back ? "Visit ZANKYO" : "See your booking"), "0 36px 36px")].join("\n");
  return { subject: back ? `Refunded: booking ${no}` : `Booked: ZANKYO Black Raw Denim, waist ${b.size}`, html: page({ hero: back ? "refunded" : "confirmed", pre: say, rows, why: `You get this email because you pre-booked at zankyo.in. Booking ${no}.` }), text: `${head}\n${say}\n\n${sum.map(([l, v]) => `${l}: ${v}`).join("\n")}\n\n${SITE}` };
}

/** What the owner's test button sends: a complete example order. */
export const sampleOrder: OrderForMail = {
  order_number: "0000", customer_name: "Riya Das", payment_method: "razorpay", paid_at: "2027-03-01T10:00:00Z", subtotal: 6298, discount: 300, shipping: 0, donation: 10, total: 6008, courier_name: "Shiprocket", awb_code: "1234567890", tracking_url: "https://shiprocket.co/tracking/1234567890",
  shipping_address: { full_name: "Riya Das", address1: "12 Park Street", city: "Kolkata", state: "West Bengal", pincode: "700016" },
  order_items: [{ title: "Rose Cross Back Tee", variant_title: "M", quantity: 1, price: 1799, image_url: "/products/rose-cross-back-tee.webp" }, { title: "Doom Zip Hoodie", variant_title: "L", quantity: 1, price: 4499, image_url: "/products/doom-zip-hoodie.jpg" }],
};
export function testMail(): Mail {
  const m = orderMail(sampleOrder, "confirmed");
  return { subject: "ZANKYO test: this is how your order emails look", html: m.html, text: `This is a test from your ZANKYO admin. Order emails work.\n\n${m.text}` };
}
