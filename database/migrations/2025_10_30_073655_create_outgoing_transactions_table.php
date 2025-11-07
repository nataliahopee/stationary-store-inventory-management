<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class CreateOutgoingTransactionsTable extends Migration {
    public function up() {
        Schema::create('outgoing_transactions', function (Blueprint $table) {
            $table->id();
            $table->string('out_code')->nullable()->index();
            $table->timestamp('date')->nullable()->index();
            $table->foreignId('item_id')->constrained('items')->onDelete('cascade');
            $table->integer('out_quantity')->default(0);
            $table->string('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->onDelete('set null');
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('outgoing_attachments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('outgoing_transaction_id')->constrained('outgoing_transactions')->onDelete('cascade');
            $table->string('file_name');
            $table->string('file_path');
            $table->string('mime_type')->nullable();
            $table->integer('size')->nullable();
            $table->timestamp('uploaded_at')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down() {
        Schema::dropIfExists('outgoing_attachments');
        Schema::dropIfExists('outgoing_transactions');
    }
}

