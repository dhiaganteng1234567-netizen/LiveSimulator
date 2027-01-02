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
  message.setAttribute("role", error ? "alert" : "status");
  message.classList.toggle("error", error);
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => { message.hidden = true; }, 4800);
}
function friendlyError(error) {
  const code = String(error?.message || "");
  const messages = {
    INSUFFICIENT_WALLET_BALANCE: "Saldo dompet tidak cukup untuk transaksi ini.",
    INSUFFICIENT_BANK_BALANCE: "Saldo rekening bank tidak cukup untuk penarikan tersebut.",
    INSUFFICIENT_BUSINESS_TREASURY: "Kas perusahaan tidak cukup untuk penarikan tersebut.",
    PROPERTY_ALREADY_OWNED: "Properti ini sudah ada di portofoliomu.",
    PROPERTY_LEVEL_REQUIREMENT: "Level pemain belum memenuhi persyaratan properti.",
    PROPERTY_NOT_FOUND: "Properti tidak tersedia atau sudah dinonaktifkan.",
    BUSINESS_ALREADY_OWNED: "Kamu sudah memiliki perusahaan.",
    BUSINESS_LEVEL_REQUIREMENT: "Kamu harus mencapai level 2 untuk mendirikan perusahaan.",
    BUSINESS_EMPLOYEE_LIMIT: "Perusahaan sudah mencapai batas 8 karyawan.",
    PLAYER_ALREADY_EMPLOYED: "Pemain tersebut sudah bekerja di perusahaan lain.",
    PLAYER_NOT_FOUND: "Username pemain tidak ditemukan.",
    RECIPIENT_NOT_FOUND: "Username penerima tidak ditemukan.",
    CANNOT_TRANSFER_TO_SELF: "Kamu tidak bisa mengirim Koin Emas ke akun sendiri.",
    INVALID_AMOUNT: "Jumlah harus bilangan bulat lebih dari 0.",
    NEED_TEN_ENERGY: "Energi minimal 10 diperlukan untuk menjalankan sesi kerja."
  };
  return messages[code] || code || "Aksi gagal. Periksa koneksi lalu coba lagi.";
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
  const account = bank[0] || {account_number: "Belum tersedia", balance: 0};
  bankAccountBalance = Number(account.balance || 0);
  const walletBalance = Number(resources.gold_coins || 0);
  const transactionMarkup = history.length
    ? '<div class="bank-transaction-list">' + history.map(row => {
        const type = String(row.transaction_type || "Transaksi").replace(/_/g, " ");
        return '<div class="bank-transaction-row"><span class="bank-transaction-icon">↔</span><div class="bank-transaction-main"><strong>' + esc(row.description || type) + '</strong><small>' + esc(type) + ' · ' + new Date(row.created_at).toLocaleString("id-ID") + '</small></div><b>' + gameGold(row.amount) + '</b></div>';
      }).join("") + '</div>'
    : '<div class="game-page-empty">Belum ada transaksi. Setoran, penarikan, dan transfer akan tercatat di sini.</div>';

  root.innerHTML =
    '<section class="game-page-hero banking-hero"><span class="section-kicker">PERSONAL FINANCE · PART 10</span><h2>Kelola keuangan dengan cermat.</h2><p>Dompet dan rekening bank terhubung. Setiap transaksi memakai validasi saldo dan dicatat di riwayat akun.</p><div class="game-hero-metrics"><div><small>DOMPET</small><strong>' + gameGold(walletBalance) + '</strong></div><div><small>REKENING BANK</small><strong>' + gameGold(bankAccountBalance) + '</strong></div></div></section>' +
    '<div class="game-page-grid">' +
      card("Dompet pemain", stat("Saldo tersedia", '<span class="game-gold">' + gameGold(walletBalance) + '</span>') + stat("Energi", gameNumber(resources.energy) + " / " + gameNumber(resources.max_energy)), "PLAYER WALLET") +
      card("Rekening pribadi", stat("Nomor rekening", esc(account.account_number)) + stat("Saldo bank", '<span class="game-gold">' + gameGold(bankAccountBalance) + '</span>'), "BANK ACCOUNT") +
      card("Setor ke bank", '<p class="game-card-description">Pindahkan Koin Emas dari dompet ke rekening. Jumlah tidak boleh melebihi saldo dompet.</p><form class="game-page-form" id="deposit-form"><label>Jumlah setoran<input name="amount" type="number" min="1" max="' + Math.max(0, Math.floor(walletBalance)) + '" step="1" inputmode="numeric" placeholder="Masukkan jumlah" required></label><small class="game-form-hint">Saldo dompet: ' + gameGold(walletBalance) + '</small><button class="game-page-button">Setor Koin Emas</button></form>') +
      card("Tarik dari bank", '<p class="game-card-description">Pindahkan saldo rekening kembali ke dompet. Penarikan di atas saldo bank akan ditolak.</p><form class="game-page-form" id="withdraw-form"><label>Jumlah penarikan<input name="amount" type="number" min="1" max="' + Math.max(0, Math.floor(bankAccountBalance)) + '" step="1" inputmode="numeric" placeholder="Masukkan jumlah" required></label><small class="game-form-hint">Saldo rekening: ' + gameGold(bankAccountBalance) + '</small><button class="game-page-button secondary">Tarik Koin Emas</button></form>') +
      card("Transfer ke pemain", '<p class="game-card-description">Kirim Koin Emas ke username pemain lain. Pastikan username dan jumlah sudah benar.</p><form class="game-page-form" id="transfer-form"><label>Username penerima<input name="username" minlength="3" maxlength="20" pattern="[a-z0-9_]{3,20}" placeholder="username_pemain" required></label><label>Jumlah transfer<input name="amount" type="number" min="1" max="' + Math.max(0, Math.floor(walletBalance)) + '" step="1" inputmode="numeric" placeholder="Masukkan jumlah" required></label><small class="game-form-hint">Saldo dompet: ' + gameGold(walletBalance) + '</small><button class="game-page-button">Kirim transfer</button></form>') +
      card("Riwayat transaksi", transactionMarkup, "TRANSACTION HISTORY") +
    '</div>';

  document.querySelector("#deposit-form")?.addEventListener("submit", e => transferForm(e, "bank_deposit", "p_amount"));
  document.querySelector("#withdraw-form")?.addEventListener("submit", e => transferForm(e, "bank_withdraw", "p_amount"));
  document.querySelector("#transfer-form")?.addEventListener("submit", async e => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const amount = Number(f.get("amount"));
    if (!await validateWalletAmount(amount)) return;
    const username = String(f.get("username") || "").trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      notify("Username penerima harus 3–20 karakter: huruf kecil, angka, atau garis bawah.", true);
      return;
    }
    await runAction(
      () => gameRPC(session, "bank_transfer", {p_recipient_username: username, p_amount: amount}),
      "Transfer berhasil."
    );
  });
}
async function validateWalletAmount(amount) {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    notify("Jumlah harus berupa bilangan bulat lebih dari 0 Koin Emas.", true);
    return false;
  }
  await refreshResources();
  if (amount > Number(resources.gold_coins || 0)) {
    notify("Saldo dompet tidak cukup. Saldo tersedia: " + gameGold(resources.gold_coins) + ".", true);
    return false;
  }
  return true;
}

async function transferForm(event, rpc, key) {
  event.preventDefault();
  const amount = Number(new FormData(event.currentTarget).get("amount"));
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    notify("Jumlah harus berupa bilangan bulat lebih dari 0 Koin Emas.", true);
    return;
  }

  if (rpc === "bank_deposit") {
    if (!await validateWalletAmount(amount)) return;
  } else if (rpc === "bank_withdraw") {
    const id = encodeURIComponent(session.user.id);
    const accounts = await gameRows(session, "/rest/v1/player_bank_accounts?select=balance&user_id=eq." + id);
    bankAccountBalance = Number(accounts[0]?.balance || 0);
    if (amount > bankAccountBalance) {
      notify("Saldo rekening bank tidak cukup. Saldo tersedia: " + gameGold(bankAccountBalance) + ".", true);
      return;
    }
  }

  await runAction(
    () => gameRPC(session, rpc, {[key]: amount}),
    rpc === "bank_deposit" ? "Setoran berhasil." : "Penarikan berhasil."
  );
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
  const teamRows = business
    ? await gameRows(session, "/rest/v1/business_employees?select=id,user_id,wage_per_10_energy,hired_at&business_id=eq." + business.id + "&status=eq.active&order=hired_at.asc")
    : [];
  const teamIds = teamRows.map(row => row.user_id);
  const teamProfiles = teamIds.length
    ? await gameRows(session, "/rest/v1/profiles?select=id,username,display_name&id=in.(" + teamIds.join(",") + ")")
    : [];
  const profileById = new Map(teamProfiles.map(profile => [profile.id, profile]));
  const teamMarkup = teamRows.length
    ? '<div class="business-team-list">' + teamRows.map(row => {
        const profile = profileById.get(row.user_id) || {};
        return '<div class="business-team-row"><div><strong>' + esc(profile.display_name || profile.username || "Pemain") + '</strong><small>@' + esc(profile.username || "unknown") + ' · ' + gameGold(row.wage_per_10_energy) + ' / 10 energi</small></div><button class="game-page-button danger compact" data-end-employee="' + row.id + '">Akhiri kontrak</button></div>';
      }).join("") + '</div>'
    : '<div class="game-page-empty compact-empty">Belum ada karyawan aktif. Rekrut pemain untuk memperbesar kapasitas operasional.</div>';
  const categories = {
    restaurant: "Restoran", shop: "Toko", technology: "Teknologi",
    property: "Properti", transportation: "Transportasi",
    manufacturing: "Manufaktur", service: "Jasa", trade: "Perdagangan"
  };
  let details = '<div class="game-page-empty">Belum ada perusahaan. Dirikan perusahaan pertamamu dengan biaya 500 Koin Emas. Persyaratan level 2 diperiksa oleh database.</div>';
  if (business) {
    const revenue = Number(business.total_revenue || 0);
    const expenses = Number(business.total_expenses || 0);
    const treasury = Number(business.treasury || 0);
    const net = revenue - expenses;
    const progress = Math.max(0, Math.min(100, Number(business.experience || 0)));
    details =
      '<div class="business-identity"><span class="business-emblem">▥</span><div><strong>' + esc(business.name) + '</strong><small>' + esc(categories[business.category] || business.category) + (business.is_active ? ' · Beroperasi' : ' · Nonaktif') + '</small></div></div>' +
      stat("Level perusahaan", gameNumber(business.level)) +
      '<div class="business-progress"><div><span>Pengalaman perusahaan</span><strong>' + gameNumber(business.experience) + '</strong></div><div class="business-progress-track"><span style="width:' + progress + '%"></span></div></div>' +
      '<div class="business-finance-grid">' +
        '<div><small>KAS PERUSAHAAN</small><strong>' + gameGold(treasury) + '</strong></div>' +
        '<div><small>PENDAPATAN TOTAL</small><strong>' + gameGold(revenue) + '</strong></div>' +
        '<div><small>PENGELUARAN TOTAL</small><strong>' + gameGold(expenses) + '</strong></div>' +
        '<div><small>HASIL BERSIH</small><strong>' + gameGold(net) + '</strong></div>' +
      '</div>' +
      '<div class="game-page-actions"><button class="game-page-button" id="work-business">Mulai sesi kerja</button></div>' +
      '<form class="game-page-form" id="withdraw-business-form"><label>Tarik keuntungan ke dompet<input name="amount" type="number" min="1" step="1" max="' + Math.max(0, Math.floor(treasury)) + '" placeholder="Jumlah Koin Emas" required></label><small class="game-form-hint">Maksimal tersedia: ' + gameGold(treasury) + '</small><button class="game-page-button secondary">Tarik keuntungan</button></form>' +
      '<div class="game-page-subheading">Tim perusahaan · ' + gameNumber(teamRows.length) + '/8</div>' +
      teamMarkup +
      '<form class="game-page-form" id="hire-form"><label>Username karyawan<input name="username" minlength="3" maxlength="20" pattern="[a-z0-9_]{3,20}" placeholder="username_pemain" required></label><label>Upah per 10 energi<input name="wage" type="number" min="1" max="30" step="1" value="5" required></label><small class="game-form-hint">Upah 1–30 Koin Emas untuk setiap 10 energi kerja.</small><button class="game-page-button" ' + (teamRows.length >= 8 ? 'disabled' : '') + '>Rekrut karyawan</button></form>';
  }
  root.innerHTML =
    '<section class="game-page-hero business-hero"><span class="section-kicker">ENTREPRENEURSHIP · PART 11</span><h2>Bangun perusahaanmu.</h2><p>Kelola modal, operasional, tim, dan keuntungan. Setiap sesi kerja memakai energi dan diproses melalui database.</p><div class="game-hero-metrics"><div><small>DOMPET</small><strong>' + gameGold(resources.gold_coins) + '</strong></div><div><small>STATUS</small><strong>' + (business ? 'Pemilik usaha' : 'Calon pengusaha') + '</strong></div></div></section>' +
    '<div class="game-page-grid">' +
      card("Perusahaan saya", details, "COMPANY MANAGEMENT") +
      card("Status pekerjaan", employee ? stat("Status", "Karyawan aktif") + stat("Upah per 10 energi", gameGold(employee.wage_per_10_energy)) + '<button class="game-page-button danger" id="leave-business">Keluar dari perusahaan</button>' : '<div class="game-page-empty">Kamu belum bekerja di perusahaan pemain lain.</div>', "EMPLOYMENT") +
      card("Dirikan perusahaan", '<p class="game-card-description">Pilih bidang usaha dan tentukan identitas perusahaan. Modal pendirian: 500 Koin Emas.</p><form class="game-page-form" id="found-form"><label>Nama perusahaan<input name="name" minlength="3" maxlength="40" placeholder="Contoh: Nusantara Digital" required></label><label>Bidang usaha<select name="category"><option value="restaurant">Restoran</option><option value="shop">Toko</option><option value="technology">Teknologi</option><option value="property">Properti</option><option value="transportation">Transportasi</option><option value="manufacturing">Manufaktur</option><option value="service">Jasa</option><option value="trade">Perdagangan</option></select></label><label>Deskripsi<textarea name="description" maxlength="240" placeholder="Jelaskan usaha yang kamu bangun..."></textarea></label><button class="game-page-button">Dirikan perusahaan · 500</button></form>', "START A COMPANY") +
      card("Aktivitas perusahaan", activity.length ? '<div class="game-page-list">' + activity.map(a => '<div class="game-page-row"><div class="game-page-row-main"><strong>' + esc(a.description || a.activity_type) + '</strong><small>' + gameNumber(a.energy_spent) + ' energi · +' + gameNumber(a.xp_earned) + ' XP</small></div><span class="game-page-row-value">' + gameGold(a.gold_amount) + '</span></div>').join("") + '</div>' : '<div class="game-page-empty">Aktivitas perusahaan akan muncul di sini setelah kamu menjalankan sesi kerja.</div>', "BUSINESS ACTIVITY") +
    '</div>';

  document.querySelector("#found-form")?.addEventListener("submit", async e => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await refreshResources();
    if (Number(resources.gold_coins) < 500) {
      notify("Modal tidak cukup. Kamu membutuhkan 500 Koin Emas.", true);
      return;
    }
    await runAction(() => gameRPC(session, "create_my_business", {
      p_name: String(f.get("name")).trim(),
      p_category: String(f.get("category")),
      p_description: String(f.get("description") || "").trim()
    }), "Perusahaan berhasil didirikan.");
  });

  if (business) {
    document.querySelector("#work-business")?.addEventListener("click", () =>
      runAction(() => gameRPC(session, "work_my_business", {p_business_id: business.id}), "Sesi kerja perusahaan selesai.")
    );
    root.querySelectorAll("[data-end-employee]").forEach(button => {
      button.addEventListener("click", () => runAction(
        () => gameRPC(session, "end_business_employee", {p_employee_id: button.dataset.endEmployee}),
        "Kontrak karyawan telah diakhiri."
      ));
    });
    document.querySelector("#withdraw-business-form")?.addEventListener("submit", async e => {
      e.preventDefault();
      const amount = Number(new FormData(e.currentTarget).get("amount"));
      if (!Number.isSafeInteger(amount) || amount <= 0) {
        notify("Masukkan jumlah penarikan berupa bilangan bulat lebih dari 0.", true);
        return;
      }
      if (amount > Number(business.treasury || 0)) {
        notify("Kas perusahaan tidak cukup. Saldo kas: " + gameGold(business.treasury) + ".", true);
        return;
      }
      await runAction(() => gameRPC(session, "withdraw_business_profit", {p_amount: amount}), "Keuntungan berhasil ditarik.");
    });
    document.querySelector("#hire-form")?.addEventListener("submit", async e => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const wage = Number(f.get("wage"));
      if (!Number.isSafeInteger(wage) || wage < 1 || wage > 30) {
        notify("Upah harus berupa bilangan bulat antara 1–30.", true);
        return;
      }
      await runAction(() => gameRPC(session, "hire_business_employee", {
        p_username: String(f.get("username")).trim().toLowerCase(),
        p_wage_per_10_energy: wage
      }), "Permintaan rekrutmen berhasil diproses.");
    });
  }
  document.querySelector("#leave-business")?.addEventListener("click", () =>
    runAction(() => gameRPC(session, "leave_my_business", {}), "Kamu keluar dari perusahaan.")
  );
}
async function loadProperties() {
  await refreshResources();
  const id = encodeURIComponent(session.user.id);
  const [catalog, owned] = await Promise.all([
    gameRows(session, "/rest/v1/property_catalog?select=id,code,name,property_type,country_code,description,price,min_level&is_active=eq.true&order=price.asc"),
    gameRows(session, "/rest/v1/player_properties?select=id,property_id,purchase_price,status,acquired_at&user_id=eq." + id + "&status=eq.owned&order=acquired_at.desc")
  ]);
  const ownIds = new Set(owned.map(item => item.property_id));
  const byId = new Map(catalog.map(item => [item.id, item]));
  const ownedValue = owned.reduce((sum, item) => sum + Number(item.purchase_price || 0), 0);
  const propertyCard = item => {
    const p = byId.get(item.property_id);
    const estimatedSale = Math.floor(Number(item.purchase_price || 0) * 0.9);
    return '<div class="property-owned-card"><span class="property-owned-icon">⌂</span><div><strong>' + esc(p?.name || "Properti") + '</strong><small>' + esc(p?.property_type || "Aset") + ' · Dibeli ' + new Date(item.acquired_at).toLocaleDateString("id-ID") + '</small><small>Estimasi harga jual 90%: ' + gameGold(estimatedSale) + '</small></div><button class="game-page-button danger compact" data-sell-property="' + item.id + '">Jual</button></div>';
  };
  const catalogMarkup = catalog.length ? catalog.map(p => {
    const ownedAlready = ownIds.has(p.id);
    const affordable = Number(resources.gold_coins) >= Number(p.price);
    return '<article class="property-market-card"><div class="property-market-top"><span class="property-type-tag">' + esc(p.property_type || "Properti") + '</span><span class="property-level-tag">LEVEL ' + gameNumber(p.min_level) + '+</span></div><h3>' + esc(p.name) + '</h3><p>' + esc(p.description || "Aset properti untuk portofolio pemain.") + '</p><div class="property-market-bottom"><strong>' + gameGold(p.price) + '</strong><button class="game-page-button" data-buy-property="' + p.id + '" ' + (ownedAlready || !affordable ? "disabled" : "") + '>' + (ownedAlready ? "Sudah dimiliki" : affordable ? "Beli properti" : "Saldo kurang") + '</button></div></article>';
  }).join("") : '<div class="game-page-empty">Katalog properti belum tersedia.</div>';

  root.innerHTML =
    '<section class="game-page-hero property-hero"><span class="section-kicker">REAL ESTATE · PART 12</span><h2>Bangun portofolio aset.</h2><p>Jelajahi pasar properti, periksa persyaratan level, dan beli aset menggunakan Koin Emas. Kepemilikan serta saldo selalu diverifikasi oleh database.</p><div class="game-hero-metrics"><div><small>DOMPET</small><strong>' + gameGold(resources.gold_coins) + '</strong></div><div><small>ASET DIMILIKI</small><strong>' + gameNumber(owned.length) + ' properti</strong></div><div><small>NILAI PEMBELIAN</small><strong>' + gameGold(ownedValue) + '</strong></div></div></section>' +
    '<section class="property-portfolio"><div class="property-section-heading"><div><span class="section-kicker">MY PORTFOLIO</span><h2>Properti milikmu</h2></div><span class="property-count">' + gameNumber(owned.length) + ' aset</span></div>' +
    (owned.length ? '<div class="property-owned-grid">' + owned.map(propertyCard).join("") + '</div>' : '<div class="game-page-empty">Portofoliomu masih kosong. Beli properti pertama dari pasar di bawah.</div>') +
    '</section>' +
    '<section class="property-market"><div class="property-section-heading"><div><span class="section-kicker">GLOBAL MARKET</span><h2>Pasar properti</h2><p>Pilih aset berdasarkan harga dan persyaratan level.</p></div><label class="property-search-label"><span>Cari properti</span><input id="property-search" type="search" placeholder="Nama atau tipe properti..."></label></div><div id="property-market-grid" class="property-market-grid">' + catalogMarkup + '</div></section>';

  const search = document.querySelector("#property-search");
  search?.addEventListener("input", () => {
    const query = search.value.trim().toLowerCase();
    root.querySelectorAll(".property-market-card").forEach(item => {
      item.hidden = !item.textContent.toLowerCase().includes(query);
    });
  });
  root.querySelectorAll("[data-buy-property]").forEach(button => button.addEventListener("click", async () => {
    const property = catalog.find(item => item.id === button.dataset.buyProperty);
    if (!property) return;
    await refreshResources();
    if (Number(resources.gold_coins) < Number(property.price)) {
      notify("Saldo tidak cukup. Harga properti " + gameGold(property.price) + ".", true);
      return;
    }
    await runAction(() => gameRPC(session, "buy_property", {p_property_id: property.id}), "Properti berhasil dibeli.");
  }));
  root.querySelectorAll("[data-sell-property]").forEach(button => button.addEventListener("click", () => {
    const item = owned.find(property => property.id === button.dataset.sellProperty);
    if (!item) return;
    const estimated = Math.floor(Number(item.purchase_price || 0) * 0.9);
    if (!window.confirm("Jual properti ini seharga " + gameGold(estimated) + "? Harga jual adalah 90% dari harga pembelian.")) return;
    runAction(
      () => gameRPC(session, "sell_property", {p_player_property_id: item.id}),
      "Properti berhasil dijual. " + gameGold(estimated) + " masuk ke dompet."
    );
  }));
}
async function runAction(action, success) {
  if(busy)return;
  busy=true;
  root.querySelectorAll("button").forEach(b=>b.disabled=true);
  try { await action(); await (page==="banking"?loadBanking():page==="business"?loadBusiness():loadProperties()); notify(success); playSound("success"); }
  catch(error){notify(friendlyError(error),true);playSound("error");}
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
