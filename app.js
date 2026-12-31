const $ = selector => document.querySelector(selector);

const song = $("#song");

// SUPABASE MUSIC
song.src = fileUrl("music/song");

song.onerror = () => {
    console.error("Music file not found in Supabase Storage.");
    $("#play").textContent = "Music unavailable";
};

function show(id) {
    document.querySelectorAll(".page").forEach(page => {
        page.classList.toggle("active", page.id === id);
    });

    window.scrollTo(0, 0);

    if (id === "end") fireworks();
}

// FIREWORKS
function fireworks() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
    }

    const colors = [
        "#e8c27a",
        "#f7d9de",
        "#d9728f",
        "#fff8f1"
    ];

    for (let burst = 0; burst < 6; burst++) {
        setTimeout(() => {
            if (!$("#end").classList.contains("active")) return;

            const x = 15 + Math.random() * 70;
            const y = 12 + Math.random() * 45;

            for (let i = 0; i < 28; i++) {
                const spark = document.createElement("span");

                spark.className = "spark";

                spark.style.cssText =
                    `left:${x}vw;top:${y}vh;color:${colors[burst % colors.length]}`;

                document.body.append(spark);

                const angle = i / 28 * Math.PI * 2;
                const radius = 60 + Math.random() * 80;

                spark.animate([
                    {
                        transform: "translate(0,0)",
                        opacity: 1
                    },
                    {
                        transform:
                            `translate(${Math.cos(angle) * radius}px,${Math.sin(angle) * radius + 50}px)`,
                        opacity: 0
                    }
                ], {
                    duration: 1400,
                    easing: "cubic-bezier(.1,.7,.4,1)"
                }).onfinish = () => spark.remove();
            }
        }, burst * 550);
    }
}

// ENVELOPE
$("#env").onclick = event => {
    event.currentTarget.classList.add("open");

    setTimeout(() => show("lock"), 1200);
};

// PASSWORD
$("#form").onsubmit = async event => {
    event.preventDefault();

    const form = event.currentTarget;

    if ($("#code").value !== "144013") {
        $("#err").textContent =
            "Oops! That's not our special code. Try again, princess.";

        form.classList.remove("shake");

        void form.offsetWidth;

        form.classList.add("shake");

        return;
    }

    $("#err").textContent = "";

    form.classList.add("unlocked");

    $("#player").hidden = false;

    song.play().catch(() => {
        console.log("Press Play to start the music.");
    });

    await loadGallery();

    setTimeout(() => show("memories"), 1000);
};

// MUSIC PLAYER
$("#play").onclick = () => {
    if (song.paused) {
        song.play().catch(() => {
            alert("Walang music file. Upload muna sa Admin Dashboard.");
        });
    } else {
        song.pause();
    }
};

song.onplay = () => {
    $("#play").textContent = "Pause";
};

song.onpause = () => {
    $("#play").textContent = "Play";
};

$("#mute").onclick = event => {
    song.muted = !song.muted;

    event.target.textContent =
        song.muted ? "Unmute" : "Mute";
};

// PAGE NAVIGATION
document.querySelectorAll("[data-go]").forEach(button => {
    button.onclick = () => show(button.dataset.go);
});

// PHOTO GALLERY
async function loadGallery() {
    const gallery = $("#gallery");

    gallery.textContent = "Loading our memories...";

    try {
        const { data, error } = await db
            .from("photos")
            .select("*")
            .order("position");

        if (error) throw error;

        gallery.textContent = "";

        if (!data || data.length === 0) {
            gallery.textContent = "Our memories are coming soon ♡";
            return;
        }

        data.forEach(photo => {
            const figure = document.createElement("figure");

            const img = Object.assign(new Image(), {
                loading: "lazy",
                src: fileUrl(photo.path),
                alt: photo.caption || "Our memory"
            });

            const caption = document.createElement("figcaption");

            caption.textContent = [
                photo.caption,
                photo.hashtag,
                photo.taken_on
            ].filter(Boolean).join(" · ");

            figure.append(img, caption);

            figure.tabIndex = 0;

            const openPhoto = () => {
                $("#box img").src = img.src;
                $("#box p").textContent = caption.textContent;
                $("#box").showModal();
            };

            figure.onclick = openPhoto;

            figure.onkeydown = event => {
                if (event.key === "Enter") {
                    openPhoto();
                }
            };

            gallery.append(figure);
        });

    } catch (error) {
        console.error("Gallery error:", error);

        gallery.textContent =
            "Hindi ma-load ang photos. Please try again.";
    }
}

// CLOSE PHOTO
$("#box button").onclick = () => {
    $("#box").close();
};

// FALLING PETALS
for (let i = 0; i < 16; i++) {
    const petal = document.createElement("i");

    petal.style.cssText =
        `left:${Math.random() * 100}vw;animation-duration:${9 + Math.random() * 10}s;animation-delay:-${Math.random() * 15}s`;

    $("#petals").append(petal);
}