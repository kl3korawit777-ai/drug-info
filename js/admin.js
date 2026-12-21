// Admin console — list / create / edit / delete drugs and categories,
// then publish (DB → data/*.json). Requires an editor or admin session.
(function () {
  "use strict";

  var root = document.getElementById("admin-root");
  var state = { me: null, drugs: [], categories: [] };

  // ─── API helper ────────────────────────────────────────────────
  function api(method, path, body) {
    return fetch(path, {
      method: method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r
        .json()
        .catch(function () { return {}; })
        .then(function (data) {
          if (!r.ok) {
            var e = new Error(data.error || ("HTTP " + r.status));
            e.status = r.status;
            e.data = data;
            throw e;
          }
          return data;
        });
    });
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function toast(msg, kind) {
    var t = el("div", "admin-toast " + (kind || "ok"), msg);
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3200);
  }

  // ─── Boot ──────────────────────────────────────────────────────
  function boot() {
    api("GET", "/api/auth/me")
      .then(function (d) {
        state.me = d.user;
        if (!d.user || (d.user.role !== "admin" && d.user.role !== "editor")) {
          return renderGate("บัญชีนี้ไม่มีสิทธิ์เข้าหน้านี้ (ต้องเป็น editor ขึ้นไป)");
        }
        return Promise.all([
          api("GET", "/api/admin/categories"),
          api("GET", "/api/admin/drugs")
        ]).then(function (res) {
          state.categories = res[0].categories;
          state.drugs = res[1].drugs;
          renderList();
        });
      })
      .catch(function (err) {
        if (err.status === 401) return renderGate("กรุณาเข้าสู่ระบบ");
        renderGate("เกิดข้อผิดพลาด: " + err.message);
      });
  }

  function renderGate(msg) {
    root.innerHTML = "";
    var box = el("div", "admin-gate");
    box.appendChild(el("h1", null, "Admin"));
    box.appendChild(el("p", null, msg));
    var link = el("a", "auth-btn auth-btn-primary", "ไปหน้าเข้าสู่ระบบ");
    link.href = "login.html?next=/admin.html";
    box.appendChild(link);
    var home = el("a", "admin-muted-link", "← กลับหน้าหลัก");
    home.href = "home.html";
    box.appendChild(home);
    root.appendChild(box);
  }

  // ─── List view ─────────────────────────────────────────────────
  function catName(id) {
    var c = state.categories.find(function (x) { return x.id === id; });
    return c ? c.name.th : (id || "—");
  }

  function renderList() {
    root.innerHTML = "";

    var bar = el("header", "admin-bar");
    bar.appendChild(el("h1", null, "จัดการข้อมูลยา"));

    var actions = el("div", "admin-bar-actions");

    var addBtn = el("button", "admin-btn admin-btn-primary", "+ เพิ่มยา");
    addBtn.addEventListener("click", function () { renderEdit(null); });
    actions.appendChild(addBtn);

    var pubBtn = el("button", "admin-btn admin-btn-accent", "เผยแพร่ (Publish)");
    pubBtn.title = "เขียน data/*.json ใหม่จากฐานข้อมูล";
    pubBtn.addEventListener("click", function () {
      pubBtn.disabled = true;
      api("POST", "/api/admin/export")
        .then(function (r) {
          toast("เผยแพร่แล้ว: ยา " + r.drugs.count + " รายการ, หมวด " + r.categories.count);
        })
        .catch(function (e) { toast("เผยแพร่ไม่สำเร็จ: " + e.message, "err"); })
        .finally(function () { pubBtn.disabled = false; });
    });
    actions.appendChild(pubBtn);

    var who = el("span", "admin-who", state.me.email + " (" + state.me.role + ")");
    actions.appendChild(who);

    var out = el("button", "admin-btn", "ออกจากระบบ");
    out.addEventListener("click", function () {
      api("POST", "/api/auth/logout").then(function () { location.href = "home.html"; });
    });
    actions.appendChild(out);

    bar.appendChild(actions);
    root.appendChild(bar);

    var note = el("p", "admin-note", "แก้ในฐานข้อมูลแล้วต้องกด “เผยแพร่” เพื่อให้หน้าเว็บสาธารณะเห็นการเปลี่ยนแปลง");
    root.appendChild(note);

    var table = el("table", "admin-table");
    var thead = el("thead");
    thead.innerHTML =
      "<tr><th>id</th><th>ชื่อ (ไทย)</th><th>หมวด</th><th>สถานะ</th><th></th></tr>";
    table.appendChild(thead);

    var tbody = el("tbody");
    state.drugs.forEach(function (d) {
      var tr = el("tr");
      tr.appendChild(el("td", "admin-mono", d.id));
      tr.appendChild(el("td", null, d.name.th));
      tr.appendChild(el("td", null, catName(d.category)));

      var st = el("td");
      st.appendChild(
        el("span", "admin-badge " + (d.published ? "on" : "off"), d.published ? "เผยแพร่" : "ซ่อน")
      );
      tr.appendChild(st);

      var act = el("td", "admin-row-actions");
      var edit = el("button", "admin-btn admin-btn-sm", "แก้ไข");
      edit.addEventListener("click", function () { renderEdit(d.id); });
      act.appendChild(edit);
      var del = el("button", "admin-btn admin-btn-sm admin-btn-danger", "ลบ");
      del.addEventListener("click", function () {
        if (!confirm("ลบ “" + d.name.th + "” ?")) return;
        api("DELETE", "/api/admin/drugs/" + encodeURIComponent(d.id))
          .then(function () {
            state.drugs = state.drugs.filter(function (x) { return x.id !== d.id; });
            renderList();
            toast("ลบแล้ว");
          })
          .catch(function (e) { toast("ลบไม่สำเร็จ: " + e.message, "err"); });
      });
      act.appendChild(del);
      tr.appendChild(act);

      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    root.appendChild(table);
  }

  // ─── Edit view ─────────────────────────────────────────────────
  function bipair(wrap, label, obj, multiline) {
    var fs = el("div", "admin-field");
    fs.appendChild(el("label", null, label));
    var pair = el("div", "admin-bipair");
    ["th", "en"].forEach(function (l) {
      var input = document.createElement(multiline ? "textarea" : "input");
      input.className = "admin-input";
      input.placeholder = l.toUpperCase();
      input.value = (obj && obj[l]) || "";
      input.dataset.lang = l;
      pair.appendChild(input);
    });
    fs.appendChild(pair);
    wrap.appendChild(fs);
    return function read() {
      var vals = pair.querySelectorAll(".admin-input");
      return { th: vals[0].value.trim(), en: vals[1].value.trim() };
    };
  }

  function textField(wrap, label, value, opts) {
    opts = opts || {};
    var fs = el("div", "admin-field");
    fs.appendChild(el("label", null, label));
    var input = document.createElement(opts.multiline ? "textarea" : "input");
    input.className = "admin-input";
    if (opts.type) input.type = opts.type;
    if (opts.placeholder) input.placeholder = opts.placeholder;
    if (opts.readonly) input.readOnly = true;
    input.value = value == null ? "" : value;
    fs.appendChild(input);
    if (opts.hint) fs.appendChild(el("span", "admin-hint", opts.hint));
    wrap.appendChild(fs);
    return input;
  }

  // Text path field + upload button + thumbnail preview.
  function imageField(wrap, label, value, placeholder) {
    var fs = el("div", "admin-field");
    fs.appendChild(el("label", null, label));

    var rowEl = el("div", "admin-imgrow");
    var input = el("input", "admin-input");
    input.placeholder = placeholder;
    input.value = value || "";
    rowEl.appendChild(input);

    var pick = el("button", "admin-btn admin-btn-sm", "อัปโหลด");
    pick.type = "button";
    var file = document.createElement("input");
    file.type = "file";
    file.accept = "image/jpeg,image/png,image/webp";
    file.hidden = true;
    pick.addEventListener("click", function () { file.click(); });
    rowEl.appendChild(pick);
    rowEl.appendChild(file);
    fs.appendChild(rowEl);

    var thumb = el("img", "admin-thumb");
    thumb.alt = "";
    function refreshThumb() {
      if (input.value) { thumb.src = "/" + input.value.replace(/^\//, ""); thumb.hidden = false; }
      else thumb.hidden = true;
    }
    thumb.onerror = function () { thumb.hidden = true; };
    refreshThumb();
    fs.appendChild(thumb);

    input.addEventListener("change", refreshThumb);

    file.addEventListener("change", function () {
      if (!file.files || !file.files[0]) return;
      var fd = new FormData();
      fd.append("file", file.files[0]);
      pick.disabled = true;
      pick.textContent = "…";
      fetch("/api/admin/uploads", { method: "POST", body: fd })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          pick.disabled = false;
          pick.textContent = "อัปโหลด";
          if (!res.ok) {
            var m = { file_too_large: "ไฟล์ใหญ่เกิน 2 MB", no_file_or_bad_type: "รองรับเฉพาะ JPG / PNG / WebP" };
            toast(m[res.d.error] || ("อัปโหลดไม่สำเร็จ: " + res.d.error), "err");
            return;
          }
          input.value = res.d.path;
          refreshThumb();
          toast("อัปโหลดแล้ว");
        })
        .catch(function () {
          pick.disabled = false;
          pick.textContent = "อัปโหลด";
          toast("อัปโหลดไม่สำเร็จ", "err");
        });
      file.value = "";
    });

    wrap.appendChild(fs);
    return input;
  }

  function renderEdit(id) {
    var isNew = !id;
    var drug = isNew
      ? { id: "", name: { th: "", en: "" }, category: state.categories[0] && state.categories[0].id, published: true }
      : JSON.parse(JSON.stringify(state.drugs.find(function (x) { return x.id === id; })));

    root.innerHTML = "";
    var bar = el("header", "admin-bar");
    bar.appendChild(el("h1", null, isNew ? "เพิ่มยา" : "แก้ไข: " + drug.name.th));
    var back = el("button", "admin-btn", "← กลับ");
    back.addEventListener("click", renderList);
    bar.appendChild(back);
    root.appendChild(bar);

    var form = el("form", "admin-form");

    var idInput = textField(form, "id (slug)", drug.id, {
      readonly: !isNew,
      placeholder: "amoxicillin",
      hint: isNew ? "a-z, 0-9, - เท่านั้น เปลี่ยนภายหลังไม่ได้" : "แก้ไม่ได้"
    });

    var readName = bipair(form, "ชื่อยา", drug.name, false);

    // category select
    var catFs = el("div", "admin-field");
    catFs.appendChild(el("label", null, "หมวดหมู่"));
    var sel = el("select", "admin-input");
    var none = el("option", null, "— ไม่มี —");
    none.value = "";
    sel.appendChild(none);
    state.categories.forEach(function (c) {
      var o = el("option", null, c.name.th + " (" + c.id + ")");
      o.value = c.id;
      if (c.id === drug.category) o.selected = true;
      sel.appendChild(o);
    });
    catFs.appendChild(sel);
    form.appendChild(catFs);

    var photoInput = imageField(form, "รูปเม็ดยา", drug.photo, "images/xxx.jpg");
    var structInput = imageField(form, "โครงสร้างเคมี", drug.structure, "images/xxx-structure.png");

    var pubFs = el("div", "admin-field admin-field-inline");
    var pub = document.createElement("input");
    pub.type = "checkbox";
    pub.checked = drug.published !== false;
    pubFs.appendChild(pub);
    pubFs.appendChild(el("label", null, "เผยแพร่ (แสดงบนเว็บสาธารณะ)"));
    form.appendChild(pubFs);

    var brandsInput = textField(form, "ชื่อการค้า", (drug.brandNames || []).join(", "), {
      placeholder: "Sara, Tylenol",
      hint: "คั่นด้วยจุลภาค ใช้ในช่องค้นหา"
    });

    var statusFs = el("div", "admin-field");
    statusFs.appendChild(el("label", null, "สถานะข้อมูล"));
    var statusSel = el("select", "admin-input");
    [["draft", "draft — ยังไม่ตรวจทาน"], ["reviewed", "reviewed — ตรวจทานแล้ว"]].forEach(function (o) {
      var opt = el("option", null, o[1]);
      opt.value = o[0];
      if ((drug.status || "draft") === o[0]) opt.selected = true;
      statusSel.appendChild(opt);
    });
    statusFs.appendChild(statusSel);
    form.appendChild(statusFs);
    var reviewedInput = textField(form, "วันที่ตรวจทาน", drug.reviewedAt, {
      type: "date",
      hint: "ต้องใส่เมื่อสถานะเป็น reviewed"
    });

    form.appendChild(el("hr", "admin-hr"));

    var readInd = bipair(form, "สรรพคุณ / ข้อบ่งใช้", drug.indications, true);
    var readDos = bipair(form, "ขนาดและวิธีใช้", drug.dosage, true);
    var readSide = bipair(form, "ผลข้างเคียง", drug.sideEffects, true);
    var readWarn = bipair(form, "ข้อควรระวัง", drug.warnings, true);
    var readInter = bipair(form, "ปฏิกิริยาระหว่างยา", drug.interactions, true);

    form.appendChild(el("hr", "admin-hr"));

    form.appendChild(el("h2", "admin-sub", "ประสิทธิภาพ"));
    var effScore = textField(form, "คะแนน (0–5)", drug.efficacy && drug.efficacy.score, { type: "number" });
    var readEff = bipair(form, "คำอธิบายประสิทธิภาพ", drug.efficacy, true);
    var effSource = textField(form, "แหล่งอ้างอิง (URL)", drug.efficacy && drug.efficacy.source, { placeholder: "https://…" });

    form.appendChild(el("h2", "admin-sub", "ความปลอดภัย"));
    var safScore = textField(form, "คะแนน (0–5)", drug.safety && drug.safety.score, { type: "number" });
    var readSaf = bipair(form, "คำอธิบายความปลอดภัย", drug.safety, true);

    form.appendChild(el("h2", "admin-sub", "ราคา"));
    var readPrice = bipair(form, "ช่วงราคา", drug.price && drug.price.range, false);
    var priceLevel = textField(form, "ระดับราคา (0–5)", drug.price && drug.price.level, { type: "number" });

    var errBox = el("p", "auth-error");
    errBox.hidden = true;
    form.appendChild(errBox);

    var actions = el("div", "admin-form-actions");
    var save = el("button", "admin-btn admin-btn-primary", "บันทึก");
    save.type = "submit";
    actions.appendChild(save);
    var cancel = el("button", "admin-btn", "ยกเลิก");
    cancel.type = "button";
    cancel.addEventListener("click", renderList);
    actions.appendChild(cancel);
    form.appendChild(actions);

    function num(v) {
      var n = parseFloat(v);
      return isNaN(n) ? undefined : n;
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      errBox.hidden = true;

      // Start from the stored drug so fields without a form control
      // (summary, references, interaction cards, ...) are kept.
      var payload = Object.assign({}, drug, {
        id: (isNew ? idInput.value.trim() : drug.id),
        name: readName(),
        category: sel.value || null,
        photo: photoInput.value.trim(),
        structure: structInput.value.trim(),
        published: pub.checked,
        indications: readInd(),
        dosage: readDos(),
        sideEffects: readSide(),
        warnings: readWarn(),
        interactions: Object.assign({}, drug.interactions, readInter()),
        efficacy: Object.assign({}, drug.efficacy, { score: num(effScore.value), source: effSource.value.trim() }, readEff()),
        safety: Object.assign({}, drug.safety, { score: num(safScore.value) }, readSaf()),
        price: { range: readPrice(), level: num(priceLevel.value) },
        brandNames: brandsInput.value.split(",").map(function (s) { return s.trim(); }).filter(Boolean),
        status: statusSel.value,
        reviewedAt: reviewedInput.value || undefined
      });
      delete payload.sort;
      delete payload.updated_at;

      save.disabled = true;
      save.textContent = "กำลังบันทึก…";

      var req = isNew
        ? api("POST", "/api/admin/drugs", payload)
        : api("PUT", "/api/admin/drugs/" + encodeURIComponent(drug.id), payload);

      req
        .then(function (r) {
          var i = state.drugs.findIndex(function (x) { return x.id === r.drug.id; });
          if (i >= 0) state.drugs[i] = r.drug;
          else state.drugs.push(r.drug);
          renderList();
          toast(isNew ? "เพิ่มยาแล้ว" : "บันทึกแล้ว");
        })
        .catch(function (err) {
          save.disabled = false;
          save.textContent = "บันทึก";
          var msg = err.message;
          if (err.data && err.data.issues) {
            msg = err.data.issues.map(function (i) { return i.path.join(".") + ": " + i.message; }).join(" · ");
          } else if (err.data && err.data.error === "id_taken") msg = "id นี้มีอยู่แล้ว";
          else if (err.data && err.data.error === "unknown_category") msg = "หมวดหมู่ไม่ถูกต้อง";
          errBox.textContent = msg;
          errBox.hidden = false;
        });
    });

    root.appendChild(form);
  }

  boot();
})();
