const form = document.getElementById('search-form');
const cityInput = document.getElementById('city-input');
const locateBtn = document.getElementById('locate-btn');
const statusMessage = document.getElementById('status-message');
const locationName = document.getElementById('location-name');
const weatherIcon = document.getElementById('weather-icon');
const weatherDescription = document.getElementById('weather-description');
const currentTemp = document.getElementById('current-temp');
const feelsLike = document.getElementById('feels-like');
const humidity = document.getElementById('humidity');
const wind = document.getElementById('wind');
const precipitation = document.getElementById('precipitation');
const sunrise = document.getElementById('sunrise');
const sunset = document.getElementById('sunset');
const updatedTime = document.getElementById('updated-time');
const forecastGrid = document.getElementById('forecast-grid');

let activeCoordinates = null;

function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.style.color = isError ? '#ff8d8d' : 'var(--muted)';
}

function weatherDetails(code) {
  const map = {
    0: { label: 'Clear sky', icon: '☀️' },
    1: { label: 'Mainly clear', icon: '🌤️' },
    2: { label: 'Partly cloudy', icon: '⛅' },
    3: { label: 'Overcast', icon: '☁️' },
    45: { label: 'Fog', icon: '🌫️' },
    48: { label: 'Rime fog', icon: '🌫️' },
    51: { label: 'Light drizzle', icon: '🌦️' },
    53: { label: 'Drizzle', icon: '🌦️' },
    55: { label: 'Heavy drizzle', icon: '🌧️' },
    61: { label: 'Light rain', icon: '🌧️' },
    63: { label: 'Rain', icon: '🌧️' },
    65: { label: 'Heavy rain', icon: '⛈️' },
    71: { label: 'Light snow', icon: '🌨️' },
    73: { label: 'Snow', icon: '❄️' },
    75: { label: 'Heavy snow', icon: '❄️' },
    95: { label: 'Thunderstorm', icon: '⛈️' },
    96: { label: 'Thunderstorm with hail', icon: '⛈️' },
    99: { label: 'Severe hail storm', icon: '⛈️' }
  };

  return map[code] || { label: 'Unknown', icon: '🌈' };
}

function formatTime(value) {
  return new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function formatDate(value) {
  return new Date(value).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

function renderCurrentWeather(data, placeLabel) {
  const current = data.current;
  const daily = data.daily;
  const details = weatherDetails(current.weather_code);

  locationName.textContent = placeLabel;
  weatherIcon.textContent = details.icon;
  weatherDescription.textContent = details.label;
  currentTemp.textContent = `${Math.round(current.temperature_2m)}°`;
  feelsLike.textContent = `Feels like ${Math.round(current.apparent_temperature)}°`;
  humidity.textContent = `${Math.round(current.relative_humidity_2m)}%`;
  wind.textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  precipitation.textContent = `${current.precipitation.toFixed(1)} mm`;
  sunrise.textContent = formatTime(daily.sunrise[0]);
  sunset.textContent = formatTime(daily.sunset[0]);
  updatedTime.textContent = formatTime(new Date());
}

function renderForecast(data) {
  const daily = data.daily;
  forecastGrid.innerHTML = '';

  daily.time.slice(0, 7).forEach((day, index) => {
    const details = weatherDetails(daily.weather_code[index]);
    const item = document.createElement('article');
    item.className = 'forecast-item';
    item.innerHTML = `
      <p class="day">${index === 0 ? 'Today' : formatDate(day)}</p>
      <span class="icon">${details.icon}</span>
      <p>${details.label}</p>
      <p class="temps">${Math.round(daily.temperature_2m_max[index])}° / ${Math.round(daily.temperature_2m_min[index])}°</p>
    `;
    forecastGrid.appendChild(item);
  });
}

async function fetchWeatherData(lat, lon, placeLabel) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto`;

  setStatus('Fetching live weather…');
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Weather request failed');
  }

  const data = await response.json();
  renderCurrentWeather(data, placeLabel);
  renderForecast(data);
  setStatus(`Live conditions for ${placeLabel}`);
}

async function resolveCity(city) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('City lookup failed');
  }

  const data = await response.json();
  if (!data.results?.length) {
    throw new Error('City not found');
  }

  const result = data.results[0];
  return {
    lat: result.latitude,
    lon: result.longitude,
    placeLabel: `${result.name}${result.country ? `, ${result.country}` : ''}`
  };
}

async function resolveLocation(lat, lon) {
  const url = `https://geocoding-api.open-meteo.com/v1/reverse?latitude=${lat}&longitude=${lon}&language=en&format=json`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Location lookup failed');
  }

  const data = await response.json();
  const place = data.results?.[0];
  return place ? `${place.name}${place.country ? `, ${place.country}` : ''}` : 'Your location';
}

async function requestWeatherForCoordinates(lat, lon, placeLabel) {
  activeCoordinates = { lat, lon };
  await fetchWeatherData(lat, lon, placeLabel);
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const city = cityInput.value.trim();
  if (!city) {
    setStatus('Please enter a city name.', true);
    return;
  }

  try {
    const resolved = await resolveCity(city);
    await requestWeatherForCoordinates(resolved.lat, resolved.lon, resolved.placeLabel);
  } catch (error) {
    setStatus(error.message || 'Unable to load weather.', true);
  }
});

locateBtn.addEventListener('click', () => {
  if (!navigator.geolocation) {
    setStatus('Geolocation is not supported in this browser.', true);
    return;
  }

  setStatus('Finding your location…');
  navigator.geolocation.getCurrentPosition(
    async (position) => {
      try {
        const placeLabel = await resolveLocation(position.coords.latitude, position.coords.longitude);
        await requestWeatherForCoordinates(position.coords.latitude, position.coords.longitude, placeLabel);
      } catch (error) {
        setStatus(error.message || 'Unable to load your location.', true);
      }
    },
    () => {
      setStatus('Location access was denied.', true);
    }
  );
});

setInterval(() => {
  if (activeCoordinates) {
    fetchWeatherData(activeCoordinates.lat, activeCoordinates.lon, locationName.textContent);
  }
}, 15 * 60 * 1000);

requestWeatherForCoordinates(17.2313, 78.2930, 'Hyderabad, Telangana, India').catch(() => {
  setStatus('Initial weather load failed.', true);
});
