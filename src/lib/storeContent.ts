import { readEventFilms } from "./eventFilms";

/**
 * Every text and photo of the storefront that can be changed in Admin → Edit Store, with its original value.
 * Only changed values are saved. "@name" = the photo that ships with the design (see components/zk/content.tsx).
 */
export type FieldType = "text" | "long" | "image" | "video" | "switch" | "number" | "datetime" | "products" | "intro" | "tour" | "events";
export interface ContentField { k: string; label: string; type: FieldType; def: string; hint?: string }
export interface ContentPage { id: string; label: string; path: string; fields: ContentField[] }
export type StoreContent = Record<string, string>;

export const INTRO_MODES = [
  ["always", "Every time the store opens"],
  ["visit", "Once per visit"],
  ["first", "First visit only"],
  ["hours", "Once every few hours"],
  ["random", "Random visits"],
  ["off", "Never"],
] as const;

export const TOUR_MODES = [
  ["visit", "Every visit (everyone)"],
  ["day", "Once a day"],
  ["first", "First visit only (new shoppers)"],
] as const;

export const CONTENT_PAGES: ContentPage[] = [
  {
    id: "opening",
    label: "Opening motion",
    path: "/",
    fields: [
      {
        k: "intro.mode",
        label: "When it plays",
        type: "intro",
        def: "always",
        hint: "Skips itself on checkout. Shoppers can always press Skip."
      },
      {
        k: "intro.hours",
        label: "Hours between plays",
        type: "number",
        def: "1",
        hint: "Used with \"Once every few hours\"."
      },
      {
        k: "intro.chance",
        label: "Chance to play (%)",
        type: "number",
        def: "30",
        hint: "Used with \"Random visits\"."
      },
      {
        k: "intro.login",
        label: "Play every time someone signs in",
        type: "switch",
        def: "0"
      },
      {
        k: "intro.line",
        label: "Small line at the bottom of the launch page",
        type: "text",
        def: "Wear your story."
      }
    ]
  },
  {
    id: "prebook",
    label: "Pre-book page",
    path: "/prebook",
    fields: [
      { k: "pre.front", label: "Show it instead of the launch page", type: "switch", def: "1", hint: "While the launch page is on, visitors see the pre-book page instead of \"Store under build\". The rest of the store stays closed." },
      { k: "pre.taking", label: "Take bookings", type: "switch", def: "1", hint: "Off: the page stays, but nobody can book or pay." },
      { k: "pre.opens", label: "Booking opens (India time)", type: "datetime", def: "2027-01-02T00:00" },
      { k: "pre.price", label: "Full price (₹)", type: "number", def: "2500" },
      { k: "pre.early", label: "Price for the first pairs (₹)", type: "number", def: "1999", hint: "Counts every paid booking. People who are paying right now keep their place for 10 minutes." },
      { k: "pre.pairs", label: "How many pairs at that price", type: "number", def: "20", hint: "The website shows how many of them are left. Bookings from Instagram or WhatsApp: add them in Pre-bookings and the number goes down. 0 switches it off: everybody pays the full price." },
      { k: "pre.now", label: "To pay now (₹)", type: "number", def: "1000", hint: "New amounts count for new bookings only." },
      { k: "pre.count", label: "Show how many people booked", type: "switch", def: "1", hint: "The number counts people with a paid booking: from the website, and those you add in Pre-bookings." },
      { k: "pre.countfrom", label: "Show the number from this many people on", type: "number", def: "10" },
      { k: "pre.site", label: "Line about the main website", type: "long", def: "Our main website is still being built. This page only takes pre-bookings. The full store opens on {date}.", hint: "{date} becomes the date from Launch page, Countdown ends. Empty hides the line." },
      { k: "pre.title", label: "Heading", type: "text", def: "Black raw denim" },
      { k: "pre.line", label: "Text under the heading", type: "long", def: "Barrel leg jeans in unwashed black denim. They start stiff and dark, then fade where you move." },
      { k: "pre.when", label: "Delivery words", type: "long", def: "The delivery date isn't fixed yet. Everyone who booked gets it by email first." },
      { k: "pre.refund", label: "Refund words", type: "long", def: "Cancel within 7 days of booking and you get the full booking amount back. After 7 days it isn't refunded." },
      { k: "pre.return", label: "Return words", type: "long", def: "Don't like it? You have 4 days after delivery to return your pre-booked pair. Conditions apply." },
      { k: "pre.note", label: "Note about the pictures", type: "long", def: "The pictures show our design, made on a computer. The finished jeans may look slightly different." }
    ]
  },
  {
    id: "launch",
    label: "Launch page",
    path: "/launch",
    fields: [
      {
        k: "launch.on",
        label: "Show the launch page to everyone",
        type: "switch",
        def: "1",
        hint: "While on, the website shows only this page. Open zankyo.in/main and sign in with a team account to use the full store (that browser stays let in for 30 days). About, Terms and Returns stay open."
      },
      {
        k: "launch.tag",
        label: "Small label",
        type: "text",
        def: "Store under build"
      },
      {
        k: "launch.title",
        label: "Heading",
        type: "text",
        def: "We haven't launched yet"
      },
      {
        k: "launch.line",
        label: "Text",
        type: "long",
        def: "ZANKYO is being built right now. Follow us on Instagram or join the WhatsApp group to get the first look and the launch-day offer."
      },
      {
        k: "launch.when",
        label: "Launch date words",
        type: "text",
        def: "Launching end of Feb 2027"
      },
      {
        k: "launch.date",
        label: "Countdown ends (India time)",
        type: "datetime",
        def: "2027-02-28T20:00"
      },
      {
        k: "launch.insta",
        label: "Instagram button",
        type: "text",
        def: "Follow on Instagram",
        hint: "The links are set in Footer: Instagram link and WhatsApp link."
      },
      {
        k: "launch.wa",
        label: "WhatsApp button",
        type: "text",
        def: "Join the WhatsApp group"
      }
    ]
  },
  {
    id: "tour",
    label: "Shopper tour",
    path: "/",
    fields: [
      {
        k: "tour.on",
        label: "Store tour",
        type: "switch",
        def: "1",
        hint: "A step-by-step guide to every button of the store. Shoppers can always press Skip."
      },
      {
        k: "tour.product",
        label: "Product tutorial (size, add to bag, bag)",
        type: "switch",
        def: "1",
        hint: "Shows once, the first time someone opens a piece. The shopper does each step themselves."
      },
      {
        k: "tour.social",
        label: "Social tutorial (reels, upload, hashtags, tag pieces, chat)",
        type: "switch",
        def: "1",
        hint: "Shows once on the first Social visit. The Tutorial button in Social plays it again. Off hides the button too."
      },
      {
        k: "tour.affiliate",
        label: "Affiliate tutorial (code, links, attach pieces)",
        type: "switch",
        def: "1",
        hint: "Shows once on the first Affiliate visit. The How it works button plays it again. Off hides the button too."
      },
      {
        k: "tour.mode",
        label: "When the store tour shows",
        type: "tour",
        def: "visit"
      },
      {
        k: "tour.until",
        label: "Show until (India time)",
        type: "datetime",
        def: "2027-12-31T23:59",
        hint: "After this date all tutorials stop by themselves."
      },
      {
        k: "tour.kicker",
        label: "Small label",
        type: "text",
        def: "New here?"
      },
      {
        k: "tour.title",
        label: "Heading",
        type: "text",
        def: "Welcome to ZANKYO"
      },
      {
        k: "tour.text",
        label: "Text",
        type: "long",
        def: "Take a one-minute tour and see what every button does: shopping, your bag, the Club, Social, Reels and earning with your own link."
      }
    ]
  },
  {
    id: "header",
    label: "Header and menu",
    path: "/",
    fields: [
      {
        k: "logo.dark",
        label: "Logo for light theme",
        type: "image",
        def: "@word-dark"
      },
      {
        k: "ticker.1",
        label: "Moving line, part 1",
        type: "text",
        def: "We are in the building stage"
      },
      {
        k: "ticker.2",
        label: "Moving line, part 2",
        type: "text",
        def: "Launching end of Feb 2027"
      },
      {
        k: "ticker.3",
        label: "Words after the offer",
        type: "text",
        def: "from launch",
        hint: "The offer itself is set in Settings, Store details."
      },
      {
        k: "nav.home",
        label: "Menu: Home",
        type: "text",
        def: "Home"
      },
      {
        k: "nav.shop",
        label: "Menu: Shop",
        type: "text",
        def: "Shop"
      },
      {
        k: "nav.collections",
        label: "Menu: Collections",
        type: "text",
        def: "Collections"
      },
      {
        k: "nav.drops",
        label: "Menu: Drops",
        type: "text",
        def: "Drops"
      },
      {
        k: "nav.social",
        label: "Menu: Social",
        type: "text",
        def: "Social"
      },
      {
        k: "nav.reels",
        label: "Menu: Reels",
        type: "text",
        def: "Reels"
      },
      {
        k: "nav.affiliate",
        label: "Menu: Affiliate",
        type: "text",
        def: "Affiliate"
      },
      {
        k: "nav.unboxing",
        label: "Menu: Unboxing",
        type: "text",
        def: "Unboxing"
      },
      {
        k: "nav.about",
        label: "Menu: About",
        type: "text",
        def: "About"
      }
    ]
  },
  {
    id: "home",
    label: "Home: top",
    path: "/",
    fields: [
      {
        k: "home.eyebrow",
        label: "Small line",
        type: "text",
        def: "Archive drop 001 // launching end of Feb"
      },
      {
        k: "home.h1",
        label: "Headline, line 1",
        type: "text",
        def: "Wear"
      },
      {
        k: "home.h2",
        label: "Headline, line 2 (outline)",
        type: "text",
        def: "your"
      },
      {
        k: "home.h3",
        label: "Headline, line 3 (red)",
        type: "text",
        def: "story."
      },
      {
        k: "home.text",
        label: "Text",
        type: "long",
        def: "Heavy fleece, washed denim and outerwear built for a different generation.",
        hint: "The shipping promise is added by itself from your shipping settings."
      },
      {
        k: "home.btn1",
        label: "Button 1",
        type: "text",
        def: "Shop the drop →"
      },
      {
        k: "home.btn2",
        label: "Button 2",
        type: "text",
        def: "Collections"
      },
      {
        k: "look.img1",
        label: "Look photo 1",
        type: "image",
        def: "@look-01"
      },
      {
        k: "look.img2",
        label: "Look photo 2",
        type: "image",
        def: "@look-02"
      },
      {
        k: "look.img3",
        label: "Look photo 3",
        type: "image",
        def: "@look-03"
      },
      {
        k: "look.img4",
        label: "Look photo 4",
        type: "image",
        def: "@look-04"
      },
      {
        k: "look.img5",
        label: "Look photo 5",
        type: "image",
        def: "@look-05"
      },
      {
        k: "home.picks",
        label: "Pieces under the photos",
        type: "products",
        def: "inferno-script-zip-hoodie,tribal-wash-baggy-denim,oxblood-leather-jacket,rose-cross-back-tee"
      },
      {
        k: "home.strip1",
        label: "Moving strip, part 1",
        type: "text",
        def: "More than just clothes"
      },
      {
        k: "home.strip2",
        label: "Moving strip, part 2",
        type: "text",
        def: "Built for a different generation"
      }
    ]
  },
  {
    id: "film",
    label: "Home film and events",
    path: "/",
    fields: [
      {
        k: "on.film",
        label: "Show the home film",
        type: "switch",
        def: "1"
      },
      {
        k: "film.video",
        label: "Home film",
        type: "video",
        def: "@film-ravenous",
        hint: "Plays all year, without sound, in a loop. MP4, MOV or WebM. It is made smaller by itself. The whole picture always shows."
      },
      {
        k: "film.poster",
        label: "Home film: cover photo",
        type: "image",
        def: "@film-ravenous-cover"
      },
      {
        k: "film.events",
        label: "Films for events",
        type: "events",
        def: "",
        hint: "During its dates an event film takes the place of the home film. After that the home film comes back by itself."
      },
      {
        k: "film.line",
        label: "Home film: line next to it",
        type: "text",
        def: "Drop 001 opens 28 February 2027, 8 pm"
      },
      {
        k: "film.btn",
        label: "Home film: button",
        type: "text",
        def: "See the drop"
      }
    ]
  },
  {
    id: "home2",
    label: "Home: sections",
    path: "/",
    fields: [
      {
        k: "on.facts",
        label: "Show numbers",
        type: "switch",
        def: "1"
      },
      {
        k: "facts.1",
        label: "Number label 1",
        type: "text",
        def: "Pieces live"
      },
      {
        k: "facts.2",
        label: "Number label 2",
        type: "text",
        def: "Off first order"
      },
      {
        k: "facts.3",
        label: "Number label 3",
        type: "text",
        def: "Partner payout"
      },
      {
        k: "on.cats",
        label: "Show categories",
        type: "switch",
        def: "1"
      },
      {
        k: "cats.eyebrow",
        label: "Categories: small line",
        type: "text",
        def: "01 — Categories"
      },
      {
        k: "cats.title",
        label: "Categories: title",
        type: "text",
        def: "Shop by"
      },
      {
        k: "cats.red",
        label: "Categories: red word",
        type: "text",
        def: "type"
      },
      {
        k: "on.new",
        label: "Show new drops",
        type: "switch",
        def: "1"
      },
      {
        k: "new.title",
        label: "New drops: title",
        type: "text",
        def: "New"
      },
      {
        k: "new.red",
        label: "New drops: red word",
        type: "text",
        def: "drops"
      },
      {
        k: "new.note",
        label: "New drops: note",
        type: "text",
        def: "Tap a size to add it straight to your bag."
      },
      {
        k: "on.arc",
        label: "Show the fan of pieces",
        type: "switch",
        def: "1"
      },
      {
        k: "arc.1a",
        label: "Fan title 1",
        type: "text",
        def: "Heavy"
      },
      {
        k: "arc.1b",
        label: "Fan title 1, red",
        type: "text",
        def: "fleece."
      },
      {
        k: "arc.2a",
        label: "Fan title 2",
        type: "text",
        def: "Washed"
      },
      {
        k: "arc.2b",
        label: "Fan title 2, red",
        type: "text",
        def: "denim."
      },
      {
        k: "arc.btn",
        label: "Fan button",
        type: "text",
        def: "Shop the drop →"
      },
      {
        k: "arc.picks",
        label: "Pieces in the fan",
        type: "products",
        hint: "Add as many as you like. Shoppers swipe through them; pieces far from the middle fade out.",
        def: "carnage-print-hoodie,wing-panel-zip-hoodie,clasp-front-hoodie,oxblood-leather-jacket,frost-print-baggy-denim,tribal-wash-baggy-denim,moon-print-baggy-denim"
      },
      {
        k: "on.looks",
        label: "Show Try the look",
        type: "switch",
        def: "1"
      },
      {
        k: "looks.title",
        label: "Looks: title",
        type: "text",
        def: "Try the"
      },
      {
        k: "looks.red",
        label: "Looks: red word",
        type: "text",
        def: "look"
      },
      {
        k: "looks.note",
        label: "Looks: note",
        type: "text",
        def: "Tap a look to shop every piece in it."
      },
      {
        k: "look.name1",
        label: "Look 1: name",
        type: "text",
        def: "Camo Rush"
      },
      {
        k: "look.pieces1",
        label: "Look 1: pieces",
        type: "long",
        def: "storm-wash-jacket 63 57\ncross-studded-belts 57 73\nrust-camo-baggy-denim 55 87",
        hint: "One piece per line: product-handle, then where its dot sits (% from left, % from top)."
      },
      {
        k: "look.name2",
        label: "Look 2: name",
        type: "text",
        def: "Storm Duo"
      },
      {
        k: "look.pieces2",
        label: "Look 2: pieces",
        type: "long",
        def: "storm-wash-jacket 77 60\nrose-cross-back-tee 45 57\nfrost-print-baggy-denim 73 86",
        hint: "One piece per line: product-handle, then where its dot sits (% from left, % from top)."
      },
      {
        k: "look.name3",
        label: "Look 3: name",
        type: "text",
        def: "Midnight Varsity"
      },
      {
        k: "look.pieces3",
        label: "Look 3: pieces",
        type: "long",
        def: "thorn-embroidered-jacket 57 48\npiped-wide-sweatpants-grey 58 90",
        hint: "One piece per line: product-handle, then where its dot sits (% from left, % from top)."
      },
      {
        k: "look.name4",
        label: "Look 4: name",
        type: "text",
        def: "Rust Wash"
      },
      {
        k: "look.pieces4",
        label: "Look 4: pieces",
        type: "long",
        def: "storm-wash-jacket 58 52\nfade-knit-grey 55 64\nmoon-print-baggy-denim 57 84",
        hint: "One piece per line: product-handle, then where its dot sits (% from left, % from top)."
      },
      {
        k: "look.name5",
        label: "Look 5: name",
        type: "text",
        def: "Twin Wash"
      },
      {
        k: "look.pieces5",
        label: "Look 5: pieces",
        type: "long",
        def: "storm-wash-jacket 77 60\nnew-orleans-ringer-tee 46 58\nlandscape-print-baggy-denim 75 88",
        hint: "One piece per line: product-handle, then where its dot sits (% from left, % from top)."
      },
      {
        k: "on.yard",
        label: "Show the courtyard film",
        type: "switch",
        def: "1"
      },
      {
        k: "yard.text",
        label: "Courtyard film: text",
        type: "long",
        def: "Heavy fleece, washed denim and outerwear built for a different generation."
      },
      {
        k: "yard.btn",
        label: "Courtyard film: button",
        type: "text",
        def: "Shop the fits"
      },
      {
        k: "on.drops",
        label: "Show Shop by drop",
        type: "switch",
        def: "1"
      },
      {
        k: "drops3.title",
        label: "Shop by drop: title",
        type: "text",
        def: "Shop by"
      },
      {
        k: "drops3.red",
        label: "Shop by drop: red word",
        type: "text",
        def: "drop"
      },
      {
        k: "drops3.1",
        label: "Card 1 title",
        type: "text",
        def: "Shadows"
      },
      {
        k: "drops3.2",
        label: "Card 2 title",
        type: "text",
        def: "Gen Z"
      },
      {
        k: "drops3.3",
        label: "Card 3 title",
        type: "text",
        def: "The Vault"
      },
      {
        k: "drops3.btn",
        label: "Card button",
        type: "text",
        def: "Shop now →"
      },
      {
        k: "on.homeclub",
        label: "Show the Club passes (only while they are on sale)",
        type: "switch",
        def: "1"
      },
      {
        k: "homeclub.title",
        label: "Club passes: title",
        type: "text",
        def: "ZANKYO"
      },
      {
        k: "homeclub.red",
        label: "Club passes: red word",
        type: "text",
        def: "Club"
      },
      {
        k: "on.mani",
        label: "Show the red band",
        type: "switch",
        def: "1"
      },
      {
        k: "mani.1",
        label: "Red band word",
        type: "text",
        def: "Wear your story"
      },
      {
        k: "mani.2",
        label: "Red band kanji",
        type: "text",
        def: "残響"
      },
      {
        k: "mani.text",
        label: "Red band text",
        type: "long",
        def: "残響 / zankyō. The echo that lingers after the sound is gone. Pieces made to be remembered."
      },
      {
        k: "on.trend",
        label: "Show trending",
        type: "switch",
        def: "1"
      },
      {
        k: "trend.title",
        label: "Trending: title",
        type: "text",
        def: "Trending"
      },
      {
        k: "trend.red",
        label: "Trending: red word",
        type: "text",
        def: "now"
      },
      {
        k: "on.bulk",
        label: "Show bulk orders",
        type: "switch",
        def: "1"
      },
      {
        k: "bulk.tag",
        label: "Bulk: tag",
        type: "text",
        def: "Crew, college, collab"
      },
      {
        k: "bulk.title",
        label: "Bulk: title",
        type: "text",
        def: "Bulk & custom orders"
      },
      {
        k: "bulk.text",
        label: "Bulk: text",
        type: "long",
        def: "Ordering for a team, crew or event? Tell us what you need and the ZANKYO team will reply on email."
      },
      {
        k: "bulk.btn",
        label: "Bulk: button",
        type: "text",
        def: "Send request"
      },
      {
        k: "on.partner",
        label: "Show partner band",
        type: "switch",
        def: "1"
      },
      {
        k: "partner.title",
        label: "Partner band title",
        type: "long",
        def: "Share the drop.\nEarn {rate}%.",
        hint: "{rate} becomes your partner rate."
      },
      {
        k: "partner.btn",
        label: "Partner band button",
        type: "text",
        def: "Become a partner →"
      },
      {
        k: "on.wall",
        label: "Show wardrobe wall",
        type: "switch",
        def: "1"
      },
      {
        k: "wall.tag",
        label: "Wall: tag",
        type: "text",
        def: "In store // archive 001"
      },
      {
        k: "wall.title",
        label: "Wall: title",
        type: "text",
        def: "The wardrobe"
      },
      {
        k: "wall.red",
        label: "Wall: outline word",
        type: "text",
        def: "wall"
      },
      {
        k: "wall.text",
        label: "Wall: text",
        type: "long",
        def: "Boxy shirts, wide denim and heavy outerwear, racked the way we wear it. Come see the drop in person."
      },
      {
        k: "wall.img1",
        label: "Wall photo 1",
        type: "image",
        def: "@store-2"
      },
      {
        k: "wall.cap1",
        label: "Wall caption 1",
        type: "text",
        def: "01 / Shirts wall"
      },
      {
        k: "wall.img2",
        label: "Wall photo 2",
        type: "image",
        def: "@store-1"
      },
      {
        k: "wall.cap2",
        label: "Wall caption 2",
        type: "text",
        def: "02 / Denim wall"
      },
      {
        k: "wall.btn",
        label: "Wall button",
        type: "text",
        def: "Shop the rack →"
      }
    ]
  },
  {
    id: "shop",
    label: "Shop",
    path: "/shop",
    fields: [
      {
        k: "shop.eyebrow",
        label: "Small line",
        type: "text",
        def: "01 / The archive"
      },
      {
        k: "shop.title",
        label: "Title",
        type: "text",
        def: "Shop"
      },
      {
        k: "shop.text",
        label: "Text",
        type: "long",
        def: "Graphic tees, baggy denim, hoodies and heavy outerwear."
      }
    ]
  },
  {
    id: "collections",
    label: "Collections",
    path: "/collections",
    fields: [
      {
        k: "coll.eyebrow",
        label: "Small line",
        type: "text",
        def: "02 / Stories"
      },
      {
        k: "coll.title",
        label: "Title",
        type: "text",
        def: "Collections"
      },
      {
        k: "coll.text",
        label: "Text",
        type: "long",
        def: "Curated stories, one drop at a time."
      }
    ]
  },
  {
    id: "drops",
    label: "Drops",
    path: "/drops",
    fields: [
      {
        k: "drops.eyebrow",
        label: "Small line",
        type: "text",
        def: "03 / Launch"
      },
      {
        k: "drops.title",
        label: "Title",
        type: "long",
        def: "Drop 001\nLaunching end of Feb"
      },
      {
        k: "drops.text",
        label: "Text",
        type: "long",
        def: "We are in the building stage. The store and the FIRST20 offer go live on 28 Feb 2027. Curated quantities. When a piece is gone, it moves to the Vault."
      },
      {
        k: "drops.date",
        label: "Countdown ends (India time)",
        type: "datetime",
        def: "2027-02-28T20:00"
      },
      {
        k: "drops.btn",
        label: "Button",
        type: "text",
        def: "Notify me"
      },
      {
        k: "vault.title",
        label: "Vault title",
        type: "text",
        def: "The"
      },
      {
        k: "vault.red",
        label: "Vault red word",
        type: "text",
        def: "Vault"
      },
      {
        k: "vault.note",
        label: "Vault note",
        type: "text",
        def: "Past pieces still in stock"
      }
    ]
  },
  {
    id: "unboxing",
    label: "Unboxing",
    path: "/unboxing",
    fields: [
      {
        k: "ub.tag",
        label: "Small line",
        type: "text",
        def: "Archive 001"
      },
      {
        k: "ub.title",
        label: "Title",
        type: "text",
        def: "Unboxing"
      },
      {
        k: "ub.red",
        label: "Title, red",
        type: "text",
        def: "// 001"
      },
      {
        k: "ub.sub",
        label: "Subtitle",
        type: "long",
        def: "More than just clothes\nInside the ZANKYO archive box"
      },
      {
        k: "ub.line",
        label: "Detail line",
        type: "text",
        def: "4 items // Free keychain // Holder's privilege"
      },
      {
        k: "ub.video",
        label: "Film",
        type: "video",
        def: "@unboxing-film",
        hint: "MP4 or WebM, up to 50 MB. The cover photo is taken from the film; you can change it below."
      },
      {
        k: "ub.poster",
        label: "Film cover photo",
        type: "image",
        def: "@unboxing-poster"
      },
      {
        k: "on.ubfilm",
        label: "Show the film",
        type: "switch",
        def: "1"
      },
      {
        k: "on.ubseq",
        label: "Show the sequence",
        type: "switch",
        def: "1"
      },
      {
        k: "ub.seq",
        label: "Sequence title",
        type: "text",
        def: "The unboxing"
      },
      {
        k: "ub.seqred",
        label: "Sequence red word",
        type: "text",
        def: "sequence"
      },
      {
        k: "ub.seqimg",
        label: "Sequence photo",
        type: "image",
        def: "@unboxing-sequence"
      },
      {
        k: "ub.cap",
        label: "Sequence caption",
        type: "long",
        def: "Stage 1 The Arrival → Stage 2 First Reveal → Stage 3 The Packaging Pouch → Stage 4 The Full Archive"
      },
      {
        k: "on.ubitems",
        label: "Show the items",
        type: "switch",
        def: "1"
      },
      {
        k: "ub.items",
        label: "Items title",
        type: "text",
        def: "The 4"
      },
      {
        k: "ub.itemsred",
        label: "Items red word",
        type: "text",
        def: "items"
      },
      {
        k: "ub.img1",
        label: "Item 1 photo",
        type: "image",
        def: "@unboxing-box"
      },
      {
        k: "ub.name1",
        label: "Item 1 name",
        type: "text",
        def: "The Outer Armor"
      },
      {
        k: "ub.sub1",
        label: "Item 1 small line",
        type: "text",
        def: "(Matte black archive box)"
      },
      {
        k: "ub.text1",
        label: "Item 1 text",
        type: "long",
        def: "Heavyweight corrugated mailer box finished in scratch-proof matte black lamination, stamped with the metallic silver 3-slash emblem and crimson — 残 響 — seal."
      },
      {
        k: "ub.img2",
        label: "Item 2 photo",
        type: "image",
        def: "@unboxing-pouch"
      },
      {
        k: "ub.name2",
        label: "Item 2 name",
        type: "text",
        def: "Frosted Graphite Garment Pouch"
      },
      {
        k: "ub.sub2",
        label: "Item 2 small line",
        type: "text",
        def: ""
      },
      {
        k: "ub.text2",
        label: "Item 2 text",
        type: "long",
        def: "Reusable heavy-gauge smoked matte EVA slider zip-lock bag featuring custom air-vent grommets and archival barcode indexing to protect your garment."
      },
      {
        k: "ub.img3",
        label: "Item 3 photo",
        type: "image",
        def: "@unboxing-document"
      },
      {
        k: "ub.name3",
        label: "Item 3 name",
        type: "text",
        def: "400 GSM Black Collector's Document"
      },
      {
        k: "ub.sub3",
        label: "Item 3 small line",
        type: "text",
        def: ""
      },
      {
        k: "ub.text3",
        label: "Item 3 text",
        type: "long",
        def: "Pitch-black heavyweight cardstock printed in cool-grey monospace ink—certifying your piece as an official ARCHIVE 001 release."
      },
      {
        k: "ub.img4",
        label: "Item 4 photo",
        type: "image",
        def: "@unboxing-keychain"
      },
      {
        k: "ub.name4",
        label: "Item 4 name",
        type: "text",
        def: "3-Slash Stealth Metal Keychain"
      },
      {
        k: "ub.sub4",
        label: "Item 4 small line",
        type: "text",
        def: "(Holder's privilege)"
      },
      {
        k: "ub.text4",
        label: "Item 4 text",
        type: "long",
        def: "Included free inside every box. Custom die-cast matte-black metal keychain molded into the ZANKYO 3-slash silhouette. Flip it over to reveal a laser-engraved private privilege code unlocking an exclusive reward on your next order."
      },
      {
        k: "ub.img5",
        label: "Item 5 photo",
        type: "image",
        def: "@unboxing-box"
      },
      {
        k: "ub.name5",
        label: "Item 5 name",
        type: "text",
        def: "",
        hint: "Leave empty to hide this item."
      },
      {
        k: "ub.sub5",
        label: "Item 5 small line",
        type: "text",
        def: ""
      },
      {
        k: "ub.text5",
        label: "Item 5 text",
        type: "long",
        def: ""
      },
      {
        k: "ub.img6",
        label: "Item 6 photo",
        type: "image",
        def: "@unboxing-box"
      },
      {
        k: "ub.name6",
        label: "Item 6 name",
        type: "text",
        def: "",
        hint: "Leave empty to hide this item."
      },
      {
        k: "ub.sub6",
        label: "Item 6 small line",
        type: "text",
        def: ""
      },
      {
        k: "ub.text6",
        label: "Item 6 text",
        type: "long",
        def: ""
      },
      {
        k: "on.ubend",
        label: "Show the last box",
        type: "switch",
        def: "1"
      },
      {
        k: "ub.endtag",
        label: "Last box small line",
        type: "text",
        def: "Archive 001"
      },
      {
        k: "ub.endtitle",
        label: "Last box title",
        type: "long",
        def: "Every box\nholds a secret"
      },
      {
        k: "ub.endtext",
        label: "Last box text",
        type: "long",
        def: "Every ZANKYO order ships in the ARCHIVE 001 box — and every box includes the 3-slash stealth keychain with your private privilege code."
      },
      {
        k: "ub.btn",
        label: "Last box button",
        type: "text",
        def: "Shop the drop →"
      }
    ]
  },
  {
    id: "about",
    label: "About",
    path: "/about",
    fields: [
      {
        k: "about.eyebrow",
        label: "Small line",
        type: "text",
        def: "About ZANKYO"
      },
      {
        k: "about.title",
        label: "Title",
        type: "long",
        def: "More than\njust clothes."
      },
      {
        k: "about.intro",
        label: "Intro",
        type: "long",
        def: "ZANKYO is a contemporary fashion brand built around creativity, self-expression, and the evolving style of a new generation.\n\nWe believe fashion is more than what you wear. It is how you express your identity, your energy, and your story."
      },
      {
        k: "about.h1",
        label: "Part 1 title",
        type: "text",
        def: "Our story"
      },
      {
        k: "about.p1",
        label: "Part 1 text",
        type: "long",
        def: "As digital fashion continues to evolve, we set out to create an online shopping experience that bridges the gap between digital culture and the real-world style expectations of Gen Z.\n\nZANKYO ONLINE SHOPPING was born from a drive to make bold, contemporary streetwear accessible, creative, and relevant. Today, we bring together distinctive streetwear, modern silhouettes, and fashion-forward pieces under one roof."
      },
      {
        k: "about.h2",
        label: "Part 2 title",
        type: "text",
        def: "Our mission"
      },
      {
        k: "about.p2",
        label: "Part 2 text",
        type: "long",
        def: "Our mission is to make fashion discovery more creative and accessible for young adults. We craft and curate pieces that empower our community to explore their personal style, experiment with new looks, and express themselves without limits."
      },
      {
        k: "about.h3",
        label: "Part 3 title",
        type: "text",
        def: "Our core value: creativity"
      },
      {
        k: "about.p3",
        label: "Part 3 text",
        type: "long",
        def: "Creativity is at the heart of ZANKYO. We believe there is no single way to dress, express yourself, or define your aesthetic. Our drops are inspired by individuality, experimentation, and the freedom to own your look."
      },
      {
        k: "about.h4",
        label: "Part 4 title",
        type: "text",
        def: "What we offer"
      },
      {
        k: "about.p4",
        label: "Part 4 text",
        type: "long",
        def: "Our live catalog and seasonal drops feature:\n\n- Graphic & Fitted T-Shirts\n- Baggy / Wide-Leg Jeans & Trousers\n- Hoodies & Sweatshirts\n- Jackets & Boxy Shirts\n- Caps & Headwear\n- Shoes & Footwear\n- Statement Accessories\n\nOur collection direction blends contemporary streetwear, Y2K and grunge influences, oversized silhouettes, and expressive Gen Z styling. Each drop is released in curated quantities based on our active assortment and vault inventory."
      },
      {
        k: "about.h5",
        label: "Part 5 title",
        type: "text",
        def: "Who we design for"
      },
      {
        k: "about.p5",
        label: "Part 5 text",
        type: "long",
        def: "ZANKYO is designed for young adults, particularly those aged 18 to 30, who treat clothing as an extension of their identity. Rather than locking into a single rigid aesthetic, we create space for different personalities, moods, and ways of dressing."
      },
      {
        k: "about.h6",
        label: "Part 6 title",
        type: "text",
        def: "Our location & dispatch"
      },
      {
        k: "about.p6",
        label: "Part 6 text",
        type: "long",
        def: "ZANKYO ONLINE SHOPPING operates and ships pan-India.\n\nShipping origin: Jalandhar, Punjab, India\nActive market: Pan-India dispatch (with global expansion on the horizon)"
      },
      {
        k: "about.h7",
        label: "Part 7 title",
        type: "text",
        def: "Our vision"
      },
      {
        k: "about.p7",
        label: "Part 7 text",
        type: "long",
        def: "We are building ZANKYO into a defining streetwear destination where raw creativity meets everyday wearability: listening to our community, evolving with every drop, and delivering a seamless digital shopping experience.\n\nZANKYO. Wear Your Story."
      },
      {
        k: "about.h8",
        label: "Part 8 title",
        type: "text",
        def: "Contact us"
      },
      {
        k: "about.p8",
        label: "Part 8 text",
        type: "long",
        def: "Have a question about an order, a drop suggestion, or want to collaborate with us? Reach out directly:\n\nhelp@zankyo.in\n\nBrand: ZANKYO\nBusiness name: ZANKYO ONLINE SHOPPING\nDispatch hub: Jalandhar, Punjab, India"
      },
      {
        k: "about.btn",
        label: "Button",
        type: "text",
        def: "Shop now"
      }
    ]
  },
  {
    id: "affiliate",
    label: "Affiliate",
    path: "/affiliate",
    fields: [
      {
        k: "aff.eyebrow",
        label: "Small line",
        type: "text",
        def: "05 / ZANKYO affiliate partners"
      },
      {
        k: "aff.title",
        label: "Title",
        type: "long",
        def: "Share the drop.\nEarn {rate}%."
      },
      {
        k: "aff.text",
        label: "Text",
        type: "long",
        def: "Share a link to any product. When someone buys through your link, you earn {rate}% of its price (after discounts, before shipping). Commissions are approved by the ZANKYO team once the order is confirmed, then paid to your UPI."
      },
      {
        k: "aff.join",
        label: "Join box title",
        type: "text",
        def: "Join the partner program"
      }
    ]
  },
  {
    id: "returns",
    label: "Return policy",
    path: "/returns",
    fields: [
      {
        k: "returns.eyebrow",
        label: "Small line",
        type: "text",
        def: "Customer Care"
      },
      {
        k: "returns.title",
        label: "Title",
        type: "text",
        def: "Return & Refund Policy"
      },
      {
        k: "returns.summary",
        label: "Summary",
        type: "long",
        def: "We want you to feel confident about your purchase. This policy explains our standard return, exchange, and refund process."
      },
      {
        k: "returns.facts",
        label: "Fact boxes",
        type: "long",
        def: "Brand: ZANKYO\nReturn Window: 7 days\nInitial Market: India\nEffective Date: Receipt date",
        hint: "One per line, like \"Return window: 7 days\"."
      },
      {
        k: "returns.body",
        label: "Full text",
        type: "long",
        def: "## Our Return Commitment\n\nIf you receive a defective, damaged, incorrect, or otherwise eligible product, please contact us so we can review your request and help with an appropriate resolution.\n\nThis policy describes our standard return, exchange, and refund process. It does not limit any consumer rights or remedies that apply under Indian law.\n\n## Return Period\n\nWe offer a standard return window of 7 days from the date of delivery, subject to the conditions below.\n\nPlease contact us within the applicable return period and provide your order details so we can assess your request.\n\nRequests submitted after the return window may not be eligible under our standard policy, except where a longer period or remedy is required by applicable law.\n\n## Return Eligibility\n\nTo be eligible for a standard return, items should meet the following conditions:\n\n- Proof of purchase is required.\n- Items must be unworn and unused.\n- Original tags must remain attached.\n- Original packaging should be retained and returned where applicable.\n- Products should be in their original condition.\n\nFor hygiene, safety, or product-specific reasons, certain items may be subject to additional return restrictions where permitted by law and clearly disclosed before purchase.\n\n## Defective or Incorrect Items\n\nWe accept eligible claims involving defective or incorrect items. Examples may include:\n\n- A product that arrives with a manufacturing defect.\n- A product that is materially different from the item ordered.\n- An incorrect size, color, or product sent by us.\n\nPlease contact us as soon as reasonably possible after delivery, preferably with photographs or videos showing the issue.\n\nFor eligible defective or incorrect-item claims, ZANKYO will cover the applicable return shipping costs.\n\nWe will review the reported issue and communicate the available resolution, which may include a replacement, exchange, repair where appropriate, or refund, subject to applicable law.\n\n## Non-Defective Returns\n\nFor a standard return that is not related to a defect or an error on our part, eligibility will depend on the return conditions in this policy and any applicable legal requirements.\n\nThe customer may be responsible for return shipping costs unless ZANKYO confirms otherwise or applicable law requires us to cover those costs.\n\nAny non-refundable charges, exclusions, or return costs will be communicated clearly where applicable and will not override mandatory consumer rights.\n\n## How to Request a Return\n\n1. Contact us at help@zankyo.in.\n2. Include your order number and the reason for the return.\n3. Provide photographs or other information if requested to assess a defect or incorrect item.\n4. Wait for our return instructions before shipping the product back.\n5. Pack the item securely with its original tags and packaging where required.\n\n## Exchange Policy\n\nExchanges are available, subject to product availability, eligibility, and applicable law.\n\nIf the requested replacement is unavailable, we will communicate the available options.\n\nFor defective or incorrect items, ZANKYO will coordinate the appropriate resolution and cover applicable return shipping costs as stated in this policy.\n\n## Refunds\n\nFor an approved refund, we intend to process the refund within 3–10 days after the return has been received and assessed, or after the refund has otherwise been approved, as applicable.\n\nRefunds will generally be issued to the original payment method. The time taken for the refund to appear in your account may depend on your bank, card issuer, payment gateway, or other payment service provider.\n\nFor Cash on Delivery (COD) orders, there may not be an original electronic payment method to which a refund can be sent. In such cases, we will contact you to arrange an appropriate refund method, subject to applicable law and verification requirements.\n\n## Shipping Charges for Returns\n\nFor eligible defective or incorrect products, ZANKYO will cover the applicable return shipping costs.\n\nFor other returns, return shipping costs may be the customer's responsibility unless ZANKYO confirms otherwise or applicable law requires a different arrangement.\n\n## Damaged or Incorrect Delivery\n\nIf your order arrives damaged or contains an incorrect product, please contact us promptly at help@zankyo.in.\n\nWe recommend keeping the product, packaging, and delivery-related evidence until our support team has reviewed your request.\n\n## Items Not Eligible Under the Standard Policy\n\nThe following may make an item ineligible for a standard return:\n\n- Items that have been worn or used.\n- Items without their original tags, where tags are required.\n- Items that are damaged through customer misuse or improper handling.\n- Items returned outside the applicable return period.\n\nThese conditions are subject to any mandatory rights and exceptions under applicable law.\n\n## Policy Updates\n\nZANKYO may update this policy to reflect changes in our business, products, payment systems, or legal requirements.\n\nThe version published on this page will apply subject to applicable law and the terms communicated at the time of purchase.\n\n## Contact Us\n\nFor return, exchange, and refund requests:\n\nZANKYO ONLINE SHOPPING\nEmail: help@zankyo.in\nShipping Origin: Punjab, Jalandhar, India\nInitial Market: India only",
        hint: "Start a heading with ##, a bullet with -, a step with 1."
      }
    ]
  },
  {
    id: "privacy",
    label: "Privacy",
    path: "/privacy",
    fields: [
      {
        k: "privacy.eyebrow",
        label: "Small line",
        type: "text",
        def: "Legal"
      },
      {
        k: "privacy.title",
        label: "Title",
        type: "text",
        def: "Privacy Policy"
      },
      {
        k: "privacy.summary",
        label: "Summary",
        type: "long",
        def: "What we know about you, why we need it, and how you can see, correct or delete it."
      },
      {
        k: "privacy.facts",
        label: "Fact boxes",
        type: "long",
        def: "Brand: ZANKYO\nLegal / Trading Name: ZANKYO ONLINE SHOPPING\nContact: help@zankyo.in\nEffective Date: 27/12/2026",
        hint: "One per line, like \"Return window: 7 days\"."
      },
      {
        k: "privacy.body",
        label: "Full text",
        type: "long",
        def: "## What this page covers\n\nThis page says what ZANKYO ONLINE SHOPPING (\"ZANKYO\") knows about you when you use zankyo.in, why, and what you can do about it.\n\n## What we collect\n\n- Your account: name, email address and profile photo when you sign in with Google, or your mobile number when you sign in with WhatsApp.\n- Your orders: name, phone number, delivery address, what you bought, and whether it was paid, shipped or returned.\n- What you add yourself: saved pieces, reviews, and in ZANKYO Social your profile, posts, reels, comments, stories and messages.\n- Gift cards: the name, email address and message you write for the person who gets the card.\n- Technical details: a random number for your browser and the page you are on. We use them to keep the store safe, to count visitors and to limit misuse.\n\n## Signing in with Google\n\nFrom Google we receive only your name, email address and profile photo. We use them to open your ZANKYO account and to send you messages about your orders. We do not see your Google password, and we do not read your Gmail, contacts or files. We do not sell this information or use it for advertising.\n\n## Payments\n\nPayments are handled by Razorpay. Your card, UPI and bank details go to Razorpay and not to us. We receive a payment number, the amount and whether it was paid. If you join ZANKYO Club, Razorpay also keeps the autopay you agreed to. You can stop it any time in your account.\n\n## Why we use your information\n\n- To deliver your orders, take payments, and handle returns and refunds.\n- To send order updates by email, and on WhatsApp where that is switched on.\n- To run your account, ZANKYO Club, gift cards, the affiliate program and ZANKYO Social.\n- To answer you when you write to us.\n- To stop fraud and misuse, and to follow the law.\n\n## Who else receives it\n\nWe share only what each service needs to do its work:\n\n- Courier partners, for delivery: name, phone number and address.\n- Razorpay, for payments.\n- Email and WhatsApp services, to send you codes and order updates.\n- Our website and database hosting, where the information is stored.\n- The AI fitting service, only when you upload a photo to try on a piece.\n- Authorities, when the law requires it.\n\nWe do not sell your personal information.\n\n## What others can see\n\nYour ZANKYO Social profile, posts, reels, stories and comments can be seen by other people. Your email address, phone number, delivery address and orders are not shown there.\n\n## How long we keep it\n\nWe keep your account for as long as you use it. We keep order and payment records for as long as tax and consumer law requires. You can delete your own posts and reels at any time.\n\n## Your choices\n\nYou can ask us to show you, correct or delete your personal information, or take back your consent. Write to help@zankyo.in from the email address of your account, or tell us the mobile number you sign in with. We may have to keep some order records if the law says so.\n\n## Cookies\n\nWe use cookies and your browser's storage to keep you signed in, remember your bag and your settings, credit a creator whose link you opened, and keep the store safe.\n\n## Under 18\n\nIf you are under 18, please use ZANKYO only with the permission of a parent or guardian.\n\n## Safety\n\nEvery connection to zankyo.in is encrypted, and only people on our team who need your information for their work can open it. No website can promise perfect safety. If something happens that affects you, we will tell you as the law requires.\n\n## Changes and contact\n\nIf we change this page, we change the date at the top. For any question or complaint about your information, write to help@zankyo.in.",
        hint: "Start a heading with ##, a bullet with -, a step with 1."
      }
    ]
  },
  {
    id: "terms",
    label: "Terms",
    path: "/terms",
    fields: [
      {
        k: "terms.eyebrow",
        label: "Small line",
        type: "text",
        def: "Legal"
      },
      {
        k: "terms.title",
        label: "Title",
        type: "text",
        def: "Terms & Conditions"
      },
      {
        k: "terms.summary",
        label: "Summary",
        type: "long",
        def: "These Terms govern your access to and use of the ZANKYO website, online shopping services, and purchases offered through our platform."
      },
      {
        k: "terms.facts",
        label: "Fact boxes",
        type: "long",
        def: "Brand: ZANKYO\nLegal / Trading Name: ZANKYO ONLINE SHOPPING\nBusiness Location: India\nEffective Date: 26/09/2026",
        hint: "One per line, like \"Return window: 7 days\"."
      },
      {
        k: "terms.body",
        label: "Full text",
        type: "long",
        def: "## Introduction\n\nWelcome to ZANKYO.\n\nZANKYO is an emerging fashion brand focused on contemporary streetwear, creative styling, and fashion inspired by Gen Z culture.\n\nBy accessing our website or placing an order, you acknowledge that you have read and understood these Terms. If you do not agree with any part of these Terms, please do not use our website or purchase our products.\n\nThese Terms are subject to applicable laws and consumer rights in India.\n\n## Business Information\n\nZANKYO is the brand name used for our online fashion business.\n\nBusiness name: ZANKYO ONLINE SHOPPING\nBusiness location: India\nInitial shipping market: India only\nShipping origin: Punjab, Jalandhar, India\n\n## Eligibility\n\nYou may use our website if you are legally permitted to enter into a purchase agreement under applicable law.\n\nCustomers under 18 years of age may use our services and place orders only with the permission and involvement of a parent or legal guardian.\n\nBy placing an order, you confirm that the information you provide is accurate and that you have the necessary authority to make the purchase.\n\n## Products and Product Information\n\nZANKYO offers fashion products that may include:\n\n- Accessories\n- Shoes\n- Caps & Headwear\n- Jackets\n- Hoodies\n- Baggy / Wide-leg Jeans\n- Graphic T-shirts\n- And more\n\nWe aim to display accurate product descriptions, images, sizes, colors, and pricing. However, colors may vary slightly depending on your device screen, lighting, and photography conditions.\n\nProduct availability, pricing, and descriptions may change without prior notice, subject to applicable law and any rights you may have after placing an order.\n\n## Orders and Acceptance\n\nWhen you place an order, you are submitting a request to purchase the selected products.\n\nAn order confirmation does not necessarily mean that the order has been finally accepted if additional verification is required.\n\nWe reserve the right to contact you to verify order details or to address issues such as product availability, pricing errors, or suspected fraudulent transactions, subject to applicable law.\n\nIf we cannot fulfill an accepted order, we will communicate with you and provide any refund required under applicable law.\n\n## Pricing and Payments\n\nPrices will be displayed on the website in the applicable currency before checkout.\n\nWe plan to support the following payment methods in India:\n\n- UPI\n- Credit / Debit Cards\n- Net Banking\n- Cash on Delivery (COD), where available\n\nPayment processing may be handled by third-party payment service providers. Their terms and security procedures may also apply.\n\nWe will not knowingly misrepresent the price or payment conditions of a product.\n\n## Shipping and Delivery\n\nShipping origin: Punjab, Jalandhar, India\nInitial delivery area: India only\nEstimated delivery time: 3–7 days\n\nShipping charges: Free shipping for Lovely Professional University or nearby area only, or charges subject to location.\n\nWe will provide available shipping and delivery information during the ordering process. Delivery estimates are not guarantees and may be affected by circumstances beyond our reasonable control, including logistics disruptions, extreme weather, or other unforeseen events.\n\nIf a delivery issue occurs, please contact us at help@zankyo.in.\n\nAny mandatory consumer rights relating to delivery delays or non-delivery remain unaffected by these Terms.\n\n## Returns, Exchanges, and Refunds\n\nOur Return Policy forms part of these Terms. Customers may be eligible to return or exchange products under the conditions and time limits set out in our Return Policy.\n\nPlease review the Return & Refund Policy before making a purchase.\n\nNothing in these Terms is intended to exclude or restrict rights that cannot lawfully be excluded under applicable Indian law.\n\n## Intellectual Property\n\nUnless otherwise stated, the ZANKYO brand name, logos, website design, original graphics, written content, photographs, and other original materials displayed on our website are owned by or used with permission by ZANKYO.\n\nYou may not reproduce, distribute, modify, publicly display, or commercially use our content without prior written permission, except where permitted by law.\n\nThird-party trademarks, logos, and product references remain the property of their respective owners.\n\n## User Accounts\n\nIf you create an account on our website, you are responsible for providing accurate information and taking reasonable steps to protect your login credentials.\n\nYou should notify us if you believe your account has been accessed without authorization.\n\nWe may process account and order information as described in our Privacy Policy.\n\n## Prohibited Use\n\nYou agree not to:\n\n- Use the website for unlawful purposes.\n- Attempt to interfere with website security or operation.\n- Submit false, fraudulent, or misleading order information.\n- Copy or misuse our original content without authorization.\n- Use the website in a manner that violates applicable law.\n\n## Website Availability\n\nWe aim to keep our website accessible and functioning reliably. However, we do not guarantee uninterrupted access or that every feature will always be available.\n\nWe may temporarily suspend or modify website features for maintenance, updates, security, or other legitimate reasons.\n\n## Limitation of Liability\n\nTo the extent permitted by applicable law, ZANKYO will not be responsible for losses that are not reasonably foreseeable or that arise from circumstances beyond our reasonable control.\n\nNothing in these Terms limits liability or consumer rights where such limitation is prohibited by law, including applicable rights relating to defective products, misleading representations, or other statutory protections.\n\n## Changes to These Terms\n\nWe may update these Terms from time to time to reflect changes in our business, website, or legal requirements.\n\nThe updated version will be published on this page with a revised effective date where appropriate.\n\nYour continued use of the website after an update does not remove any rights you may have under applicable law.\n\n## Governing Law and Jurisdiction\n\nThese Terms are intended to be governed by the applicable laws of India.\n\nAny dispute will be subject to the jurisdiction of the appropriate authorities and courts as determined under applicable law.\n\nNothing in this clause prevents a consumer from exercising any mandatory rights or remedies available under Indian law.\n\n## Contact Us\n\nFor questions about these Terms, orders, or customer support, please contact:\n\nZANKYO ONLINE SHOPPING\nEmail: help@zankyo.in\nBusiness Location: India\nShipping Origin: Punjab, Jalandhar, India",
        hint: "Start a heading with ##, a bullet with -, a step with 1."
      }
    ]
  },
  {
    id: "social",
    label: "Social",
    path: "/social",
    fields: [
      {
        k: "soc.strip1",
        label: "Moving line, part 1",
        type: "text",
        def: "ZANKYO Social"
      },
      {
        k: "soc.strip2",
        label: "Moving line, part 2",
        type: "text",
        def: "Wear your story"
      },
      {
        k: "soc.strip3",
        label: "Moving line, part 3",
        type: "text",
        def: "Post your fit"
      },
      {
        k: "soc.tag",
        label: "Weekly card: small line",
        type: "text",
        def: "Leaderboard"
      },
      {
        k: "soc.title",
        label: "Weekly card: title",
        type: "text",
        def: "Fit of the Week"
      },
      {
        k: "soc.text",
        label: "Fit of the Week text",
        type: "long",
        def: "Most-liked fits win. Like your favourites — the #1 fit gets a ZANKYO reward every week."
      }
    ]
  },
  {
    id: "account",
    label: "Account and small pages",
    path: "/account",
    fields: [
      {
        k: "acc.title",
        label: "Sign-in page title",
        type: "text",
        def: "Put your name on it"
      },
      {
        k: "acc.text",
        label: "Sign-in page text",
        type: "long",
        def: "One tag for your orders, saved pieces and ZANKYO Social. No password to remember."
      },
      {
        k: "blog.title",
        label: "Journal title",
        type: "text",
        def: "Journal"
      },
      {
        k: "blog.text",
        label: "Journal text",
        type: "long",
        def: ""
      },
      {
        k: "bag.empty",
        label: "Empty bag text",
        type: "text",
        def: "Your bag is empty."
      },
      {
        k: "nf.title",
        label: "Page not found: title",
        type: "text",
        def: "Page not found"
      },
      {
        k: "nf.text",
        label: "Page not found: text",
        type: "long",
        def: "The page you're looking for doesn't exist or has been moved."
      }
    ]
  },
  {
    id: "footer",
    label: "Footer",
    path: "/about",
    fields: [
      {
        k: "foot.copy",
        label: "Copyright line",
        type: "text",
        def: "\u00a9 {year} ZANKYO. All rights reserved.",
        hint: "{year} turns into the current year by itself."
      },
      {
        k: "foot.line",
        label: "Line under the logo",
        type: "long",
        def: "Official streetwear store. Launching end of February 2027."
      },
      {
        k: "foot.dispatch",
        label: "Dispatch line",
        type: "text",
        def: "Dispatch: Jalandhar, Punjab"
      },
      {
        k: "foot.email",
        label: "Support email",
        type: "text",
        def: "help@zankyo.in"
      },
      {
        k: "foot.insta",
        label: "Instagram link",
        type: "text",
        def: "https://www.instagram.com/wearzankyo?stkn=Zmx2ZjA3YmtqbQ%3D%3D&utm_source=qr"
      },
      {
        k: "foot.wa",
        label: "WhatsApp link",
        type: "text",
        def: "https://chat.whatsapp.com/JGEqcXoZEsi5NYc9hVBRqI"
      }
    ]
  }
];

export const CONTENT_FIELDS = new Map(CONTENT_PAGES.flatMap((p) => p.fields.map((f) => [f.k, f] as const)));

const SAFE_URL = /^(\/(?!\/)|https:\/\/)/;
/** Keeps only known fields with safe values that differ from the original. */
export function cleanContent(raw: unknown): StoreContent {
  const out: StoreContent = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    const f = CONTENT_FIELDS.get(k);
    if (!f || typeof v !== "string" || v === f.def || v.length > 30_000) continue;
    if ((f.type === "image" || f.type === "video" || k === "foot.insta" || k === "foot.wa") && !SAFE_URL.test(v)) continue;
    if (f.type === "switch" && v !== "0" && v !== "1") continue;
    if (f.type === "number" && !(Number(v) >= 0 && Number(v) <= 10_000)) continue;
    if (f.type === "datetime" && !Number.isFinite(Date.parse(`${v}:00+05:30`))) continue;
    if (f.type === "events") { const list = readEventFilms(v); if (list.length) out[k] = JSON.stringify(list); continue; }
    if (f.type === "intro" && !INTRO_MODES.some(([m]) => m === v)) continue;
    if (f.type === "tour" && !TOUR_MODES.some(([m]) => m === v)) continue;
    out[k] = v;
  }
  return out;
}
export const valueOf = (c: StoreContent, k: string) => c[k] ?? CONTENT_FIELDS.get(k)?.def ?? "";
