import {
  supabaseRequest,
  parseSupabaseResponse
} from "./supabase.js";

export async function gameRequest(session, path, options = {}) {
  if (!session?.access_token) {
    throw new Error("Sesi pemain tidak valid.");
  }

  const response = await supabaseRequest(path, {
    ...options,
    accessToken: session.access_token
  });

  const data = await parseSupabaseResponse(response);

  if (!response.ok) {
    const error = new Error(
      data?.message ||
      data?.details ||
      data?.hint ||
      data?.error ||
      `Permintaan gagal (HTTP ${response.status}).`
    );

    error.code = data?.code || null;
    error.status = response.status;

    throw error;
  }

  return data;
}

export async function gameRPC(session, functionName, args = {}) {
  if (!/^[a-z_][a-z0-9_]*$/.test(functionName)) {
    throw new Error("Nama fungsi server tidak valid.");
  }

  const result = await gameRequest(
    session,
    `/rest/v1/rpc/${functionName}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(args)
    }
  );

  if (typeof window !== "undefined" && functionName !== "get_my_resources") {
    const update = { source: functionName, at: Date.now() };
    window.dispatchEvent(new CustomEvent("ls:wallet-refresh", { detail: update }));
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel("ls-wallet-updates");
      channel.postMessage(update);
      channel.close();
    }
  }
  return result;
}

export async function gameRows(session, path) {
  const result = await gameRequest(
    session,
    path,
    {
      method: "GET"
    }
  );

  if (!Array.isArray(result)) {
    throw new Error("Database tidak mengembalikan daftar data yang valid.");
  }

  return result;
}

export async function getMyResources(session) {
  const result = await gameRPC(
    session,
    "get_my_resources",
    {}
  );

  const resources = Array.isArray(result)
    ? result[0]
    : result;

  if (!resources) {
    throw new Error("Data energi pemain tidak ditemukan.");
  }

  return {
    energy: Number(resources.energy || 0),
    max_energy: Number(resources.max_energy || 100),
    gold_coins: Number(resources.gold_coins || 0),
    regen_per_minute: Number(resources.regen_per_minute || 1)
  };
}

export function energyToXP(energy) {
  return Math.floor(
    Math.max(0, Number(energy || 0)) / 2
  );
}

export function gameNumber(value) {
  return new Intl.NumberFormat("id-ID").format(
    Number(value || 0)
  );
}

export function gameGold(value) {
  return `${gameNumber(value)} Koin Emas`;
}

export function escapeGameHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[character]
  );
}

export function getEnergyPercentage(resources) {
  const max = Math.max(1, resources.max_energy);

  return Math.min(
    100,
    Math.max(0, resources.energy / max * 100)
  );
}
