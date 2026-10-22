import { getGlobalContent } from "@/lib/cms/queries";
import type { Locale } from "@/lib/cms/types";

type FooterContent = {
  brandName: string;
  tagline: string;
  links: { id: string; href: string; label: string }[];
};

// Credit badge tagline translations. Fixed brand copy for the agency that
// builds and maintains this site -- not CMS content the clinic owner edits,
// so it lives here as a small literal map rather than in messages/*.json.
const designCreditTagline: Record<Locale, string> = {
  ar: "تصميم وتطوير",
  en: "Design & Development",
  fr: "Conception & Développement",
};

// Shared footer, reused on every route. Content comes from the CMS's
// "global" page (`cache()`-deduped with every other caller of
// getGlobalContent within the same request, so this costs nothing extra).
export default async function Footer({ locale }: { locale: Locale }) {
  const global = await getGlobalContent(locale);
  const content = global.footer as unknown as FooterContent;

  return (
    <footer className="bg-surface-container/40 backdrop-blur-[30px] w-full max-w-[1450px] mx-auto rounded-t-xl mt-section-gap border-t border-white/20 px-glass-padding py-stack-md relative z-20">
      <div className="flex flex-col md:flex-row justify-between items-center">
        <div className="font-hero-headline text-primary text-lg mb-4 md:mb-0">
          {content.brandName}
        </div>
        <div className="flex flex-wrap justify-center gap-6 mb-4 md:mb-0 font-label-sm text-label-sm">
          {content.links.map((link) => (
            <a
              key={link.id}
              className="text-on-surface-variant hover:text-primary transition-colors hover:opacity-80"
              href={link.href}
            >
              {link.label}
            </a>
          ))}
        </div>
        <div className="text-on-surface-variant font-label-sm text-label-sm text-center md:text-right">
          {content.tagline}
        </div>
      </div>
      <div className="flex justify-center mt-stack-md pt-stack-sm border-t border-outline-variant/30">
        {/* Agency credit badge -- internal order (name, mark, tagline) stays
            fixed left-to-right regardless of page direction, matching the
            agency's own brand lockup. */}
        <div
          className="inline-flex items-center gap-3 rounded-full px-5 py-2 shadow-[0_8px_24px_rgba(0,107,91,0.35)]"
          dir="ltr"
          style={{ background: "linear-gradient(135deg, #006b5b 0%, #18d5b8 100%)" }}
        >
          <span className="font-label-sm text-label-sm font-bold text-white tracking-wide">
            Transition
          </span>
          <span className="flex items-center justify-center w-7 h-7 rounded-md bg-black/20 ring-1 ring-white/20 shrink-0">
            <img alt="Transition" className="w-5 h-5 object-contain" src="/transition-mark.png" />
          </span>
          <span className="font-label-sm text-label-sm font-bold text-white tracking-wide">
            {designCreditTagline[locale]}
          </span>
        </div>
      </div>
    </footer>
  );
}
