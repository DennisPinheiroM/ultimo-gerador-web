// Site do The Last Generator: idioma, formulários de aviso (só front-end por enquanto), mini-jogo do topo,
// rolagem com capítulos, a demo do jogo dentro da página, elenco 3D e galeria.
import { EN, DYN, CAST } from "./i18n.js";

// ------------------------------------------------------------ configuração
const CONFIG = {
  demoUrl: "demo/index.html",
  // redes sociais: preencha a URL para o link aparecer no rodapé
  social: [
    { name: "Instagram", url: "" },
    { name: "TikTok", url: "" },
    { name: "YouTube", url: "" },
    { name: "X", url: "" },
  ],
};

/**
 * Envio do e-mail para a lista de aviso.
 * TODO(coleta): ainda não há backend. Troque o corpo desta função pela chamada ao serviço escolhido
 * (endpoint próprio, Brevo, Mailchimp, Buttondown, ConvertKit, Formspree...). Deve resolver {ok:true}
 * ou lançar um erro. Hoje só simula o envio e guarda no navegador que este visitante já se inscreveu.
 */
async function submitLead({ email, lang, source }) {
  await new Promise((r) => setTimeout(r, 650));
  void email; void lang; void source;
  return { ok: true };
}

// ------------------------------------------------------------ idioma
const PT = {};
let lang = "pt";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

function snapshotPortuguese() {
  $$("[data-i18n]").forEach((el) => { PT[el.dataset.i18n] ??= el.textContent; });
  $$("[data-i18n-attr]").forEach((el) => {
    el.dataset.i18nAttr.split(";").forEach((pair) => {
      const [attr, key] = pair.split(":");
      PT[key] ??= el.getAttribute(attr);
    });
  });
}
const t = (key) => (lang === "en" ? EN[key] ?? DYN.en[key] : PT[key] ?? DYN.pt[key]) ?? key;
const d = (key) => DYN[lang][key];

function setLang(next, save = true) {
  lang = next;
  document.documentElement.lang = lang === "pt" ? "pt-BR" : "en";
  $$("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $$("[data-i18n-attr]").forEach((el) => {
    el.dataset.i18nAttr.split(";").forEach((pair) => {
      const [attr, key] = pair.split(":");
      el.setAttribute(attr, t(key));
    });
  });
  $$(".lang button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
  document.title = lang === "pt"
    ? "The Last Generator — um senhor, uma casa e muita gambiarra elétrica contra a noite"
    : "The Last Generator — an old man, a house and a whole lot of electric tinkering against the night";
  if (save) localStorage.setItem("ug_lang", lang);
  renderCastList();
  refreshLever();
  if (localStorage.getItem("ug_lead")) $$("form.lead").forEach(markDone);
}

// ------------------------------------------------------------ topo, lâmpada, entrada das seções
function chrome() {
  const bar = $("#topbar");
  const onScroll = () => bar.classList.toggle("solid", window.scrollY > 40);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  if (window.matchMedia("(pointer: fine)").matches) {
    // a variável fica só na lâmpada: no <html> ela recalcularia o estilo da página inteira a cada movimento
    const lamp = $(".lamp");
    if (lamp) window.addEventListener("pointermove", (e) => {
      if (document.body.classList.contains("demo-on")) return;
      lamp.style.setProperty("--mx", e.clientX + "px");
      lamp.style.setProperty("--my", e.clientY + "px");
    }, { passive: true });
  }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -10% 0px" });
  $$(".section-head, .machine, .controls, .cast-grid, .board li, .route, .lead-big").forEach((el) => { el.classList.add("reveal"); io.observe(el); });
  $$(".lang button").forEach((b) => b.addEventListener("click", () => setLang(b.dataset.lang)));
  const social = $("#social");
  CONFIG.social.filter((s) => s.url).forEach((s) => {
    const li = document.createElement("li");
    li.innerHTML = `<a href="${s.url}" target="_blank" rel="noopener">${s.name}</a>`;
    social.append(li);
  });
}

let toastTimer = 0;
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("on"), 3200);
}

// ------------------------------------------------------------ formulários de aviso
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function markDone(form) {
  form.classList.add("done");
  const msg = $(".msg", form);
  msg.className = "msg ok";
  msg.textContent = d("form.already");
}
function forms() {
  $$("form.lead").forEach((form) => {
    const input = $("input[type=email]", form);
    const msg = $(".msg", form);
    const btn = $("button[type=submit]", form);
    const showError = (key) => {
      input.setAttribute("aria-invalid", "true");
      msg.className = "msg error";
      msg.textContent = d(key);
    };
    const clear = () => {
      input.removeAttribute("aria-invalid");
      msg.className = "msg";
      msg.textContent = t("form.note");
    };
    input.addEventListener("blur", () => {
      if (input.value && !EMAIL.test(input.value.trim())) showError("form.invalid");
    });
    input.addEventListener("input", () => { if (input.getAttribute("aria-invalid") && EMAIL.test(input.value.trim())) clear(); });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = input.value.trim();
      if (form.elements.website.value) return;                    // armadilha para robôs
      if (!email) { showError("form.empty"); input.focus(); return; }
      if (!EMAIL.test(email)) { showError("form.invalid"); input.focus(); return; }
      btn.setAttribute("aria-busy", "true");
      btn.disabled = true;
      msg.className = "msg";
      msg.textContent = d("form.sending");
      try {
        await submitLead({ email, lang, source: form.dataset.source });
        localStorage.setItem("ug_lead", "1");
        $$("form.lead").forEach((f) => f.classList.add("done"));
        $$("form.lead .msg").forEach((m) => { m.className = "msg ok"; m.textContent = d("form.ok"); });
        toast(d("toast.ok"));
      } catch {
        msg.className = "msg error";
        msg.textContent = d("form.fail");        // o e-mail digitado continua no campo
      } finally {
        btn.removeAttribute("aria-busy");
        btn.disabled = false;
      }
    });
  });
}

// ------------------------------------------------------------ mini-jogo do topo
let diorama = null;
async function hero() {
  const canvas = $("#diorama");
  const energyEl = $("#energy");
  const plate = $(".hud-energy");
  const hint = $("#hud-hint");
  const slots = $$(".slot");
  let hintTimer = 0;
  const flash = (key) => {
    hint.textContent = d(key) || t(key);
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => { hint.textContent = t("hud.hint"); }, 2600);
  };
  const ui = {
    onEnergy(n, gained) {
      energyEl.value = n;
      energyEl.textContent = n;
      slots.forEach((s) => s.classList.toggle("poor", n < (s.dataset.build === "turret" ? 100 : 50)));
      if (gained) { plate.classList.remove("bump"); void plate.offsetWidth; plate.classList.add("bump"); }
    },
    onKills(n) { $("#kills").textContent = n; },
    onShort() {
      plate.classList.remove("short"); void plate.offsetWidth; plate.classList.add("short");
      flash("hud.short");
    },
    onHint: flash,
    onBuild(kind) {
      slots.forEach((s) => s.setAttribute("aria-pressed", String(s.dataset.build === kind)));
      if (kind) { hint.textContent = d("hud.place"); clearTimeout(hintTimer); }
      else hint.textContent = t("hud.hint");
    },
    sparkFly(x, y, done) {
      const to = plate.getBoundingClientRect();
      const dot = document.createElement("span");
      dot.className = "fly-spark";
      document.body.append(dot);
      const anim = dot.animate([
        { transform: `translate(${x}px, ${y}px) scale(1.4)` },
        { transform: `translate(${(x + to.left) / 2}px, ${Math.min(y, to.top) - 80}px) scale(1)`, offset: 0.45 },
        { transform: `translate(${to.left + 26}px, ${to.top + to.height / 2}px) scale(0.6)` },
      ], { duration: 650, easing: "cubic-bezier(.5,0,.3,1)" });
      anim.onfinish = () => { dot.remove(); done(); };
    },
  };
  try {
    diorama = await startDiorama(canvas, ui);
  } catch (err) {
    console.warn("diorama indisponível", err);
    $("#hud").hidden = true;
    return;
  }
  if (location.hash === "#debug") window.__ug = diorama;
  if (!diorama.interactive) { $("#hud").hidden = true; return; }
  slots.forEach((s) => s.addEventListener("click", () => diorama.setBuild(s.dataset.build)));
  window.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea") || window.scrollY > window.innerHeight * 0.7) return;
    if (e.key === "1") diorama.setBuild("generator");
    if (e.key === "2") diorama.setBuild("turret");
    if (e.key === "Escape") diorama.cancelBuild();
  });
}
let startDiorama;

// ------------------------------------------------------------ rolagem com capítulos
function loop() {
  const section = $("#jogo");
  const shots = $$(".shots img", section);
  const bars = $$(".progress li", section);
  const chapters = $$(".chapter", section);
  const DIAL = [0, 0, 180, 360];         // lua, lua, sol, lua de novo
  const set = (i) => {
    chapters.forEach((c, k) => c.classList.toggle("on", k === i));
    shots.forEach((s, k) => s.classList.toggle("on", k === i));
    bars.forEach((b, k) => b.classList.toggle("on", k === i));
    section.dataset.phase = String(i);
    section.style.setProperty("--dial", DIAL[i]);
  };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) set(Number(e.target.dataset.step)); });
  }, { rootMargin: "-45% 0px -45% 0px" });
  chapters.forEach((c) => io.observe(c));
  set(0);
}

// ------------------------------------------------------------ a demo
let demoOn = false;
function refreshLever() {
  const label = $(".lever-label");
  if (label) label.textContent = demoOn ? d("demo.leverOn") : d("demo.lever");
}
function demo() {
  const lever = $("#lever");
  const screen = $("#demo-screen");
  const off = $("#demo-off");
  const full = $("#demo-full");
  const stop = $("#demo-stop");
  const led = $("#led");
  const needle = $("#needle");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function start() {
    if (demoOn) return;
    demoOn = true;
    lever.setAttribute("aria-pressed", "true");
    refreshLever();
    led.classList.add("on");
    needle.classList.add("on");
    if (!reduce) {
      document.body.classList.add("flicker");
      setTimeout(() => document.body.classList.remove("flicker"), 650);
      off.classList.add("booting");
    }
    diorama?.setPaused(true);           // a GPU fica para o jogo
    document.body.classList.add("demo-on");  // tira os efeitos da página de cima do jogo (ver site.css)
    setTimeout(() => {
      const frame = document.createElement("iframe");
      frame.src = CONFIG.demoUrl;
      frame.title = lang === "pt" ? "Demo do The Last Generator" : "The Last Generator demo";
      frame.allow = "fullscreen; autoplay; gamepad";
      screen.append(frame);
      off.hidden = true;
      full.disabled = false;
      stop.disabled = false;
      frame.addEventListener("load", () => frame.focus());
    }, reduce ? 0 : 700);
  }
  function shutdown() {
    if (!demoOn) return;
    demoOn = false;
    $("iframe", screen)?.remove();      // libera a memória do jogo
    off.hidden = false;
    off.classList.remove("booting");
    lever.setAttribute("aria-pressed", "false");
    refreshLever();
    led.classList.remove("on");
    needle.classList.remove("on");
    full.disabled = true;
    stop.disabled = true;
    diorama?.setPaused(false);
    document.body.classList.remove("demo-on");
    toast(d("demo.stopped"));
  }
  lever.addEventListener("click", () => (demoOn ? null : start()));
  // arrastar a alavanca para baixo também liga
  let dragY = null;
  lever.addEventListener("pointerdown", (e) => { if (!demoOn) { dragY = e.clientY; lever.classList.add("drag"); } });
  window.addEventListener("pointermove", (e) => {
    if (dragY === null) return;
    const pull = Math.max(14, Math.min(86, 14 + (e.clientY - dragY)));
    lever.style.setProperty("--pull", pull + "px");
    if (pull >= 80) { dragY = null; lever.classList.remove("drag"); start(); }
  });
  window.addEventListener("pointerup", () => { dragY = null; lever.classList.remove("drag"); lever.style.removeProperty("--pull"); });
  full.addEventListener("click", () => {
    const el = screen;
    (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
    $("iframe", screen)?.focus();
  });
  stop.addEventListener("click", shutdown);

  // celular: a demo pede teclado e mouse; oferece tentar mesmo assim
  if (window.matchMedia("(pointer: coarse)").matches) {
    const tryBtn = document.createElement("button");
    tryBtn.type = "button";
    tryBtn.className = "btn btn-metal";
    tryBtn.style.marginTop = "14px";
    tryBtn.textContent = d("demo.try");
    tryBtn.addEventListener("click", start);
    $(".off-inner").append(tryBtn);
  }

  // mensagens do jogo (scripts/ui/demo_end.gd): fim da demo e "quero ser avisado"
  const modal = $("#demo-end");
  const goToForm = () => {
    modal.open && modal.close();
    if (document.fullscreenElement) document.exitFullscreen();
    $("#avise").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    setTimeout(() => $("#email-final").focus({ preventScroll: true }), reduce ? 0 : 900);
  };
  window.addEventListener("message", (e) => {
    const m = e.data;
    if (!m || m.source !== "ultimo-gerador") return;
    if (e.origin !== window.location.origin && window.location.origin !== "null") return;
    if (m.type === "notify-me") goToForm();
    if (m.type === "demo-end") {
      if (document.fullscreenElement) document.exitFullscreen();
      if (!localStorage.getItem("ug_lead")) setTimeout(() => modal.showModal(), 400);
    }
  });
  $("#demo-end-go").addEventListener("click", goToForm);
  $("#demo-end-close").addEventListener("click", () => modal.close());
}

// ------------------------------------------------------------ elenco 3D
let viewer = null, group = "people", currentId = "senhor";
function renderCastList() {
  const ul = $("#cast-items");
  if (!ul) return;
  ul.innerHTML = "";
  CAST[group].forEach((item) => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-current", String(item.id === currentId));
    const meta = item.cost ? `<span class="meta">⚡ ${item.cost}</span>` : "";
    b.innerHTML = `<span class="swatch" style="color:${item.color};background:${item.color}"></span><span class="nm">${item[lang].name}</span>${meta}`;
    b.addEventListener("click", () => select(item));
    li.append(b);
    ul.append(li);
  });
  const cur = Object.values(CAST).flat().find((i) => i.id === currentId);
  if (cur) caption(cur);
}
function caption(item) {
  const tx = item[lang];
  $("#cast-name").textContent = tx.name;
  $("#cast-desc").textContent = tx.desc;
  $("#cast-tag").textContent = tx.tag || (item.cost ? d("cast.cost").replace("%d", item.cost) : "");
}
function select(item) {
  currentId = item.id;
  $$("#cast-items button").forEach((b, k) => b.setAttribute("aria-current", String(CAST[group][k].id === item.id)));
  caption(item);
  viewer?.show(item);
}
function cast() {
  $$(".tabs [role=tab]").forEach((tab) => {
    tab.addEventListener("click", () => {
      group = tab.dataset.group;
      $$(".tabs [role=tab]").forEach((x) => x.setAttribute("aria-selected", String(x === tab)));
      $("#cast-items").setAttribute("aria-labelledby", tab.id);
      select(CAST[group][0]);
      renderCastList();
    });
    tab.addEventListener("keydown", (e) => {
      const tabs = $$(".tabs [role=tab]");
      const i = tabs.indexOf(tab);
      const next = e.key === "ArrowRight" ? tabs[(i + 1) % tabs.length] : e.key === "ArrowLeft" ? tabs[(i + tabs.length - 1) % tabs.length] : null;
      if (next) { next.focus(); next.click(); }
    });
  });
  renderCastList();
  // o 3D só carrega quando a seção chega perto
  const io = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    try {
      const { createViewer } = await import("./viewer.js");
      viewer = createViewer($("#viewer"), (on) => $("#viewer-loading").classList.toggle("on", on));
      viewer.show(Object.values(CAST).flat().find((i) => i.id === currentId));
    } catch (err) { console.warn("visualizador indisponível", err); }
  }, { rootMargin: "300px" });
  io.observe($("#elenco"));
}

// ------------------------------------------------------------ galeria
function gallery() {
  const items = $$(".polaroid");
  const box = $("#lightbox");
  const img = $("#lightbox-img");
  const cap = $("#lightbox-cap");
  let i = 0;
  const show = (k) => {
    i = (k + items.length) % items.length;
    const src = items[i];
    img.src = src.dataset.full;
    img.alt = $("img", src).alt;
    cap.textContent = $(".cap", src).textContent;
  };
  items.forEach((b, k) => b.addEventListener("click", () => { show(k); box.showModal(); }));
  $("#lb-prev").addEventListener("click", () => show(i - 1));
  $("#lb-next").addEventListener("click", () => show(i + 1));
  $("#lb-close").addEventListener("click", () => box.close());
  box.addEventListener("click", (e) => { if (e.target === box) box.close(); });
  box.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") show(i - 1);
    if (e.key === "ArrowRight") show(i + 1);
  });
}

// ------------------------------------------------------------ início
snapshotPortuguese();
chrome();
forms();
loop();
demo();
cast();
gallery();
const saved = localStorage.getItem("ug_lang");
setLang(saved || ((navigator.language || "pt").toLowerCase().startsWith("pt") ? "pt" : "en"), false);
import("./diorama.js").then((m) => { startDiorama = m.startDiorama; hero(); }).catch((err) => {
  console.warn("3D indisponível", err);
  $("#hud").hidden = true;
});
