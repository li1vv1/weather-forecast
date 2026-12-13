const main = document.createElement("main");
main.className = "weather";
document.body.append(main);

const header = document.createElement("header");
header.className = "weather__header";
main.append(header);

const logo = document.createElement("img");
logo.className = "weather__logo";
logo.src = "./images/favicon.png";
logo.alt = "";
header.append(logo);

const heading = document.createElement("div");
header.append(heading);

const title = document.createElement("h1");
title.className = "weather__title";
title.textContent = "Прогноз погоды";
heading.append(title);

const description = document.createElement("p");
description.className = "weather__description";
description.textContent = "Погода на сегодня и два следующих дня";
heading.append(description);

const cityForm = document.createElement("form");
cityForm.className = "city-form";
main.append(cityForm);

const cityLabel = document.createElement("label");
cityLabel.textContent = "Добавить город";
cityLabel.htmlFor = "city-name";
cityForm.append(cityLabel);

const cityControls = document.createElement("div");
cityControls.className = "city-form__controls";
cityForm.append(cityControls);

const cityInput = document.createElement("input");
cityInput.className = "city-form__input";
cityInput.id = "city-name";
cityInput.name = "city";
cityInput.type = "text";
cityInput.placeholder = "Начни вводить название";
cityInput.autocomplete = "off";
cityInput.required = true;
cityControls.append(cityInput);

const addCityButton = document.createElement("button");
addCityButton.className = "city-form__button";
addCityButton.type = "submit";
addCityButton.textContent = "Добавить";
cityControls.append(addCityButton);

cityForm.addEventListener("submit", function (event) {
    event.preventDefault();
});

async function findCities(name) {
    const url = new URL(weatherData.geocodingUrl);
    url.searchParams.set("name", name);
    url.searchParams.set("count", "5");
    url.searchParams.set("language", "ru");

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Не удалось загрузить список городов");
    }

    const data = await response.json();

    return data.results || [];
}
const cityOptions = document.createElement("datalist");
cityOptions.id = "city-options";
cityForm.append(cityOptions);

cityInput.setAttribute("list", "city-options");

const cityMessage = document.createElement("p");
cityMessage.className = "city-form__message";
cityMessage.setAttribute("role", "status");
cityForm.append(cityMessage);

let cityMatches = [];
let selectedCity = null;
let searchTimer = null;
let searchVersion = 0;

function getCityLabel(city) {
    return [city.name, city.admin1, city.country]
        .filter(Boolean)
        .join(", ");
}

cityInput.addEventListener("input", function () {
    clearTimeout(searchTimer);

    const name = cityInput.value.trim();
    const version = ++searchVersion;

    selectedCity = cityMatches.find(function (city) {
        return getCityLabel(city) === name;
    }) || null;

    cityMessage.textContent = "";

    if (selectedCity !== null) {
        return;
    }

    cityMatches = [];
    cityOptions.replaceChildren();

    if (name.length < 3) {
        return;
    }

    cityMessage.textContent = "Ищем города...";

    searchTimer = setTimeout(async function () {
        try {
            const cities = await findCities(name);

            if (version !== searchVersion) {
                return;
            }

            cityMatches = cities;

            cities.forEach(function (city) {
                const option = document.createElement("option");
                option.value = getCityLabel(city);
                cityOptions.append(option);
            });

            cityMessage.textContent = cities.length === 0
                ? "Город не найден. Проверь название."
                : "";
        } catch {
            if (version === searchVersion) {
                cityMessage.textContent =
                    "Не удалось загрузить города. Попробуй ещё раз.";
            }
        }
    }, 400);
});