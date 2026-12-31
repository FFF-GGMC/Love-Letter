const $ = s => document.querySelector(s);
const song = $("#song");
song.src = fileUrl("music/song"); // in-upload sa admin
song.onerror = () => { if (!song.src.endsWith("palagi.mp3")) song.src = "palagi.mp3"; };

function show(id) {
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("active", p.id === id));
  scrollTo(0, 0);
  if (id === "end") fireworks();
}

// fireworks para sa Bagong Taon
function fireworks() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colors = ["#e8c27a", "#f7d9de", "#d9728f", "#fff8f1"];
  for (let burst = 0; burst < 6; burst++) setTimeout(() => {
    if (!$("#end").classList.contains("active")) return;
    const x = 15 + Math.random() * 70, y = 12 + Math.random() * 45;
    for (let i = 0; i < 28; i++) {
      const s = document.createElement("span");
      s.className = "spark";
      s.style.cssText = `left:${x}vw;top:${y}vh;color:${colors[burst % colors.length]}`;
      document.body.append(s);
      const angle = i / 28 * Math.PI * 2, r = 60 + Math.random() * 80;
      s.animate([
        { transform: "translate(0,0)", opacity: 1 },
        { transform: `translate(${Math.cos(angle) * r}px,${Math.sin(angle) * r + 50}px)`, opacity: 0 }
      ], { duration: 1400, easing: "cubic-bezier(.1,.7,.4,1)" }).onfinish = () => s.remove();
    }
  }, burst * 550);
}

$("#env").onclick = e => {
  e.currentTarget.classList.add("open");
  setTimeout(() => show("lock"), 1200);
};

$("#form").onsubmit = e => {
  e.preventDefault();
  const form = e.currentTarget;
  if ($("#code").value !== "144013") {
    $("#err").textContent = "Oops! That's not our special code. Try again, princess.";
    form.classList.remove("shake"); void form.offsetWidth; form.classList.add("shake");
    return;
  }
  $("#err").textContent = "";
  form.classList.add("unlocked");
  $("#player").hidden = false;
  song.play().catch(() => {}); // kung i-block ng browser, pindutin ang Play
  loadGallery();
  setTimeout(() => show("memories"), 1000);
};

$("#play").onclick = () => song.paused ? song.play().catch(() => alert("Wala pang music file.")) : song.pause();
song.onplay = () => $("#play").textContent = "Pause";
song.onpause = () => $("#play").textContent = "Play";
$("#mute").onclick = e => e.target.textContent = (song.muted = !song.muted) ? "Unmute" : "Mute";

document.querySelectorAll("[data-go]").forEach(b => b.onclick = () => show(b.dataset.go));

async function loadGallery() {
  const box = $("#gallery");
  box.textContent = "Loading our memories...";
  const { data, error } = await db.from("photos").select("*").order("position");
  if (error) return box.textContent = "Hindi ma-load ang photos. I-refresh ang page.";
  box.textContent = data.length ? "" : "Our memories are coming soon ♡";
  data.forEach(p => {
    const fig = document.createElement("figure");
    const img = Object.assign(new Image(), { loading: "lazy", src: fileUrl(p.path), alt: p.caption || "Our memory" });
    const cap = document.createElement("figcaption");
    cap.textContent = [p.caption, p.hashtag, p.taken_on].filter(Boolean).join(" · ");
    fig.append(img, cap);
    fig.tabIndex = 0;
    fig.onclick = fig.onkeydown = e => {
      if (e.key && e.key !== "Enter") return;
      $("#box img").src = img.src;
      $("#box p").textContent = cap.textContent;
      $("#box").showModal();
    };
    box.append(fig);
  });
}
$("#box button").onclick = () => $("#box").close();

for (let i = 0; i < 16; i++) {
  const petal = document.createElement("i");
  petal.style.cssText = `left:${Math.random() * 100}vw;animation-duration:${9 + Math.random() * 10}s;animation-delay:-${Math.random() * 15}s`;
  $("#petals").append(petal);
}