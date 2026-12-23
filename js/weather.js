/* weather.js — the only file that goes online, and only when a button on the Weather page is tapped.
   It sends a town name, or that town's rough position and dates, to Open-Meteo.com. Nothing else from the plan. */
(function (root) {
  'use strict';
  var Calc = root.Calc;
  var FIND = 'https://geocoding-api.open-meteo.com/v1/search', NOW = 'https://api.open-meteo.com/v1/forecast', PAST = 'https://archive-api.open-meteo.com/v1/archive';
  var YEARS = 10;

  function get(url, params) {
    var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 20000);
    var q = Object.keys(params).map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).join('&');
    return root.fetch(url + '?' + q, { signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('status ' + r.status);
      return r.json();
    }).finally(function () { clearTimeout(timer); });
  }
  function number(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  // Two decimal places is about a kilometer: close enough for weather, without naming a street.
  function rough(v) { return Math.round(v * 100) / 100; }

  function findPlaces(text) {
    return get(FIND, { name: text, count: 8, language: 'en', format: 'json' }).then(function (d) {
      return (Array.isArray(d.results) ? d.results : []).filter(function (r) { return number(r.latitude) !== null && number(r.longitude) !== null; }).map(function (r) {
        return { name: String(r.name || ''), region: [r.admin1, r.country].filter(Boolean).join(', '), lat: rough(r.latitude), lon: rough(r.longitude) };
      });
    });
  }

  /* The service writes every time with the clock offset in force there today, so in winter an August sunset
     comes back an hour early. This works out the true moment and reads it on that town's clock for that date. */
  function clockTime(text, d) {
    var at = typeof text === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(text) && number(d.utc_offset_seconds) !== null ? Date.parse(text + ':00Z') - d.utc_offset_seconds * 1000 : NaN;
    if (isNaN(at)) return '';
    try { return new Date(at).toLocaleTimeString('en-GB', { timeZone: d.timezone, hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
  }

  // Turns the service's separate columns into one row for each day.
  function toDays(d) {
    var x = d && d.daily;
    if (!x || !Array.isArray(x.time)) throw new Error('unexpected answer');
    function at(k, i) { return Array.isArray(x[k]) ? x[k][i] : null; }
    return x.time.filter(Calc.isDate).map(function (t, i) {
      return { date: t, code: number(at('weather_code', i)), high: number(at('temperature_2m_max', i)), low: number(at('temperature_2m_min', i)), rain: number(at('precipitation_sum', i)),
        chance: number(at('precipitation_probability_max', i)), sunset: clockTime(at('sunset', i), d) };
    });
  }

  function forecast(place, weddingDate) {
    var week = Calc.weddingWeek(weddingDate);
    return get(NOW, { latitude: place.lat, longitude: place.lon, timezone: 'auto', past_days: 6, forecast_days: 16,
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,sunset' }).then(function (d) {
      return { at: new Date().toISOString(), days: toDays(d).filter(function (x) { return week.indexOf(x.date) >= 0; }) };
    });
  }

  // One year at a time, because the service turns away a burst of requests. A refusal gets one more try after a pause.
  function past(place, weddingDate, today) {
    function year(date) {
      return get(PAST, { latitude: place.lat, longitude: place.lon, timezone: 'auto', start_date: Calc.addDays(date, -3), end_date: Calc.addDays(date, 3),
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,sunset' }).then(function (d) { return { date: date, days: toDays(d) }; });
    }
    function pause() { return new Promise(function (yes) { setTimeout(yes, 1500); }); }
    return Calc.pastDates(weddingDate, today, YEARS).reduce(function (p, date) {
      return p.then(function (years) {
        return year(date).catch(function () { return pause().then(function () { return year(date); }); }).then(function (y) { return years.concat(y); });
      });
    }, Promise.resolve([])).then(function (years) { return { at: new Date().toISOString(), years: years }; });
  }

  // The service's own meanings for its weather codes, in plain words.
  var WORDS = { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Freezing fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 56: 'Light freezing drizzle', 57: 'Freezing drizzle',
    61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Light freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains', 80: 'Light showers', 81: 'Showers', 82: 'Violent showers',
    85: 'Light snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm with hail', 97: 'Heavy thunderstorm', 99: 'Thunderstorm with heavy hail' };

  root.Weather = { findPlaces: findPlaces, forecast: forecast, past: past, toDays: toDays, words: function (code) { return WORDS[code] || 'No description'; } };
})(window);
