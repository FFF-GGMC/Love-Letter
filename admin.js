const $ = selector => document.querySelector(selector);

const bucket = () => db.storage.from("memories");

let photos = [];
let busy = false;

const say = message => {
    $("#status").textContent = message;
};

// CHECK SUPABASE
function ensureReady() {
    if (!SUPABASE_KEY) {
        throw new Error("Supabase key is missing.");
    }
}

// DISABLE CONTROLS WHILE UPLOADING
function setBusy(value) {
    busy = value;

    ["#files", "#music", "#logout"].forEach(selector => {
        $(selector).disabled = value;
    });
}

// ADMIN SESSION
async function enter() {
    try {
        ensureReady();

        const { data, error } = await db.auth.getSession();

        if (error) throw error;

        const loggedIn = Boolean(data.session);

        $("#login").classList.toggle("active", !loggedIn);
        $("#dash").classList.toggle("active", loggedIn);

        if (loggedIn) {
            await load();
        }

    } catch (error) {
        console.error(error);
        say("Session error: " + error.message);
    }
}

// LOGIN
$("#loginForm").onsubmit = async event => {
    event.preventDefault();

    try {
        say("Logging in...");

        const { error } = await db.auth.signInWithPassword({
            email: $("#email").value.trim(),
            password: $("#pass").value
        });

        if (error) throw error;

        $("#pass").value = "";

        await enter();

    } catch (error) {
        console.error(error);
        say("Login failed: " + error.message);
    }
};

// LOGOUT
$("#logout").onclick = async () => {
    const { error } = await db.auth.signOut();

    if (error) {
        say("Logout failed: " + error.message);
    } else {
        location.reload();
    }
};

// COMPRESS PHOTO
async function compressPhoto(file) {

    if (!file.type.startsWith("image/")) {
        throw new Error(
            `${file.name}: hindi image file.`
        );
    }

    if (file.size > 40 * 1024 * 1024) {
        throw new Error(
            `${file.name}: maximum file size is 40 MB.`
        );
    }

    let bitmap;

    try {
        bitmap = await createImageBitmap(file, {
            imageOrientation: "from-image"
        });

    } catch {
        throw new Error(
            `${file.name}: hindi mabasa ang image. Try JPG or PNG.`
        );
    }

    try {
        const scale = Math.min(
            1,
            1800 / Math.max(bitmap.width, bitmap.height)
        );

        const canvas = document.createElement("canvas");

        canvas.width = Math.max(
            1,
            Math.round(bitmap.width * scale)
        );

        canvas.height = Math.max(
            1,
            Math.round(bitmap.height * scale)
        );

        const ctx = canvas.getContext("2d");

        if (!ctx) {
            throw new Error(
                "Hindi ma-process ang photo sa browser."
            );
        }

        ctx.drawImage(
            bitmap,
            0,
            0,
            canvas.width,
            canvas.height
        );

        const blob = await new Promise(resolve => {
            canvas.toBlob(
                resolve,
                "image/jpeg",
                0.86
            );
        });

        if (!blob) {
            throw new Error("Photo compression failed.");
        }

        return blob;

    } finally {
        bitmap.close();
    }
}

// UPLOAD PHOTO TO SUPABASE
async function upload(file) {

    const blob = await compressPhoto(file);

    const path =
        `photos/${crypto.randomUUID()}.jpg`;

    const { error } = await bucket().upload(
        path,
        blob,
        {
            contentType: "image/jpeg",
            upsert: false,
            cacheControl: "3600"
        }
    );

    if (error) throw error;

    return path;
}

// MULTIPLE PHOTO UPLOAD
$("#files").onchange = async event => {

    const files = Array.from(
        event.target.files || []
    );

    if (!files.length || busy) return;

    setBusy(true);

    try {

        const { data, error } = await db
            .from("photos")
            .select("position")
            .order("position", {
                ascending: false
            })
            .limit(1);

        if (error) throw error;

        let position = data?.length
            ? Number(data[0].position)
            : -1;

        for (let i = 0; i < files.length; i++) {

            say(
                `Ina-upload ang photo ${i + 1}/${files.length}: ${files[i].name}`
            );

            const path = await upload(files[i]);

            const { error: insertError } = await db
                .from("photos")
                .insert({
                    path,
                    position: ++position,
                    caption: "",
                    hashtag: "",
                    taken_on: null
                });

            if (insertError) throw insertError;
        }

        say(
            `Tapos! ${files.length} photo(s) uploaded.`
        );

        await load();

    } catch (error) {

        console.error(error);

        say(
            "May upload na hindi natapos: " +
            error.message +
            " Check Supabase Storage/Table permissions. Successfully saved photos remain in the gallery."
        );

    } finally {

        setBusy(false);
        event.target.value = "";
    }
};

// MUSIC UPLOAD
$("#music").onchange = async event => {

    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("audio/")) {

        say("Pumili ng valid audio file.");

        event.target.value = "";

        return;
    }

    setBusy(true);

    try {

        say("Uploading music...");

        const { error } = await bucket().upload(
            "music/song",
            file,
            {
                upsert: true,
                contentType: file.type,
                cacheControl: "60"
            }
        );

        if (error) throw error;

        say(
            "Music uploaded. Refresh the website to load the new file."
        );

    } catch (error) {

        console.error(error);

        say(
            "Music upload failed: " + error.message
        );

    } finally {

        setBusy(false);
        event.target.value = "";
    }
};

// MOVE PHOTO
async function move(index, step) {

    const current = photos[index];
    const next = photos[index + step];

    if (!next) return;

    try {

        const a = current.position;
        const b = next.position;

        const { error: e1 } = await db
            .from("photos")
            .update({ position: b })
            .eq("id", current.id);

        if (e1) throw e1;

        const { error: e2 } = await db
            .from("photos")
            .update({ position: a })
            .eq("id", next.id);

        if (e2) throw e2;

        await load();

    } catch (error) {

        say("Move failed: " + error.message);

        await load();
    }
}

// LOAD PHOTOS
async function load() {

    try {

        say("Loading memories...");

        const { data, error } = await db
            .from("photos")
            .select("*")
            .order("position", {
                ascending: true
            });

        if (error) throw error;

        photos = data || [];

        $("#list").replaceChildren();

        photos.forEach((photo, index) => {

            const card = document.createElement("div");

            card.className = "card";

            const img = new Image();

            img.style.width = "100%";
            img.src = fileUrl(photo.path);
            img.alt = photo.caption || "Memory";

            const caption = document.createElement("input");

            caption.placeholder = "Caption";
            caption.value = photo.caption || "";

            const hashtag = document.createElement("input");

            hashtag.placeholder = "#ForeverUs";
            hashtag.value = photo.hashtag || "";

            const date = document.createElement("input");

            date.type = "date";
            date.value = photo.taken_on || "";

            const replaceLabel = document.createElement("label");

            replaceLabel.textContent = "Replace photo ";

            const replace = document.createElement("input");

            replace.type = "file";
            replace.accept = "image/*";

            replaceLabel.append(replace);

            const makeButton = (label, handler) => {

                const button = document.createElement("button");

                button.className = "btn";
                button.type = "button";
                button.textContent = label;
                button.onclick = handler;

                return button;
            };

            // SAVE PHOTO DETAILS
            const save = makeButton(
                "Save details",
                async () => {

                    try {

                        const { error } = await db
                            .from("photos")
                            .update({
                                caption: caption.value.trim(),
                                hashtag: hashtag.value.trim(),
                                taken_on: date.value || null
                            })
                            .eq("id", photo.id);

                        if (error) throw error;

                        say("Photo details saved.");

                        await load();

                    } catch (error) {

                        say(
                            "Save failed: " + error.message
                        );
                    }
                }
            );

            // MOVE UP
            const up = makeButton(
                "Move up",
                () => move(index, -1)
            );

            // MOVE DOWN
            const down = makeButton(
                "Move down",
                () => move(index, 1)
            );

            // DELETE PHOTO
            const del = makeButton(
                "Delete",
                async () => {

                    if (!confirm(
                        "Delete this photo permanently?"
                    )) return;

                    try {

                        const { error } = await db
                            .from("photos")
                            .delete()
                            .eq("id", photo.id);

                        if (error) throw error;

                        const { error: storageError } =
                            await bucket().remove([
                                photo.path
                            ]);

                        if (storageError) {

                            say(
                                "Photo record deleted, but storage cleanup failed: " +
                                storageError.message
                            );

                        } else {

                            say("Photo deleted.");
                        }

                        await load();

                    } catch (error) {

                        say(
                            "Delete failed: " + error.message
                        );
                    }
                }
            );

            // REPLACE PHOTO
            replace.onchange = async event => {

                const file = event.target.files?.[0];

                if (!file) return;

                let newPath;

                try {

                    say("Replacing photo...");

                    newPath = await upload(file);

                    const { error } = await db
                        .from("photos")
                        .update({
                            path: newPath
                        })
                        .eq("id", photo.id);

                    if (error) throw error;

                    const { error: cleanupError } =
                        await bucket().remove([
                            photo.path
                        ]);

                    say(
                        cleanupError
                            ? "Photo replaced. Old file cleanup needs attention: " + cleanupError.message
                            : "Photo replaced successfully."
                    );

                    await load();

                } catch (error) {

                    if (newPath) {

                        const { error: cleanupError } =
                            await bucket().remove([
                                newPath
                            ]);

                        if (cleanupError) {
                            console.warn(
                                "Could not clean up failed replacement:",
                                cleanupError
                            );
                        }
                    }

                    say(
                        "Replace failed: " + error.message
                    );

                } finally {

                    event.target.value = "";
                }
            };

            card.append(
                img,
                caption,
                hashtag,
                date,
                replaceLabel,
                save,
                up,
                down,
                del
            );

            $("#list").append(card);
        });

        say(
            `${photos.length} memories loaded.`
        );

    } catch (error) {

        console.error(error);

        say(
            "Unable to load photos: " + error.message
        );
    }
}

// GENERATE QR CODE
$("#makeQr").onclick = () => {

    const url = $("#url").value.trim();

    if (!url || !/^https:\/\/.+/i.test(url)) {

        say(
            "Ilagay ang complete HTTPS website URL."
        );

        return;
    }

    $("#qr").replaceChildren();

    new QRCode($("#qr"), {
        text: url,
        width: 220,
        height: 220
    });

    say("QR code generated.");
};

// INITIALIZE
enter();