import { config } from "dotenv";
config({ path: ".env.local" });
import { createAdminClient } from "./supabase-admin";

// One-off, targeted migration: adds a per-conference `description`
// (textarea) to the About page's conferences.items, shown on each card and
// in full in that conference's popup. Until now there was nowhere to put
// one, so editors wrote each description into the image's alt text - this
// copies that text into the new field, per locale, wherever the alt text
// is a real description (not empty and not just a copy of the title, which
// is what the untouched seed alt texts are). The alt text itself is left
// as-is. Safe to re-run: skips any item that already has a `description`.
type Translatable = { en: string; ar: string; fr: string };
const LOCALES = ["en", "ar", "fr"] as const;

async function main() {
  const supabase = createAdminClient();

  const { data: page } = await supabase.from("pages").select("id").eq("slug", "about").single();
  if (!page) throw new Error('No "about" page found.');

  const { data: section } = await supabase
    .from("page_sections")
    .select("id, schema, content")
    .eq("page_id", page.id)
    .eq("section_key", "conferences")
    .single();
  if (!section) throw new Error('No "conferences" section found on the about page.');

  const schema = section.schema as { items?: { itemSchema?: Record<string, unknown> } };
  const content = section.content as { items?: Record<string, unknown>[] };

  if (!schema.items?.itemSchema) throw new Error("conferences.items has no itemSchema.");
  schema.items.itemSchema.description = "textarea";

  let changed = 0;
  const items = content.items ?? [];
  for (const item of items) {
    if ("description" in item) continue;
    const alt = ((item.image as { alt?: Partial<Translatable> } | undefined)?.alt ?? {}) as Partial<Translatable>;
    const title = (item.title ?? {}) as Partial<Translatable>;
    const description: Translatable = { en: "", ar: "", fr: "" };
    for (const locale of LOCALES) {
      const text = (alt[locale] ?? "").trim();
      if (text && text !== (title[locale] ?? "").trim()) description[locale] = text;
    }
    item.description = description;
    changed++;
  }

  const { error } = await supabase
    .from("page_sections")
    .update({ schema, content, updated_at: new Date().toISOString() })
    .eq("id", section.id);
  if (error) throw error;

  console.log(`Added "description" to conferences.items; filled it on ${changed} of ${items.length} item(s):`);
  for (const item of items) {
    const d = item.description as Translatable;
    console.log(`  ${item.id}: ${LOCALES.map((l) => `${l}=${d[l] ? `${d[l].length} chars` : "empty"}`).join(", ")}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
