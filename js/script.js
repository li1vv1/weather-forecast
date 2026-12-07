const main = document.createElement("main");
main.className = "weather";
document.body.append(main);

const title = document.createElement("h1");
title.className = "weather__title";
title.textContent = "Прогноз погоды";
main.append(title);

const description = document.createElement("p");
description.className = "weather__description";
description.textContent = "Погода на сегодня и два следующих дня";
main.append(description);