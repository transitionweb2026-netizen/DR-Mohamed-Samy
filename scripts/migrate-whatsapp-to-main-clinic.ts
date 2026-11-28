import { config } from "dotenv";
config({ path: ".env.local" });
import { createAdminClient } from "./supabase-admin";

// One-off, targeted migration: every "WhatsApp us" link on the site should
// open a chat with the main (Giza) clinic, not the New Cairo clinic's
// number it was set to. Walks every section of every page and rewrites any
// string that is exactly the old WhatsApp link - wherever it lives (the
// shared floating button, each page's CTA, the Contact page's buttons...),
// so no copy is missed. Phone-call (tel:) links and displayed numbers are
// deliberately left alone. Safe to re-run: sections with nothing to change
// are not written.
const OLD_WHATSAPP_HREF = "https://wa.me/201119117122";
const NEW_WHATSAPP_HREF = "https://wa.me/201212107851";

function replaceIn(value: unknown, path: string, changed: string[]): unknown {
  if (value === OLD_WHATSAPP_HREF) {
    changed.push(path);
    return NEW_WHATSAPP_HREF;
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

    for (const path of changed) console.log(`  ${path}`);
    total += changed.length;
  }

  console.log(`\nDone: ${total} WhatsApp link(s) now point to ${NEW_WHATSAPP_HREF} (previous versions saved to history).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
