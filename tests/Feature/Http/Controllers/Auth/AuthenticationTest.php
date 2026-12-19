<?php

namespace Tests\Feature\Http\Controllers\Auth;

use App\Models\User;
use App\Providers\RouteServiceProvider;
use Illuminate\Auth\Events\Lockout;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Vite;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{

    public function testLoginScreenCanRendered(): void
    {
        $response = $this->get('/login');
        $response->assertStatus(200);
        $response->assertSee(Vite::asset('resources/css/app.css'), false);
        $response->assertSee(Vite::asset('resources/js/app.js'), false);
    }

    public function testLocalViteServerIsAllowedByContentSecurityPolicy(): void
    {
        $hotFile = tempnam(sys_get_temp_dir(), 'vite-hot-');
        file_put_contents($hotFile, 'http://localhost:5173');
        Vite::useHotFile($hotFile);
        $this->app['env'] = 'local';
        config(['app.debug' => true]);

        try {
            $response = $this->get('/login');

            $response->assertOk();
            $response->assertHeaderContains('Content-Security-Policy', "connect-src 'self' http://localhost:5173 ws://localhost:5173");
            $response->assertHeaderContains('Content-Security-Policy', "script-src 'self' 'unsafe-eval' 'unsafe-inline' http://localhost:5173");
            $response->assertHeaderContains('Content-Security-Policy', "style-src 'self' 'unsafe-inline' http://localhost:5173");
            $response->assertHeaderContains('Content-Security-Policy', "worker-src 'self' blob:");
        } finally {
            Vite::useHotFile(public_path('hot'));
            unlink($hotFile);
        }
    }

    public function testProductionDoesNotAllowViteServerInContentSecurityPolicy(): void
    {
        $hotFile = tempnam(sys_get_temp_dir(), 'vite-hot-');
        file_put_contents($hotFile, 'http://localhost:5173');
        Vite::useHotFile($hotFile);
        $this->app['env'] = 'production';
        config(['app.debug' => true]);

        try {
            $response = $this->get('/login');

            $response->assertOk();
            $response->assertHeader('Content-Security-Policy');
            $this->assertStringNotContainsString('localhost:5173', $response->headers->get('Content-Security-Policy'));
            $this->assertStringNotContainsString('worker-src', $response->headers->get('Content-Security-Policy'));
        } finally {
            Vite::useHotFile(public_path('hot'));
            unlink($hotFile);
        }
    }

    public function testUserCanAuthenticateUsingLoginScreen(): void
    {
        /** @var \App\Models\User $user */
        $user = User::factory()->create();
        $response = $this->post('/login', [
            'username' => $user->username,
            'password' => 'password',
        ]);
        $this->assertAuthenticated();
        $response->assertRedirect(RouteServiceProvider::HOME);
    }

    public function testUserCannotAuthenticateWithInvalidPassword(): void
    {
        /** @var \App\Models\User $user */
        $user = User::factory()->create();
        $this->post('/login', [
            'username' => $user->username,
            'password' => 'wrong-password',
        ]);
        $this->assertGuest();
    }

    public function testUserCanLogout(): void
    {
        /** @var \App\Models\User $user */
        $user = User::factory()->create();
        $this->post('/login', ['username' => $user->username, 'password' => 'password']);
        $this->assertAuthenticated();
        $this->followingRedirects()->post('/logout');
        $this->assertGuest();
    }

    public function testExcessiveLoginRequestsAreRateLimited(): void
    {
        /** @var \App\Models\User $user */
        $user = User::factory()->create();

        Event::fake();

        for ($i = 0; $i < 5; $i++) {
            $this->post('/login', [
                'username' => $user->username,
                'password' => 'wrong-password',
            ]);
            if ($i < 5) {
                Event::assertNotDispatched(Lockout::class);
                continue;
            }
            Event::assertDispatched(Lockout::class);
        }
    }
}
