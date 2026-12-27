import type { T } from "@/lib/i18n-shared";
import { Pic } from "@/components/pic";
import { SITE } from "@/lib/site";
import { SECTION, SectionHead } from "./section-head";

// Testimonials as key tags on a reception's hooks. Only real ones, with the
// owner's OK, go in SITE.testimonials; every other tag stays a blank to fill in,
// so nobody can take it for a quote. Never write a sample quote here.
export function GuestBook({ t }: { t: T }) {
  const topics = [
    t("Menagih sewa", "Collecting rent"),
    t("Menghitung untung", "Working out profit"),
    t("Bekerja dengan penjaga", "Working with a caretaker"),
  ];
  const said = SITE.testimonials;
  const blank = "inline-block border-b-2 border-dashed border-stone-400 align-baseline ";
  const tilt = ["sm:-rotate-2", "sm:rotate-1", "sm:rotate-2"];
  return (
    <section id="cerita" className={SECTION}>
      <div className="mx-auto max-w-6xl">
        <SectionHead title={said.length ? t("Kata yang sudah check-in.", "From those who checked in.") : t("Siapa yang check-in duluan?", "Who checks in first?")}>
          {said.length
            ? t("Cerita pemilik kos yang memakai Kozin.", "Stories from kos owners who use Kozin.")
            : t("Tiga gantungan kunci ini menunggu cerita asli dari pemilik kos. Kami tidak mengarang testimoni.", "These three key tags are waiting for real stories from kos owners. We don't make up testimonials.")}
        </SectionHead>
        <ul className="relative mx-auto grid max-w-5xl gap-5 pt-7 before:absolute before:inset-x-0 before:top-0 before:h-3 before:rounded-full before:bg-gold-500 before:shadow-[0_3px_0_0_color-mix(in_oklab,var(--color-gold-500)_66%,black)] sm:grid-cols-3 sm:gap-7">
          {topics.map((topic, i) => {
            const s = said[i];
            return (
              <li key={topic} className={"relative origin-top transition-transform duration-300 motion-reduce:transition-none sm:hover:rotate-0 " + tilt[i] + (i && !s ? " hidden sm:block" : "")}>
                <span aria-hidden="true" className="absolute -top-6 left-1/2 h-11 w-1 -translate-x-1/2 rounded-full bg-stone-400" />
                <div className={"flex h-full min-h-60 flex-col rounded-[2rem] bg-white p-6 pt-5 " + (s ? "slab" : "border-2 border-dashed border-stone-300")}>
                  <span aria-hidden="true" className="mx-auto h-5 w-5 rounded-full bg-stone-200 ring-4 ring-gold-500" />
                  {s ? (
                    <>
                      <blockquote className="mt-5 flex-1 text-lg leading-relaxed text-stone-800">“{s.quote}”</blockquote>
                      <p className="mt-5 font-semibold">{s.name}</p>
                      <p className="text-sm text-stone-600">{s.kos}, {s.area}</p>
                    </>
                  ) : (
                    <>
                      <p className="mt-4 flex items-center justify-center gap-2 font-display font-bold text-stone-900"><Pic name={["bills", "profit", "safe"][i]} className="h-9 w-9" />{topic}</p>
                      <p className="mt-4 flex-1 text-lg leading-loose text-stone-600">
                        {t("Dulu saya", "I used to")} <span className={blank + "w-24"}><span className="sr-only">…</span></span>, {t("sekarang", "now I")} <span className={blank + "w-28"}><span className="sr-only">…</span></span>.
                      </p>
                      <p className="mt-4 text-sm text-stone-600">{t("Nama Anda, kos Anda", "Your name, your kos")}</p>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {!said.length && (
          <p className="mt-8 text-center">
            <a href="#kontak" className="key key-plain inline-flex min-h-12 items-center rounded-xl px-6 font-semibold">{t("Saya mau yang pertama", "I want to be first")}</a>
          </p>
        )}
      </div>
    </section>
  );
}
