/**
 * Aplikacja do monitorowania rowerów miejskich - Lublin
 */

// ============================================
// Zmienne globalne
// ============================================
const charts = {};
let map = null;
let routeLayer = null;
let stationsLayer = null;
let bikeStations = [];
let selectedPeriod = 'month';

// ============================================
// Inicjalizacja aplikacji
// ============================================
window.addEventListener('DOMContentLoaded', function() {
    initTabs();
    initMap();
    initPeriodButtons();
    loadBikeIds();
    loadBikeStations();
    loadAllCharts();
});

// ============================================
// System zakładek
// ============================================
function initTabs() {
    const tabButtons = document.querySelectorAll('.tab-button');
    const tabContents = document.querySelectorAll('.tab-content');

    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const tabName = button.getAttribute('data-tab');

            tabButtons.forEach(btn => btn.classList.remove('active'));
            tabContents.forEach(content => content.classList.remove('active'));

            button.classList.add('active');
            document.getElementById(tabName + '-tab').classList.add('active');

            if (tabName === 'map' && map) {
                setTimeout(() => map.invalidateSize(), 100);
            }
        });
    });
}

// ============================================
// Funkcje pomocnicze
// ============================================
function showMessage(message, type, elementId = 'chartMessage') {
    const messageDiv = document.getElementById(elementId);
    messageDiv.className = 'message ' + type;
    messageDiv.textContent = message;
    messageDiv.style.display = 'block';

    if (type === 'success') {
        setTimeout(() => {
            messageDiv.style.display = 'none';
        }, 3000);
    }
}

function formatDateForDisplay(date) {
    return new Date(date).toLocaleString('pl-PL');
}

async function fetchAPI(action, params = {}) {
    try {
        const response = await fetch('get_bike_data.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: action, ...params })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();

        if (data.error) {
            throw new Error(data.error);
        }

        return data;
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

// ============================================
// Przyciski okresu (mapa)
// ============================================
function initPeriodButtons() {
    document.querySelectorAll('.period-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedPeriod = btn.dataset.period;
            loadBikeRoute();
        });
    });
}

function getPeriodDates() {
    const now = new Date();
    const msPerDay = 24 * 60 * 60 * 1000;
    const offsets = { week: 7, month: 30, year: 365 };
    const days = offsets[selectedPeriod] || 30;
    return { startDate: new Date(now.getTime() - days * msPerDay), endDate: now };
}

// ============================================
// Wykresy dostępności
// ============================================
async function loadAllCharts() {
    const now = new Date();

    const h24Start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const yearStart = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);

    await Promise.all([
        createChart('chart24h',    'stats24hGrid',    'chart24hMessage',    h24Start,    now, 'raw',   'hour'),
        createChart('chartWeek',   'statsWeekGrid',   'chartWeekMessage',   weekStart,   now, 'hour',  'day'),
        createChart('chartMonth',  'statsMonthGrid',  'chartMonthMessage',  monthStart,  now, '4hour', 'day'),
        createChart('chartYear',   'statsYearGrid',   'chartYearMessage',   yearStart,   now, 'day',   'month'),
    ]);
}

async function createChart(canvasId, statsId, msgId, startDate, endDate, interval, timeUnit) {
    showMessage('Ładowanie...', 'loading', msgId);

    try {
        const data = await fetchAPI('getAvailability', {
            startDate: startDate.toISOString(),
            endDate: endDate.toISOString(),
            interval: interval
        });

        document.getElementById(msgId).style.display = 'none';

        if (data.length === 0) {
            showMessage('Brak danych dla tego okresu', 'error', msgId);
            return;
        }

        buildChart(canvasId, data, timeUnit);
        buildStats(statsId, data);

    } catch (error) {
        showMessage('Błąd: ' + error.message, 'error', msgId);
    }
}

function buildChart(canvasId, data, timeUnit) {
    const ctx = document.getElementById(canvasId).getContext('2d');

    if (charts[canvasId]) {
        charts[canvasId].destroy();
    }

    const chartData = data.map(item => ({
        x: new Date(item.timestamp),
        y: parseInt(item.rowerCount || item.rowercount)
    }));

    charts[canvasId] = new Chart(ctx, {
        type: 'line',
        data: {
            datasets: [{
                label: 'Liczba wolnych rowerów',
                data: chartData,
                borderColor: '#667eea',
                backgroundColor: 'rgba(102, 126, 234, 0.1)',
                borderWidth: 2,
                fill: true,
                tension: 0.4,
                pointRadius: 0,
                pointHoverRadius: 5,
                pointHoverBackgroundColor: '#667eea'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    backgroundColor: 'rgba(0,0,0,0.8)',
                    padding: 12,
                    callbacks: {
                        title: context => formatDateForDisplay(context[0].parsed.x),
                        label: context => 'Wolne rowery: ' + context.parsed.y
                    }
                }
            },
            scales: {
                x: {
                    type: 'time',
                    time: {
                        unit: timeUnit,
                        displayFormats: {
                            minute: 'HH:mm',
                            hour: 'dd.MM HH:mm',
                            day: 'dd.MM',
                            month: 'MM.yyyy'
                        }
                    },
                    grid: { color: 'rgba(0,0,0,0.05)' }
                },
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: 'Wolne rowery',
                        font: { size: 12 }
                    },
                    grid: { color: 'rgba(0,0,0,0.05)' }
                }
            },
            interaction: {
                mode: 'nearest',
                axis: 'x',
                intersect: false
            }
        }
    });
}

function buildStats(statsGridId, data) {
    const counts = data.map(item => parseInt(item.rowerCount || item.rowercount));
    const max = Math.max(...counts);
    const min = Math.min(...counts);
    const avg = Math.round(counts.reduce((a, b) => a + b, 0) / counts.length);

    document.getElementById(statsGridId).innerHTML = `
        <div class="stat-card"><h3>Maksimum</h3><p>${max}</p></div>
        <div class="stat-card"><h3>Minimum</h3><p>${min}</p></div>
        <div class="stat-card"><h3>Średnia</h3><p>${avg}</p></div>
        <div class="stat-card"><h3>Pomiarów</h3><p>${data.length}</p></div>
    `;
}

// ============================================
// Mapa
// ============================================
function initMap() {
    map = L.map('map').setView([51.2465, 22.5684], 13);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19
    }).addTo(map);

    stationsLayer = L.layerGroup().addTo(map);
    routeLayer = L.layerGroup().addTo(map);
}

async function loadBikeIds() {
    try {
        const data = await fetchAPI('getBikeIds');

        const select = document.getElementById('bikeId');
        select.innerHTML = '<option value="">Wybierz rower...</option>';

        data.forEach(bike => {
            const option = document.createElement('option');
            const bikeId = bike.RowerID || bike.rowerid;
            option.value = bikeId;
            option.textContent = `Rower ${bikeId}`;
            select.appendChild(option);
        });

        select.addEventListener('change', loadBikeDateRange);

    } catch (error) {
        console.error('Błąd ładowania ID rowerów:', error);
    }
}

async function loadBikeStations() {
    try {
        const data = await fetchAPI('getBikeStations');
        bikeStations = data;
        displayBikeStations();
    } catch (error) {
        console.error('Błąd ładowania stacji:', error);
    }
}

function displayBikeStations() {
    stationsLayer.clearLayers();

    bikeStations.forEach(station => {
        const lat = parseFloat(station.latitude);
        const lon = parseFloat(station.longitude);
        const stationName = station.nazwa || `Stacja ${station.stacjaID || station.stacjaid}`;

        if (!isNaN(lat) && !isNaN(lon)) {
            const icon = L.divIcon({
                className: 'station-marker',
                html: '<div class="station-marker-inner"></div>',
                iconSize: [12, 12],
                iconAnchor: [6, 6]
            });

            const marker = L.marker([lat, lon], { icon: icon })
                .bindPopup(`<b>${stationName}</b><br>Stacja rowerowa`);

            stationsLayer.addLayer(marker);
        }
    });
}

async function loadBikeDateRange() {
    const bikeId = document.getElementById('bikeId').value;
    const periodButtons = document.getElementById('periodButtons');

    if (!bikeId) {
        periodButtons.style.display = 'none';
        routeLayer.clearLayers();
        document.getElementById('mapInfo').style.display = 'none';
        return;
    }

    document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
    periodButtons.querySelector(`[data-period="${selectedPeriod}"]`).classList.add('active');
    periodButtons.style.display = 'flex';

    loadBikeRoute();
}

async function loadBikeRoute() {
    const bikeId = document.getElementById('bikeId').value;

    if (!bikeId) {
        return;
    }

    const { startDate, endDate } = getPeriodDates();

    showMessage('Ładowanie trasy...', 'loading', 'mapMessage');

    try {
        const data = await fetchAPI('getBikeRoute', {
            bikeId: bikeId,
            startDate: startDate.toISOString(),
            endDate: endDate.toISOString()
        });

        if (data.length === 0) {
            showMessage('Brak danych GPS dla wybranego zakresu', 'error', 'mapMessage');
            routeLayer.clearLayers();
            document.getElementById('mapInfo').style.display = 'none';
            return;
        }

        showMessage('Trasa załadowana!', 'success', 'mapMessage');
        displayRoute(data, bikeId);

    } catch (error) {
        showMessage('Błąd: ' + error.message, 'error', 'mapMessage');
    }
}

function displayRoute(routeData, bikeId) {
    routeLayer.clearLayers();

    const validPoints = routeData
        .map(point => ({
            lat: parseFloat(point.Latitude || point.latitude),
            lon: parseFloat(point.Longitude || point.longitude),
            timestamp: point.Timestamp || point.timestamp
        }))
        .filter(point => !isNaN(point.lat) && !isNaN(point.lon) && point.lat !== 0 && point.lon !== 0);

    if (validPoints.length === 0) {
        showMessage('Brak poprawnych danych GPS', 'error', 'mapMessage');
        return;
    }

    const adjustedPoints = validPoints.map(point => {
        const nearest = findNearestStation(point.lat, point.lon);
        if (nearest) {
            return { ...point, lat: nearest.lat, lon: nearest.lon, station: nearest.name, stationId: `${nearest.lat}_${nearest.lon}` };
        }
        return point;
    });

    const deduplicatedPoints = [];
    let lastStationId = null;

    adjustedPoints.forEach((point, index) => {
        const isFirst = index === 0;
        const isLast = index === adjustedPoints.length - 1;
        const currentStationId = point.stationId;

        if (isFirst || isLast) {
            deduplicatedPoints.push(point);
            lastStationId = currentStationId;
        } else if (currentStationId !== lastStationId) {
            deduplicatedPoints.push(point);
            lastStationId = currentStationId;
        }
    });

    const latLngs = deduplicatedPoints.map(p => [p.lat, p.lon]);

    const polyline = L.polyline(latLngs, {
        color: '#667eea',
        weight: 4,
        opacity: 0.7,
        smoothFactor: 1
    }).addTo(routeLayer);

    const start = deduplicatedPoints[0];
    L.circleMarker([start.lat, start.lon], {
        radius: 10, fillColor: '#00ff00', color: '#000', weight: 2, opacity: 1, fillOpacity: 0.8
    }).bindPopup(`<b>Start</b><br>${formatDateForDisplay(start.timestamp)}${start.station ? '<br>' + start.station : ''}`)
      .addTo(routeLayer);

    const end = deduplicatedPoints[deduplicatedPoints.length - 1];
    L.circleMarker([end.lat, end.lon], {
        radius: 10, fillColor: '#ff0000', color: '#000', weight: 2, opacity: 1, fillOpacity: 0.8
    }).bindPopup(`<b>Koniec</b><br>${formatDateForDisplay(end.timestamp)}${end.station ? '<br>' + end.station : ''}`)
      .addTo(routeLayer);

    deduplicatedPoints.forEach((point, index) => {
        if (index !== 0 && index !== deduplicatedPoints.length - 1) {
            L.circleMarker([point.lat, point.lon], {
                radius: 8, fillColor: '#667eea', color: '#fff', weight: 2, opacity: 0.8, fillOpacity: 0.7
            }).bindPopup(`<b>Stacja ${index + 1}</b><br>${formatDateForDisplay(point.timestamp)}${point.station ? '<br>' + point.station : ''}`)
              .addTo(routeLayer);
        }
    });

    map.fitBounds(polyline.getBounds(), { padding: [50, 50] });

    const distance = calculateRouteDistance(latLngs);
    const duration = new Date(end.timestamp) - new Date(start.timestamp);
    const durationMinutes = Math.round(duration / 60000);
    const uniqueStations = deduplicatedPoints.length;

    const infoDiv = document.getElementById('mapInfo');
    infoDiv.innerHTML = `
        <strong>Informacje o trasie roweru ${bikeId}:</strong><br>
        Liczba oryginalnych punktów GPS: ${validPoints.length}<br>
        Liczba unikalnych stacji: ${uniqueStations}<br>
        Przybliżona odległość: ${distance.toFixed(2)} km<br>
        Czas trwania: ${durationMinutes} minut<br>
        Start: ${formatDateForDisplay(start.timestamp)}${start.station ? ` (${start.station})` : ''}<br>
        Koniec: ${formatDateForDisplay(end.timestamp)}${end.station ? ` (${end.station})` : ''}
    `;
    infoDiv.style.display = 'block';
}

function findNearestStation(lat, lon) {
    let nearest = null;
    let minDistance = Infinity;

    bikeStations.forEach(station => {
        const stationLat = parseFloat(station.latitude);
        const stationLon = parseFloat(station.longitude);

        if (!isNaN(stationLat) && !isNaN(stationLon)) {
            const distance = calculateDistance(lat, lon, stationLat, stationLon);

            if (distance < minDistance) {
                minDistance = distance;
                nearest = {
                    lat: stationLat,
                    lon: stationLon,
                    name: station.nazwa || `Stacja ${station.stacjaID || station.stacjaid}`,
                    distance: distance
                };
            }
        }
    });

    return nearest;
}

function calculateRouteDistance(latLngs) {
    let distance = 0;
    for (let i = 0; i < latLngs.length - 1; i++) {
        distance += calculateDistance(
            latLngs[i][0], latLngs[i][1],
            latLngs[i + 1][0], latLngs[i + 1][1]
        );
    }
    return distance;
}

function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}
