<!DOCTYPE html>
<html lang="pl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Analityk Rynku Nieruchomości — Dokumentacja API (Swagger)</title>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css">
    <style>
        html {
            box-sizing: border-box;
            overflow-y: scroll;
        }
        *, *:before, *:after {
            box-sizing: inherit;
        }
        body {
            margin: 0;
            background: #fafafa;
        }
    </style>
</head>
<body>
    <div id="swagger-ui"></div>
    <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
    <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-standalone-preset.js"></script>
    <script>
        window.onload = function () {
            const devToken = @json($devToken ?? null);

            window.ui = SwaggerUIBundle({
                urls: [
                    { url: '/api/openapi/dominik.yaml', name: 'Dominik — Spółdzielnie, Czynsz, Analiza AI (#46)' },
                    { url: '/api/openapi/kamil.yaml', name: 'Kamil — Auth, TOTP, Reset hasła, Użytkownicy (#87)' },
                    { url: '/api/openapi/nikolas.yaml', name: 'Nikolas — Ogłoszenia, Osiedla, Wycena, Ulubione (#88)' }
                ],
                'urls.primaryName': 'Dominik — Spółdzielnie, Czynsz, Analiza AI (#46)',
                dom_id: '#swagger-ui',
                deepLinking: true,
                docExpansion: 'list',
                tryItOutEnabled: true,
                persistAuthorization: true,
                onComplete: function () {
                    if (devToken && window.ui && typeof window.ui.preauthorizeApiKey === 'function') {
                        window.ui.preauthorizeApiKey('bearerAuth', devToken);
                    }
                },
                presets: [
                    SwaggerUIBundle.presets.apis,
                    SwaggerUIStandalonePreset
                ],
                layout: 'StandaloneLayout'
            });
        };
    </script>
</body>
</html>
