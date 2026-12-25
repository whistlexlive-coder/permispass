/* Panier des cahiers d'exercices PDF (batiqc.ca, permispassqc.ca).
   Le serveur recalcule toujours le prix ; ce calcul sert à l'affichage et suit la même règle :
   doublons retirés, parties 1 et 2 du même examen au prix des deux parties,
   forfait RBQ si les 4 examens RBQ de la même partie sont au panier, total le plus bas. */
(function () {
  "use strict";
  var ADRESSE_PANIER = "https://boutique-cahiers-161114079432.northamerica-northeast1.run.app/panier";
  var FIN_LANCEMENT = Date.parse("2027-04-01T00:00:00-04:00");
  var lancement = Date.now() < FIN_LANCEMENT;
  var CAT = window.PANIER_CATALOGUE;
  var SITE = CAT.site;
  var q = new URLSearchParams(location.search);
  var lang = q.get("lang") === "en" || (q.get("lang") !== "fr" && document.documentElement.lang === "en") ? "en" : "fr";
  var T = CAT.textes[lang];
  var CLE = "panier-" + SITE;
  document.documentElement.lang = lang;
  document.title = T.titre;
  Array.prototype.forEach.call(document.querySelectorAll("[data-t]"), function (n) { n.textContent = T[n.getAttribute("data-t")]; });
  Array.prototype.forEach.call(document.querySelectorAll("[data-href-" + lang + "]"), function (n) { n.setAttribute("href", n.getAttribute("data-href-" + lang)); });
  var autre = document.getElementById("pn-lang");
  if (autre) { autre.textContent = lang === "en" ? "FR" : "EN"; autre.setAttribute("href", "panier.html?lang=" + (lang === "en" ? "fr" : "en")); }

  function lire() {
    try { var v = JSON.parse(localStorage.getItem(CLE) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  function ecrire(l) { try { localStorage.setItem(CLE, JSON.stringify(l)); } catch (e) {} }
  var panier = lire().filter(function (x) { return CAT.examens.some(function (e) { return e.code === x.code; }) && (x.part === 1 || x.part === 2); });

  function a(code, part) { return panier.some(function (x) { return x.code === code && x.part === part; }); }
  function basculer(code, part) {
    if (a(code, part)) panier = panier.filter(function (x) { return !(x.code === code && x.part === part); });
    else panier.push({ code: code, part: part });
    ecrire(panier); rendre();
  }
  function ajouterForfait(part) {
    CAT.forfait.codes.forEach(function (c) { if (!a(c, part)) panier.push({ code: c, part: part }); });
    ecrire(panier); rendre();
  }
  function ex(code) { return CAT.examens.filter(function (e) { return e.code === code; })[0]; }
  function prixDeux(e) { return lancement ? e.deuxLancement : e.deux; }
  function prixForfait() { return lancement ? CAT.forfait.lancement : CAT.forfait.prix; }

  function calculer() {
    var cas = [[]];
    if (CAT.forfait) {
      [1, 2].forEach(function (p) {
        if (CAT.forfait.codes.every(function (c) { return a(c, p); })) cas = cas.concat(cas.map(function (k) { return k.concat([p]); }));
      });
    }
    var meilleur = null;
    cas.forEach(function (forfaits) {
      var lignes = [], total = 0;
      forfaits.forEach(function (p) {
        var v = prixForfait(); total += v;
        lignes.push({ nom: T.forfaitNom + " — " + T.partie + " " + p, detail: T.forfaitDetail, prix: v, avant: lancement ? CAT.forfait.prix : null });
      });
      CAT.examens.forEach(function (e) {
        var reste = [1, 2].filter(function (p) { return a(e.code, p) && !(forfaits.indexOf(p) >= 0 && CAT.forfait.codes.indexOf(e.code) >= 0); });
        if (reste.length === 2) { var v = prixDeux(e); total += v; lignes.push({ nom: e.nom[lang], detail: T.deuxParties, prix: v, avant: lancement && e.deux !== e.deuxLancement ? e.deux : null }); }
        else if (reste.length === 1) { total += e.une; lignes.push({ nom: e.nom[lang], detail: T.partie + " " + reste[0], prix: e.une, avant: null }); }
      });
      total = Math.round(total * 100) / 100;
      if (!meilleur || total < meilleur.total - 0.001) meilleur = { total: total, lignes: lignes };
    });
    return meilleur;
  }

  function argent(v) {
    return lang === "en" ? "$" + v.toFixed(2) : v.toFixed(2).replace(".", ",") + "\u00a0$";
  }
  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }

  var choix = document.getElementById("pn-choix"), resume = document.getElementById("pn-resume");
  var payer = document.getElementById("pn-payer"), accepte = document.getElementById("pn-accepte"), msg = document.getElementById("pn-msg");

  function rendre() {
    choix.textContent = "";
    if (CAT.forfait) {
      var f = el("div", "pn-forfait");
      f.appendChild(el("h3", null, T.forfaitNom));
      f.appendChild(el("p", null, T.forfaitAide + " " + argent(prixForfait()) + (lancement ? " (" + T.ensuite + " " + argent(CAT.forfait.prix) + ")" : "") + "."));
      var bf = el("div", "pn-btns");
      [1, 2].forEach(function (p) {
        var b = el("button", "pn-b", T.forfaitBtn + " " + p); b.type = "button";
        b.addEventListener("click", function () { ajouterForfait(p); });
        bf.appendChild(b);
      });
      f.appendChild(bf); choix.appendChild(f);
    }
    if (!CAT.examens.length) choix.appendChild(el("p", "pn-vide", T.aucun));
    CAT.examens.forEach(function (e) {
      var r = el("div", "pn-ex");
      var t = el("div", "pn-ex-t"); t.appendChild(el("b", null, e.nom[lang]));
      if (e.note) t.appendChild(el("small", "pn-note-ex", e.note[lang]));
      t.appendChild(el("small", null, T.unePartie + " " + argent(e.une) + " · " + T.deuxParties + " " + argent(prixDeux(e))));
      r.appendChild(t);
      var bs = el("div", "pn-btns");
      [1, 2].forEach(function (p) {
        var b = el("button", "pn-b" + (a(e.code, p) ? " on" : ""), T.partie + " " + p); b.type = "button";
        b.setAttribute("aria-pressed", a(e.code, p) ? "true" : "false");
        b.addEventListener("click", function () { basculer(e.code, p); });
        bs.appendChild(b);
      });
      r.appendChild(bs); choix.appendChild(r);
    });

    resume.textContent = "";
    var c = calculer();
    if (!panier.length) { resume.appendChild(el("p", "pn-vide", T.vide)); }
    else {
      c.lignes.forEach(function (l) {
        var li = el("div", "pn-l");
        var g = el("div"); g.appendChild(el("b", null, l.nom)); g.appendChild(el("small", null, l.detail)); li.appendChild(g);
        var d = el("div", "pn-p", argent(l.prix));
        if (l.avant) d.appendChild(el("small", null, T.ensuite + " " + argent(l.avant)));
        li.appendChild(d); resume.appendChild(li);
      });
      if (CAT.forfait) {
        [1, 2].forEach(function (p) {
          var n = CAT.forfait.codes.filter(function (k) { return a(k, p); }).length;
          if (n === 3) resume.appendChild(el("p", "pn-astuce", T.astuce.replace("{p}", p)));
        });
      }
      var tot = el("div", "pn-tot"); tot.appendChild(el("span", null, T.total)); tot.appendChild(el("b", null, argent(c.total) + (lang === "en" ? " CAD" : " CA")));
      resume.appendChild(tot);
      if (lancement) resume.appendChild(el("p", "pn-note", T.noteLancement));
      resume.appendChild(el("p", "pn-note", T.noteTaxes));
      var vider = el("button", "pn-lien", T.vider); vider.type = "button";
      vider.addEventListener("click", function () { panier = []; ecrire(panier); rendre(); });
      resume.appendChild(vider);
    }
    payer.disabled = !panier.length || !accepte.checked;
  }

  accepte.addEventListener("change", rendre);
  payer.addEventListener("click", function () {
    if (!panier.length || !accepte.checked) return;
    payer.disabled = true; msg.className = "pn-msg"; msg.textContent = T.envoi;
    fetch(ADRESSE_PANIER, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ site: SITE, lang: lang, items: panier.map(function (x) { return { code: x.code, part: x.part }; }), bundles: [] })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; });
    }).then(function (res) {
      if (res.ok && res.j.url && /^https:\/\/checkout\.stripe\.com\//.test(res.j.url)) { location.href = res.j.url; return; }
      var k = res.j.erreur; msg.className = "pn-msg err";
      msg.textContent = k === "ferme" ? T.errFerme : k === "panier_invalide" ? T.errInvalide : T.errPanne;
      rendre();
    }).catch(function () { msg.className = "pn-msg err"; msg.textContent = T.errPanne; rendre(); });
  });

  var refuse = false;
  var ajout = q.getAll("ajout");
  if (ajout.length) {
    ajout.forEach(function (v) {
      var m = /^([a-z0-9_]+)-([12])$/.exec(v);
      if (m && !ex(m[1])) refuse = true;
      if (m && ex(m[1]) && !a(m[1], +m[2])) panier.push({ code: m[1], part: +m[2] });
    });
    ecrire(panier);
    try { history.replaceState(null, "", "panier.html" + (lang === "en" ? "?lang=en" : "")); } catch (e) {}
  }
  if (q.get("paye") === "1") { panier = []; ecrire(panier); msg.className = "pn-msg ok"; msg.textContent = T.merci; }
  else if (q.get("annule") === "1") { msg.className = "pn-msg"; msg.textContent = T.annule; }
  else if (refuse) { msg.className = "pn-msg err"; msg.textContent = T.nonOuvert; }
  rendre();
})();
