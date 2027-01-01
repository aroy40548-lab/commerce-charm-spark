import { PREBOOK_NAME } from "./prebook";

const TITLE = "ZANKYO Black Raw Denim | Pre-book barrel leg jeans";
const TEXT = "ZANKYO official store. Pre-book our black raw denim: barrel leg jeans in unwashed black denim. First 20 pairs ₹1,999, then ₹2,500. Pay ₹1,000 now.";

/** What Google and shared links show for the pre-book page. */
export const PREBOOK_HEAD = (url: string) => ({
  meta: [
    { title: TITLE },
    { name: "description", content: TEXT },
    { property: "og:title", content: "ZANKYO Black Raw Denim" },
    { property: "og:description", content: "Barrel leg jeans. First 20 pairs ₹1,999, then ₹2,500." },
    { property: "og:type", content: "website" },
    { property: "og:url", content: url },
    { property: "og:image", content: "https://zankyo.in/prebook-share.jpg" },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: "https://zankyo.in/prebook-share.jpg" },
  ],
  links: [{ rel: "canonical", href: url }],
  scripts: [{
    type: "application/ld+json",
    children: JSON.stringify([
      { "@context": "https://schema.org", "@type": "Organization", name: "ZANKYO", alternateName: ["Zankyo", "ZANKYO ONLINE SHOPPING"], url: "https://zankyo.in/", logo: "https://zankyo.in/favicon.png", email: "help@zankyo.in" },
      { "@context": "https://schema.org", "@type": "WebSite", name: "ZANKYO", alternateName: "Zankyo", url: "https://zankyo.in/" },
      { "@context": "https://schema.org", "@type": "Product", name: PREBOOK_NAME, description: "Barrel leg jeans in unwashed black denim.", brand: { "@type": "Brand", name: "ZANKYO" }, image: ["https://zankyo.in/prebook-share.jpg"], offers: { "@type": "AggregateOffer", url, lowPrice: "1999", highPrice: "2500", priceCurrency: "INR", availability: "https://schema.org/PreOrder" } },
    ]),
  }],
});
