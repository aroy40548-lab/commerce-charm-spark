import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowLeft, ArrowUp, Ban, CheckCheck, CircleDashed, Clock, Flag, Heart, ImagePlus, MoreVertical, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/social/Avatar";
import { MemberBadge } from "@/components/club/MemberBadge";
import { InboxList } from "@/components/social/InboxList";
import { RichText } from "@/components/social/RichText";
import { socialThemeClass, useSocialTheme } from "@/components/social/SocialChrome";
import { VerifiedTick } from "@/components/social/Verified";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SlashLoader } from "@/components/zk/Flair";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { formatMoney } from "@/lib/catalog";
import { listProducts } from "@/lib/catalog.functions";
import { compressImage } from "@/lib/social";
import { createChatImageUpload, getConversation, markChatRead, reportConversation, sendMessage, setBlock, type SharedItem } from "@/lib/social.functions";

export const Route = createFileRoute("/social/inbox/$id")({
  head: () => ({
    meta: [
      { title: "Chat — ZANKYO Social" },
      { name: "description", content: "A private chat on ZANKYO Social." },
      { property: "og:title", content: "Chat — ZANKYO Social" },
      { property: "og:description", content: "A private chat on ZANKYO Social." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Chat,
});

type Msg = { id: string; mine: boolean; body: string; image: string | null; shared: SharedItem | null; read: boolean; createdAt: string; waiting?: boolean };
const STORY = /^(Reacted|Replied) (?:(\S+) )?to your story(?:: ([\s\S]+))?$/;
const onlyEmoji = (s: string) => s.length <= 14 && /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f|\s)+$/u.test(s);
const dayOf = (iso: string) => {
  const d = new Date(iso), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5);
  return days === 0 ? "Today" : days === 1 ? "Yesterday" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(days > 300 ? { year: "numeric" } : {}) });
};

function Chat() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const { theme } = useSocialTheme();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [typing, setTyping] = useState(false);
  const [pending, setPending] = useState<Msg[]>([]);
  const [away, setAway] = useState(false);
  const [menu, setMenu] = useState(false);
  const list = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null);
  const channel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const lastTyped = useRef(0), opened = useRef("");
  const q = useQuery({ queryKey: ["chat", id], enabled: !!user, queryFn: () => getConversation({ data: { id } }) });
  const msgs: Msg[] = [...(q.data?.messages ?? []), ...pending];
  const last = msgs[msgs.length - 1];
  const lastIncoming = [...msgs].reverse().find((m) => !m.mine);

  // Opens at the newest message. After that it only follows along when you are already at the bottom, or wrote it yourself.
  useEffect(() => {
    const el = list.current; if (!el || !last) return;
    if (opened.current !== id) { opened.current = id; el.scrollTop = el.scrollHeight; return; }
    if (last.mine || !away) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [last?.id, typing, id]);
  useEffect(() => {
    if (lastIncoming && !lastIncoming.read) void markChatRead({ data: { id } }).then(() => { void qc.invalidateQueries({ queryKey: ["social-badges"] }); void qc.invalidateQueries({ queryKey: ["chats"] }); });
  }, [lastIncoming?.id, lastIncoming?.read, id, qc]);
  useEffect(() => { const b = box.current; if (!b) return; b.style.height = "0px"; b.style.height = `${Math.min(120, Math.max(44, b.scrollHeight))}px`; }, [text]);

  // Typing indicator: a shared room per chat.
  useEffect(() => {
    if (!user) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ch = supabase.channel(`typing:${id}`).on("broadcast", { event: "typing" }, (p) => {
      if ((p["payload"] as { from?: string }).from === user.id) return;
      setTyping(true); clearTimeout(timer); timer = setTimeout(() => setTyping(false), 3000);
    }).subscribe();
    channel.current = ch;
    return () => { clearTimeout(timer); channel.current = null; void supabase.removeChannel(ch); };
  }, [id, user?.id]);

  const onType = (v: string) => {
    setText(v);
    if (Date.now() - lastTyped.current > 1500) { lastTyped.current = Date.now(); void channel.current?.send({ type: "broadcast", event: "typing", payload: { from: user?.id } }); }
  };
  /** Shows the message at once, saves it, and gives the text back if saving fails. */
  const deliver = async (m: Partial<Msg>, save: () => Promise<unknown>, undo?: () => void) => {
    const temp: Msg = { id: `t${Date.now()}`, mine: true, body: "", image: null, shared: null, read: false, createdAt: new Date().toISOString(), ...m, waiting: true };
    setPending((p) => [...p, temp]);
    try { await save(); await qc.invalidateQueries({ queryKey: ["chat", id] }); void qc.invalidateQueries({ queryKey: ["chats"] }); }
    catch (e) { undo?.(); toast.error(e instanceof Error ? e.message : "Couldn't send"); }
    finally { setPending((p) => p.filter((x) => x.id !== temp.id)); }
  };
  const say = (body: string) => {
    const b = body.trim(); if (!b) return;
    setText(""); box.current?.focus();
    void deliver({ body: b }, () => sendMessage({ data: { id, body: b } }), () => setText((t) => t || b));
  };
  const [picker, setPicker] = useState(false);
  const [pq, setPq] = useState("");
  const catalog = useQuery({ queryKey: ["chat-products"], queryFn: () => listProducts(), enabled: picker, staleTime: 60_000 });
  const shareProduct = (p: { node: { id: string; handle: string; title: string; images: { edges: { node: { url: string } }[] }; priceRange: { minVariantPrice: { amount: string; currencyCode: string } } } }) => {
    setPicker(false);
    const shared: SharedItem = { kind: "product", id: p.node.id, title: `${p.node.title} · ${formatMoney(p.node.priceRange.minVariantPrice.amount, p.node.priceRange.minVariantPrice.currencyCode)}`.slice(0, 200), href: `/product/${p.node.handle}`, image: p.node.images.edges[0]?.node.url ?? null };
    void deliver({ shared }, () => sendMessage({ data: { id, body: "", shared } }));
  };
  const sendPhoto = async (f: File | undefined) => {
    if (!f || busy) return;
    setBusy(true);
    const url = URL.createObjectURL(f);
    await deliver({ image: url }, async () => {
      const img = await compressImage(f, 1280);
      const up = await createChatImageUpload({ data: { id } });
      const { error } = await supabase.storage.from("posts").uploadToSignedUrl(up.path, up.token, img.blob, { contentType: "image/webp" });
      if (error) throw new Error("Upload failed. Check your connection.");
      await sendMessage({ data: { id, body: "", imagePath: up.path } });
    });
    URL.revokeObjectURL(url); setBusy(false);
  };

  if (!user) return <p className="p-10 text-center text-sm"><Link to="/auth" search={{ next: `/social/inbox/${id}` }} className="underline">Sign in</Link> to read messages.</p>;
  const d = q.data, o = d?.other, who = o?.username ?? o?.name ?? "";
  const report = async () => { setMenu(false); const r = prompt("What's wrong with this chat?"); if (!r || r.trim().length < 3) return; try { await reportConversation({ data: { id, reason: r } }); toast.success("Reported. The ZANKYO team will review it."); } catch { toast.error("Couldn't send the report"); } };
  const block = async () => { setMenu(false); if (!d || !o || (!d.iBlocked && !confirm(`Block ${who}? They won't be able to message you.`))) return; try { await setBlock({ data: { userId: o.id, block: !d.iBlocked } }); } catch { toast.error("Couldn't change this"); } void qc.invalidateQueries({ queryKey: ["chat", id] }); };
  const round = "grid h-11 w-11 shrink-0 place-items-center rounded-full transition-[transform,background-color] hover:bg-foreground/8 active:scale-90";

  return (
    <div className="lg:grid lg:h-dvh lg:grid-cols-[360px_minmax(0,1fr)]">
      <div className="hidden min-h-0 border-r border-border/60 lg:block"><InboxList active={id} /></div>
      <div className="relative mx-auto flex h-[calc(100dvh-6.5rem-env(safe-area-inset-bottom))] w-full min-w-0 max-w-xl flex-col lg:h-dvh lg:max-w-none">
        <header className="z-10 flex items-center gap-2 border-b border-border/60 px-2 py-2">
          <Link to="/social/inbox" aria-label="Back" className={`${round} lg:hidden`}><ArrowLeft className="h-5 w-5" /></Link>
          {o && <>
            <span className="shrink-0"><Avatar url={o.avatarUrl} label={who} size="h-10 w-10 text-sm" /></span>
            <div className="min-w-0 flex-1 pl-1">
              <p className="flex items-center gap-1 text-[15px] font-semibold">{o.username ? <Link to="/u/$username" params={{ username: o.username }} className="truncate hover:underline">{who}</Link> : <span className="truncate">{who}</span>}{o.verified && <VerifiedTick className="h-4 w-4" />}<MemberBadge badge={o.member} className="h-4 w-4" /></p>
              <p className="h-4 text-xs text-muted-foreground" aria-live="polite">{typing ? <span className="text-accent">typing…</span> : d.iBlocked ? "Blocked" : ""}</p>
            </div>
            <div className="relative">
              <button type="button" aria-label="Chat options" aria-expanded={menu} onClick={() => setMenu(!menu)} className={round}><MoreVertical className="h-5 w-5" /></button>
              {menu && <><button type="button" aria-label="Close options" tabIndex={-1} onClick={() => setMenu(false)} className="fixed inset-0 z-10 cursor-default" /><div className="zkc-pop absolute right-0 top-12 z-20 w-48 origin-top-right overflow-hidden rounded-2xl border border-border bg-popover py-1 text-sm shadow-xl"><button type="button" onClick={() => void report()} className="flex min-h-12 w-full items-center gap-3 px-4 hover:bg-foreground/5"><Flag className="h-4 w-4" /> Report chat</button><button type="button" onClick={() => void block()} className="flex min-h-12 w-full items-center gap-3 px-4 text-destructive hover:bg-foreground/5"><Ban className="h-4 w-4" /> {d.iBlocked ? "Unblock" : "Block"}</button></div></>}
            </div>
          </>}
        </header>

        <div ref={list} onScroll={(e) => { const t = e.currentTarget; setAway(t.scrollHeight - t.scrollTop - t.clientHeight > 160); }} className="zkh-bg min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 lg:px-8">
          {q.isLoading && <p className="grid h-full place-items-center"><SlashLoader /></p>}
          {!q.isLoading && !d && <p className="p-10 text-center text-sm text-muted-foreground">Chat not found.</p>}
          {d && !msgs.length && <div className="grid h-full place-items-center text-center"><div><span aria-hidden="true" className="zkh-mark mx-auto"><i /><i /><i /></span><p className="mt-5 text-lg font-semibold">Say hi to {who}</p><button type="button" onClick={() => say("👋")} className="mt-3 text-5xl transition-transform hover:scale-125 hover:rotate-12 active:scale-90" aria-label="Send a wave">👋</button></div></div>}
          {msgs.map((m, i) => {
            const before = msgs[i - 1], after = msgs[i + 1];
            const newDay = !before || dayOf(before.createdAt) !== dayOf(m.createdAt);
            const gap = (a?: Msg, b?: Msg) => !a || !b || a.mine !== b.mine || Date.parse(b.createdAt) - Date.parse(a.createdAt) > 5 * 60_000;
            const first = newDay || gap(before, m), end = gap(m, after);
            const story = STORY.exec(m.body), body = story ? story[3] ?? story[2] ?? "" : m.body;
            const big = !!body && onlyEmoji(body);
            return (
              <div key={m.id} className={first && !newDay ? "pt-3" : "pt-1"}>
                {newDay && <p className="sticky top-0 z-[1] mx-auto my-4 w-fit rounded-full bg-foreground/10 px-3.5 py-1 text-xs font-semibold text-muted-foreground backdrop-blur-md">{dayOf(m.createdAt)}</p>}
                <div className={`flex items-end gap-2 ${m.mine ? "justify-end" : ""}`}>
                  {!m.mine && <span className="w-7 shrink-0">{end && <Avatar url={o?.avatarUrl ?? null} label={who} size="h-7 w-7" />}</span>}
                  <div className={`zkh-msg ${m.mine ? "me" : ""} ${m.waiting ? "new" : ""} flex max-w-[min(76%,480px)] flex-col ${m.mine ? "items-end" : "items-start"}`}>
                    {story && <span className="mb-1 flex items-center gap-1.5 px-1 text-xs text-muted-foreground"><CircleDashed className="h-3.5 w-3.5 text-accent" /> {story[1]} to {m.mine ? "their" : "your"} story</span>}
                    {m.image && <a href={m.image} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-[22px]"><img src={m.image} alt="Photo" loading="lazy" decoding="async" className={`max-h-80 min-h-32 min-w-32 object-cover ${m.waiting ? "opacity-60" : ""}`} /></a>}
                    {m.shared && (m.shared.kind === "product" ? (
                      <a href={m.shared.href} className="zk-hide-vton group block w-56 overflow-hidden rounded-[22px] border border-border bg-card text-card-foreground">
                        {m.shared.image && <span className="block aspect-[4/5] overflow-hidden bg-muted"><img src={m.shared.image} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" /></span>}
                        <span className="block px-3.5 pt-3 text-sm font-semibold leading-snug">{m.shared.title}</span>
                        <span className="zk-label m-3 flex min-h-10 items-center justify-center gap-2 rounded-full bg-accent text-[11px] text-accent-foreground"><ShoppingBag className="h-4 w-4" /> View and buy</span>
                      </a>
                    ) : <a href={m.shared.href} className="block rounded-[22px] bg-foreground/8 px-4 py-2.5 underline">{m.shared.title}</a>)}
                    {body && (big ? <p className="px-1 text-5xl leading-tight">{body}</p>
                      : <p className={`whitespace-pre-wrap break-words px-4 py-2.5 text-[15px] leading-snug ${m.mine ? "bg-accent text-accent-foreground" : "bg-foreground/9"} rounded-[22px] ${m.mine ? `${end ? "rounded-br-md" : ""}` : end ? "rounded-bl-md" : ""}`}><RichText text={body} className="font-semibold underline underline-offset-2" /></p>)}
                    {end && <span className="mt-1 flex items-center gap-1 px-1 text-[11px] text-muted-foreground">{new Date(m.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}{m.mine && (m.waiting ? <Clock className="h-3 w-3" aria-label="Sending" /> : <CheckCheck className={`h-4 w-4 ${m.read ? "text-accent" : ""}`} aria-label={m.read ? "Seen" : "Sent"} />)}</span>}
                  </div>
                </div>
              </div>
            );
          })}
          {typing && <div className="flex items-end gap-2 pt-3"><Avatar url={o?.avatarUrl ?? null} label={who} size="h-7 w-7" /><span className="zkh-type rounded-[22px] rounded-bl-md bg-foreground/9 px-4 py-3.5" aria-hidden="true"><i /><i /><i /></span></div>}
        </div>
        {away && <button type="button" onClick={() => list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" })} aria-label="Go to the newest message" className="zkc-pop absolute bottom-24 right-4 z-10 grid h-11 w-11 place-items-center rounded-full bg-foreground text-background shadow-lg active:scale-90"><ArrowDown className="h-5 w-5" /></button>}

        {d?.iBlocked ? (
          <p className="border-t border-border/60 p-4 text-center text-sm text-muted-foreground">You blocked {who}. <button type="button" onClick={() => void block()} className="underline">Unblock</button></p>
        ) : d && (
          <form onSubmit={(e) => { e.preventDefault(); say(text); }} className="flex items-end gap-1 border-t border-border/60 px-2 py-2.5 lg:px-6">
            <label className={`${round} cursor-pointer text-muted-foreground focus-within:ring-2 focus-within:ring-accent`}><ImagePlus className="h-[22px] w-[22px]" /><span className="sr-only">Send photo</span><input type="file" accept="image/*" disabled={busy} className="sr-only" onChange={(e) => { void sendPhoto(e.target.files?.[0]); e.target.value = ""; }} /></label>
            <button type="button" aria-label="Share a product" onClick={() => setPicker(true)} className={`${round} text-muted-foreground`}><ShoppingBag className="h-[22px] w-[22px]" /></button>
            <div className="flex min-w-0 flex-1 items-end rounded-[22px] border border-border bg-foreground/5 transition-colors focus-within:border-accent">
              <textarea ref={box} rows={1} value={text} onChange={(e) => onType(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(hover: hover)").matches) { e.preventDefault(); say(text); } }} maxLength={2000} placeholder="Message…" aria-label="Message" className="min-h-11 min-w-0 flex-1 resize-none bg-transparent px-4 py-2.5 text-base leading-6 outline-none placeholder:text-muted-foreground" />
              {text.trim() ? <button aria-label="Send" className="zk-pop m-1 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground active:scale-90"><ArrowUp className="h-5 w-5" strokeWidth={2.6} /></button>
                : <button type="button" onClick={() => say("❤️")} aria-label="Send a heart" className="m-1 grid h-9 w-9 shrink-0 place-items-center rounded-full transition-transform hover:scale-110 active:scale-75"><Heart className="h-6 w-6 text-accent" /></button>}
            </div>
          </form>
        )}
      </div>
      <Sheet open={picker} onOpenChange={setPicker}>
        <SheetContent side="bottom" className={`zk-hide-vton zk-social ${socialThemeClass(theme)} mx-auto max-h-[82dvh] max-w-3xl overflow-y-auto rounded-t-3xl bg-background text-foreground`}>
          <SheetHeader className="text-left"><SheetTitle className="zk-display text-3xl">Share a product</SheetTitle><SheetDescription className="sr-only">It is sent into this chat</SheetDescription></SheetHeader>
          <input value={pq} onChange={(e) => setPq(e.target.value)} placeholder="Search products" aria-label="Search products" className="mt-3 min-h-12 w-full rounded-2xl border border-border bg-foreground/5 px-4 text-base outline-none focus:border-accent" />
          {catalog.isLoading && <p className="grid min-h-32 place-items-center"><SlashLoader /></p>}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(catalog.data ?? []).filter((p) => p.node.title.toLowerCase().includes(pq.toLowerCase())).slice(0, 60).map((p) => (
              <button key={p.node.id} type="button" onClick={() => shareProduct(p)} className="group text-left transition-transform active:scale-95">
                <span className="block aspect-[4/5] overflow-hidden rounded-2xl bg-muted">{p.node.images.edges[0] && <img src={p.node.images.edges[0].node.url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />}</span>
                <span className="mt-2 block truncate text-sm font-semibold">{p.node.title}</span><span className="block text-xs text-muted-foreground">{formatMoney(p.node.priceRange.minVariantPrice.amount, p.node.priceRange.minVariantPrice.currencyCode)}</span>
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
