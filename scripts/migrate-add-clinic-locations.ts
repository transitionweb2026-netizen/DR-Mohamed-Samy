import { config } from "dotenv";
config({ path: ".env.local" });
import { createAdminClient } from "./supabase-admin";
import { CLINIC_GIZA_CARD, CLINIC_NEW_CAIRO_CARD } from "./seed-data/contact";

// One-off, targeted migration: the doctor works from two clinics (Giza and
// New Cairo / Fifth Settlement), each with its own phone number. On the
// Contact page's "connect" section, the single "address" card (which only
// had the New Cairo address, in Arabic only) and the single "phone" card
// are replaced by one card per clinic - name, address and that clinic's
// phone. Every other card (working hours, email, ...) is left untouched,
// in its existing order after the two clinic cards. Safe to re-run: the
// clinic cards are rewritten in place rather than duplicated.
const REPLACED_CARD_IDS = new Set(["address", "phone", CLINIC_GIZA_CARD.id, CLINIC_NEW_CAIRO_CARD.id]);

async function main() {
  const supabase = createAdminClient();

  const { data: page } = await supabase.from("pages").select("id").eq("slug", "contact").single();
  if (!page) throw new Error('No "contact" page found.');

  const { data: section } = await supabase
    .from("page_sections")
    .select("id, content")
    .eq("page_id", page.id)
    .eq("section_key", "connect")
    .single();
  if (!section) throw new Error('No "connect" section found on the contact page.');

  const content = section.content as { cards?: { id: string }[] };
  const kept = (content.cards ?? []).filter((card) => !REPLACED_CARD_IDS.has(card.id));
  content.cards = [CLINIC_GIZA_CARD, CLINIC_NEW_CAIRO_CARD, ...kept];

  const { error } = await supabase
    .from("page_sections")
    .update({ content, updated_at: new Date().toISOString() })
    .eq("id", section.id);
  if (error) throw error;

  console.log(
    `contact.connect cards are now: ${content.cards.map((card) => card.id).join(", ")} (previous version saved to history).`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
