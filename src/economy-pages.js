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

