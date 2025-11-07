<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="icon" type="image/png" href="{{ asset('images/logo.png') }}">
    <title>IM Stationary</title>
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.jsx'])
    <script>window.csrfToken = "{{ csrf_token() }}";</script>
</head>
<body class="min-h-screen flex flex-col bg-white">
    <div id="app" class="flex-1"></div>
</body>
</html>