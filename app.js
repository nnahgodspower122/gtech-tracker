
(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const TARGET = 4, RATE = 6000;

  const config = window.GTECH_CONFIG || {};
  const configured = config.SUPABASE_URL && config.SUPABASE_ANON_KEY &&
    !config.SUPABASE_URL.includes("PASTE_") &&
    !config.SUPABASE_ANON_KEY.includes("PASTE_");

  const db = configured && window.supabase
    ? window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY)
    : null;

  let user = null;
  let profile = null;
  let rows = [];
  let editingId = null;
  let teamProfiles = [];
  let teamRecords = [];
  let selectedReviewerId = null;

  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  };

  const monthNow = () => today().slice(0,7);
  const fmt = n => Number(n || 0).toFixed(2);
  const money = n => "₦" + Math.round(n).toLocaleString("en-NG");

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  }[c]));

  const pretty = d => new Date(d+"T00:00:00")
    .toLocaleDateString("en-NG", {
      day:"numeric",
      month:"short",
      year:"numeric"
    });

  const monthRows = () => rows
    .filter(r => r.work_date.startsWith($("reviewerMonthFilter").value))
    .sort((a,b) => b.work_date.localeCompare(a.work_date));

  function toast(msg, error=false) {
    $("toast").textContent = msg;
    $("toast").className = "toast show" + (error ? " error" : "");
    setTimeout(() => $("toast").className = "toast", 3500);
  }

  function icons() {
    if (window.lucide) window.lucide.createIcons();
  }

  function showApp(on) {
    $("loginView").classList.toggle("hidden", on);
    $("appView").classList.toggle("hidden", !on);
  }

  function errorText(e) {
    return e?.message || "Something went wrong. Please try again.";
  }

  async function login(e) {
    e.preventDefault();
    $("loginError").textContent = "";

    if (!db) {
      $("loginError").textContent =
        "Connect your Supabase project first. Follow the SETUP guide.";
      return;
    }

    const username = $("username").value.trim().toLowerCase();
    const password = $("password").value;
    const email = `${username}@gtech.com`;

    const btn = $("loginForm").querySelector("button");
    btn.disabled = true;
    btn.textContent = "Signing in…";

    try {
      const { data, error } = await db.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      user = data.user;

      const { data: p, error: pe } = await db
        .from("profiles")
        .select("username,role")
        .eq("id", user.id)
        .single();

      if (pe) throw pe;

      profile = p;
      $("userName").textContent = p.username;
      $("password").value = "";

      showApp(true);

      const isAdmin = p.role === "admin";

      $("adminPanel").classList.toggle("hidden", !isAdmin);
      $("reviewerPanel").classList.toggle("hidden", isAdmin);

      const historyNav = document.querySelector(
        '.sidebar nav a[href="#history"]'
      );

      if (historyNav) {
        historyNav.classList.toggle("hidden", isAdmin);
      }

      const workspaceEyebrow =
        document.querySelector(".topbar .eyebrow");

      if (workspaceEyebrow) {
        workspaceEyebrow.textContent = isAdmin
          ? "ADMIN WORKSPACE"
          : "REVIEWER WORKSPACE";
      }

      $("monthFilter").value = monthNow();
      $("reviewerMonthFilter").value = monthNow();
      $("workDate").value = today();

      if (isAdmin) {
        await loadAdminData();
      } else {
        await loadRows();
        render();
      }

      icons();

    } catch (err) {
      $("loginError").textContent = errorText(err);

    } finally {
      btn.disabled = false;
      btn.innerHTML =
        'Sign in <i data-lucide="arrow-right"></i>';
      icons();
    }
  }

  async function logout() {
    await db?.auth.signOut();

    user = null;
    profile = null;
    rows = [];
    teamProfiles = [];
    teamRecords = [];
    selectedReviewerId = null;

    showApp(false);
  }

  // REVIEWER DATA

  async function loadRows() {
    const { data, error } = await db
      .from("work_records")
      .select("id,work_date,hours,note")
      .eq("user_id", user.id)
      .order("work_date", { ascending:false });

    if (error) throw error;

    rows = data || [];
  }

  // ADMIN DATA

  async function loadAdminData() {
    const [
      { data: profiles, error: profileError },
      { data: records, error: recordsError }
    ] = await Promise.all([
      db
        .from("profiles")
        .select("id,username,role")
        .eq("role","reviewer")
        .order("username"),

      db
        .from("work_records")
        .select("id,user_id,work_date,hours,note")
        .order("work_date", { ascending:false })
    ]);

    if (profileError) throw profileError;
    if (recordsError) throw recordsError;

    teamProfiles = profiles || [];
    teamRecords = records || [];

    const month = $("monthFilter").value;

    const monthRecords = teamRecords.filter(r =>
      r.work_date.startsWith(month)
    );

    const hrs = monthRecords.reduce(
      (sum,r) => sum + Number(r.hours), 0
    );

    const peopleWithRecords = new Set(
      monthRecords.map(r => r.user_id)
    ).size;

    $("teamHours").textContent = fmt(hrs) + " hrs";
    $("teamPay").textContent = money(hrs * RATE);
    $("teamDays").textContent = peopleWithRecords;

    renderReviewerList();

    if (
      selectedReviewerId &&
      teamProfiles.some(p => p.id === selectedReviewerId)
    ) {
      renderReviewerDetail(selectedReviewerId);
    } else {
      $("reviewerDetail").classList.add("hidden");
    }
  }

  // ADMIN REVIEWER DIRECTORY

  function renderReviewerList() {
    const month = $("monthFilter").value;

    $("reviewerList").innerHTML = teamProfiles.map(p => {
      const recs = teamRecords.filter(r =>
        r.user_id === p.id &&
        r.work_date.startsWith(month)
      );

      const hours = recs.reduce(
        (sum,r) => sum + Number(r.hours), 0
      );

      return `
        <button
          type="button"
          class="reviewer-card ${selectedReviewerId === p.id ? "selected" : ""}"
          data-reviewer="${p.id}"
        >
          <span class="reviewer-avatar">
            ${esc(p.username.slice(0,1).toUpperCase())}
          </span>

          <span class="reviewer-card-main">
            <b>${esc(p.username)}</b>
            <small>
              ${recs.length}
              ${recs.length === 1 ? "day" : "days"}
              · ${fmt(hours)} audio hours
            </small>
          </span>

          <span class="reviewer-card-pay">
            ${money(hours * RATE)}
            <small>this month</small>
          </span>

          <i data-lucide="chevron-right"></i>
        </button>
      `;
    }).join("") || `
      <p class="empty">No reviewer accounts found.</p>
    `;

    icons();
  }

  // ADMIN INDIVIDUAL REVIEWER SUMMARY

  function renderReviewerDetail(id) {
    const person = teamProfiles.find(p => p.id === id);

    if (!person) return;

    selectedReviewerId = id;

    const records = teamRecords.filter(r =>
      r.user_id === id
    );

    const allHours = records.reduce(
      (sum,r) => sum + Number(r.hours), 0
    );

    $("reviewerDetail").classList.remove("hidden");

    $("selectedReviewerName").textContent = person.username;
    $("reviewerAllHours").textContent = fmt(allHours) + " hrs";
    $("reviewerAllPay").textContent = money(allHours * RATE);

    // Group the reviewer's records by month.

    const months = {};

    records.forEach(r => {
      const key = r.work_date.slice(0,7);

      if (!months[key]) {
        months[key] = {
          hours: 0,
          days: 0
        };
      }

      months[key].hours += Number(r.hours);
      months[key].days += 1;
    });

    const keys = Object.keys(months).sort(
      (a,b) => b.localeCompare(a)
    );

    $("reviewerMonthRows").innerHTML = keys.map(key => `
      <tr>
        <td>
          <button
            class="month-link"
            type="button"
            data-reviewer-month="${key}"
          >
            ${new Date(key+"-01T00:00:00").toLocaleDateString(
              "en-NG",
              { month:"long", year:"numeric" }
            )}
          </button>
        </td>

        <td>${months[key].days}</td>

        <td>${fmt(months[key].hours)} hrs</td>

        <td class="pay">
          ${money(months[key].hours * RATE)}
        </td>
      </tr>
    `).join("") || `
      <tr>
        <td colspan="4" class="empty">
          No work records yet.
        </td>
      </tr>
    `;

    // Show daily records for the selected month.

    const selectedMonth = $("monthFilter").value;

    const monthRecords = records
      .filter(r => r.work_date.startsWith(selectedMonth))
      .sort((a,b) => b.work_date.localeCompare(a.work_date));

    $("reviewerRecordsHeading").textContent =
      `Daily records · ${
        new Date(selectedMonth+"-01T00:00:00").toLocaleDateString(
          "en-NG",
          { month:"long", year:"numeric" }
        )
      }`;

    $("reviewerRecordRows").innerHTML = monthRecords.map(r => `
      <tr>
        <td><b>${pretty(r.work_date)}</b></td>
        <td>${fmt(r.hours)} hrs</td>
        <td class="pay">${money(Number(r.hours) * RATE)}</td>
        <td>${esc(r.note || "—")}</td>
      </tr>
    `).join("") || `
      <tr>
        <td colspan="4" class="empty">
          No records for this month.
        </td>
      </tr>
    `;

    renderReviewerList();
  }

  // REVIEWER DASHBOARD

  function render() {
    const list = monthRows();

    const total = list.reduce(
      (s,r) => s + Number(r.hours), 0
    );

    const achieved = list.filter(
      r => Number(r.hours) >= TARGET
    ).length;

    $("totalHours").innerHTML =
      fmt(total) + ' <small>hrs</small>';

    $("daysWorked").textContent = list.length;
    $("achieved").textContent = achieved;
    $("missed").textContent = list.length - achieved;

    $("recordCount").textContent =
      `${list.length} ${list.length === 1 ? "record" : "records"}`;

    $("recordsRows").innerHTML = list.map(r => {
      const h = Number(r.hours);
      const rem = Math.max(0, TARGET - h);

      return `
        <tr>
          <td><b>${pretty(r.work_date)}</b></td>
          <td><b>${fmt(h)} hrs</b></td>
          <td>4.00 hrs</td>
          <td>
            <span class="status ${h >= TARGET ? "ok" : "low"}">
              ${h >= TARGET ? "Target met" : "Below target"}
            </span>
          </td>
          <td>${fmt(rem)} hrs</td>
          <td>
            <button
              class="icon-btn"
              data-edit="${r.id}"
              title="Edit record"
              aria-label="Edit record"
            >
              <i data-lucide="pencil"></i>
            </button>

            <button
              class="icon-btn danger"
              data-delete="${r.id}"
              title="Delete record"
              aria-label="Delete record"
            >
              <i data-lucide="trash-2"></i>
            </button>
          </td>
        </tr>
      `;
    }).join("") || `
      <tr>
        <td colspan="6" class="empty">
          No records for this month yet.
        </td>
      </tr>
    `;

    const rec = rows.find(r => r.work_date === today());
    const h = Number(rec?.hours || 0);
    const rem = Math.max(0, TARGET - h);

    $("progressDate").textContent = pretty(today());
    $("todayHours").textContent = fmt(h);

    $("progressFill").style.width =
      Math.min(100, h / TARGET * 100) + "%";

    $("progressStatus").textContent =
      h >= TARGET
        ? "Daily target achieved"
        : rec
          ? `${fmt(rem)} hours remaining to target.`
          : "No record yet — 4.00 hours to target.";

    $("progressNote").textContent =
      rec?.note || "Save a daily record to track progress.";

    icons();
  }

  // SAVE REVIEWER WORK

  async function saveRecord(e) {
    e.preventDefault();

    if (profile?.role !== "reviewer") return;

    const date = $("workDate").value;
    const hours = Number($("hours").value);
    const note = $("note").value.trim();

    if (
      !date ||
      !Number.isFinite(hours) ||
      hours <= 0 ||
      hours > 24
    ) {
      $("formMessage").textContent =
        "Enter a valid date and hours between 0.01 and 24.";
      return;
    }

    const payload = {
      user_id: user.id,
      work_date: date,
      hours,
      note
    };

    const btn = $("saveRecord");
    btn.disabled = true;

    try {
      const query = editingId
        ? db.from("work_records")
            .update({ work_date:date, hours, note })
            .eq("id", editingId)
            .eq("user_id", user.id)
        : db.from("work_records")
            .upsert(payload, {
              onConflict:"user_id,work_date"
            });

      const { error } = await query;

      if (error) throw error;

      $("recordForm").reset();
      $("workDate").value = today();

      editingId = null;

      $("formHeading").textContent = "Record your work";

      $("saveRecord").innerHTML =
        'Save daily record <i data-lucide="arrow-right"></i>';

      $("cancelEdit").classList.add("hidden");

      await loadRows();
      render();

      $("formMessage").textContent = "Daily record saved.";

    } catch (err) {
      $("formMessage").textContent = errorText(err);

    } finally {
      btn.disabled = false;
      icons();
    }
  }

  // DELETE REVIEWER WORK

  async function deleteRecord(id) {
    if (profile?.role !== "reviewer") return;

    if (!confirm("Delete this daily record?")) return;

    const { error } = await db
      .from("work_records")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      toast(error.message, true);
      return;
    }

    await loadRows();
    render();

    toast("Record deleted.");
  }

  // EVENT LISTENERS

  $("loginForm").addEventListener("submit", login);
  $("logout").addEventListener("click", logout);

  $("recordForm").addEventListener("submit", saveRecord);

  $("monthFilter").addEventListener("change", async () => {
    if (profile?.role === "admin") {
      try {
        await loadAdminData();
      } catch (e) {
        toast(errorText(e), true);
      }
    }
  });

  $("reviewerMonthFilter").addEventListener("change", render);

  $("reviewerList").addEventListener("click", e => {
    const card = e.target.closest("[data-reviewer]");

    if (card) {
      renderReviewerDetail(card.dataset.reviewer);
    }
  });

  $("reviewerMonthRows").addEventListener("click", e => {
    const button = e.target.closest("[data-reviewer-month]");

    if (button) {
      $("monthFilter").value = button.dataset.reviewerMonth;

      loadAdminData().catch(err =>
        toast(errorText(err), true)
      );
    }
  });

  $("recordsRows").addEventListener("click", async e => {
    const edit = e.target.closest("[data-edit]");
    const del = e.target.closest("[data-delete]");

    if (del) {
      await deleteRecord(del.dataset.delete);
      return;
    }

    if (edit) {
      const r = rows.find(x => x.id === edit.dataset.edit);

      if (!r) return;

      editingId = r.id;

      $("workDate").value = r.work_date;
      $("hours").value = r.hours;
      $("note").value = r.note || "";

      $("formHeading").textContent = "Edit daily record";
      $("saveRecord").textContent = "Update record";
      $("cancelEdit").classList.remove("hidden");

      window.scrollTo({
        top:0,
        behavior:"smooth"
      });
    }
  });

  $("cancelEdit").addEventListener("click", () => {
    editingId = null;

    $("recordForm").reset();
    $("workDate").value = today();

    $("formHeading").textContent = "Record your work";

    $("saveRecord").innerHTML =
      'Save daily record <i data-lucide="arrow-right"></i>';

    $("cancelEdit").classList.add("hidden");

    icons();
  });

  // INITIAL PAGE SETUP

  $("year").textContent = new Date().getFullYear();

  $("monthFilter").value = monthNow();
  $("reviewerMonthFilter").value = monthNow();
  $("workDate").value = today();

  showApp(false);
})();
