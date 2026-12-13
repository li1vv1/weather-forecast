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