# System Monitorowania Rowerów Miejskich - Lublin

Aplikacja webowa do monitorowania dostępności i tras rowerów miejskich w Lublinie.

## ✨ Funkcje

- 📊 **Wykres dostępności** - wizualizacja liczby wolnych rowerów w czasie
- 🗺️ **Mapa tras** - śledzenie tras poszczególnych rowerów
- 📅 **Interaktywne suwaki czasowe** - dynamiczny wybór zakresu dat
- 📈 **Statystyki** - maksymalne, minimalne i średnie wartości
- 🎨 **Elegancki interfejs** - system zakładek z responsywnym designem

## 🔒 Bezpieczeństwo

### Zaimplementowane zabezpieczenia:

1. **Rate Limiting** - limit 100 zapytań/minutę (konfigurowalny)
2. **Walidacja danych wejściowych** - wszystkie dane są walidowane przed użyciem
3. **Przygotowane zapytania SQL** - ochrona przed SQL Injection
4. **Separacja konfiguracji** - wrażliwe dane w osobnym pliku `config.php`
5. **Limity zapytań** - maksymalny zakres dat (31 dni), limity wyników
6. **Obsługa błędów** - logowanie błędów bez ujawniania szczegółów użytkownikowi
7. **CORS** - konfigurowalne źródła zapytań
8. **Sanityzacja** - walidacja formatów dat i typów danych

## 📁 Struktura projektu

```
RowerLRM/
├── index.html              # Główny plik HTML z systemem zakładek
├── styles.css              # Style CSS (elegancki design)
├── app.js                  # Logika JavaScript
├── get_bike_data.php       # API backend z zabezpieczeniami
├── config.php              # Konfiguracja (NIE COMMITUJ!)
├── config.example.php      # Przykładowa konfiguracja
├── Dockerfile              # Konfiguracja Docker
├── docker-compose.yml      # Docker Compose
├── deploy_to_pi.sh         # Skrypt deploymentu
├── .gitignore              # Pliki do zignorowania w Git
└── README.md               # Ta dokumentacja
```

## 🚀 Instalacja

### 1. Sklonuj repozytorium

```bash
git clone <twoje-repo>
cd RowerLRM
```

### 2. Skonfiguruj bazę danych

Skopiuj i edytuj plik konfiguracyjny:

```bash
cp config.example.php config.php
```

Edytuj `config.php` i ustaw właściwe dane połączenia:

```php
return [
    'database' => [
        'host' => 'twoj_host',
        'port' => '5432',
        'dbname' => 'twoja_baza',
        'user' => 'twoj_user',
        'password' => 'twoje_haslo'
    ],
    'security' => [
        'rate_limit' => 100,
        'allowed_origins' => ['*'] // Dla produkcji zmień na konkretne domeny!
    ]
];
```

### 3. Uruchom z Docker

```bash
docker-compose up -d
```

Aplikacja będzie dostępna pod adresem: `http://localhost:8099`

### 4. Deploy na Raspberry Pi

Jeśli masz skonfigurowany deploy na Pi:

```bash
./deploy_to_pi.sh
```

## 🎨 Użytkowanie

### Zakładka "Wykres dostępności"

1. Po załadowaniu strony automatycznie wyświetlą się dane z ostatnich 24 godzin
2. Użyj suwaków czasowych aby zmienić zakres danych
3. Wykres automatycznie się zaktualizuje
4. Poniżej wykresu zobaczysz statystyki (max, min, średnia, liczba pomiarów)

### Zakładka "Mapa tras"

1. Wybierz rower z listy rozwijanej
2. Użyj suwaków czasowych aby określić zakres trasy
3. Mapa wyświetli:
   - 🟢 Punkt startowy (zielony)
   - 🔴 Punkt końcowy (czerwony)
   - 🔵 Punkty pośrednie (niebieskie)
   - 🔴 Stacje rowerowe (małe czerwone kropki)
4. Kliknij na markery aby zobaczyć szczegóły

## 🔧 Konfiguracja

### Rate Limiting

W pliku `config.php` możesz dostosować limit zapytań:

```php
'rate_limit' => 100, // Zapytania na minutę
```

### CORS

Dla produkcji ustaw konkretne dozwolone domeny:

```php
'allowed_origins' => [
    'https://twoja-domena.pl',
    'https://inna-domena.pl'
]
```

### Limity zapytań

W `get_bike_data.php` możesz dostosować:
- Maksymalny zakres dat (domyślnie 31 dni)
- Limity wyników zapytań SQL

## 🛡️ Bezpieczeństwo w produkcji

**WAŻNE:** Przed wdrożeniem na produkcję:

1. ✅ Zmień `allowed_origins` na konkretne domeny
2. ✅ Użyj HTTPS
3. ✅ Upewnij się, że `config.php` NIE jest w repozytorium
4. ✅ Ustaw silne hasła do bazy danych
5. ✅ Regularnie aktualizuj zależności
6. ✅ Monitoruj logi błędów
7. ✅ Rozważ użycie WAF (Web Application Firewall)

## 📊 Wymagania

- PHP 8.2+
- PostgreSQL
- Docker & Docker Compose (opcjonalnie)
- Nowoczesna przeglądarka (Chrome, Firefox, Safari, Edge)

## 🐛 Troubleshooting

### Błąd połączenia z bazą danych

Sprawdź czy:
- Dane w `config.php` są poprawne
- Baza danych jest uruchomiona
- Firewall nie blokuje połączenia

### Rate limiting - zbyt wiele zapytań

- Poczekaj minutę lub zwiększ limit w `config.php`

### Mapa się nie ładuje

- Sprawdź konsolę przeglądarki (F12)
- Upewnij się, że masz połączenie z internetem (Leaflet ładuje kafelki z OpenStreetMap)

## 📝 Changelog

### v2.0 - Refaktoryzacja (2025-11-14)

- ✨ Nowy elegancki interfejs z systemem zakładek
- 🔒 Znacznie ulepszone bezpieczeństwo (rate limiting, walidacja, prepared statements)
- 📁 Separacja kodu (HTML, CSS, JS w osobnych plikach)
- 🎨 Responsywny design
- ⚡ Lepsza wydajność i organizacja kodu
- 📖 Pełna dokumentacja

## 📄 Licencja

© 2025 System monitorowania rowerów miejskich - Lublin

## 🤝 Kontakt

Jeśli masz pytania lub sugestie, otwórz issue w repozytorium.
