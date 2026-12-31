const $ = s => document.querySelector(s);
const bucket = () => db.storage.from("memories");
const say = t => $("#status").textContent = t;
const check = ({ error }) => { if (error) { say("Error: " + error.message); throw error; } };
let photos = [];

async function enter() {
  const { data } = await db.auth.getSession();
  if (!data.session) return;
  $("#login").classList.remove("active");
  $("#dash").classList.add("active");
  load();
}

$("#loginForm").onsubmit = async e => {
  e.preventDefault();
  const { error } = await db.auth.signInWithPassword({ email: $("#email").value, password: $("#pass").value });
  error ? alert(error.message) : enter();
};
$("#logout").onclick = async () => { await db.auth.signOut(); location.reload(); };

// pinapaliit muna ang photo para mabilis mag-load
async function upload(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = Object.assign(document.createElement("canvas"), { width: img.width * k, height: img.height * k });
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise(r => canvas.toBlob(r, "image/jpeg", .85));
  const path = `photos/${crypto.randomUUID()}.jpg`;
  check(await bucket().upload(path, blob, { contentType: "image/jpeg" }));
  return path;
}

$("#files").onchange = async e => {
  let pos = Math.max(0, ...photos.map(p => p.position));
  const files = [...e.target.files];
  for (const [i, file] of files.entries()) {
    say(`Uploading ${i + 1} of ${files.length}...`);
    check(await db.from("photos").insert({ path: await upload(file), position: ++pos }));
  }
  e.target.value = "";
  say("Upload complete.");
  load();
};

$("#music").onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  say("Uploading music...");
  check(await bucket().upload("music/song", file, { upsert: true, contentType: file.type, cacheControl: "60" }));
  say("Music saved.");
};

async function move(i, step) {
  const a = photos[i], b = photos[i + step];
  if (!b) return;
  check(await db.from("photos").update({ position: b.position }).eq("id", a.id));
  check(await db.from("photos").update({ position: a.position }).eq("id", b.id));
  load();
}

async function load() {
  const res = await db.from("photos").select("*").order("position");
  check(res);
  photos = res.data;
  $("#list").textContent = "";
  photos.forEach((p, i) => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `<img style="width:100%">
      <input name="caption" placeholder="Caption">
      <input name="hashtag" placeholder="#ForeverUs">
      <input name="taken_on" type="date">
      <label>Replace photo<input name="swap" type="file" accept="image/*"></label>
      <button class="btn">Save details</button><button class="btn">Move up</button>
      <button class="btn">Move down</button><button class="btn">Delete</button>`;
    card.querySelector("img").src = fileUrl(p.path);
    const field = n => card.querySelector(`[name=${n}]`);
    ["caption", "hashtag", "taken_on"].forEach(n => field(n).value = p[n] || "");
    const [save, up, down, del] = card.querySelectorAll("button");
    save.onclick = async () => {
      check(await db.from("photos").update({
        caption: field("caption").value,
        hashtag: field("hashtag").value,
        taken_on: field("taken_on").value || null
      }).eq("id", p.id));
      say("Saved.");
      load();
    };
    up.onclick = () => move(i, -1);
    down.onclick = () => move(i, 1);
    del.onclick = async () => {
      if (!confirm("Delete this photo?")) return;
      check(await db.from("photos").delete().eq("id", p.id));
      check(await bucket().remove([p.path]));
      load();
    };
    field("swap").onchange = async e => {
      if (!e.target.files[0]) return;
      say("Replacing...");
      check(await db.from("photos").update({ path: await upload(e.target.files[0]) }).eq("id", p.id));
      check(await bucket().remove([p.path]));
      say("Replaced.");
      load();
    };
    $("#list").append(card);
  });
}

$("#makeQr").onclick = () => {
  if (!$("#url").value) return;
  $("#qr").textContent = "";
  new QRCode($("#qr"), { text: $("#url").value, width: 220, height: 220 });
};
enter();