// HUWAG ilagay dito ang secret o service_role key
const SUPABASE_URL = "https://YOUR-PROJECT.supabase.co";
const SUPABASE_KEY = "sb_publishable_PALITAN_MO";
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const fileUrl = path => db.storage.from("memories").getPublicUrl(path).data.publicUrl;