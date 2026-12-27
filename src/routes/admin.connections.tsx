import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FIELDS } from "@/lib/connections";
import { adminConnections, adminSaveConnections, adminTestConnection } from "@/lib/admin/connections.functions";
import { Card, Empty, Field, PageHeader, Spinner, btn, btnGhost, inputCls, useAction } from "@/components/admin/ui";

export const Route = createFileRoute("/admin/connections")({ component: Connections });

type Info = Awaited<ReturnType<typeof adminConnections>>;
type Group = "google" | "whatsapp" | "email";

function Connections() {
  const q = useQuery({ queryKey: ["admin-connections"], queryFn: () => adminConnections(), retry: false });
  const d = q.data;
  if (q.isError) return <Empty>{q.error.message}</Empty>;
  if (!d) return <Spinner />;
  const site = window.location.origin.replace("://admin.", "://");
  return (
    <div>
      <PageHeader title="Logins and messages" subtitle="Your own Google, WhatsApp and mail accounts. Only you, the owner, can open this page." />
      {!d.ready && <p role="alert" className="mb-4 font-semibold text-destructive">Run safety.sql first, or the keys can't be saved.</p>}
      <div className="space-y-5">
        <Part d={d} group="google" on={d.google} title="Google sign-in" text="People go straight to Google and back to ZANKYO. Without your own keys Lovable's page comes in between."
          steps={[<>Open <A href="https://console.cloud.google.com/auth/clients">Google Cloud, Clients</A> and make a project called ZANKYO.</>, <>In <A href="https://console.cloud.google.com/auth/branding">Branding</A> write the app name ZANKYO and your email. In <A href="https://console.cloud.google.com/auth/audience">Audience</A> choose External and press Publish app.</>, <>Create a client of the type Web application. Under Authorised redirect URIs add this address: <CopyText text={`${site}/api/public/google-back`} /></>, <>Copy the client ID and the client secret into the fields below.</>]} test="google" />
        <Part d={d} group="whatsapp" on={d.whatsappLogin} title="WhatsApp: sign-in codes and order messages" text="Codes and order updates come from your own WhatsApp Business number. Meta charges for each message."
          steps={[<>Make a business app in <A href="https://developers.facebook.com/apps">Meta for Developers</A>, add WhatsApp and connect a number that isn't used in the WhatsApp app now.</>, <>From WhatsApp, API setup, copy the Phone number ID.</>, <>In <A href="https://business.facebook.com/settings/system-users">Business settings, System users</A>, make a permanent token with the right whatsapp_business_messaging.</>, <>In <A href="https://business.facebook.com/wa/manage/message-templates/">Message templates</A> make two: <b>login_code</b> (category Authentication, button Copy code) and <b>order_update</b> (category Utility) with this text: <CopyText text="Hi {{1}}, an update on your ZANKYO order {{2}}: {{3}} Thank you for shopping with us." /></>, <>After Meta approves them, fill in the fields below, with the names and the language exactly as in Meta. For order messages also switch on "Order updates on WhatsApp" in Settings, Features & AI.</>]} test="login" test2="order" />
        <Part d={d} group="email" on={d.ownMail} title="Order emails" text="An email goes out by itself when an order is placed, packed, shipped, out for delivery, delivered, cancelled or refunded."
          steps={[<>First press Send a test. If it arrives, nothing else is needed.</>, <>If not: make a free account at <A href="https://resend.com/domains">Resend</A>, add the domain zankyo.in and copy its DNS lines to where your domain lives (Hostinger, DNS zone).</>, <>When Resend shows Verified, make an API key there and save it below.</>]} test="email" />
      </div>
    </div>
  );
}

const A = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-2">{children}</a>;
function CopyText({ text }: { text: string }) {
  return <button type="button" onClick={() => void navigator.clipboard.writeText(text).then(() => toast.success("Copied"))} className="mt-1 flex max-w-full items-center gap-2 rounded-md bg-muted px-2.5 py-1.5 text-left text-sm"><span className="break-all">{text}</span><Copy className="h-4 w-4 shrink-0" /><span className="sr-only">Copy</span></button>;
}

function Part({ d, group, on, title, text, steps, test, test2 }: { d: Info; group: Group; on: boolean; title: string; text: string; steps: React.ReactNode[]; test: "google" | "login" | "email"; test2?: "order" }) {
  const { busy, run } = useAction();
  const [v, setV] = useState<Record<string, string>>({});
  const [phone, setPhone] = useState("");
  const [said, setSaid] = useState<{ ok: boolean; message: string } | null>(null);
  const fields = FIELDS.filter((f) => f.group === group);
  const save = async (e: React.FormEvent) => { e.preventDefault(); if (await run("save", () => adminSaveConnections({ data: v }), "Saved", ["admin-connections", "sign-in-ways"])) setV({}); };
  const tryIt = async (what: "google" | "login" | "order" | "email") => { setSaid(null); const r = await run(what, () => adminTestConnection({ data: { what, phone } })); if (r) setSaid(r); };
  return (
    <Card>
      <div data-part={group}>
        <h2 className="flex flex-wrap items-center gap-x-3 text-xl font-extrabold">{title}<span className={`flex items-center gap-1 text-sm font-semibold ${on ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}`}>{on ? <><Check className="h-4 w-4" /> Your own account</> : "Not connected"}</span></h2>
        <p className="mt-1 max-w-2xl text-muted-foreground">{text}</p>
        <details className="mt-3" open={!on}><summary className="cursor-pointer font-semibold">How to set it up</summary><ol className="mt-2 max-w-2xl list-decimal space-y-2 pl-5">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol></details>
        <form onSubmit={(e) => void save(e)} autoComplete="off" className="mt-4 grid gap-3 sm:grid-cols-2">
          {fields.map((f) => { const now = d.fields.find((x) => x.key === f.key)!; return <Field key={f.key} label={f.label} {...(now.saved ? { hint: `Saved: ${now.shown}` } : {})}><input name={f.key} type={f.secret ? "password" : "text"} autoComplete={f.secret ? "new-password" : "off"} spellCheck={false} value={v[f.key] ?? ""} onChange={(e) => setV((c) => { const n = { ...c }; if (e.target.value) n[f.key] = e.target.value; else delete n[f.key]; return n; })} placeholder={now.saved ? "Leave empty to keep it" : f.key === "WHATSAPP_TEMPLATE" ? "login_code" : f.key === "WHATSAPP_ORDER_TEMPLATE" ? "order_update" : f.key === "WHATSAPP_TEMPLATE_LANG" ? "en" : f.key === "EMAIL_FROM" ? "ZANKYO <orders@zankyo.in>" : ""} className={inputCls} /></Field>; })}
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <button disabled={!!busy || !d.ready || !Object.keys(v).length} className={btn}>{busy === "save" && <Loader2 className="h-4 w-4 animate-spin" />} Save</button>
            {fields.some((f) => d.fields.find((x) => x.key === f.key)?.saved) && <button type="button" disabled={!!busy} className="min-h-10 text-sm underline underline-offset-4" onClick={() => { if (confirm(`Take away the saved keys for ${title}?`)) void run("save", () => adminSaveConnections({ data: Object.fromEntries(fields.map((f) => [f.key, ""])) }), "Removed", ["admin-connections", "sign-in-ways"]); }}>Take the keys away</button>}
          </div>
        </form>
        <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-border pt-4">
          {group === "whatsapp" && <div className="w-52"><Field label="Send the test to"><input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98765 43210" className={inputCls} /></Field></div>}
          <button type="button" disabled={!!busy} onClick={() => void tryIt(test)} className={btnGhost}>{busy === test && <Loader2 className="h-4 w-4 animate-spin" />} {test === "google" ? "Check the keys" : test === "login" ? "Send a test code" : "Send a test to me"}</button>
          {test2 && <button type="button" disabled={!!busy} onClick={() => void tryIt(test2)} className={btnGhost}>{busy === test2 && <Loader2 className="h-4 w-4 animate-spin" />} Send a test order message</button>}
          {said && <p role="status" data-said className={`w-full font-semibold ${said.ok ? "text-emerald-700 dark:text-emerald-300" : "text-destructive"}`}>{said.message}</p>}
        </div>
      </div>
    </Card>
  );
}
