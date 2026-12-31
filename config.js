const SUPABASE_URL = "https://mmxbwmufjmyngrnpgvfy.supabase.co";

const SUPABASE_KEY = "sb_publishable_OwAmvf8w8hrBADAUUcJ7UA_i6_NNCpT";

const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const fileUrl = path =>
    db.storage.from("memories").getPublicUrl(path).data.publicUrl;
