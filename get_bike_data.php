<?php
/**
 * API endpoint dla aplikacji rowerowej
 * Obsługuje zapytania o dane rowerów, stacji i dostępności
 */

// Załaduj konfigurację
$config = require_once 'config.php';

// Rate limiting
session_start();
$rate_limit = $config['security']['rate_limit'];
$time_window = 60; // sekund

if (!isset($_SESSION['requests'])) {
    $_SESSION['requests'] = [];
}

// Usuń stare zapytania sprzed minuty
$_SESSION['requests'] = array_filter($_SESSION['requests'], function($timestamp) use ($time_window) {
    return $timestamp > (time() - $time_window);
});

// Sprawdź limit
if (count($_SESSION['requests']) >= $rate_limit) {
    http_response_code(429);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Zbyt wiele zapytań. Spróbuj ponownie za chwilę.']);
    exit;
}

// Dodaj obecne zapytanie
$_SESSION['requests'][] = time();

// Nagłówki CORS
$allowed_origins = $config['security']['allowed_origins'];
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';

if ($allowed_origins[0] === '*' || in_array($origin, $allowed_origins)) {
    header('Access-Control-Allow-Origin: ' . ($allowed_origins[0] === '*' ? '*' : $origin));
}

header('Content-Type: application/json');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Obsługa preflight request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// Tylko metoda POST jest dozwolona
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Metoda niedozwolona']);
    exit;
}

try {
    // Połączenie z bazą danych PostgreSQL
    $db = $config['database'];
    $dsn = "pgsql:host={$db['host']};port={$db['port']};dbname={$db['dbname']}";
    $pdo = new PDO($dsn, $db['user'], $db['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false
    ]);
    
    // Pobierz i waliduj dane wejściowe
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (json_last_error() !== JSON_ERROR_NONE) {
        throw new Exception('Nieprawidłowy format JSON');
    }
    
    // Waliduj akcję
    $allowed_actions = ['getBikeIds', 'getBikeStations', 'getChartDateRange', 'getBikeDateRange', 'getBikeRoute', 'getAvailability'];
    $action = $input['action'] ?? 'getAvailability';
    
    if (!in_array($action, $allowed_actions)) {
        throw new Exception('Nieprawidłowa akcja');
    }
    
    if ($action === 'getBikeIds') {
        // Pobierz listę ID rowerów
        $sql = "SELECT DISTINCT \"RowerID\" 
                FROM rowerydokladnelublin 
                WHERE \"RowerID\" IS NOT NULL 
                ORDER BY \"RowerID\" ASC 
                LIMIT 1000";
        
        $stmt = $pdo->query($sql);
        $results = $stmt->fetchAll();
        
        echo json_encode($results);
        
    } elseif ($action === 'getBikeStations') {
        // Pobierz dane o stacjach rowerowych
        $sql = "SELECT \"stacjaID\", \"longitude\", \"latitude\", \"nazwa\" 
                FROM rowerystacjelublin 
                WHERE \"longitude\" IS NOT NULL 
                AND \"latitude\" IS NOT NULL 
                LIMIT 1000";
        
        $stmt = $pdo->query($sql);
        $results = $stmt->fetchAll();
        
        echo json_encode($results);
        
    } elseif ($action === 'getChartDateRange') {
        // Pobierz zakres dat dla wykresu dostępności
        $sql = "SELECT 
                    MIN(\"timestamp\") as \"minDate\",
                    MAX(\"timestamp\") as \"maxDate\"
                FROM rowerylublin";
        
        $stmt = $pdo->query($sql);
        $result = $stmt->fetch();
        
        echo json_encode($result);
        
    } elseif ($action === 'getBikeDateRange') {
        // Pobierz zakres dat dla konkretnego roweru
        if (!isset($input['bikeId'])) {
            throw new Exception('Brak wymaganego parametru bikeId');
        }
        
        // Waliduj bikeId (musi być liczbą całkowitą)
        $bikeId = filter_var($input['bikeId'], FILTER_VALIDATE_INT);
        if ($bikeId === false) {
            throw new Exception('Nieprawidłowe ID roweru');
        }
        
        $sql = "SELECT 
                    MIN(\"Timestamp\") as \"minDate\",
                    MAX(\"Timestamp\") as \"maxDate\"
                FROM rowerydokladnelublin 
                WHERE \"RowerID\" = :bikeId 
                AND \"Longitude\" IS NOT NULL 
                AND \"Latitude\" IS NOT NULL";
        
        $stmt = $pdo->prepare($sql);
        $stmt->bindParam(':bikeId', $bikeId, PDO::PARAM_INT);
        $stmt->execute();
        
        $result = $stmt->fetch();
        
        echo json_encode($result);
        
    } elseif ($action === 'getBikeRoute') {
        // Pobierz trasę roweru
        if (!isset($input['bikeId']) || !isset($input['startDate']) || !isset($input['endDate'])) {
            throw new Exception('Brak wymaganych parametrów (bikeId, startDate, endDate)');
        }
        
        // Waliduj bikeId
        $bikeId = filter_var($input['bikeId'], FILTER_VALIDATE_INT);
        if ($bikeId === false) {
            throw new Exception('Nieprawidłowe ID roweru');
        }
        
        // Waliduj daty
        $startDate = validateDateTime($input['startDate']);
        $endDate = validateDateTime($input['endDate']);
        
        $sql = "SELECT \"Longitude\", \"Latitude\", \"RowerID\", \"Timestamp\"
                FROM rowerydokladnelublin 
                WHERE \"RowerID\" = :bikeId 
                AND \"Timestamp\" >= :startDate 
                AND \"Timestamp\" <= :endDate 
                AND \"Longitude\" IS NOT NULL 
                AND \"Latitude\" IS NOT NULL
                ORDER BY \"Timestamp\" ASC 
                LIMIT 10000";
        
        $stmt = $pdo->prepare($sql);
        $stmt->bindParam(':bikeId', $bikeId, PDO::PARAM_INT);
        $stmt->bindParam(':startDate', $startDate);
        $stmt->bindParam(':endDate', $endDate);
        $stmt->execute();
        
        $results = $stmt->fetchAll();
        
        echo json_encode($results);
        
    } else {
        // Domyślna akcja - pobierz dostępność rowerów
        if (!isset($input['startDate']) || !isset($input['endDate'])) {
            throw new Exception('Brak wymaganych dat');
        }

        // Waliduj daty
        $startDate = validateDateTime($input['startDate']);
        $endDate = validateDateTime($input['endDate']);

        // Waliduj interwał agregacji
        $interval = $input['interval'] ?? 'raw';
        $allowed_intervals = ['raw', 'hour', '4hour', 'day'];
        if (!in_array($interval, $allowed_intervals)) {
            $interval = 'raw';
        }

        // Maksymalny zakres dat zależy od interwału
        $maxDays = ['raw' => 2, 'hour' => 60, '4hour' => 180, 'day' => 400];
        $start = new DateTime($startDate);
        $end = new DateTime($endDate);
        $diff = $start->diff($end);
        if ($diff->days > $maxDays[$interval]) {
            throw new Exception('Zakres dat zbyt duży dla wybranego interwału (max ' . $maxDays[$interval] . ' dni)');
        }

        if ($interval === 'hour') {
            $sql = "SELECT ROUND(AVG(\"rowerCount\"))::int AS \"rowerCount\",
                           date_trunc('hour', \"timestamp\") AS \"timestamp\"
                    FROM rowerylublin
                    WHERE \"timestamp\" >= :startDate
                    AND \"timestamp\" <= :endDate
                    GROUP BY date_trunc('hour', \"timestamp\")
                    ORDER BY \"timestamp\" ASC";
        } elseif ($interval === '4hour') {
            $sql = "SELECT ROUND(AVG(\"rowerCount\"))::int AS \"rowerCount\",
                           date_trunc('hour', \"timestamp\") - ((EXTRACT(HOUR FROM \"timestamp\")::int % 4) || ' hours')::interval AS \"timestamp\"
                    FROM rowerylublin
                    WHERE \"timestamp\" >= :startDate
                    AND \"timestamp\" <= :endDate
                    GROUP BY date_trunc('hour', \"timestamp\") - ((EXTRACT(HOUR FROM \"timestamp\")::int % 4) || ' hours')::interval
                    ORDER BY \"timestamp\" ASC";
        } elseif ($interval === 'day') {
            $sql = "SELECT ROUND(AVG(\"rowerCount\"))::int AS \"rowerCount\",
                           date_trunc('day', \"timestamp\") AS \"timestamp\"
                    FROM rowerylublin
                    WHERE \"timestamp\" >= :startDate
                    AND \"timestamp\" <= :endDate
                    GROUP BY date_trunc('day', \"timestamp\")
                    ORDER BY \"timestamp\" ASC";
        } else {
            $sql = "SELECT \"rowerCount\", \"timestamp\"
                    FROM rowerylublin
                    WHERE \"timestamp\" >= :startDate
                    AND \"timestamp\" <= :endDate
                    ORDER BY \"timestamp\" ASC
                    LIMIT 50000";
        }

        $stmt = $pdo->prepare($sql);
        $stmt->bindParam(':startDate', $startDate);
        $stmt->bindParam(':endDate', $endDate);
        $stmt->execute();

        $results = $stmt->fetchAll();

        echo json_encode($results);
    }
    
} catch (PDOException $e) {
    error_log('Database error: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'error' => 'Błąd połączenia z bazą danych'
    ]);
} catch (Exception $e) {
    error_log('Application error: ' . $e->getMessage());
    http_response_code(400);
    echo json_encode([
        'error' => $e->getMessage()
    ]);
}

/**
 * Waliduje i sanityzuje datę w formacie ISO 8601
 * 
 * @param string $date Data do walidacji
 * @return string Zwalidowana data
 * @throws Exception Jeśli data jest nieprawidłowa
 */
function validateDateTime($date) {
    $dt = DateTime::createFromFormat(DateTime::ISO8601, $date);
    if ($dt === false) {
        $dt = DateTime::createFromFormat('Y-m-d\TH:i:s.u\Z', $date);
    }
    if ($dt === false) {
        $dt = DateTime::createFromFormat('Y-m-d\TH:i:s\Z', $date);
    }
    if ($dt === false) {
        throw new Exception('Nieprawidłowy format daty. Użyj formatu ISO 8601.');
    }
    return $dt->format('Y-m-d H:i:s');
}
?>
