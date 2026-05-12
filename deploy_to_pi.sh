#!/bin/bash

# Skrypt do deploymentu na Raspberry Pi

echo "🚀 Deployment na Raspberry Pi..."

# 1. Skopiuj pliki na Pi
echo "📦 Kopiowanie plików..."
scp index.html styles.css app.js get_bike_data.php config.php Dockerfile docker-compose.yml pi@192.168.191.100:/media/pi/docker/projekty/rowery/

# 2. Połącz się z Pi i uruchom Docker
echo "🐳 Budowanie i uruchamianie kontenera..."
ssh pi@192.168.191.100 << 'EOF'
cd /media/pi/docker/projekty/rowery/

# Zatrzymaj i usuń stary kontener jeśli istnieje
docker-compose down

# Zbuduj nowy obraz i uruchom
docker-compose up -d --build

# Pokaż status
docker-compose ps

echo ""
echo "✅ Deployment zakończony!"
echo "📊 Strona dostępna pod: http://192.168.191.100:8099"
EOF
