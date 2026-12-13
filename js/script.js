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

const refreshButton = document.createElement("button");
refreshButton.className = "city-form__button";
refreshButton.type = "button";
refreshButton.textContent = "Обновить";
cityControls.append(refreshButton);

const cityOptions = document.createElement("datalist");
cityOptions.id = "city-options";
cityForm.append(cityOptions);

cityInput.setAttribute("list", "city-options");

const cityMessage = document.createElement("p");
cityMessage.className = "city-form__message";
cityMessage.setAttribute("role", "status");
cityForm.append(cityMessage);

const cityTabs = document.createElement("nav");
cityTabs.className = "city-tabs";
cityTabs.setAttribute("aria-label", "Выбор города");
main.append(cityTabs);

const citiesContainer = document.createElement("section");
citiesContainer.className = "weather__cities";
citiesContainer.setAttribute("aria-label", "Погода в выбранных городах");
main.append(citiesContainer);

const addedCities = [];

let cityMatches = [];
let selectedCity = null;
let searchTimer = null;
let searchVersion = 0;
let activeCityId = null;

function getCityLabel(city) {
    return [city.name, city.admin1, city.country]
        .filter(Boolean)
        .join(", ");
}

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

async function getWeather(city) {
    const url = new URL(weatherData.forecastUrl);

    url.searchParams.set("latitude", city.latitude);
    url.searchParams.set("longitude", city.longitude);
    url.searchParams.set("current", "temperature_2m,weather_code");
    url.searchParams.set(
        "daily",
        "weather_code,temperature_2m_max,temperature_2m_min"
    );
    url.searchParams.set("timezone", "auto");
    url.searchParams.set("forecast_days", "3");

    const response = await fetch(url, {
        cache: "no-store"
    });

    if (!response.ok) {
        throw new Error("Не удалось загрузить прогноз погоды");
    }

    return response.json();
}

function formatTemperature(value) {
    return Number.isFinite(value)
        ? Math.round(value) + " °C"
        : "нет данных";
}

function showCity(cityId) {
    activeCityId = String(cityId);

    Array.from(citiesContainer.children).forEach(function (card) {
        card.hidden = card.dataset.cityId !== activeCityId;
    });

    Array.from(cityTabs.children).forEach(function (button) {
        const isActive = button.dataset.cityId === activeCityId;

        button.classList.toggle("city-tabs__button--active", isActive);
        button.setAttribute("aria-pressed", String(isActive));
    });
}

function appendCityCard(city, card) {
    const cityId = String(city.id);
    card.dataset.cityId = cityId;
    citiesContainer.append(card);

    const existingButton = Array.from(cityTabs.children).find(
        function (button) {
            return button.dataset.cityId === cityId;
        }
    );

    if (!existingButton) {
        const button = document.createElement("button");
        button.className = "city-tabs__button";
        button.type = "button";
        button.textContent = getCityLabel(city);
        button.dataset.cityId = cityId;

        button.addEventListener("click", function () {
            showCity(cityId);
        });

        cityTabs.append(button);
    }

    if (activeCityId === null) {
        activeCityId = cityId;
    }

    showCity(activeCityId);
}

function renderWeather(city, weather) {
    const card = document.createElement("article");
    card.className = "forecast";

    const cityTitle = document.createElement("h2");
    cityTitle.className = "forecast__title";
    cityTitle.textContent = getCityLabel(city);
    card.append(cityTitle);

    const currentTemperature = document.createElement("p");
    currentTemperature.className = "forecast__current";
    currentTemperature.textContent =
        "Сейчас: " + formatTemperature(weather.current.temperature_2m);
    card.append(currentTemperature);

    const days = document.createElement("div");
    days.className = "forecast__days";
    card.append(days);

    const dayNames = ["Сегодня", "Завтра", "Послезавтра"];

    weather.daily.time.forEach(function (date, index) {
        const day = document.createElement("section");
        day.className = "forecast__day";

        const dayTitle = document.createElement("h3");
        dayTitle.textContent = dayNames[index];
        day.append(dayTitle);

        const dayDate = document.createElement("p");
        dayDate.textContent = date.split("-").reverse().join(".");
        day.append(dayDate);

        const temperature = document.createElement("p");
        temperature.textContent =
            "Мин.: " +
            formatTemperature(weather.daily.temperature_2m_min[index]) +
            ", макс.: " +
            formatTemperature(weather.daily.temperature_2m_max[index]);
        day.append(temperature);

        days.append(day);
    });

    appendCityCard(city, card);
}

function saveCities() {
    try {
        localStorage.setItem(
            weatherData.citiesKey,
            JSON.stringify(addedCities)
        );
    } catch {
        cityMessage.textContent =
            "Город добавлен, но сохранить список в браузере не удалось.";
    }
}

async function restoreCities() {
    let savedCities;

    try {
        savedCities = JSON.parse(
            localStorage.getItem(weatherData.citiesKey)
        );
    } catch {
        cityMessage.textContent =
            "Не удалось прочитать сохранённые города.";
        return;
    }

    if (!Array.isArray(savedCities) || savedCities.length === 0) {
        return;
    }

    const validCities = savedCities.filter(function (city) {
        return city !== null &&
            typeof city.name === "string" &&
            Number.isFinite(city.latitude) &&
            Number.isFinite(city.longitude);
    });

    cityInput.disabled = true;
    addCityButton.disabled = true;
    cityMessage.textContent =
        "Загружаем погоду для сохранённых городов...";

    try {
        for (const city of validCities) {
            addedCities.push(city);

            try {
                const weather = await getWeather(city);
                renderWeather(city, weather);
            } catch {
                const errorCard = document.createElement("article");
                errorCard.className = "forecast";
                errorCard.textContent =
                    getCityLabel(city) + ": не удалось загрузить погоду.";
                appendCityCard(city, errorCard);
            }
        }

        cityMessage.textContent = "";
    } finally {
        cityInput.disabled = false;
        addCityButton.disabled = false;
    }
}

function getLocation() {
    return new Promise(function (resolve, reject) {
        navigator.geolocation.getCurrentPosition(
            resolve,
            function (error) {
                if (error.code === 1) {
                    reject(new Error(
                        "Доступ к местоположению запрещён. Добавь город вручную."
                    ));
                } else {
                    reject(new Error(
                        "Не удалось определить местоположение. Добавь город вручную."
                    ));
                }
            },
            {
                timeout: 10000
            }
        );
    });
}

async function initializeWeather() {
    await restoreCities();

    if (addedCities.length > 0) {
        return;
    }

    if (!navigator.geolocation) {
        cityMessage.textContent =
            "Геолокация недоступна. Добавь город вручную.";
        return;
    }

    cityInput.disabled = true;
    addCityButton.disabled = true;
    cityMessage.textContent = "Определяем местоположение...";

    let currentCity = null;

    try {
        const position = await getLocation();

        currentCity = {
            id: "current-location",
            name: "Текущее местоположение",
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
        };

        addedCities.push(currentCity);

        cityMessage.textContent = "Загружаем прогноз...";

        const weather = await getWeather(currentCity);
        renderWeather(currentCity, weather);

        cityMessage.textContent = "";
    } catch (error) {
        cityMessage.textContent = error.message;

        if (currentCity !== null) {
            const errorCard = document.createElement("article");
            errorCard.className = "forecast";
            errorCard.textContent =
                "Текущее местоположение: не удалось загрузить погоду.";
            appendCityCard(currentCity, errorCard);
        }
    } finally {
        cityInput.disabled = false;
        addCityButton.disabled = false;

        if (currentCity !== null) {
            saveCities();
        }
    }
}

async function refreshWeather() {
    if (cityInput.disabled) {
        return;
    }

    if (addedCities.length === 0) {
        cityMessage.textContent = "Сначала добавь город.";
        return;
    }

    clearTimeout(searchTimer);
    searchVersion++;

    refreshButton.disabled = true;
    cityInput.disabled = true;
    addCityButton.disabled = true;

    cityMessage.textContent = "Обновляем погоду...";
    citiesContainer.replaceChildren();

    let hasErrors = false;

    try {
        for (const city of addedCities) {
            try {
                const weather = await getWeather(city);
                renderWeather(city, weather);
            } catch {
                hasErrors = true;

                const errorCard = document.createElement("article");
                errorCard.className = "forecast";
                errorCard.textContent =
                    getCityLabel(city) + ": не удалось загрузить погоду.";
                appendCityCard(city, errorCard);
            }
        }

        cityMessage.textContent = hasErrors
            ? "Не удалось обновить все прогнозы. Попробуй ещё раз."
            : "Прогноз обновлён.";
    } finally {
        refreshButton.disabled = false;
        cityInput.disabled = false;
        addCityButton.disabled = false;
    }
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

cityForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const city = selectedCity;

    if (city === null) {
        cityMessage.textContent = "Выбери город из подсказок.";
        return;
    }

    const alreadyAdded = addedCities.some(function (savedCity) {
        return savedCity.id === city.id;
    });

    if (alreadyAdded) {
        cityMessage.textContent = "Этот город уже добавлен.";
        return;
    }

    addCityButton.disabled = true;
    cityInput.disabled = true;
    cityMessage.textContent = "Загружаем прогноз...";

    try {
        const weather = await getWeather(city);

        renderWeather(city, weather);
        showCity(city.id);
        addedCities.push(city);

        cityForm.reset();
        selectedCity = null;
        cityMatches = [];
        cityOptions.replaceChildren();
        cityMessage.textContent = "";
        saveCities();
    } catch {
        cityMessage.textContent =
            "Не удалось загрузить прогноз. Попробуй ещё раз.";
    } finally {
        addCityButton.disabled = false;
        cityInput.disabled = false;
    }
});

refreshButton.addEventListener("click", refreshWeather);

initializeWeather();