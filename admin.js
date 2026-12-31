const $ = selector => document.querySelector(selector);

const bucket = () => db.storage.from("memories");

const say = message => {
    $("#status").textContent = message;
};

let photos = [];

// ERROR HANDLER
function check(result) {
    if (result.error) {
        throw result.error;
    }

    return result.data;
}

// ADMIN SESSION
async function enter() {
    try {
        const { data, error } = await db.auth.getSession();

        if (error) throw error;

        if (!data.session) {
            $("#login").classList.add("active");
            $("#dash").classList.remove("active");
            return;
        }

        $("#login").classList.remove("active");
        $("#dash").classList.add("active");

        await load();

    } catch (error) {
        console.error(error);
        say("Session error: " + error.message);
    }
}

// LOGIN
$("#loginForm").onsubmit = async event => {
    event.preventDefault();

    const email = $("#email").value.trim();
    const password = $("#pass").value;

    say("Logging in...");

    try {
        const { error } = await db.auth.signInWithPassword({
            email,
            password
        });

        if (error) throw error;

        await enter();

    } catch (error) {
        console.error(error);

        alert("Login failed: " + error.message);
    }
};

// LOGOUT
$("#logout").onclick = async () => {
    try {
        const { error } = await db.auth.signOut();

        if (error) throw error;

        location.reload();

    } catch (error) {
        alert(error.message);
    }
};

// COMPRESS AND UPLOAD PHOTO
async function upload(file) {
    if (!file.type.startsWith("image/")) {
        throw new Error("Please select an image file.");
    }

    const img = await createImageBitmap(file);

    const scale = Math.min(
        1,
        1600 / Math.max(img.width, img.height)
    );

    const canvas = document.createElement("canvas");

    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);

    const context = canvas.getContext("2d");

    context.drawImage(
        img,
        0,
        0,
        canvas.width,
        canvas.height
    );

    img.close();

    const blob = await new Promise(resolve => {
        canvas.toBlob(resolve, "image/jpeg", 0.85);
    });

    if (!blob) {
        throw new Error("Photo compression failed.");
    }

    const path = `photos/${crypto.randomUUID()}.jpg`;

    const { error } = await bucket().upload(
        path,
        blob,
        {
            contentType: "image/jpeg",
            upsert: false
        }
    );

    if (error) throw error;

    return path;
}

// MULTIPLE PHOTO UPLOAD
$("#files").onchange = async event => {
    const files = [...event.target.files];

    if (!files.length) return;

    try {
        const { data, error } = await db
            .from("photos")
            .select("position")
            .order("position", { ascending: false })
            .limit(1);

        if (error) throw error;

        let position = data.length
            ? Number(data[0].position) || 0
            : 0;

        for (let i = 0; i < files.length; i++) {
            say(`Uploading ${i + 1} of ${files.length}...`);

            const path = await upload(files[i]);

            const { error: insertError } = await db
                .from("photos")
                .insert({
                    path,
                    position: ++position
                });

            if (insertError) {
                await bucket().remove([path]);
                throw insertError;
            }
        }

        say("All photos uploaded successfully!");

        await load();

    } catch (error) {
        console.error(error);

        say("Photo upload failed: " + error.message);

    } finally {
        event.target.value = "";
    }
};

// MUSIC UPLOAD
$("#music").onchange = async event => {
    const file = event.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("audio/")) {
        say("Please select an audio file.");
        event.target.value = "";
        return;
    }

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

        say("Music successfully uploaded!");

    } catch (error) {
        console.error(error);

        say("Music upload failed: " + error.message);

    } finally {
        event.target.value = "";
    }
};

// MOVE PHOTO
async function move(index, step) {
    const current = photos[index];
    const next = photos[index + step];

    if (!next) return;

    try {
        const currentPosition = current.position;
        const nextPosition = next.position;

        const { error: firstError } = await db
            .from("photos")
            .update({ position: nextPosition })
            .eq("id", current.id);

        if (firstError) throw firstError;

        const { error: secondError } = await db
            .from("photos")
            .update({ position: currentPosition })
            .eq("id", next.id);

        if (secondError) throw secondError;

        await load();

    } catch (error) {
        say("Move failed: " + error.message);
    }
}

// LOAD PHOTOS
async function load() {
    try {
        say("Loading memories...");

        const { data, error } = await db
            .from("photos")
            .select("*")
            .order("position");

        if (error) throw error;

        photos = data || [];

        $("#list").textContent = "";

        photos.forEach((photo, index) => {
            const card = document.createElement("div");

            card.className = "card";

            const img = document.createElement("img");

            img.style.width = "100%";
            img.src = fileUrl(photo.path);
            img.alt = photo.caption || "Memory";

            const caption = document.createElement("input");
            caption.name = "caption";
            caption.placeholder = "Caption";
            caption.value = photo.caption || "";

            const hashtag = document.createElement("input");
            hashtag.name = "hashtag";
            hashtag.placeholder = "#ForeverUs";
            hashtag.value = photo.hashtag || "";

            const date = document.createElement("input");
            date.name = "taken_on";
            date.type = "date";
            date.value = photo.taken_on || "";

            const swapLabel = document.createElement("label");
            swapLabel.textContent = "Replace photo ";

            const swap = document.createElement("input");
            swap.type = "file";
            swap.name = "swap";
            swap.accept = "image/*";

            swapLabel.append(swap);

            const save = document.createElement("button");
            save.className = "btn";
            save.textContent = "Save details";

            const up = document.createElement("button");
            up.className = "btn";
            up.textContent = "Move up";

            const down = document.createElement("button");
            down.className = "btn";
            down.textContent = "Move down";

            const del = document.createElement("button");
            del.className = "btn";
            del.textContent = "Delete";

            card.append(
                img,
                caption,
                hashtag,
                date,
                swapLabel,
                save,
                up,
                down,
                del
            );

            // SAVE DETAILS
            save.onclick = async () => {
                try {
                    const { error } = await db
                        .from("photos")
                        .update({
                            caption: caption.value,
                            hashtag: hashtag.value,
                            taken_on: date.value || null
                        })
                        .eq("id", photo.id);

                    if (error) throw error;

                    say("Photo details saved!");

                    await load();

                } catch (error) {
                    say("Save failed: " + error.message);
                }
            };

            // MOVE UP
            up.onclick = () => move(index, -1);

            // MOVE DOWN
            down.onclick = () => move(index, 1);

            // DELETE PHOTO
            del.onclick = async () => {
                if (!confirm("Delete this photo?")) return;

                try {
                    const { error } = await db
                        .from("photos")
                        .delete()
                        .eq("id", photo.id);

                    if (error) throw error;

                    const { error: storageError } = await bucket()
                        .remove([photo.path]);

                    if (storageError) throw storageError;

                    say("Photo deleted!");

                    await load();

                } catch (error) {
                    say("Delete failed: " + error.message);
                }
            };

            // REPLACE PHOTO
            swap.onchange = async event => {
                const file = event.target.files[0];

                if (!file) return;

                let newPath = null;

                try {
                    say("Replacing photo...");

                    newPath = await upload(file);

                    const { error } = await db
                        .from("photos")
                        .update({ path: newPath })
                        .eq("id", photo.id);

                    if (error) throw error;

                    await bucket().remove([photo.path]);

                    say("Photo replaced!");

                    await load();

                } catch (error) {
                    if (newPath) {
                        await bucket().remove([newPath]);
                    }

                    say("Replace failed: " + error.message);

                } finally {
                    event.target.value = "";
                }
            };

            $("#list").append(card);
        });

        say(`${photos.length} memories loaded.`);

    } catch (error) {
        console.error(error);

        say("Unable to load photos: " + error.message);
    }
}

// GENERATE QR CODE
$("#makeQr").onclick = () => {
    const url = $("#url").value.trim();

    if (!url) {
        say("Please enter your website URL.");
        return;
    }

    $("#qr").textContent = "";

    new QRCode($("#qr"), {
        text: url,
        width: 220,
        height: 220
    });

    say("QR code generated!");
};

// INITIALIZE
enter();