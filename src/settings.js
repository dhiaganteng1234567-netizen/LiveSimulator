import { getCurrentSession, logout } from "./auth.js";
import { loadPlayerData } from "./player-data.js";
import { initSoundEffects } from "./sound.js";
import { APP_URL, ROUTES } from "./config.js";
import { getCountry } from "./countries.js";
import { gameRows, gameRequest } from "./game-api.js";

function navigate(path) { location.assign(new URL(path, APP_URL).toString()); }
function initials(value) {
  return String(value || "LS").trim().split(/\s+/).slice(0,2).map(part => part[0]?.toUpperCase() || "").join("");
}
function renderSettings(data, session) {
  const {profile,character}=data;
  const image=document.querySelector("#settings-avatar-image");
  const fallback=document.querySelector("#settings-avatar-fallback");
  fallback.textContent=initials(character?.character_name || profile.username);
  if(profile.avatar_url){image.src=profile.avatar_url;image.hidden=false;fallback.hidden=true;image.onerror=()=>{image.hidden=true;fallback.hidden=false;};}
  else{image.hidden=true;fallback.hidden=false;}
  document.querySelector("#settings-account-name").textContent=character?.character_name || profile.display_name;
  document.querySelector("#settings-account-username").textContent="@"+profile.username;
  document.querySelector("#settings-account-email").textContent=session.user.email || "-";
  const country=getCountry(character?.nationality);
  document.querySelector("#settings-country-flag").textContent=country.flag;
  document.querySelector("#settings-country-name").textContent=country.name;
}
function automaticLanguage(country) {
  const code=getCountry(country).code;
  return code==="ID"?"id":code==="TR"?"tr":"en";
}
async function initializeSettings() {
  const session=await getCurrentSession();
  if(!session?.user){navigate(ROUTES.login);return;}
  const data=await loadPlayerData(session);
  renderSettings(data,session);
  const id=encodeURIComponent(session.user.id);
  const rows=await gameRows(session,"/rest/v1/player_preferences?select=language,language_mode&user_id=eq."+id);
  const preference=rows[0] || {language:"id",language_mode:"auto"};
  const mode=document.querySelector("#language-mode");
  const language=document.querySelector("#language-choice");
  const status=document.querySelector("#language-status");
  mode.value=preference.language_mode || "auto";
  language.value=preference.language || automaticLanguage(data.character?.nationality);
  function updateMode(){language.disabled=mode.value==="auto";}
  updateMode();
  mode.addEventListener("change",updateMode);
  status.textContent="Bahasa otomatis: "+({id:"Indonesia",en:"English",tr:"Türkçe"}[automaticLanguage(data.character?.nationality)])+".";
  document.querySelector("#save-language")?.addEventListener("click",async()=>{
    const selectedMode=mode.value;
    const selectedLanguage=selectedMode==="auto"?automaticLanguage(data.character?.nationality):language.value;
    const button=document.querySelector("#save-language");
    button.disabled=true;button.textContent="Menyimpan...";
    try{
      const response=await gameRequest(session,"/rest/v1/player_preferences?user_id=eq."+id,{
        method:"PATCH",
        headers:{"Content-Type":"application/json","Prefer":"return=representation"},
        body:JSON.stringify({language:selectedLanguage,language_mode:selectedMode,updated_at:new Date().toISOString()})
      });
      if(!Array.isArray(response)||response.length!==1)throw new Error("Preferensi bahasa tidak berhasil disimpan.");
      document.documentElement.lang=selectedLanguage;
      status.textContent="Bahasa tersimpan. Pilihan akan diterapkan pada halaman yang mendukung terjemahan.";
      button.textContent="Tersimpan";
    }catch(error){status.textContent=error.message || "Gagal menyimpan bahasa.";button.textContent="Coba lagi";}
    finally{button.disabled=false;}
  });
}
document.querySelector("#logout-button")?.addEventListener("click",async()=>{
  const button=document.querySelector("#logout-button");button.disabled=true;
  try{await logout();}finally{navigate(ROUTES.home);}
});
initSoundEffects();
initializeSettings().catch(error=>{
  const name=document.querySelector("#settings-account-name");
  if(name)name.textContent=error.message || "Pengaturan gagal dimuat.";
});
