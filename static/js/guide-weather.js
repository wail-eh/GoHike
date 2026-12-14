const weatherBox = document.getElementById("weather");
const guideLocation = weatherBox.dataset.location;
let guidePlace = null;

// turns the location text of the guide into coordinates with the open-meteo geocoding api
// it returns null when the place is not found
async function getPlace(name) {
    const url = "https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name="
        + encodeURIComponent(name);
    const response = await fetch(url);
    const data = await response.json();

    if (!data.results || data.results.length === 0) {
        return null;
    }
    return data.results[0];
}

// asks open-meteo the weather of the next 3 days for these coordinates
async function getWeather(latitude, longitude) {
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + latitude
        + "&longitude=" + longitude
        + "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max"
        + "&timezone=auto&forecast_days=3";
    const response = await fetch(url);
    return await response.json();
}

// open-meteo gives a number for the weather so i turn it into a short text
function weatherText(code) {
    if (code === 0) {
        return "Clear sky";
    } else if (code <= 3) {
        return "Partly cloudy";
    } else if (code <= 48) {
        return "Fog";
    } else if (code <= 67) {
        return "Rain";
    } else if (code <= 77) {
        return "Snow";
    } else if (code <= 82) {
        return "Rain showers";
    } else if (code <= 86) {
        return "Snow showers";
    } else {
        return "Thunderstorm";
    }
}

// shows one small card for every day of the forecast
function showWeather(place, weather) {
    weatherBox.innerHTML = "";

    const title = document.createElement("p");
    title.textContent = "Forecast for " + place.name + ", " + place.country;
    weatherBox.append(title);

    const list = document.createElement("ul");
    list.className = "weather-days";

    for (let i = 0; i < weather.daily.time.length; i++) {
        let dayName = new Date(weather.daily.time[i]).toLocaleDateString("en-GB", { weekday: "long" });
        if (i === 0) {
            dayName = "Today";
        }

        const day = document.createElement("li");
        day.innerText = dayName
            + "\n" + weatherText(weather.daily.weather_code[i])
            + "\n" + Math.round(weather.daily.temperature_2m_min[i]) + "° / "
            + Math.round(weather.daily.temperature_2m_max[i]) + "°C"
            + "\nRain: " + weather.daily.precipitation_probability_max[i] + "%";
        list.append(day);
    }

    weatherBox.append(list);
}

// runs when the page opens
async function loadWeather() {
    try {
        const place = await getPlace(guideLocation);
        if (place === null) {
            weatherBox.textContent = "No weather found for this location.";
            return;
        }
        guidePlace = place;
        const weather = await getWeather(place.latitude, place.longitude);
        showWeather(place, weather);
    } catch (error) {
        weatherBox.textContent = "The weather could not be loaded.";
    }
}

loadWeather();