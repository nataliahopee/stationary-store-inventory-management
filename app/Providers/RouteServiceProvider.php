<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Foundation\Support\Providers\RouteServiceProvider as ServiceProvider;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

class RouteServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        $this->configureRateLimiting();

        $this->routes(function () {
            // sesuaikan bila kamu punya konfigurasi routes berbeda
            require base_path('routes/web.php');
            if (file_exists(base_path('routes/api.php'))) {
                require base_path('routes/api.php');
            }
        });
    }

    protected function configureRateLimiting(): void
    {
        RateLimiter::for('api', function (Request $request) {
            // 60 requests per minute per user id or per IP bila unauthenticated
            return Limit::perMinute(60)->by($request->user()?->id ?: $request->ip());
        });
    }
}
