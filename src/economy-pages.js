import { getCurrentSession, logout } from "./auth.js";
import { APP_URL, ROUTES } from "./config.js";
import { gameRPC, gameRows, getMyResources, gameNumber, gameGold, escapeGameHTML } from "./game-api.js";
import { initSoundEffects, playSound } from "./sound.js";

const page = document.body.dataset.economyPage;
const root = document.querySelector("#economy-page-content");
const message = document.querySelector("#economy-message");
const logoutButton = document.querySelector("#logout-button");
let session = null;
let resources = null;
let busy = false;
let bankAccountBalance = 0;

const labels = {
  banking: ["Banking", "Kelola Koin Emas, rekening, dan transaksi."],
  business: ["Business", "Bangun perusahaan dan kembangkan operasionalnya."],
  properties: ["Properties", "Beli dan kelola aset properti milikmu."]
};

function navigate(path) { location.assign(new URL(path, APP_URL).toString()); }
function notify(text, error = false) {
  message.textContent = text;
  message.hidden = false;
  message.classList.toggle("error", error);
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => { message.hidden = true; }, 4200);
}
function esc(value) { return escapeGameHTML(value); }
function card(title, body, kicker = "LIFE SYSTEM") {
  return '<article class="game-page-card"><span class="section-kicker">' + kicker + '</span><h3>' + title + '</h3>' + body + '</article>';
}
function stat(label, value) {
  return '<div class="game-page-stat"><span>' + label + '</span><strong>' + value + '</strong></div>';
}
async function refreshResources() {
  resources = await getMyResources(session);
}
async function loadBanking() {
  await refreshResources();
  const id = encodeURIComponent(session.user.id);
  const [bank, history] = await Promise.all([
    gameRows(session, "/rest/v1/player_bank_accounts?select=account_number,balance&user_id=eq." + id),
    gameRows(session, "/rest/v1/economy_transactions?select=transaction_type,amount,description,created_at&user_id=eq." + id + "&order=created_at.desc&limit=30")
  ]);
  const account = bank[0] || { account_number: "Belum tersedia", balance: 0 };
  bankAccountBalance = Number(account.balance || 0);
  root.innerHTML =
    '<section class="game-page-hero"><span class="section-kicker">PERSONAL FINANCE</span><h2>Banking</h2><p>Rekening dan dompet virtual. Semua perpindahan saldo diproses oleh fungsi database yang memeriksa kepemilikan dan saldo.</p></section>' +
    '<div class="game-page-grid">' +
    card("Dompet", stat("Saldo dompet", '<span class="game-gold">' + gameGold(resources.gold_coins) + '</span>') + stat("Energi", gameNumber(resources.energy) + " / " + gameNumber(resources.max_energy)), "WALLET") +
    card("Rekening bank", stat("Nomor rekening", esc(account.account_number)) + stat("Saldo bank", '<span class="game-gold">' + gameGold(account.balance) + '</span>'), "BANK ACCOUNT") +
    card("Setor Koin Emas", '<form class="game-page-form" id="deposit-form"><label>Jumlah<input name="amount" type="number" min="1" max="100000000" required></label><button class="game-page-button">Setor ke bank</button></form>') +
    card("Tarik Koin Emas", '<form class="game-page-form" id="withdraw-form"><label>Jumlah<input name="amount" type="number" min="1" max="100000000" required></label><button class="game-page-button secondary">Tarik ke dompet</button></form>') +
    card("Transfer pemain", '<form class="game-page-form" id="transfer-form"><label>Username penerima<input name="username" minlength="3" maxlength="20" required></label><label>Jumlah<input name="amount" type="number" min="1" max="10000000" required></label><button class="game-page-button">Kirim transfer</button></form>') +
    card("Riwayat transaksi", history.length ? '<div class="game-page-list">' + history.map(row => '<div class="game-page-row"><div class="game-page-row-main"><strong>' + esc(row.description || row.transaction_type) + '</strong><small>' + new Date(row.created_at).toLocaleString() + '</small></div><span class="game-page-row-value">' + gameGold(row.amount) + '</span></div>').join("") + '</div>' : '<div class="game-page-empty">Belum ada transaksi.</div>', "TRANSACTION HISTORY") +
    '</div>';
  document.querySelector("#deposit-form").addEventListener("submit", e => transferForm(e, "bank_deposit", "p_amount"));
  document.querySelector("#withdraw-form").addEventListener("submit", e => transferForm(e, "bank_withdraw", "p_amount"));
  document.querySelector("#transfer-form").addEventListener("submit", async e => {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    await runAction(() => gameRPC(session, "bank_transfer", {p_recipient_username:String(f.get("username")).trim(),p_amount:Number(f.get("amount"))}), "Transfer berhasil.");
  });
}
async function validateWalletAmount(amount, action) {
  await refreshResources();
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    notify("Masukkan jumlah Koin Emas berupa bilangan bulat lebih dari 0.", true);
    return false;
  }
  if (amount > resources.gold_coins) {
    notify("Saldo dompet tidak cukup. Kamu memiliki " + gameGold(resources.gold_coins) + ".", true);
    return false;
  }
  return true;
}

async function transferForm(event, rpc, key) {
  event.preventDefault();
  const amount = Number(new FormData(event.currentTarget).get("amount"));
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    notify("Masukkan jumlah Koin Emas berupa bilangan bulat lebih dari 0.", true);
    return;
  }

  if (rpc === "bank_deposit") {
    if (!await validateWalletAmount(amount, "deposit")) return;
  } else if (rpc === "bank_withdraw") {
    const id = encodeURIComponent(session.user.id);
    const accounts = await gameRows(session, "/rest/v1/player_bank_accounts?select=balance&user_id=eq." + id);
    bankAccountBalance = Number(accounts[0]?.balance || 0);
    if (amount > bankAccountBalance) {
      notify("Saldo rekening bank tidak cukup. Saldo bank kamu " + gameGold(bankAccountBalance) + ".", true);
      return;
    }
  }

  await runAction(() => gameRPC(session, rpc, {[key]:amount}), rpc === "bank_deposit" ? "Setoran berhasil." : "Penarikan berhasil.");
}
async function loadBusiness() {
  await refreshResources();
  const id = encodeURIComponent(session.user.id);
  const [owned, employeeRows, activity] = await Promise.all([
    gameRows(session, "/rest/v1/businesses?select=id,name,category,description,level,experience,treasury,total_revenue,total_expenses,is_active&owner_user_id=eq." + id + "&limit=1"),
    gameRows(session, "/rest/v1/business_employees?select=id,business_id,user_id,wage_per_10_energy,status,hired_at&user_id=eq." + id + "&status=eq.active"),
    gameRows(session, "/rest/v1/business_activity_history?select=activity_type,energy_spent,xp_earned,gold_amount,description,created_at&user_id=eq." + id + "&order=created_at.desc&limit=20")
  ]);
  const business = owned[0] || null;
  const employee = employeeRows[0] || null;
  let details = '<div class="game-page-empty">Kamu belum memiliki perusahaan. Biaya pendirian: 500 Koin Emas. Persyaratan: level 2.</div>';
  if (business) {
    const net = Number(business.total_revenue) - Number(business.total_expenses);
    details = stat("Kategori", esc(business.category)) + stat("Level perusahaan", gameNumber(business.level)) + stat("Kas perusahaan", gameGold(business.treasury)) + stat("Pendapatan total", gameGold(business.total_revenue)) + stat("Pengeluaran total", gameGold(business.total_expenses)) + stat("Selisih pendapatan", gameGold(net)) +
      '<div class="game-page-actions"><button class="game-page-button" id="work-business">Bekerja di perusahaan</button><button class="game-page-button secondary" id="withdraw-profit">Tarik keuntungan</button></div>' +
      '<form class="game-page-form" id="hire-form"><label>Username karyawan<input name="username" minlength="3" maxlength="20" required></label><label>Upah per 10 energi<input name="wage" type="number" min="1" max="100" value="5" required></label><button class="game-page-button">Rekrut karyawan</button></form>';
  }
  root.innerHTML = '<section class="game-page-hero"><span class="section-kicker">ENTREPRENEURSHIP</span><h2>Business</h2><p>Perusahaan, kas, karyawan, dan aktivitas operasional.</p></section><div class="game-page-grid">' +
    card("Dompet", stat("Koin Emas", '<span class="game-gold">' + gameGold(resources.gold_coins) + '</span>'), "PLAYER WALLET") +
    card("Perusahaan saya", details, "COMPANY OVERVIEW") +
    card("Bekerja sebagai karyawan", employee ? stat("Status", "Aktif") + stat("Upah / 10 energi", gameGold(employee.wage_per_10_energy)) + '<button class="game-page-button danger" id="leave-business">Keluar dari perusahaan</button>' : '<div class="game-page-empty">Kamu tidak bekerja di perusahaan pemain lain.</div>', "EMPLOYMENT") +
    card("Dirikan perusahaan", '<form class="game-page-form" id="found-form"><label>Nama perusahaan<input name="name" minlength="3" maxlength="40" required></label><label>Kategori<select name="category"><option value="restaurant">Restoran</option><option value="shop">Toko</option><option value="technology">Teknologi</option><option value="property">Properti</option><option value="transportation">Transportasi</option><option value="manufacturing">Manufaktur</option><option value="service">Jasa</option><option value="trade">Perdagangan</option></select></label><label>Deskripsi<textarea name="description" maxlength="240"></textarea></label><button class="game-page-button">Dirikan · 500 Koin Emas</button></form>', "STARTUP") +
    card("Aktivitas terbaru", activity.length ? '<div class="game-page-list">' + activity.map(a => '<div class="game-page-row"><div class="game-page-row-main"><strong>' + esc(a.description || a.activity_type) + '</strong><small>' + gameNumber(a.energy_spent) + ' energi · +' + gameNumber(a.xp_earned) + ' XP</small></div><span class="game-page-row-value">' + gameGold(a.gold_amount) + '</span></div>').join("") + '</div>' : '<div class="game-page-empty">Belum ada aktivitas perusahaan.</div>', "BUSINESS LOG") +
    '</div>';
  document.querySelector("#found-form").addEventListener("submit", async e => { e.preventDefault(); const f=new FormData(e.currentTarget); await runAction(()=>gameRPC(session,"create_my_business",{p_name:String(f.get("name")),p_category:String(f.get("category")),p_description:String(f.get("description")||"")}),"Perusahaan berhasil didirikan."); });
  if (business) {
    document.querySelector("#work-business")?.addEventListener("click",()=>runAction(()=>gameRPC(session,"work_my_business",{p_business_id:business.id}),"Sesi kerja perusahaan selesai."));
    document.querySelector("#withdraw-profit")?.addEventListener("click",()=>{const amount=Number(prompt("Jumlah Koin Emas yang ingin ditarik:"));if(Number.isSafeInteger(amount)&&amount>0)runAction(()=>gameRPC(session,"withdraw_business_profit",{p_amount:amount}),"Keuntungan berhasil ditarik.");});
    document.querySelector("#hire-form")?.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);await runAction(()=>gameRPC(session,"hire_business_employee",{p_username:String(f.get("username")),p_wage_per_10_energy:Number(f.get("wage"))}),"Karyawan berhasil direkrut.");});
  }
  document.querySelector("#leave-business")?.addEventListener("click",()=>runAction(()=>gameRPC(session,"leave_my_business",{}),"Kamu keluar dari perusahaan."));
}
async function loadProperties() {
  await refreshResources();
  const id=encodeURIComponent(session.user.id);
  const [catalog, owned]=await Promise.all([
    gameRows(session,"/rest/v1/property_catalog?select=id,code,name,property_type,country_code,description,price,min_level&is_active=eq.true&order=price.asc"),
    gameRows(session,"/rest/v1/player_properties?select=id,property_id,purchase_price,status,acquired_at&user_id=eq."+id+"&status=eq.owned&order=acquired_at.desc")
  ]);
  const ownIds=new Set(owned.map(x=>x.property_id));
  root.innerHTML='<section class="game-page-hero"><span class="section-kicker">REAL ESTATE</span><h2>Properties</h2><p>Katalog properti global. Setiap pembelian memeriksa saldo dan level di database.</p></section><div class="game-page-grid">'+
    card("Dompet",stat("Koin Emas",'<span class="game-gold">'+gameGold(resources.gold_coins)+'</span>'),"PLAYER WALLET")+
    card("Properti dimiliki",owned.length?'<div class="game-page-list">'+owned.map(item=>{const p=catalog.find(x=>x.id===item.property_id);return '<div class="game-page-row"><div class="game-page-row-main"><strong>'+esc(p?.name||"Properti")+'</strong><small>'+esc(p?.property_type||"")+'</small></div><span class="game-page-row-value">'+gameGold(item.purchase_price)+'</span></div>';}).join("")+'</div>':'<div class="game-page-empty">Belum ada properti.</div>',"MY ASSETS")+
    card("Katalog properti",'<div class="game-page-list">'+catalog.map(p=>'<div class="game-page-row"><div class="game-page-row-main"><strong>'+esc(p.name)+'</strong><small>'+esc(p.description||p.property_type)+' · Minimal level '+gameNumber(p.min_level)+'</small></div><div class="game-page-row-value">'+gameGold(p.price)+'<div><button class="game-page-button" data-buy-property="'+p.id+'" '+(ownIds.has(p.id)?"disabled":"")+'>'+(ownIds.has(p.id)?"Dimiliki":"Beli")+'</button></div></div></div>').join("")+'</div>',"PROPERTY MARKET")+
    '</div>';
  root.querySelectorAll("[data-buy-property]").forEach(button=>button.addEventListener("click",()=>runAction(()=>gameRPC(session,"buy_property",{p_property_id:button.dataset.buyProperty}),"Properti berhasil dibeli.")));
}
async function runAction(action, success) {
  if(busy)return;
  busy=true;
  root.querySelectorAll("button").forEach(b=>b.disabled=true);
  try { await action(); await (page==="banking"?loadBanking():page==="business"?loadBusiness():loadProperties()); notify(success); playSound("success"); }
  catch(error){notify(error.message||"Aksi gagal.",true);playSound("error");}
  finally{busy=false;}
}
async function init() {
  try {
    session=await getCurrentSession();
    if(!session?.user){navigate(ROUTES.login);return;}
    if(page==="banking")await loadBanking();
    else if(page==="business")await loadBusiness();
    else await loadProperties();
  } catch(error){root.innerHTML='<div class="game-page-empty">Halaman gagal dimuat: '+esc(error.message)+'</div>';}
}
logoutButton?.addEventListener("click",async()=>{await logout();navigate(ROUTES.home);});
initSoundEffects();
init();
