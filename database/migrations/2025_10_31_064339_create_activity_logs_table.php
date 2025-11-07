<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class CreateActivityLogsTable extends Migration
{
    public function up()
    {
        Schema::create('activity_logs', function (Blueprint $table) {
            $table->id();
            $table->timestamp('timestamp')->useCurrent();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->string('user_name')->nullable();
            $table->string('role')->nullable();
            $table->string('category')->nullable();
            $table->string('activity', 1024);
            $table->string('ip', 45)->nullable();
            $table->text('meta')->nullable(); // optional JSON: old/new data, route, payload
            $table->timestamps();
            $table->index('timestamp');
            $table->index('user_id');
            $table->index('role');
        });
    }

    public function down()
    {
        Schema::dropIfExists('activity_logs');
    }
}

