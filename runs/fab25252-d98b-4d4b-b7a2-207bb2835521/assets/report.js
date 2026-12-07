/* Weeyuga media benchmark reports: table + viewer. No dependencies; works from file://.
   Data comes from window.REPORT (data/<slug>.js). */
(function () {
  "use strict";
  var R = window.REPORT;
  var app = document.getElementById("app");
  if (!R || !app) return;

  // ---------- small helpers
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "html") el.innerHTML = v;
      else if (k === "text") el.textContent = v;
      else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return el;
  }
  function money(c) {
    if (!c) return "—";
    if (c.usd != null) return c.usd === 0 ? "$0" : "$" + (c.usd < 0.1 ? c.usd.toFixed(4).replace(/0+$/, "") : c.usd.toFixed(2));
    return c.text || "—";
  }
  function secs(s) {
    if (s == null) return "—";
    if (s >= 90) return (s / 60).toFixed(1) + " min";
    return (s < 10 ? s.toFixed(1) : Math.round(s)) + " s";
  }
  function genText(g) {
    if (!g) return "—";
    if (g.exec != null) return secs(g.exec);
    if (g.wall != null) return secs(g.wall);
    if (g.wall_range) return g.wall_range + " s";
    return "—";
  }
  function genSub(g) {
    if (!g) return "";
    var p = [];
    if (g.exec != null && g.wall != null) p.push("wall " + secs(g.wall));
    if (g.parts && g.parts.length > 1) p.push(g.parts.length + " jobs");
    if (g.exec == null && (g.wall != null || g.wall_range)) p.push("wall clock");
    return p.join(" · ");
  }
  function outText(o) {
    if (!o) return "—";
    var p = [];
    if (o.dur) p.push(o.dur.toFixed(o.dur < 10 ? 2 : 1) + " s");
    if (o.res) p.push(o.res);
    return p.join(" · ") || "—";
  }
  function outSub(o) {
    if (!o || (!o.dur && !o.res)) return "";
    if (o.res && o.dur) return o.audio ? "with sound" : "silent";
    return "";
  }
  function whoText(w) { return { owner: "owner", machine: "first look", whisper: "whisper check" }[w] || w || ""; }
  function esc(s) { var d = document.createElement("div"); d.textContent = s == null ? "" : String(s); return d.innerHTML; }

  function mediaEl(m, opts) {
    opts = opts || {};
    if (!m) return h("p", { class: "small", text: "No media for this row." });
    if (m.type === "video") {
      var v = h("video", { src: m.src, poster: m.poster, controls: true, playsinline: true, preload: opts.preload || "metadata" });
      if (opts.autoplay) v.autoplay = true;
      if (opts.muted) v.muted = true;
      return v;
    }
    if (m.type === "audio") { var a = h("audio", { src: m.src, controls: true, preload: "metadata" }); if (opts.autoplay) a.autoplay = true; return a; }
    if (m.type === "image") return h("img", { src: m.src, alt: m.label || "", loading: "lazy" });
    return h("span");
  }

  // ---------- page shell
  var wrap = h("div", { class: "wrap" });
  app.innerHTML = "";
  app.appendChild(wrap);

  if (R.index) { renderIndex(); return; }

  var allRows = [];
  R.sections.forEach(function (s, si) { s.rows.forEach(function (r) { r._sec = si; allRows.push(r); }); });

  wrap.appendChild(h("div", { class: "crumb" }, [h("a", { href: "index.html", text: "← All reports" }), " · " + (R.date || "")]));
  wrap.appendChild(h("h1", { text: R.title }));
  if (R.subtitle) wrap.appendChild(h("p", { class: "sub", text: R.subtitle }));
  if (R.summary) wrap.appendChild(chips(R.summary));
  if (R.intro) wrap.appendChild(h("p", { class: "intro", html: R.intro }));

  R.sections.forEach(function (s) { wrap.appendChild(section(s)); });

  if (R.article) wrap.appendChild(h("article", { html: R.article }));
  wrap.appendChild(footer());

  // deep link: #V3 or #V3/ref
  setTimeout(function () { openFromHash(); window.addEventListener("hashchange", openFromHash); }, 0);

  function chips(list) {
    return h("div", { class: "chips" }, list.map(function (c) { return h("div", { class: "chip" }, [h("span", { text: c[0] }), h("b", { text: c[1] })]); }));
  }

  function footer() {
    return h("div", { class: "foot", html:
      "Data: <code>data/" + esc(R.slug) + ".js</code> and <code>dataset.json</code> in this folder. " +
      "Costs are what the provider billed for each job; generation time is the provider's execution time (queue excluded) unless marked wall clock. " +
      "Previews are re-encoded for the web (at most 960 px tall); the Output column gives the size the model actually delivered. " +
      "Measurements and prose follow the archive's CC-BY-4.0 data licence. Generated media are excluded from that licence and keep the terms of the models that made them." });
  }

  // ---------- sections and tables
  function section(s) {
    var box = h("section");
    var sel = {};
    var cmpBtn = h("button", { class: "btn primary", disabled: true, onclick: function () { compare(s.rows.filter(function (r) { return sel[r.id]; })); } }, ["Compare selected"]);
    var hasMedia = s.rows.some(function (r) { return r.result; });
    var title = h("h2", { class: "sec" }, [s.title, hasMedia ? h("span", { class: "tools" }, [
      h("button", { class: "btn", onclick: function () { compare(s.rows.filter(function (r) { return r.result; })); } }, ["Compare all"]), cmpBtn]) : null]);
    box.appendChild(title);
    if (s.note) box.appendChild(h("p", { class: "secnote", text: s.note }));

    var sortKey = null, sortDir = 1;
    var keys = {
      cost: function (r) { return r.cost && r.cost.usd != null ? r.cost.usd : Infinity; },
      gen: function (r) { var g = r.gen_s || {}; return g.exec != null ? g.exec : g.wall != null ? g.wall : Infinity; },
      out: function (r) { return r.out && r.out.dur ? r.out.dur : Infinity; }
    };
    function th(label, cls, key) {
      var el = h("th", { class: (cls || "") + (key ? " sort" : "") }, [label, key ? h("span", { class: "arr", text: "" }) : null]);
      if (key) el.addEventListener("click", function () {
        if (sortKey === key) { if (sortDir === 1) sortDir = -1; else { sortKey = null; sortDir = 1; } } else { sortKey = key; sortDir = 1; }
        thead.querySelectorAll(".arr").forEach(function (a) { a.textContent = ""; });
        if (sortKey) el.querySelector(".arr").textContent = sortDir === 1 ? " ▲" : " ▼";
        draw();
      });
      return el;
    }
    var thead = h("thead", null, [h("tr", null, [
      hasMedia ? h("th", { class: "col-check", title: "Tick rows to compare them side by side" }, ["Cmp"]) : null,
      h("th", null, ["#"]), h("th", null, [hasMedia ? "Preview" : ""]), h("th", null, ["Model"]), h("th", { class: "col-params" }, ["Key parameters"]),
      th("Cost", "num", "cost"), th("Gen", "num col-gen", "gen"), th("Output", "col-out", "out"), h("th", null, ["Verdict"]), h("th", null, ["Open"])])]);
    var tbody = h("tbody");
    var tbl = h("table", { class: "tbl" }, [thead, tbody]);
    box.appendChild(h("div", { style: "overflow-x:auto" }, [tbl]));
    var openId = null;

    function draw() {
      tbody.innerHTML = "";
      var rows = s.rows.slice();
      if (sortKey) rows.sort(function (a, b) { return (keys[sortKey](a) - keys[sortKey](b)) * sortDir; });
      rows.forEach(function (r) {
        var tr = rowEl(r);
        tbody.appendChild(tr);
        if (openId === r.id) { tr.classList.add("open"); tbody.appendChild(detailEl(r)); }
      });
    }

    function rowEl(r) {
      var nAll = r.refs ? r.refs.length : 0;
      var tr = h("tr", { class: "row", id: "row-" + r.id, title: "Click to expand inputs and notes" }, [
        hasMedia ? h("td", { class: "col-check" }, [r.result ? h("input", { type: "checkbox", checked: sel[r.id] ? true : null, "aria-label": "Select " + r.id + " for compare",
          onclick: function (e) { e.stopPropagation(); sel[r.id] = e.target.checked; var n = Object.keys(sel).filter(function (k) { return sel[k]; }).length;
            cmpBtn.disabled = n < 1; cmpBtn.textContent = n ? "Compare selected (" + n + ")" : "Compare selected"; } }) : null]) : null,
        h("td", { class: "id" }, [h("span", { class: "idtag", text: r.id })]),
        h("td", null, [previewEl(r)]),
        h("td", { class: "model" }, [h("b", { class: "ell", text: r.model, title: r.model }), h("small", { class: "ell", text: (r.voice ? r.voice + " · " : "") + (r.endpoint || ""), title: r.endpoint })]),
        h("td", { class: "col-params" }, [h("span", { class: "ell", text: r.params_short || "", title: r.params_short || "" })]),
        h("td", { class: "num", title: (r.cost && r.cost.note) || "" }, [money(r.cost), r.cost && r.cost.per_s ? h("div", { class: "small", text: "$" + r.cost.per_s + "/s" }) : null]),
        h("td", { class: "num col-gen" }, [genText(r.gen_s), genSub(r.gen_s) ? h("div", { class: "small", text: genSub(r.gen_s) }) : null]),
        h("td", { class: "col-out" }, [outText(r.out), outSub(r.out) ? h("div", { class: "small", text: outSub(r.out) }) : null]),
        h("td", null, [r.verdict ? h("span", { class: "badge vb " + r.verdict.kind, text: r.verdict.text, title: r.verdict.text }) : "—", r.verdict ? h("span", { class: "who", text: whoText(r.verdict.who) }) : null]),
        h("td", null, [h("div", { class: "open" }, [
          btn("Result", !r.result, function () { openModal(r, "result"); }),
          btn("Ref" + (nAll ? " " + nAll : ""), !nAll, function () { openModal(r, "ref"); }),
          btn(r.prompt_label === "Script" ? "Script" : "Prompt", !r.prompt && !r.script, function () { openModal(r, "prompt"); })
          ])])
      ]);
      tr.addEventListener("click", function () { openId = openId === r.id ? null : r.id; draw(); });
      return tr;
    }

    function btn(label, disabled, fn) {
      return h("button", { class: "btn", disabled: disabled || null, onclick: function (e) { e.stopPropagation(); fn(); } }, [label]);
    }

    draw();
    return box;
  }

  // shared inline audio player for the table
  var player = new Audio(); player.preload = "none";
  var playingBtn = null;
  player.addEventListener("timeupdate", function () { if (playingBtn && player.duration) playingBtn.querySelector(".prog").style.width = (100 * player.currentTime / player.duration) + "%"; });
  player.addEventListener("ended", stopInline);
  function stopInline() { if (playingBtn) { playingBtn.classList.remove("on"); playingBtn.firstChild.textContent = "▶"; playingBtn.querySelector(".prog").style.width = "0"; } playingBtn = null; }

  function previewEl(r) {
    var m = r.result;
    if (!m) return h("span", { class: "small", text: "—" });
    if (m.type === "audio") {
      var b = h("button", { class: "play", title: "Play " + r.id + " here", onclick: function (e) {
        e.stopPropagation();
        if (playingBtn === b) { player.pause(); stopInline(); return; }
        stopInline(); player.src = m.src; player.play(); playingBtn = b; b.classList.add("on"); b.firstChild.textContent = "❚❚";
      } }, ["▶", h("span", { class: "prog" })]);
      return b;
    }
    var wide = m.res && (function () { var p = m.res.split("×"); return +p[0] > +p[1]; })();
    return h("button", { class: "thumbbtn" + (m.type === "image" ? " img" : ""), title: "Open " + r.id + " result", onclick: function (e) { e.stopPropagation(); openModal(r, "result"); } },
      [h("img", { class: "thumb" + (wide ? " wide" : ""), src: m.poster || m.src, alt: r.id, loading: "lazy" })]);
  }

  function detailEl(r) {
    var colspan = 10;
    var refs = (r.refs || []).map(function (f, i) {
      var inner = f.type === "audio" ? h("audio", { src: f.src, controls: true, preload: "none" })
        : h("button", { class: "thumbbtn" + (f.type === "image" ? " img" : ""), onclick: function () { openModal(r, "ref"); } }, [h("img", { src: f.poster || f.src, alt: f.label, loading: "lazy" })]);
      return h("div", { class: "refcard" }, [inner, h("div", { class: "cap" }, [h("b", { text: f.label }), f.caption ? h("div", { text: f.caption }) : null])]);
    });
    var left = h("div", null, [
      h("h4", { text: "Inputs" }), refs.length ? h("div", { class: "refs" }, refs) : h("p", { class: "small", text: "No input media (text only)." }),
      r.note ? h("h4", { text: "Notes" }) : null, r.note ? h("p", { class: "note", html: r.note }) : null,
      r.cost && r.cost.note ? h("p", { class: "small", text: "Cost: " + r.cost.note }) : null,
      r.gen_s && r.gen_s.parts && r.gen_s.parts.length > 1 ? h("p", { class: "small", text: "Execution per job: " + r.gen_s.parts.map(secs).join(" + ") }) : null]);
    var mid = h("div", null, [
      r.prompt ? h("h4", { text: r.prompt_label || "Prompt" }) : null, r.prompt ? h("pre", { class: "prompt", text: r.prompt }) : null,
      r.script ? h("h4", { text: "Spoken script" }) : null, r.script ? h("pre", { class: "prompt", text: r.script }) : null]);
    var right = h("div", null, [h("h4", { text: "Parameters" }), kv(r.params)]);
    return h("tr", { class: "detail" }, [h("td", { colspan: colspan }, [h("div", { class: "dgrid" }, [left, mid, right])])]);
  }

  function kv(o) {
    if (!o) return h("p", { class: "small", text: "—" });
    return h("table", { class: "kv" }, Object.keys(o).map(function (k) {
      var v = o[k]; if (typeof v === "object") v = JSON.stringify(v);
      return h("tr", null, [h("td", { text: k }), h("td", { text: String(v) })]);
    }));
  }

  // ---------- modal viewer
  var ov = null, cur = null, curTab = null;
  function closeModal() {
    if (!ov) return;
    ov.querySelectorAll("video,audio").forEach(function (m) { m.pause(); });
    ov.remove(); ov = null; cur = null;
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  }
  document.addEventListener("keydown", function (e) {
    if (!ov) return;
    if (e.key === "Escape") closeModal();
    else if (cur && e.key === "ArrowRight") step(1);
    else if (cur && e.key === "ArrowLeft") step(-1);
  });
  function step(d) {
    var list = allRows.filter(function (r) { return r._sec === cur._sec; });
    var i = list.indexOf(cur), n = list[(i + d + list.length) % list.length];
    var tab = curTab;
    if (tab === "result" && !n.result) tab = n.refs && n.refs.length ? "ref" : "prompt";
    openModal(n, tab);
  }

  function shell(headKids) {
    closeModal();
    stopInline(); player.pause();
    var modal = h("div", { class: "modal", role: "dialog", "aria-modal": "true" });
    ov = h("div", { class: "ov", onclick: function (e) { if (e.target === ov) closeModal(); } }, [modal]);
    document.body.appendChild(ov);
    modal.appendChild(h("div", { class: "mhead" }, headKids.concat([h("button", { class: "x", title: "Close (Esc)", onclick: closeModal }, ["×"])])));
    return modal;
  }

  function openModal(r, tab) {
    var modal = shell([
      h("span", { class: "idtag", text: r.id }), h("span", { class: "mt", text: r.model }),
      h("span", { class: "mm", text: [r.voice, money(r.cost), r.gen_s ? "gen " + genText(r.gen_s) : null, outText(r.out)].filter(function (x) { return x && x !== "—" && x !== "gen —"; }).join(" · ") }),
      r.verdict ? h("span", { class: "badge " + r.verdict.kind, text: r.verdict.text }) : null]);
    cur = r; curTab = tab;
    var tabs = [["result", "Result", !r.result], ["ref", "Reference" + (r.refs && r.refs.length ? " (" + r.refs.length + ")" : ""), !(r.refs && r.refs.length)],
      ["prompt", r.prompt_label === "Script" ? "Script" : "Prompt", !r.prompt && !r.script], ["params", "Params", !r.params]];
    var tabbar = h("div", { class: "tabs" });
    var body = h("div", { class: "mbody" });
    tabs.forEach(function (t) {
      tabbar.appendChild(h("button", { class: "tab" + (t[0] === tab ? " on" : ""), disabled: t[2] || null, onclick: function () { openModal(r, t[0]); } }, [t[1]]));
    });
    modal.appendChild(tabbar);
    modal.appendChild(body);
    if (tab === "result") {
      body.appendChild(h("div", { class: "media-main" }, [mediaEl(r.result, { autoplay: true, preload: "auto" })]));
      if (r.note) body.appendChild(h("p", { class: "note", html: r.note, style: "max-width:760px;margin:12px auto 0" }));
    } else if (tab === "ref") {
      body.appendChild(h("div", { class: "rgrid" }, (r.refs || []).map(function (f) {
        return h("figure", null, [mediaEl(f), h("figcaption", null, [h("b", { text: f.label }), f.caption ? h("span", { text: f.caption }) : null,
          f.prompt ? h("details", null, [h("summary", { text: "Image prompt" }), h("pre", { class: "prompt", text: f.prompt })]) : null])]);
      })));
    } else if (tab === "prompt") {
      if (r.prompt) { body.appendChild(h("h4", { text: r.prompt_label || "Prompt sent to the model", style: "margin:0 0 6px" })); body.appendChild(h("pre", { class: "prompt", text: r.prompt, style: "max-height:none" })); }
      if (r.script) { body.appendChild(h("h4", { text: "Spoken script", style: "margin:16px 0 6px" })); body.appendChild(h("pre", { class: "prompt", text: r.script, style: "max-height:none" })); }
    } else {
      body.appendChild(h("p", { class: "small", text: "Request parameters as sent (prompt shown on its own tab; inline files and URLs are replaced by labels)." }));
      body.appendChild(kv(r.params));
    }
    var list = allRows.filter(function (x) { return x._sec === r._sec; });
    var i = list.indexOf(r);
    var prev = list[(i - 1 + list.length) % list.length], next = list[(i + 1) % list.length];
    modal.appendChild(h("div", { class: "mfoot" }, [
      h("button", { class: "btn", onclick: function () { step(-1); } }, ["← " + prev.id + " · " + prev.model]),
      h("span", { text: (i + 1) + " of " + list.length + " · ← → keys · Esc closes" }),
      h("button", { class: "btn", onclick: function () { step(1); } }, [next.id + " · " + next.model + " →"])]));
    var hash = "#" + r.id + (tab !== "result" ? "/" + tab : "");
    if (location.hash !== hash) history.replaceState(null, "", hash);
  }

  function compare(rows) {
    rows = rows.filter(function (r) { return r.result; });
    if (!rows.length) return;
    var modal = shell([h("span", { class: "mt", text: "Compare " + rows.length + " results" }), h("span", { class: "mm", text: "Every player is labelled with its row number and model." })]);
    var body = h("div", { class: "mbody" });
    modal.appendChild(body);
    var players = [];
    var grid = h("div", { class: "cmp", style: rows.length > 4 ? "grid-template-columns:repeat(auto-fit,minmax(160px,1fr))" : "" });
    rows.forEach(function (r, idx) {
      var m = mediaEl(r.result, { preload: "auto", muted: r.result.type === "video" && idx > 0 });
      if (m.tagName === "VIDEO" || m.tagName === "AUDIO") players.push(m);
      grid.appendChild(h("div", { class: "cell" }, [h("div", { class: "lbl" }, [h("span", { class: "idtag", text: r.id }), h("b", { text: r.model }),
        h("span", { text: [money(r.cost), r.gen_s ? "gen " + genText(r.gen_s) : null, outText(r.out)].filter(function (x) { return x && x !== "—"; }).join(" · ") })]),
        m, r.verdict ? h("div", { style: "margin-top:6px" }, [h("span", { class: "badge " + r.verdict.kind, text: r.verdict.text })]) : null]));
    });
    var videos = players.filter(function (p) { return p.tagName === "VIDEO"; });
    var bar = h("div", { class: "cmpbar" }, videos.length ? [
      h("button", { class: "btn primary", onclick: function () { videos.forEach(function (v) { v.currentTime = 0; v.play(); }); } }, ["▶ Play all from start"]),
      h("button", { class: "btn", onclick: function () { videos.forEach(function (v) { v.pause(); }); } }, ["❚❚ Pause all"]),
      h("label", null, ["Sound from: ", (function () {
        var s = h("select", { onchange: function () { videos.forEach(function (v, i) { v.muted = String(i) !== s.value; }); } },
          [h("option", { value: "-1", text: "none" })].concat(rows.filter(function (r) { return r.result.type === "video"; }).map(function (r, i) { return h("option", { value: String(i), text: r.id, selected: i === 0 || null }); })));
        return s;
      })()])] : [h("span", { class: "small", text: "Audio rows: press play on each in turn." })]);
    body.appendChild(bar);
    body.appendChild(grid);
  }

  function openFromHash() {
    var m = (location.hash || "").slice(1).split("/");
    if (!m[0]) return;
    var r = allRows.filter(function (x) { return x.id === decodeURIComponent(m[0]); })[0];
    if (r && (!cur || cur !== r)) openModal(r, m[1] || (r.result ? "result" : "prompt"));
  }

  // ---------- index
  function renderIndex() {
    wrap.appendChild(h("div", { class: "crumb", text: "Weeyuga benchmarks · " + (R.date || "") }));
    wrap.appendChild(h("h1", { text: R.title }));
    if (R.subtitle) wrap.appendChild(h("p", { class: "sub", text: R.subtitle }));
    if (R.intro) wrap.appendChild(h("p", { class: "intro", html: R.intro }));
    wrap.appendChild(h("div", { class: "cards" }, R.reports.map(function (r, i) {
      return h("a", { class: "card", href: r.slug + ".html" }, [h("h3", { text: (i + 1) + ". " + r.title }), h("p", { text: r.subtitle }),
        h("div", { class: "chips" }, r.summary.map(function (c) { return h("div", { class: "chip" }, [h("span", { text: c[0] }), h("b", { text: c[1] })]); }))]);
    })));
    wrap.appendChild(h("div", { class: "foot", html: "All outputs are kept, including failures. Measurements and prose: CC-BY-4.0. Generated media keep the terms of the models that made them. Machine-readable data: <code>dataset.json</code>." }));
  }
})();
