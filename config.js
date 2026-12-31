// SUPABASE PROJECT SETTINGS

const SUPABASE_URL =
    "https://mmxbwmufjmyngrnpgvfy.supabase.co";

const SUPABASE_KEY =
    "sb_publishable_OwAmvf8w8hrBADAUUcJ7UA_i6_NNCpT";

// CHECK SUPABASE LIBRARY

if (!window.supabase) {
    throw new Error(
        "Supabase library did not load. Check your internet connection."
    );
}

// CREATE CONNECTION

const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

// GET PUBLIC FILE URL

const fileUrl = (path) => {
    const { data } = db.storage
        .from("memories")
        .getPublicUrl(path);

    return data.publicUrl;
};