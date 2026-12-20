import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useProduct } from "@/hooks/useProducts";
import { useFeatures } from "@/hooks/useFeatures";
import { ProductGrid } from "@/components/ProductCard";
import { ProductReviews } from "@/components/ProductReviews";
import { CompleteTheFit, useProductExtras } from "@/components/ProductExtras";
import { ProductPanel } from "@/components/zk/ProductPanel";
import { SectionHead } from "@/components/zk/SectionHead";
import { ALL, toItem, useItems } from "@/components/zk/item";

export const Route = createFileRoute("/product/$handle")({
  head: ({ params }) => {
    const name = params.handle
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
    return {
      meta: [
        { title: `${name} — ZANKYO` },
        { name: "description", content: `${name} from ZANKYO. Y2K streetwear built for a different generation.` },
        { property: "og:title", content: `${name} — ZANKYO` },
        { property: "og:description", content: `${name} from the ZANKYO streetwear collection.` },
        { property: "og:type", content: "product" },
        { property: "og:url", content: `https://zankyo.in/product/${params.handle}` },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: `https://zankyo.in/product/${params.handle}` }],
    };
  },
  component: ProductDetail,
});

function ProductDetail() {
  const { handle } = Route.useParams();
  const { data: product, isLoading } = useProduct(handle);
  const { items } = useItems();
  const extras = useProductExtras(handle);
  const features = useFeatures();
  const known = items.find((i) => i.id === handle);
  // Live stock and price for this piece; number and order come from the full list.
  const item = useMemo(() => (product ? { ...toItem(product, 0), ...(known ? { no: known.no } : {}) } : product === null ? undefined : known), [product, known]);

  if (!item) {
    return (
      <div className="page on wrap"><div className="pt">
        {isLoading ? <p>Loading…</p> : <><span className="mono">Not found</span><h1 className="an">This piece<br />isn't available.</h1><p style={{ marginTop: 20 }}><Link className="btn" to="/shop" search={ALL}>Back to shop</Link></p></>}
      </div></div>
    );
  }
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Product", name: item.name, description: item.desc, image: item.photos,
    brand: { "@type": "Brand", name: "ZANKYO" }, url: `https://zankyo.in/product/${item.id}`,
    offers: item.sizes.map((v) => ({ "@type": "Offer", price: v.price.amount, priceCurrency: v.price.currencyCode, availability: v.availableForSale ? "https://schema.org/InStock" : "https://schema.org/OutOfStock", url: `https://zankyo.in/product/${item.id}` })),
  };
  const more = [...items.filter((i) => i.id !== item.id && i.cat === item.cat), ...items.filter((i) => i.id !== item.id && i.cat !== item.cat)].slice(0, 4);
  const paired = extras.data?.paired ?? [];
  return (
    <div className="page on wrap" id="p-product">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="pd-page"><ProductPanel key={item.id} item={item} items={items} page /></div>
      {paired.length > 0 && <CompleteTheFit products={paired} current={item.product} bundlePct={extras.data?.bundlePct ?? 0} />}
      {features.reviews && <ProductReviews handle={item.id} />}
      {more.length > 0 && <section className="s"><SectionHead title="You may also" red="like"><Link className="mono" to="/shop" search={ALL}>Shop all →</Link></SectionHead><ProductGrid items={more} /></section>}
    </div>
  );
}
