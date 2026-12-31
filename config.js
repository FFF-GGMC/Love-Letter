const SUPABASE_URL =
    "https://mmxbwmufjmyngrnpgvfy.supabase.co";

const SUPABASE_KEY =
    "ILAGAY_DITO_ANG_EXISTING_PUBLISHABLE_KEY";

const db = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const fileUrl = (path) => {
    const { data } = db.storage
        .from("memories")
        .getPublicUrl(path);

    return data.publicUrl;
};