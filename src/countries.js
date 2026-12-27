const COUNTRY_DATA = [
  ["ID", "Indonesia"],
  ["MY", "Malaysia"],
  ["SG", "Singapura"],
  ["BN", "Brunei Darussalam"],
  ["TH", "Thailand"],
  ["PH", "Filipina"],
  ["VN", "Vietnam"],
  ["KH", "Kamboja"],
  ["LA", "Laos"],
  ["MM", "Myanmar"],
  ["TL", "Timor-Leste"],
  ["CN", "Tiongkok"],
  ["JP", "Jepang"],
  ["KR", "Korea Selatan"],
  ["IN", "India"],
  ["PK", "Pakistan"],
  ["BD", "Bangladesh"],
  ["LK", "Sri Lanka"],
  ["NP", "Nepal"],
  ["AU", "Australia"],
  ["NZ", "Selandia Baru"],
  ["US", "Amerika Serikat"],
  ["CA", "Kanada"],
  ["MX", "Meksiko"],
  ["BR", "Brasil"],
  ["AR", "Argentina"],
  ["CL", "Chili"],
  ["GB", "Britania Raya"],
  ["IE", "Irlandia"],
  ["FR", "Prancis"],
  ["DE", "Jerman"],
  ["ES", "Spanyol"],
  ["IT", "Italia"],
  ["NL", "Belanda"],
  ["BE", "Belgia"],
  ["CH", "Swiss"],
  ["AT", "Austria"],
  ["SE", "Swedia"],
  ["NO", "Norwegia"],
  ["FI", "Finlandia"],
  ["DK", "Denmark"],
  ["PL", "Polandia"],
  ["PT", "Portugal"],
  ["GR", "Yunani"],
  ["TR", "Turki"],
  ["RU", "Rusia"],
  ["UA", "Ukraina"],
  ["SA", "Arab Saudi"],
  ["AE", "Uni Emirat Arab"],
  ["QA", "Qatar"],
  ["EG", "Mesir"],
  ["ZA", "Afrika Selatan"],
  ["NG", "Nigeria"],
  ["KE", "Kenya"],
  ["GH", "Ghana"],
  ["MA", "Maroko"],
  ["IL", "Israel"],
  ["IS", "Islandia"],
  ["HK", "Hong Kong"],
  ["TW", "Taiwan"]
];

function makeFlag(code) {
  if (!code || code.length !== 2) {
    return "🌐";
  }

  return Array.from(code.toUpperCase())
    .map((character) => {
      return String.fromCodePoint(
        127397 + character.charCodeAt(0)
      );
    })
    .join("");
}

export const COUNTRIES = COUNTRY_DATA.map(
  ([code, name]) => ({
    code,
    name,
    flag: makeFlag(code)
  })
);

export function getCountry(value) {
  const normalized = String(value || "").trim();

  if (!normalized) {
    return {
      code: "",
      name: "Belum dipilih",
      flag: "🌐"
    };
  }

  const country = COUNTRIES.find((item) => {
    return (
      item.code.toLowerCase() === normalized.toLowerCase() ||
      item.name.toLowerCase() === normalized.toLowerCase()
    );
  });

  if (country) {
    return country;
  }

  return {
    code: "",
    name: normalized,
    flag: "🌐"
  };
}

export function populateCountrySelect(
  select,
  selectedValue = "Indonesia"
) {
  if (!(select instanceof HTMLSelectElement)) {
    return;
  }

  const selectedCountry = getCountry(selectedValue);

  select.replaceChildren();

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Pilih kewarganegaraan";
  select.appendChild(placeholder);

  for (const country of COUNTRIES) {
    const option = document.createElement("option");

    option.value = country.name;
    option.textContent = `${country.flag}  ${country.name}`;

    select.appendChild(option);
  }

  const exists = COUNTRIES.some((country) => {
    return country.name === selectedCountry.name;
  });

  if (!exists && selectedCountry.name !== "Belum dipilih") {
    const option = document.createElement("option");

    option.value = selectedCountry.name;
    option.textContent =
      `${selectedCountry.flag}  ${selectedCountry.name}`;

    select.appendChild(option);
  }

  select.value = selectedCountry.name;
}
