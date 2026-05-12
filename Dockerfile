# Użyj oficjalnego obrazu PHP z Apache
FROM php:8.2-apache

# Zainstaluj rozszerzenia PostgreSQL
RUN apt-get update && apt-get install -y \
    libpq-dev \
    && docker-php-ext-install pdo pdo_pgsql pgsql \
    && rm -rf /var/lib/apt/lists/*

# Włącz moduły Apache
RUN a2enmod rewrite

# Konfiguracja PHP - dodaj handler dla plików .php
RUN echo '<FilesMatch \.php$>\n\
    SetHandler application/x-httpd-php\n\
</FilesMatch>' > /etc/apache2/conf-available/php-handler.conf \
    && a2enconf php-handler

# Skopiuj pliki aplikacji do kontenera
COPY index.html /var/www/html/
COPY styles.css /var/www/html/
COPY app.js /var/www/html/
COPY get_bike_data.php /var/www/html/
COPY config.php /var/www/html/

# Ustaw uprawnienia
RUN chown -R www-data:www-data /var/www/html \
    && chmod -R 755 /var/www/html \
    && chmod 600 /var/www/html/config.php

# Skonfiguruj Apache - zezwól na dostęp
RUN echo '<Directory /var/www/html/>\n\
    Options Indexes FollowSymLinks\n\
    AllowOverride All\n\
    Require all granted\n\
</Directory>' > /etc/apache2/conf-available/docker-php.conf \
    && a2enconf docker-php

# Expose port 80 (będzie mapowany na 8099 na hoście)
EXPOSE 80
