(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const TARGET = 4, RATE = 6000;
  const config = window.GTECH_CONFIG || {};
  const configured = config.SUPABASE_URL && config.SUPABASE_ANON_KEY &&
    !config.SUPABASE_URL.includes("PASTE_") && !config.SUPABASE_ANON_KEY.includes("PASTE_");
  const db = configured && window.supabase ? window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY) : null;
  let user = null, profile = null, rows = [], editingId = null;
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
  const monthNow = () => today().slice(0,7);
  const fmt = n => Number(n || 0).toFixed(2);
  const money = n => "₦" + Math.round(n).toLocaleString("en-NG");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const pretty = d => new Date(d+"T00:00:00").toLocaleDateString("en-NG",{day:"numeric",month:"short",year:"numeric"});
  const monthRows = () => rows.filter(r => r.work_date.startsWith($("monthFilter").value)).sort((a,b)=>b.work_date.localeCompare(a.work_date));
  function toast(msg, error=false){$("toast").textContent=msg;$("toast").className="toast show"+(error?" error":"");setTimeout(()=>$("toast").className="toast",3500);}
  function icons(){ if(window.lucide) window.lucide.createIcons(); }
  function showApp(on){$("loginView").classList.toggle("hidden",on);$("appView").classList.toggle("hidden",!on);}
  function errorText(e){return e?.message || "Something went wrong. Please try again.";}
  async function login(e){
    e.preventDefault(); $("loginError").textContent="";
    if(!db){$("loginError").textContent="Connect your Supabase project first. Follow the SETUP guide.";return;}
    const username=$("username").value.trim().toLowerCase(), password=$("password").value;
    const email=`${username}@gtech-audio-tracker.com`;
    const btn=$("loginForm").querySelector("button");btn.disabled=true;btn.textContent="Signing in…";
    try{
      const {data,error}=await db.auth.signInWithPassword({email,password}); if(error) throw error;
      user=data.user;
      const {data:p,error:pe}=await db.from("profiles").select("username,role").eq("id",user.id).single(); if(pe) throw pe;
      profile=p; $("userName").textContent=p.username; $("password").value="";
      showApp(true); $("adminPanel").classList.toggle("hidden",p.role!=="admin");
      $("monthFilter").value=monthNow(); $("workDate").value=today(); await loadRows();
      if(p.role==="admin") await loadTeam();
      render(); icons();
    }catch(err){$("loginError").textContent=errorText(err);}
    finally{btn.disabled=false;btn.innerHTML='Sign in <i data-lucide="arrow-right"></i>';icons();}
  }
  async function logout(){await db?.auth.signOut();user=null;profile=null;rows=[];showApp(false);}
  async function loadRows(){
    const {data,error}=await db.from("work_records").select("id,work_date,hours,note").eq("user_id",user.id).order("work_date",{ascending:false});
    if(error) throw error; rows=data||[];
  }
  async function loadTeam(){
    const month=$("monthFilter").value; $("adminMonth").textContent=month;
    const {data,error}=await db.from("admin_monthly_records").select("*").eq("month_key",month).order("username");
    if(error) throw error;
    const people=data||[], hrs=people.reduce((s,r)=>s+Number(r.total_hours),0), pay=hrs*RATE, days=people.reduce((s,r)=>s+Number(r.days_worked),0);
    $("teamHours").textContent=fmt(hrs)+" hrs";$("teamPay").textContent=money(pay);$("teamDays").textContent=days;
    $("teamRows").innerHTML=people.map(p=>`<tr><td><b>${esc(p.username)}</b></td><td>${p.days_worked}</td><td>${fmt(p.total_hours)} hrs</td><td class="pay">${money(Number(p.total_hours)*RATE)}</td></tr>`).join("") || `<tr><td colspan="4" class="empty">No team records for this month.</td></tr>`;
    $("teamDetails").innerHTML=people.flatMap(p=>(p.records||[]).map(r=>({...r,username:p.username}))).sort((a,b)=>b.work_date.localeCompare(a.work_date)).map(r=>`<tr><td>${esc(r.username)}</td><td>${pretty(r.work_date)}</td><td>${fmt(r.hours)} hrs</td><td class="pay">${money(Number(r.hours)*RATE)}</td><td>${esc(r.note||"—")}</td></tr>`).join("") || `<tr><td colspan="5" class="empty">No daily records for this month.</td></tr>`;
  }
  function render(){
    const list=monthRows(), total=list.reduce((s,r)=>s+Number(r.hours),0), achieved=list.filter(r=>Number(r.hours)>=TARGET).length;
    $("totalHours").innerHTML=fmt(total)+' <small>hrs</small>';$("daysWorked").textContent=list.length;$("achieved").textContent=achieved;$("missed").textContent=list.length-achieved;
    $("recordCount").textContent=`${list.length} ${list.length===1?"record":"records"}`;
    $("recordsRows").innerHTML=list.map(r=>{const h=Number(r.hours),rem=Math.max(0,TARGET-h);return `<tr><td><b>${pretty(r.work_date)}</b></td><td><b>${fmt(h)} hrs</b></td><td>4.00 hrs</td><td><span class="status ${h>=TARGET?"ok":"low"}">${h>=TARGET?"Target met":"Below target"}</span></td><td>${fmt(rem)} hrs</td><td><button class="icon-btn" data-edit="${r.id}" title="Edit record" aria-label="Edit record"><i data-lucide="pencil"></i></button><button class="icon-btn danger" data-delete="${r.id}" title="Delete record" aria-label="Delete record"><i data-lucide="trash-2"></i></button></td></tr>`}).join("") || `<tr><td colspan="6" class="empty">No records for this month yet.</td></tr>`;
    const rec=rows.find(r=>r.work_date===today()), h=Number(rec?.hours||0), rem=Math.max(0,TARGET-h);
    $("progressDate").textContent=pretty(today());$("todayHours").textContent=fmt(h);$("progressFill").style.width=Math.min(100,h/TARGET*100)+"%";
    $("progressStatus").textContent=h>=TARGET?"Daily target achieved":rec?`${fmt(rem)} hours remaining to target.`:"No record yet — 4.00 hours to target.";
    $("progressNote").textContent=rec?.note||"Save a daily record to track progress.";
    icons();
  }
  async function saveRecord(e){
    e.preventDefault();const date=$("workDate").value,hours=Number($("hours").value),note=$("note").value.trim();
    if(!date||!Number.isFinite(hours)||hours<=0||hours>24){$("formMessage").textContent="Enter a valid date and hours between 0.01 and 24.";return;}
    const payload={user_id:user.id,work_date:date,hours,note};
    const btn=$("saveRecord");btn.disabled=true;
    try{
      const query=editingId?db.from("work_records").update({work_date:date,hours,note}).eq("id",editingId).eq("user_id",user.id):db.from("work_records").upsert(payload,{onConflict:"user_id,work_date"});
      const {error}=await query;if(error)throw error;
      $("recordForm").reset();$("workDate").value=today();editingId=null;$("formHeading").textContent="Record your work";$("saveRecord").innerHTML='Save daily record <i data-lucide="arrow-right"></i>';$("cancelEdit").classList.add("hidden");
      await loadRows();render();if(profile.role==="admin")await loadTeam();$("formMessage").textContent="Daily record saved.";
    }catch(err){$("formMessage").textContent=errorText(err);}
    finally{btn.disabled=false;icons();}
  }
  async function deleteRecord(id){
    if(!confirm("Delete this daily record?"))return;
    const {error}=await db.from("work_records").delete().eq("id",id).eq("user_id",user.id);
    if(error){toast(error.message,true);return;} await loadRows();render();toast("Record deleted."); 
  }
  $("loginForm").addEventListener("submit",login);
  $("logout").addEventListener("click",logout);
  $("recordForm").addEventListener("submit",saveRecord);
  $("monthFilter").addEventListener("change",async()=>{render();if(profile?.role==="admin")try{await loadTeam()}catch(e){toast(errorText(e),true)}});
  $("recordsRows").addEventListener("click",async e=>{
    const edit=e.target.closest("[data-edit]"), del=e.target.closest("[data-delete]");
    if(del){await deleteRecord(del.dataset.delete);return;}
    if(edit){const r=rows.find(x=>x.id===edit.dataset.edit);if(!r)return;editingId=r.id;$("workDate").value=r.work_date;$("hours").value=r.hours;$("note").value=r.note||"";$("formHeading").textContent="Edit daily record";$("saveRecord").textContent="Update record";$("cancelEdit").classList.remove("hidden");window.scrollTo({top:0,behavior:"smooth"});}
  });
  $("cancelEdit").addEventListener("click",()=>{editingId=null;$("recordForm").reset();$("workDate").value=today();$("formHeading").textContent="Record your work";$("saveRecord").innerHTML='Save daily record <i data-lucide="arrow-right"></i>';$("cancelEdit").classList.add("hidden");icons();});
  $("year").textContent=new Date().getFullYear();$("monthFilter").value=monthNow();$("workDate").value=today();
  showApp(false);
})();