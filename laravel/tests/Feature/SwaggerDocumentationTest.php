<?php

namespace Tests\Feature;

use Tests\TestCase;

class SwaggerDocumentationTest extends TestCase
{
    public function test_swagger_ui_zwraca_widok_html(): void
    {
        $response = $this->get('/api/documentation');

        $response->assertOk()
            ->assertHeader('Content-Type', 'text/html; charset=UTF-8')
            ->assertSee('swagger-ui', false)
            ->assertSee('swagger-ui-standalone-preset.js', false)
            ->assertSee('/api/openapi/dominik.yaml', false)
            ->assertSee('/api/openapi/kamil.yaml', false)
            ->assertSee('/api/openapi/nikolas.yaml', false);
    }

    public function test_openapi_yaml_zwraca_specyfikacje_z_endpointami(): void
    {
        $response = $this->get('/api/openapi/dominik.yaml');

        $response->assertOk()
            ->assertSee('openapi: 3.0.3', false)
            ->assertSee('/spoldzielnie:', false)
            ->assertSee('/spoldzielnie/{spoldzielnia}/zgloszenia:', false)
            ->assertSee('/zgloszenia-czynszu:', false)
            ->assertSee('/zgloszenia-czynszu/{zgloszenieCzynszu}/zatwierdz:', false)
            ->assertSee('/zgloszenia-czynszu/{zgloszenieCzynszu}/odrzuc:', false)
            ->assertSee('/admin/analiza/przelicz:', false)
            ->assertSee('/admin/analiza/statystyki:', false);

        $this->get('/api/openapi/kamil.yaml')
            ->assertOk()
            ->assertSee('openapi: 3.0.3', false)
            ->assertSee('/user:', false);

        $this->get('/api/openapi/nikolas.yaml')
            ->assertOk()
            ->assertSee('openapi: 3.0.3', false)
            ->assertSee('/osiedla:', false)
            ->assertSee('/osiedla/{osiedle}/ogloszenia:', false)
            ->assertSee('/ogloszenia:', false)
            ->assertSee('/ogloszenia/{ogloszenie}/obrazek:', false)
            ->assertSee('/wycena:', false)
            ->assertSee('/ulubione:', false)
            ->assertSee('/ulubione/{ogloszenie}:', false);

        $this->get('/api/openapi/nieistniejacy.yaml')
            ->assertNotFound();
    }
}
