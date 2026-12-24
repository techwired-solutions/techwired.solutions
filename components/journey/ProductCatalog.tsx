        <aside className="mb-8 rounded-xl border border-teal/20 bg-teal/5 p-6">
          <h3 className="text-lg font-semibold text-ink">Preparing a photo for a job or exam application in Nepal?</h3>
          <p className="mt-2 text-sm text-muted">Check your portal’s requirements, then resize the photo, convert it to JPG, or compress it to the upload limit with ToolPot.</p>
          <a href="https://tools.techwiredsolutions.com.np/application-photo-guide/?utm_source=techwiredsolutions&amp;utm_medium=referral&amp;utm_campaign=nepal_application_photos" className="link-sweep mt-3 inline-block text-sm font-semibold">Open the free application photo guide ↗</a>
        </aside>
import Image from "next/image";
import { products, work } from "@/lib/site";

export function ProductCatalog() {
  return (
    <section id="products" aria-labelledby="products-title" className="relative z-30 scroll-mt-20 border-t border-white/10 bg-void px-6 py-24 sm:px-12 sm:py-32">
      <div className="mx-auto max-w-[1180px]">
        <div className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="u-mono mb-5 text-[11px] text-teal">Built here. Ready to explore.</p>
            <h2 id="products-title" className="u-poster text-[clamp(3rem,8vw,6rem)]">Find your next<br /><em>useful thing.</em></h2>
          </div>
          <p className="max-w-[38ch] text-sm text-muted">Six products across business, community and play. Open an app, try a demo, or find something that makes your day a little easier.</p>
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {products.map((p, i) => (
            <article key={p.name} className="product-card glass-strong flex flex-col overflow-hidden rounded-2xl">
              <a href={p.href} target="_blank" rel="noopener noreferrer" aria-label={`Open ${p.name} (new tab)`} className="relative block aspect-[16/10] overflow-hidden border-b border-white/10 bg-surface">
                <Image src={p.shot} alt={`${p.name} application preview`} fill sizes="(max-width: 768px) 90vw, (max-width: 1024px) 45vw, 360px" className="object-cover object-top transition-transform duration-500 hover:scale-105" />
              </a>
              <div className="flex flex-1 flex-col gap-4 p-6">
                <p className="u-mono text-[10px] text-teal">{String(i + 1).padStart(2, "0")} / {p.tag}</p>
                <h3 className="u-poster text-4xl">{p.name}</h3>
                <p className="flex-1 text-sm leading-relaxed text-muted">{p.blurb}</p>
                <p className="text-xs text-gold">{p.status ?? "Web app available"}</p>
                <a href={p.href} target="_blank" rel="noopener noreferrer" className="link-sweep mt-1 w-fit text-sm font-semibold">{p.cta ?? `Open ${p.name}`} ↗</a>
                {p.name === "Staywired" && <a href="https://staywired.vercel.app/demo/" target="_blank" rel="noopener noreferrer" className="w-fit text-xs text-muted underline underline-offset-4">Try the interactive demo ↗</a>}
              </div>
            </article>
          ))}
        </div>
        <div className="mt-16 border-t border-white/10 pt-10">
          <p className="u-mono mb-6 text-[11px] text-teal">Also built for</p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {work.map((w) => <li key={w.name}><a href={w.href} target="_blank" rel="noopener noreferrer" className="group block rounded-lg border border-white/10 p-5 transition-colors hover:border-teal/50 hover:bg-surface"><span className="font-medium text-ink group-hover:text-teal">{w.name} ↗</span><span className="mt-1 block text-xs text-muted">{w.tag}</span></a></li>)}
          </ul>
        </div>
        <div className="mt-12 flex flex-wrap items-center justify-between gap-5 rounded-xl border border-teal/20 bg-teal/5 p-6">
          <p className="text-sm text-ink">Have a problem worth building for? Let’s talk.</p>
          <a href="#contact" className="btn btn-primary">Tell us your idea ↗</a>
        </div>
      </div>
    </section>
  );
}
