function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) {
        element.className = className;
    }
    if (text !== undefined) {
        element.textContent = text;
    }
    return element;
}
const main = createElement("main", "weather");
document.body.append(main);
const header = createElement("header", "weather__header");
const logo = createElement("img", "weather__logo");
logo.src = "./images/favicon.png";
logo.alt = "";
const heading = createElement("div", "weather__heading");
heading.append(
    createElement("h1", "weather__title", "Прогноз погоды"),
    createElement("p", "weather__description", "Погода на сегодня и два следующих дня")
);
header.append(logo, heading);
main.append(header);
const cityForm = createElement("form", "city-form");
cityForm.noValidate = true;
const cityLabel = createElement("label", "city-form__label", "Добавить город");
cityLabel.htmlFor = "city-name";
const cityControls = createElement("div", "city-form__controls");
const citySearch = createElement("div", "city-search");
const cityInput = createElement("input", "city-form__input");
cityInput.id = "city-name";
cityInput.name = "city";
cityInput.type = "text";
cityInput.placeholder = "Начни вводить название города";
cityInput.autocomplete = "off";
cityInput.required = true;
cityInput.setAttribute("role", "combobox");
cityInput.setAttribute("aria-autocomplete", "list");
cityInput.setAttribute("aria-expanded", "false");
cityInput.setAttribute("aria-controls", "city-options");
cityInput.setAttribute("aria-describedby", "city-message");
const cityOptions = createElement("ul", "city-options");
cityOptions.id = "city-options";
cityOptions.hidden = true;
cityOptions.setAttribute("role", "listbox");
cityOptions.setAttribute("aria-label", "Найденные города");
citySearch.append(cityInput, cityOptions);
const addCityButton = createElement("button", "city-form__button", "Добавить");
addCityButton.type = "submit";
const refreshButton = createElement("button", "city-form__button city-form__button--refresh", "Обновить");
refreshButton.type = "button";
cityControls.append(citySearch, addCityButton, refreshButton);
const cityMessage = createElement("p", "city-form__message");
cityMessage.id = "city-message";
cityMessage.setAttribute("role", "status");
cityForm.append(cityLabel, cityControls, cityMessage);
main.append(cityForm);
const cityTabs = createElement("nav", "city-tabs");
cityTabs.setAttribute("aria-label", "Выбор города");
const citiesContainer = createElement("section", "weather__cities");
citiesContainer.setAttribute("aria-label", "Прогноз для выбранного города");
main.append(cityTabs, citiesContainer);
const footer = createElement("footer", "weather__footer");
const weatherLink = createElement("a", "", "Open-Meteo");
weatherLink.href = "https://open-meteo.com/";
const locationLink = createElement("a", "", "GeoNames");
locationLink.href = "https://www.geonames.org/";
footer.append("Прогноз: ", weatherLink, ". Данные о городах: ", locationLink, ".");
main.append(footer);

const addedCities = [];
const forecasts = new Map();
let activeCityId = null;
let selectedCity = null;
let cityMatches = [];
let searchTimer = null;
let searchVersion = 0;
let activeOption = -1;
let isBusy = false;
let storageFailed = false;

function setMessage(text, isError = false) {
    cityMessage.textContent = text;
    cityMessage.classList.toggle("city-form__message--error", isError);
}

function hideSuggestions() {
    cityOptions.hidden = true;
    cityInput.setAttribute("aria-expanded", "false");
    cityInput.removeAttribute("aria-activedescendant");
    activeOption = -1;
}

function setBusy(value) {
    isBusy = value;
    cityInput.disabled = value;
    addCityButton.disabled = value;
    refreshButton.disabled = value || addedCities.length === 0;
    for (const button of cityTabs.querySelectorAll(".city-tabs__remove")) {
        button.disabled = value;
    }
    citiesContainer.setAttribute("aria-busy", String(value));
    if (value) {
        clearTimeout(searchTimer);
        searchVersion++;
        hideSuggestions();
    }
}

function getCityRegion(city) {
    const parts = [city.admin1, city.country];
    const region = [];
    for (const part of parts) {
        if (part && part !== city.name && !region.includes(part)) {
            region.push(part);
        }
    }
    return region.join(", ");
}

function getCityLabel(city) {
    const region = getCityRegion(city);
    if (region) {
        return city.name + ", " + region;
    }
    return city.name;
}

function normalizeCity(city) {
    if (!city || typeof city.name !== "string" || !city.name.trim()) {
        return null;
    }
    if (!Number.isFinite(city.latitude) || !Number.isFinite(city.longitude)) {
        return null;
    }
    if (Math.abs(city.latitude) > 90 || Math.abs(city.longitude) > 180) {
        return null;
    }
    let validId = false;
    if (typeof city.id === "number" && Number.isFinite(city.id)) {
        validId = true;
    }
    if (typeof city.id === "string" && city.id.length > 0) {
        validId = true;
    }
    if (!validId) {
        return null;
    }
    let region = "";
    let country = "";
    if (typeof city.admin1 === "string") {
        region = city.admin1;
    }
    if (typeof city.country === "string") {
        country = city.country;
    }
    return {
        id: city.id,
        name: city.name.trim(),
        admin1: region,
        country: country,
        latitude: city.latitude,
        longitude: city.longitude
    };
}

function readCities() {
    try {
        const savedCities = JSON.parse(localStorage.getItem(weatherData.citiesKey));
        if (!Array.isArray(savedCities)) {
            return null;
        }
        const cities = [];
        const savedIds = [];
        for (const savedCity of savedCities) {
            const city = normalizeCity(savedCity);
            if (city === null) {
                continue;
            }
            const id = String(city.id);
            if (savedIds.includes(id)) {
                continue;
            }
            savedIds.push(id);
            cities.push(city);
        }
        return cities;
    } catch {
        return null;
    }
}

function saveCities() {
    try {
        localStorage.setItem(weatherData.citiesKey, JSON.stringify(addedCities));
        if (activeCityId !== null) {
            localStorage.setItem(weatherData.activeCityKey, activeCityId);
        } else {
            localStorage.removeItem(weatherData.activeCityKey);
        }
        storageFailed = false;
    } catch {
        storageFailed = true;
    }
}

async function fetchJson(url) {
    const controller = new AbortController();
    const timeout = setTimeout(function () {
        controller.abort();
    }, 15000);
    try {
        const response = await fetch(url, {
            cache: "no-store",
            signal: controller.signal
        });
        if (!response.ok) {
            throw new Error("Сервис временно недоступен.");
        }
        return await response.json();
    } finally {
        clearTimeout(timeout);
    }
}

async function findCities(name) {
    const url = new URL(weatherData.geocodingUrl);
    url.searchParams.set("name", name);
    url.searchParams.set("count", "8");
    url.searchParams.set("language", "ru");
    const data = await fetchJson(url);
    const cities = [];
    if (!Array.isArray(data.results)) {
        return cities;
    }
    for (const result of data.results) {
        if (typeof result.feature_code !== "string") {
            continue;
        }
        if (!result.feature_code.startsWith("PPL")) {
            continue;
        }
        const city = normalizeCity(result);
        if (city !== null) {
            cities.push(city);
        }
    }
    return cities;
}

async function getWeather(city) {
    const url = new URL(weatherData.forecastUrl);
    url.searchParams.set("latitude", city.latitude);
    url.searchParams.set("longitude", city.longitude);
    url.searchParams.set("current", "temperature_2m,weather_code,is_day");
    url.searchParams.set("daily", "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max");
    url.searchParams.set("timezone", "auto");
    url.searchParams.set("forecast_days", "3");
    const data = await fetchJson(url);
    if (!data.current || !data.daily || !Array.isArray(data.daily.time) ||
        data.daily.time.length < 3 || !Array.isArray(data.daily.temperature_2m_min) ||
        !Array.isArray(data.daily.temperature_2m_max) ||
        data.daily.temperature_2m_min.length < 3 || data.daily.temperature_2m_max.length < 3) {
        throw new Error("Сервис вернул неполный прогноз.");
    }
    return data;
}

function getCondition(code, isDay = true) {
    let condition = weatherData.conditions[code];
    if (!condition) {
        condition = {
            text: "Нет данных о погоде",
            icon: "cloud"
        };
    }
    if (!isDay && condition.icon === "sun") {
        if (code === 0) {
            return {
                text: "Ясная ночь",
                icon: "moon"
            };
        }
        return {
            text: "Малооблачно",
            icon: "moon"
        };
    }
    return condition;
}

function svgElement(tag, attributes) {
    const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
    const names = Object.keys(attributes);
    for (const name of names) {
        element.setAttribute(name, String(attributes[name]));
    }
    return element;
}

function createWeatherIcon(code, isDay = true) {
    const kind = getCondition(code, isDay).icon;
    const svg = svgElement("svg", {
        viewBox: "0 0 64 64",
        class: "weather-icon",
        "aria-hidden": "true",
        focusable: "false"
    });
    if (kind === "sun" || (kind === "partly" && isDay)) {
        const sun = svgElement("g", {
            class: "weather-icon__sun"
        });
        let cx = 32;
        let cy = 32;
        let radius = 12;
        if (kind === "partly") {
            cx = 24;
            cy = 22;
            radius = 10;
        }
        for (let index = 0; index < 8; index++) {
            sun.append(svgElement("line", {
                x1: cx,
                y1: cy - radius - 5,
                x2: cx,
                y2: cy - radius - 10,
                transform: "rotate(" + index * 45 + " " + cx + " " + cy + ")",
                stroke: "#f4af38",
                "stroke-width": 3.5,
                "stroke-linecap": "round"
            }));
        }
        sun.append(svgElement("circle", {
            cx: cx,
            cy: cy,
            r: radius,
            fill: "#ffd36a",
            stroke: "#edac3b",
            "stroke-width": 2
        }));
        svg.append(sun);
    }
    if (kind === "moon" || (kind === "partly" && !isDay)) {
        svg.append(svgElement("path", {
            d: "M40 11 A21 21 0 1 0 52 43 A22 22 0 0 1 40 11Z",
            fill: "#f8de90",
            stroke: "#d8b962",
            "stroke-width": 2,
            class: "weather-icon__moon"
        }));
    }
    if (kind !== "sun" && kind !== "moon") {
        let cloudColor = "#d8ecff";
        if (kind === "storm") {
            cloudColor = "#b5b4db";
        }
        svg.append(svgElement("path", {
            d: "M17 43 H48 A10 10 0 0 0 49 23 A15 15 0 0 0 21 20 A11 11 0 0 0 17 43Z",
            fill: cloudColor,
            stroke: "#9298c5",
            "stroke-width": 2.5,
            "stroke-linejoin": "round",
            class: "weather-icon__cloud"
        }));
    }
    if (kind === "rain") {
        for (const x of [22, 34, 46]) {
            svg.append(svgElement("line", {
                x1: x,
                y1: 48,
                x2: x - 3,
                y2: 56,
                stroke: "#679de2",
                "stroke-width": 3.5,
                "stroke-linecap": "round",
                class: "weather-icon__drop"
            }));
        }
    }
    if (kind === "snow") {
        for (const x of [22, 34, 46]) {
            svg.append(svgElement("path", {
                d: "M" + (x - 3) + " 53 H" + (x + 3) + " M" + x + " 50 V56 M" +
                (x - 2) + " 51 L" + (x + 2) + " 55 M" + (x + 2) + " 51 L" + (x - 2) + " 55",
                stroke: "#83b9e8",
                "stroke-width": 1.8,
                "stroke-linecap": "round",
                class: "weather-icon__snow"
            }));
        }
    }
    if (kind === "fog") {
        for (const y of [49, 56]) {
            svg.append(svgElement("line", {
                x1: 15,
                y1: y,
                x2: 50,
                y2: y,
                stroke: "#b0a7c7",
                "stroke-width": 3.5,
                "stroke-linecap": "round",
                class: "weather-icon__fog"
            }));
        }
    }
    if (kind === "storm") {
        svg.append(svgElement("path", {
            d: "M34 43 L26 54 H33 L29 62 L45 49 H36 L40 43Z",
            fill: "#ffcf55",
            stroke: "#e9ad31",
            "stroke-width": 1.5,
            "stroke-linejoin": "round",
            class: "weather-icon__bolt"
        }));
    }
    return svg;
}

function formatTemperature(value) {
    if (Number.isFinite(value)) {
        return Math.round(value) + " °C";
    } else {
        return "нет данных";
    }
}

function formatMetric(value, unit, decimals = 0) {
    if (Number.isFinite(value)) {
        return value.toLocaleString("ru-RU", {
            maximumFractionDigits: decimals
        }) + " " + unit;
    } else {
        return "нет данных";
    }
}

function renderCityTabs() {
    let focusedId;
    if (cityTabs.contains(document.activeElement)) {
        focusedId = document.activeElement.dataset.cityId;
    } else {
        focusedId = null;
    }
    cityTabs.replaceChildren();
    for (const city of addedCities) {
        const id = String(city.id);
        const state = forecasts.get(id);
        const group = createElement("div", "city-tabs__item");
        const button = createElement("button", "city-tabs__button");
        button.type = "button";
        button.dataset.cityId = id;
        button.title = getCityLabel(city);
        button.setAttribute("aria-pressed", String(id === activeCityId));
        button.setAttribute("aria-controls", "active-forecast");
        let current;
        if (state && state.status === "success") {
            current = state.weather.current;
        } else {
            current = null;
        }
        const label = createElement("span", "city-tabs__label");
        label.append(createElement("span", "", city.name));
        if (addedCities.some(function (item) {
            return item.id !== city.id && item.name === city.name;
        })) {
            label.append(createElement("small", "city-tabs__region", getCityRegion(city)));
        }
        let weatherCode = null;
        let isDay = true;
        if (current) {
            weatherCode = current.weather_code;
            isDay = current.is_day !== 0;
        }
        button.append(createWeatherIcon(weatherCode, isDay), label);
        button.addEventListener("click", function () {
            showCity(id);
        });
        const removeButton = createElement("button", "city-tabs__remove", "×");
        removeButton.type = "button";
        removeButton.disabled = isBusy;
        removeButton.setAttribute("aria-label", "Удалить " + getCityLabel(city));
        removeButton.title = "Удалить " + getCityLabel(city);
        removeButton.addEventListener("click", function () {
            removeCity(id);
        });
        group.append(button, removeButton);
        cityTabs.append(group);
    }
    if (focusedId) {
        const button = Array.from(cityTabs.querySelectorAll(".city-tabs__button")).find(function (item) {
            return item.dataset.cityId === focusedId;
        });
        if (button) {
            button.focus({
                preventScroll: true
            });
        }
    }
}

function removeCity(id) {
    if (isBusy) {
        return;
    }
    const cityId = String(id);
    const index = addedCities.findIndex(function (city) {
        return String(city.id) === cityId;
    });
    if (index < 0) {
        return;
    }
    const removedCity = addedCities.splice(index, 1)[0];
    forecasts.delete(cityId);
    if (activeCityId === cityId) {
        const nextCity = addedCities[Math.min(index, addedCities.length - 1)];
        if (nextCity) {
            activeCityId = String(nextCity.id);
        } else {
            activeCityId = null;
        }
    }
    saveCities();
    renderWeather();
    setBusy(false);
    if (storageFailed) {
        setMessage("Город удалён, но сохранить список в браузере не удалось.", true);
    } else if (addedCities.length > 0) {
        setMessage(removedCity.name + ": город удалён.");
    } else {
        setMessage("Город удалён. Добавь другой город, чтобы посмотреть погоду.");
    }
    const activeButton = cityTabs.querySelector(".city-tabs__button[aria-pressed='true']");
    if (activeButton) {
        activeButton.focus({
            preventScroll: true
        });
    }
    else {
        cityInput.focus();
    }
}

function appendStat(container, label, value) {
    const row = createElement("div");
    row.append(createElement("dt", "", label), createElement("dd", "", value));
    container.append(row);
}

function renderActiveForecast() {
    citiesContainer.replaceChildren();
    const city = addedCities.find(function (item) {
        return String(item.id) === activeCityId;
    });
    if (!city) {
        return;
    }
    const state = forecasts.get(activeCityId) || {
        status: "loading"
    };
    const card = createElement("article", "forecast");
    card.id = "active-forecast";
    const cityTitle = createElement("h2", "forecast__title", city.name);
    cityTitle.id = "forecast-title";
    card.setAttribute("aria-labelledby", cityTitle.id);
    if (state.status !== "success") {
        card.classList.add("forecast--message");
        const content = createElement("div");
        const message = createElement("p", "forecast__message");
        if (state.status === "error") {
            message.classList.add("forecast__message--error");
            message.textContent = "Не удалось загрузить погоду. Нажми «Обновить», чтобы попробовать ещё раз.";
        } else {
            message.textContent = "Загружаем прогноз...";
        }
        content.append(cityTitle, message);
        card.append(createWeatherIcon(3), content);
        citiesContainer.append(card);
        return;
    }
    const weather = state.weather;
    card.append(cityTitle);
    if (getCityRegion(city)) {
        card.append(createElement("p", "forecast__location", getCityRegion(city)));
    }
    const current = createElement("div", "forecast__current");
    const currentInfo = createElement("div");
    const isDay = weather.current.is_day !== 0;
    currentInfo.append(
        createElement("p", "forecast__temperature", formatTemperature(weather.current.temperature_2m)),
        createElement("p", "forecast__condition", getCondition(weather.current.weather_code, isDay).text),
        createElement("p", "forecast__updated", "Сейчас · обновлено в " + state.updated.toLocaleTimeString("ru-RU", {
        hour: "2-digit",
        minute: "2-digit"
    }))
    );
    current.append(createWeatherIcon(weather.current.weather_code, isDay), currentInfo);
    card.append(current);
    const days = createElement("div", "forecast__days");
    const dayNames = ["Сегодня", "Завтра", "Послезавтра"];
    const dates = weather.daily.time.slice(0, 3);
    for (let index = 0; index < dates.length; index++) {
        const date = dates[index];
        const code = (weather.daily.weather_code || [])[index];
        const day = createElement("section", "forecast__day");
        const dayTop = createElement("div", "forecast__day-top");
        const dayHeading = createElement("div");
        dayHeading.append(
            createElement("h3", "", dayNames[index]),
            createElement("p", "forecast__date", new Date(date + "T12:00:00").toLocaleDateString("ru-RU", {
            day: "numeric",
            month: "long"
        }))
        );
        dayTop.append(dayHeading, createWeatherIcon(code));
        const temperatures = createElement("p", "forecast__day-temperature");
        temperatures.append(
            "Мин.: " + formatTemperature(weather.daily.temperature_2m_min[index]),
            createElement("br"), "Макс.: ",
            createElement("strong", "", formatTemperature(weather.daily.temperature_2m_max[index]))
        );
        const stats = createElement("dl", "forecast__stats");
        appendStat(stats, "Осадки за день", formatMetric((weather.daily.precipitation_sum || [])[index], "мм", 1));
        appendStat(stats, "Вероятность осадков", formatMetric((weather.daily.precipitation_probability_max || [])[index], "%"));
        day.append(dayTop, createElement("p", "forecast__day-condition", getCondition(code).text), temperatures, stats);
        days.append(day);
    }
    card.append(days);
    citiesContainer.append(card);
}

function renderWeather() {
    renderCityTabs();
    renderActiveForecast();
}

function showCity(id) {
    activeCityId = String(id);
    saveCities();
    renderWeather();
    if (storageFailed) {
        setMessage("Не удалось сохранить выбранный город в браузере.", true);
    }
}

async function loadCityForecast(city) {
    const id = String(city.id);
    try {
        const weather = await getWeather(city);
        forecasts.set(id, {
            status: "success",
            weather: weather,
            updated: new Date()
        });
        return true;
    } catch {
        forecasts.set(id, {
            status: "error"
        });
        return false;
    } finally {
        renderWeather();
    }
}

async function loadForecasts(cities) {
    for (const city of cities) {
        forecasts.set(String(city.id), {
            status: "loading"
        });
    }
    renderWeather();
    const requests = [];
    for (const city of cities) {
        requests.push(loadCityForecast(city));
    }
    // Ждём завершения всех запросов, которые уже запустили.
    const results = await Promise.all(requests);
    for (const success of results) {
        if (!success) {
            return false;
        }
    }
    return true;
}

function finishMessage(success, text) {
    if (storageFailed) {
        if (success) {
            setMessage("Погода загружена, но браузер не смог сохранить выбор городов.", true);
        } else {
            setMessage("Не все прогнозы загрузились, а браузер не смог сохранить выбор городов.", true);
        }
    } else if (success) {
        setMessage(text);
    } else {
        setMessage("Не все прогнозы загрузились. Нажми «Обновить», чтобы повторить запрос.", true);
    }
}

function getLocation() {
    return new Promise(function (resolve, reject) {
        navigator.geolocation.getCurrentPosition(resolve, function (error) {
            if (error.code === 1) {
                reject(new Error("Доступ к местоположению запрещён. Добавь город вручную."));
            } else {
                reject(new Error("Не удалось определить местоположение. Добавь город вручную."));
            }
        }, {
            timeout: 10000
        });
    });
}

async function initializeWeather() {
    setBusy(true);
    try {
        const savedCities = readCities();
        if (savedCities !== null) {
            for (const city of savedCities) {
                addedCities.push(city);
            }
            if (addedCities.length === 0) {
                setMessage("Добавь город, чтобы посмотреть погоду.");
                return;
            }
            let savedActive = null;
            try {
                savedActive = localStorage.getItem(weatherData.activeCityKey);
            } catch {}
            if (addedCities.some(function (city) {
                return String(city.id) === savedActive;
            })) {
                activeCityId = savedActive;
            } else {
                activeCityId = String(addedCities[0].id);
            }
            setMessage("Загружаем погоду для сохранённых городов...");
            finishMessage(await loadForecasts(addedCities), "");
            return;
        }
        if (!navigator.geolocation) {
            setMessage("Геолокация недоступна. Добавь город вручную.");
            return;
        }
        setMessage("Определяем местоположение...");
        const position = await getLocation();
        const city = normalizeCity({
            id: "current-location",
            name: "Текущее местоположение",
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
        });
        if (!city) {
            throw new Error("Не удалось определить местоположение. Добавь город вручную.");
        }
        addedCities.push(city);
        activeCityId = String(city.id);
        saveCities();
        setMessage("Загружаем прогноз...");
        finishMessage(await loadForecasts([city]), "");
    } catch (error) {
        setMessage(error.message, true);
    } finally {
        setBusy(false);
    }
}

async function refreshWeather() {
    if (isBusy || addedCities.length === 0) {
        return;
    }
    setBusy(true);
    setMessage("Обновляем погоду...");
    try {
        finishMessage(await loadForecasts(addedCities), "Прогноз обновлён.");
    }
    finally {
        setBusy(false);
    }
}

function chooseCity(city) {
    clearTimeout(searchTimer);
    searchVersion++;
    selectedCity = city;
    cityInput.value = getCityLabel(city);
    cityInput.removeAttribute("aria-invalid");
    hideSuggestions();
    setMessage("");
    cityInput.focus();
}

function renderSuggestions() {
    cityOptions.replaceChildren();
    activeOption = -1;
    cityInput.removeAttribute("aria-activedescendant");
    for (let index = 0; index < cityMatches.length; index++) {
        const city = cityMatches[index];
        const item = createElement("li", "city-options__item");
        item.setAttribute("role", "presentation");
        const button = createElement("button", "city-options__button");
        button.type = "button";
        button.tabIndex = -1;
        button.id = "city-option-" + index;
        button.setAttribute("role", "option");
        button.setAttribute("aria-selected", "false");
        button.append(createElement("span", "city-options__name", city.name),
            createElement("span", "city-options__region", getCityRegion(city)));
        button.addEventListener("click", function () {
            chooseCity(city);
        });
        item.append(button);
        cityOptions.append(item);
    }
    cityOptions.hidden = cityMatches.length === 0;
    cityInput.setAttribute("aria-expanded", String(!cityOptions.hidden));
}

function highlightSuggestion(index) {
    const buttons = Array.from(cityOptions.querySelectorAll("button"));
    if (!buttons.length) {
        return;
    }
    activeOption = (index + buttons.length) % buttons.length;
    for (let buttonIndex = 0; buttonIndex < buttons.length; buttonIndex++) {
        const button = buttons[buttonIndex];
        button.setAttribute("aria-selected", String(buttonIndex === activeOption));
    }
    cityInput.setAttribute("aria-activedescendant", buttons[activeOption].id);
    buttons[activeOption].scrollIntoView({
        block: "nearest"
    });
}
cityInput.addEventListener("input", function () {
    clearTimeout(searchTimer);
    const name = cityInput.value.trim();
    const version = ++searchVersion;
    selectedCity = null;
    cityMatches = [];
    cityInput.removeAttribute("aria-invalid");
    hideSuggestions();
    setMessage("");
    if (name.length < 3 || isBusy) {
        return;
    }
    setMessage("Ищем города...");
    searchTimer = setTimeout(async function () {
        try {
            const cities = await findCities(name);
            if (version !== searchVersion || isBusy) {
                return;
            }
            cityMatches = cities;
            renderSuggestions();
            if (cities.length === 0) {
                setMessage("Город не найден. Проверь название.", true);
            } else {
                setMessage("");
            }
        } catch {
            if (version === searchVersion && !isBusy) {
                setMessage("Не удалось загрузить города. Проверь соединение и попробуй ещё раз.", true);
            }
        }
    }, 400);
});
cityInput.addEventListener("focus", function () {
    if (cityMatches.length && selectedCity === null && !isBusy) {
        renderSuggestions();
    }
});
cityInput.addEventListener("keydown", function (event) {
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && cityMatches.length) {
        event.preventDefault();
        if (cityOptions.hidden) {
            renderSuggestions();
        }
        let nextOption;
        if (event.key === "ArrowDown") {
            nextOption = activeOption + 1;
        } else if (activeOption < 0) {
            nextOption = cityMatches.length - 1;
        } else {
            nextOption = activeOption - 1;
        }
        highlightSuggestion(nextOption);
    } else if (event.key === "Enter" && !cityOptions.hidden && cityMatches.length) {
        event.preventDefault();
        let optionIndex = activeOption;
        if (optionIndex < 0) {
            optionIndex = 0;
        }
        chooseCity(cityMatches[optionIndex]);
    } else if (event.key === "Escape" || event.key === "Tab") {
        hideSuggestions();
    }
});
document.addEventListener("pointerdown", function (event) {
    if (!citySearch.contains(event.target)) {
        hideSuggestions();
    }
});
cityForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (isBusy) {
        return;
    }
    if (!selectedCity) {
        cityInput.setAttribute("aria-invalid", "true");
        setMessage("Выбери существующий город из подсказок.", true);
        return;
    }
    const city = selectedCity;
    const existing = addedCities.find(function (item) {
        return String(item.id) === String(city.id);
    });
    if (existing) {
        showCity(existing.id);
        setMessage("Этот город уже добавлен. Его прогноз открыт.");
        return;
    }
    setBusy(true);
    addedCities.push(city);
    activeCityId = String(city.id);
    saveCities();
    cityForm.reset();
    selectedCity = null;
    cityMatches = [];
    setMessage("Загружаем прогноз...");
    try {
        finishMessage(await loadForecasts([city]), "Город добавлен.");
    }
    finally {
        setBusy(false);
    }
});
refreshButton.addEventListener("click", refreshWeather);
initializeWeather();
