/* Alliance instant price and booking request (/price-guide/).
 * Prices are the owner's own, taken from quotes he has sent. Change them here only.
 * Nothing on this page takes payment: a booking request goes to info@ with photos,
 * the owner checks it, and only then confirms the price, date and deposit details. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AllianceInstantPrice = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var PRICES = {
    meter_board: {
      label: "Standard meter board removal",
      priceIncGst: 1100,
      included: [
        "removal of one standard asbestos meter board",
        "wrapping, transport and licensed disposal",
        "WorkSafe Queensland notification",
        "clearance paperwork, ready for your electrician"
      ]
    },
    bathroom: {
      label: "Standard bathroom asbestos removal",
      priceIncGst: 3600,
      included: [
        "removal of the asbestos sheeting in one standard bathroom",
        "sealed work area, decontamination and cleanup",
        "wrapping, transport and licensed disposal",
        "WorkSafe Queensland notification",
        "independent clearance inspection and certificate"
      ]
    }
  };

  /* Owner's standard deposit: 30% of the price, balance on completion
   * (as on his sent quotes, e.g. AG-Q-20261119-01). Removal work is licensed
   * by WorkSafe Queensland. */
  var DEPOSIT_RATE = 0.3;
  function depositFor(priceIncGst) {
    return Math.round(priceIncGst * DEPOSIT_RATE);
  }

  /* Returns { kind: "fixed" | "quote" | "friable" | "none", ... } */
  function priceFor(answers) {
    var job = answers && answers.job;
    if (!job) return { kind: "none" };
    if (job === "friable") return { kind: "friable" };
    var p = PRICES[job];
    var standard = job === "meter_board" ? answers.meterStandard : job === "bathroom" ? answers.bathStandard : null;
    if (p && standard === "yes") {
      return { kind: "fixed", label: p.label, price: p.priceIncGst, deposit: depositFor(p.priceIncGst), included: p.included.slice() };
    }
    if (p && !standard) return { kind: "none", needsStandard: true };
    return { kind: "quote" };
  }

  function money(n) {
    return "$" + Number(n).toLocaleString("en-AU", { maximumFractionDigits: 0 });
  }

  function makeReference(now, rand) {
    var d = now || new Date();
    var pad = function (n) { return String(n).padStart(2, "0"); };
    var r = Math.floor((rand == null ? Math.random() : rand) * 9000) + 1000;
    return "AG-W-" + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "-" + r;
  }

  function earliestStart(now, days) {
    var d = new Date((now || new Date()).getTime());
    d.setDate(d.getDate() + (days == null ? 7 : days));
    var pad = function (n) { return String(n).padStart(2, "0"); };
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function shrinkImage(file, maxSide, quality) {
    return new Promise(function (resolve) {
      if (!file || !/^image\//.test(file.type) || typeof createImageBitmap !== "function") return resolve(file);
      createImageBitmap(file).then(function (bmp) {
        var scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
        var c = document.createElement("canvas");
        c.width = Math.round(bmp.width * scale);
        c.height = Math.round(bmp.height * scale);
        c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
        c.toBlob(function (blob) {
          if (!blob || blob.size >= file.size) return resolve(file);
          resolve(new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }));
        }, "image/jpeg", quality);
      }).catch(function () { resolve(file); });
    });
  }

  function init(doc) {
    var form = doc.querySelector("form[data-instant-price]");
    if (!form) return;
    var $ = function (s) { return form.querySelector(s); };
    var $$ = function (s) { return Array.prototype.slice.call(form.querySelectorAll(s)); };
    var checked = function (name) { var el = form.querySelector("input[name=" + name + "]:checked"); return el ? el.value : null; };
    var show = function (el, on) { if (el) el.classList.toggle("ip-hide", !on); };
    var out = $(".pg-out"), submit = $(".ip-submit");
    var dateInput = $("#ip-date"), photos = $("#ip-photos");
    var minDate = earliestStart(new Date(), 7);
    if (dateInput) dateInput.min = minDate;
    var current = { kind: "none" };

    function render() {
      var job = checked("job_type");
      $$("[data-show]").forEach(function (fs) { show(fs, fs.getAttribute("data-show") === job); });
      $$("[data-show-other]").forEach(function (fs) { show(fs, !!job && !PRICES[job] && job !== "friable"); });
      current = priceFor({ job: job, meterStandard: checked("meter_standard"), bathStandard: checked("bath_standard") });
      var fixed = current.kind === "fixed";
      show($(".ip-fixed"), fixed);
      show($(".ip-quote"), current.kind === "quote");
      show($(".ip-friable"), current.kind === "friable");
      show($(".pg-lead"), current.kind !== "none");
      $$(".ip-book-only").forEach(function (el) { show(el, fixed); });
      if (dateInput) dateInput.required = fixed;
      $("#ip-email").required = fixed;
      $("#ip-terms").required = fixed;
      if (fixed) {
        out.textContent = current.label;
        $(".ip-price").textContent = money(current.price);
        $(".ip-deposit").textContent = money(current.deposit);
        $(".ip-incl").innerHTML = "";
        current.included.forEach(function (t) { var li = doc.createElement("li"); li.textContent = t; $(".ip-incl").appendChild(li); });
        submit.textContent = "Request this booking";
      } else if (current.kind === "quote") {
        out.textContent = "Firm price from your photos";
        submit.textContent = "Text me a firm price";
      } else if (current.kind === "friable") {
        out.textContent = "Licensed Class A partner job";
        submit.textContent = "Send photos for a price";
      } else {
        out.textContent = current.needsStandard ? "One more question" : "Choose the job to see your price";
      }
    }

    form.addEventListener("change", render);
    form.addEventListener("input", function (e) { if (e.target.type === "radio") render(); });

    if (photos) photos.addEventListener("change", function () {
      var files = Array.prototype.slice.call(photos.files || []).slice(0, 5);
      if (typeof DataTransfer !== "function") return;
      Promise.all(files.map(function (f) { return shrinkImage(f, 1600, 0.8); })).then(function (small) {
        var dt = new DataTransfer();
        small.forEach(function (f) { dt.items.add(f); });
        photos.files = dt.files;
      });
    });

    form.addEventListener("submit", function (e) {
      if (current.kind === "none") { e.preventDefault(); render(); return; }
      if (current.kind === "fixed" && dateInput && dateInput.value && dateInput.value < minDate) {
        e.preventDefault();
        dateInput.setCustomValidity("The earliest start is " + minDate + ".");
        dateInput.reportValidity();
        return;
      }
      if (dateInput) dateInput.setCustomValidity("");
      var ref = makeReference();
      var type = current.kind === "fixed" ? "BOOKING REQUEST" : current.kind === "friable" ? "FRIABLE (partner) PRICE REQUEST" : "PRICE REQUEST";
      form.elements.reference.value = ref;
      form.elements.request_type.value = type;
      form.elements.price_shown.value = current.kind === "fixed" ? money(current.price) + " inc GST (" + current.label + ")" : "Firm price to follow";
      form.elements.deposit_shown.value = current.kind === "fixed" ? money(current.deposit) : "";
      form.elements._subject.value = type + " " + ref + " — alliancegroups.com.au";
      submit.disabled = true;
      submit.textContent = "Sending…";
    });

    window.addEventListener("pageshow", function () { submit.disabled = false; render(); });
    render();
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { init(document); });
    else init(document);
  }

  return { PRICES: PRICES, depositFor: depositFor, priceFor: priceFor, makeReference: makeReference, earliestStart: earliestStart, money: money };
});
