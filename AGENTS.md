<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Commerce runs on ZANKYO's own backend in Lovable Cloud (Shopify removed Oct 2026): catalog, stock, orders, discounts, gift cards, reviews, affiliates and staff all live in Postgres; schema changes go in `drizzle/migrations`. Why: Shopify was too costly; the owner manages everything from `/admin`.
- All database reads/writes go through server functions using the service-role client after an auth check; new tables have RLS on with no client policies. Why: one place enforces permissions.
- Admin lives at `/admin` (and `admin.zankyo.in`, which only serves the admin). Every staff member can view every admin page; editing a section needs that section in their role (`src/lib/admin/permissions.ts`), checked on the server by `requireStaff`. Store owners = `user_roles.role = admin`. Why: owner asked for view-all, change-only-assigned roles.
- Checkout is on-site: prices, discounts, gift cards and stock are re-checked on the server; Razorpay (online) or COD; `commit_order`/`release_order` SQL functions take/return stock, gift card balance and affiliate commissions. Why: one atomic place for money and stock.
- Customers sign in with Lovable Cloud auth (Google or a 6-digit email code). Reviews require a real paid/COD order for that product. Affiliates share per-product links (`/product/<handle>?ref=CODE`) or reels (`/reels/<id>?ref=CODE`); commission is computed in SQL only on the linked/tagged products of the order (`affiliate_commission_base`), and waits for owner approval. Why: owner wants product-specific credit, not whole-site links.
- Product photos and uploaded files live in the private `product-images` bucket and are served via `/api/public/img/*` (non-images download, never render). Why: bucket stays private.
- Virtual try-on uses Decart Anywear; the custom button opens the widget and isolates its internal image handoff in `src/lib/decart.ts`. Why: preload the current product photo while failing safely if the third-party widget changes.
- Brand surfaces use the supplied ZANKYO kanji artwork through CDN asset pointers, with separate light/dark variants and a local optimized favicon. Why: preserve exact brand artwork while keeping theme contrast and tab clarity.
- Categories = the `categories` table (admin → Collections); product pages show all product photos in order.
- Customers must set a full name + unique username (popup gate); reels show @username, comments show full name; follows table; feed is a weighted shuffle (followed x3, admin push Boost x2/Top x4) via `feedWeight`.
- Customer Reels (≤59s) live in the private `reels` bucket; uploads go browser → signed upload URL, playback via signed URLs; public names come from `profiles` via `publicName`, never email. Why: big videos shouldn't pass through server functions, and privacy.
- Phones get a bottom tab bar (Home/Reels/Bag) from `__root.tsx`; the bag opens via a window event so one CartDrawer stays the source of truth.
- Account restrictions (profiles.account_status: hidden/reel_suspended/banned) are enforced only on the server via src/lib/account.server.ts; rules live in src/lib/accountStatus.ts. Why: client checks can be bypassed.
- ZANKYO Social (/social, /reels, /u, /p, /social/inbox, /social/notifications) uses its own top/bottom bars from `src/components/social/SocialChrome.tsx`; server logic in `src/lib/social.functions.ts`, rules in `src/lib/social.ts`. Why: one place for social layout and rules.
- `notifications`, `messages`, `conversations` have owner-only SELECT RLS policies solely so Realtime delivers rows to the right person; all writes still go through server functions. Notifications are created by SQL triggers. Why: live updates without opening write access.
- Photo posts and chat photos live in the private `posts` bucket (browser-compressed WebP + thumbnail, signed upload/read URLs). Staff read chats only via a member's report. Why: speed and privacy.
- Live visitor tracking: signed-in pages ping `presenceHeartbeat` every 30s (`user_presence`); admin messages (`user_nudges`) are delivered on that ping, not Realtime. Why: no client table access, cheap.
- `profiles_guard` trigger freezes verified/account_status/feed_priority for non-service roles and enforces avatars/<uid>/ paths. Why: RLS update policy lets users edit their own row.
- Feature switches (Admin → Settings → Features, `src/lib/features.ts`) are loaded by the root route loader so paused sections never flash; direct links to a switched-off section render `FeaturePaused` (via `featureForPath`), menus hide their links, and create/submit server functions call `assertFeature`. Why: hiding buttons alone can be bypassed.
- ZANKYO Club memberships (`membership_tiers`, `user_memberships`, Admin → Marketing → Membership): the flat per-item member discount, member free shipping and a pass bought at checkout are all priced in `priceCart` on the server; passes go live only through the `activate_membership` SQL function (Razorpay verify, webhook, or `commit_order` when an order carrying a pass is paid — never COD). Badges are cached on `profiles.member_badge/member_until` (frozen by `profiles_guard`). Pausing the program stops sales only; paying members keep perks until expiry. Why: money stays server-side and activation happens exactly once.
- Top offer marquee + first-time buyer popup (`FirstPurchaseOffer`) read `store_settings.announcement_*` (Admin → Settings → Store details); loaded in the root loader so it never flashes, hides itself when `announcement_ends_at` passes, and the code is never sent while paused. Rules in `src/lib/announcement.ts`. Why: owner runs flash sales without a code change.
- Size charts store one base unit (`size_chart.unit`) at 2-decimal precision; the admin types in inches or cm and the other box fills itself, and the chart saves with the main product Save (new products too). Why: owner fills either unit; storefront shows both.
