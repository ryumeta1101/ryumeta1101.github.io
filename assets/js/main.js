// BibTeX が枠の幅に収まらないときだけ、下に横移動のスライダーを出す。
// スマホでは横スクロールのバーが見えず、続きがあることに気づきにくいため
function addSlider(box) {
  var pre = box.querySelector("pre");
  var slider = document.createElement("input");
  slider.type = "range";
  slider.min = "0"; slider.max = "1000"; slider.step = "1"; slider.value = "0";
  slider.className = "bib-slider";
  slider.hidden = true;
  slider.setAttribute("aria-label", document.documentElement.lang === "ja" ? "BibTeX を横にスクロール" : "Scroll BibTeX horizontally");
  box.appendChild(slider);

  var hidden = function () { return pre.scrollWidth - pre.clientWidth; };
  // 枠の幅や BibTeX のスクロール位置に、スライダーを合わせる
  var update = function () {
    var max = hidden();
    slider.hidden = max <= 1;
    if (max > 1) slider.value = String(Math.round(pre.scrollLeft / max * 1000));
  };
  slider.addEventListener("input", function () {
    pre.scrollLeft = Number(slider.value) / 1000 * hidden();
  });
  pre.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  return update;
}

// 業績の BibTeX: 表示の切り替えとコピー
document.querySelectorAll(".bib-toggle").forEach(function (btn) {
  var box = document.getElementById(btn.getAttribute("aria-controls"));
  var updateSlider = addSlider(box);
  btn.addEventListener("click", function () {
    var open = btn.getAttribute("aria-expanded") === "true";
    btn.setAttribute("aria-expanded", String(!open));
    box.hidden = open;
    if (!open) updateSlider(); // 開いた時点で、はみ出しているかを測る
  });
});

// 古い方法でのコピー。file:// で開いたときや、アプリ内ブラウザ（LINE・X など）で
// Clipboard API が拒否されたときに使う。成功したら true を返す
function legacyCopy(text) {
  var ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  // 画面外に固定して置く。iPhone は 16px 未満の入力欄で画面を拡大するので 16px にする
  ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px;";
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length); // iPhone では select() だけでは選択されない
  var ok = false;
  try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
  ta.remove();
  return ok;
}

document.querySelectorAll(".copy-btn").forEach(function (btn) {
  var label = btn.textContent;
  var timer;
  var show = function (text) {
    btn.textContent = text;
    clearTimeout(timer);
    timer = setTimeout(function () { btn.textContent = label; }, 1500);
  };
  btn.addEventListener("click", function () {
    var text = btn.parentElement.querySelector("code").textContent;
    var done = function () { show(btn.dataset.copied || "Copied"); };
    var fallback = function () {
      if (legacyCopy(text)) { done(); return; }
      // どうしてもコピーできないときは、BibTeX を選択状態にして手動でコピーしてもらう
      var range = document.createRange();
      range.selectNodeContents(btn.parentElement.querySelector("code"));
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
      show(btn.dataset.failed || "Select & copy");
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
  });
});

// 上部メニュー: いま表示している節のリンクを強調する
(function () {
  var links = Array.prototype.slice.call(document.querySelectorAll('.nav ul a[href^="#"]'));
  if (!links.length || !("IntersectionObserver" in window)) return;
  var byId = {};
  links.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
  var sections = Object.keys(byId).map(function (id) { return document.getElementById(id); }).filter(Boolean);
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      links.forEach(function (a) { a.classList.remove("active"); });
      // プロフィール欄（先頭）まで戻ったら、どのリンクも強調しない
      if (byId[e.target.id]) byId[e.target.id].classList.add("active");
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  sections.forEach(function (s) { observer.observe(s); });
  var hero = document.querySelector(".hero");
  if (hero) observer.observe(hero);
})();

// テーマの切り替え: ライト → ダーク → スペシャル → ライト …
// 選ぶまでは端末の設定（ライト / ダーク）に合わせ、選んだ後はその選択をブラウザに保存する
(function () {
  var btn = document.querySelector(".theme-btn");
  if (!btn) return;
  var modes = ["light", "dark", "special"];
  var names = document.documentElement.lang === "ja"
    ? { light: "ライト", dark: "ダーク", special: "スペシャル" }
    : { light: "Light", dark: "Dark", special: "Special" };
  var root = document.documentElement;
  var system = window.matchMedia("(prefers-color-scheme: dark)");

  var load = function () {
    try { return localStorage.getItem("theme"); } catch (e) { return null; }
  };
  var current = function () {
    return root.getAttribute("data-theme") || (system.matches ? "dark" : "light");
  };
  var next = function () { return modes[(modes.indexOf(current()) + 1) % modes.length]; };
  var render = function () {
    btn.setAttribute("data-mode", current());
    var label = root.lang === "ja"
      ? "テーマ: " + names[current()] + "（押すと" + names[next()] + "に変更）"
      : "Theme: " + names[current()] + " (switch to " + names[next()] + ")";
    btn.setAttribute("aria-label", label);
    btn.title = label;
  };
  // 保存されている選択に合わせる（別のタブや、日本語版 / 英語版で変えたとき用）
  var sync = function () {
    var saved = load();
    if (modes.indexOf(saved) >= 0) root.setAttribute("data-theme", saved);
    render();
  };

  btn.addEventListener("click", function () {
    var mode = next();
    root.setAttribute("data-theme", mode);
    try { localStorage.setItem("theme", mode); } catch (e) {}
    render();
  });
  if (system.addEventListener) system.addEventListener("change", render);
  window.addEventListener("storage", sync);
  window.addEventListener("pageshow", function (e) { if (e.persisted) sync(); }); // 「戻る」で復元されたとき
  render();
  btn.hidden = false;
})();

// スペシャルテーマの星空: 星と流れ星の位置をランダムに決める（見た目と動きは style.css）
(function () {
  var colors = ["#fff", "#fff", "#cdd8ff", "#bccbff", "#e4d8ff", "#dcc9ff"];
  var rand = function (min, max) { return min + Math.random() * (max - min); };

  // 1層分の星を置き直す。数は画面の広さに合わせる
  var scatter = function (layer) {
    var count = Math.min(60, Math.max(8, Math.round(window.innerWidth * window.innerHeight / 40000)));
    var stars = [];
    for (var i = 0; i < count; i++) {
      var size = rand(2, 4).toFixed(1) + "px";
      stars.push("radial-gradient(closest-side, " + colors[Math.floor(rand(0, colors.length))] + " 30%, transparent) "
        + rand(0, 100).toFixed(2) + "% " + rand(0, 100).toFixed(2) + "% / " + size + " " + size + " no-repeat");
    }
    layer.style.background = stars.join(", ");
  };
  for (var n = 1; n <= 3; n++) {
    var layer = document.createElement("div");
    layer.className = "stars stars-" + n;
    layer.setAttribute("aria-hidden", "true");
    scatter(layer);
    // 明滅が一巡して見えなくなった瞬間に、位置を変える
    layer.addEventListener("animationiteration", function (e) { scatter(e.currentTarget); });
    document.body.appendChild(layer);
  }

  var root = document.documentElement;
  var moveMeteor = function () {
    root.style.setProperty("--meteor-x", rand(35, 105).toFixed(1) + "%");
    root.style.setProperty("--meteor-y", rand(3, 50).toFixed(1) + "%");
  };
  moveMeteor();
  root.addEventListener("animationiteration", function (e) {
    if (e.animationName === "shooting-star") moveMeteor();
  });
})();
