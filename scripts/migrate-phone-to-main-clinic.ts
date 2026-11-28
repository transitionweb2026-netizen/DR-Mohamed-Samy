import { config } from "dotenv";
config({ path: ".env.local" });
import { createAdminClient } from "./supabase-admin";

// One-off, targeted migration: the clinic's sitewide phone number (shown
// in the hero contact bar and under each page's final CTA, and dialed by
// every "call" button) becomes the main (Giza) clinic's, matching the
// WhatsApp links (see migrate-whatsapp-to-main-clinic.ts). Only strings
// that are exactly the old number / old tel: link are rewritten, so the
// Contact page's per-clinic cards ("Phone: +20 111 911 7122" on the New
// Cairo card) keep their own clinic's number. Safe to re-run: sections
// with nothing to change are not written.
const REPLACEMENTS: Record<string, string> = {
  "+20 111 911 7122": "+20 121 210 7851",
  "tel:+201119117122": "tel:+201212107851",
};

function replaceIn(value: unknown, path: string, changed: string[]): unknown {
  if (typeof value === "string" && value in REPLACEMENTS) {
    changed.push(`${path}: ${value} -> ${REPLACEMENTS[value]}`);
    return REPLACEMENTS[value];
  }
  if (Array.isArray(value)) {
    return value.map((item, i) => replaceIn(item, `${path}[${(item as { id?: string })?.id ?? i}]`, changed));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, replaceIn(item, `${path}.${key}`, changed)]),
    );
  }
  return value;
}

async function main() {
  const supabase = createAdminClient();

  const { data: pages, error: pagesError } = await supabase.from("pages").select("id, slug");
  if (pagesError) throw pagesError;
  const slugById = new Map((pages ?? []).map((p: { id: string; slug: string }) => [p.id, p.slug]));

  const { data: sections, error: sectionsError } = await supabase
    .from("page_sections")
    .select("id, page_id, section_key, content");
  if (sectionsError) throw sectionsError;

  let total = 0;
  for (const section of sections ?? []) {
    const changed: string[] = [];
    const where = `${slugById.get(section.page_id) ?? section.page_id}.${section.section_key}`;
    const content = replaceIn(section.content, where, changed);
    if (changed.length === 0) continue;

    const { error } = await supabase
      .from("page_sections")
      .update({ content, updated_at: new Date().toISOString() })
      .eq("id", section.id);
    if (error) throw error;

    for (const line of changed) console.log(`  ${line}`);
    total += changed.length;
  }

  console.log(`\nDone: ${total} value(s) now use the main clinic's number (previous versions saved to history).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
