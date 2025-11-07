<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class CreateIncomingTransactionsTable extends Migration
{
    public function up()
    {
        Schema::create('incoming_transactions', function (Blueprint $table) {
            $table->id();
            $table->string('in_code')->unique();
            $table->timestamp('date')->nullable();
            $table->foreignId('item_id')->nullable()->constrained('items')->nullOnDelete();
            $table->integer('in_quantity')->default(0);
            $table->string('supplier')->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('incoming_attachments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('incoming_transaction_id')->nullable()->constrained('incoming_transactions')->nullOnDelete();
            $table->string('file_name');
            $table->string('file_path'); // e.g. "incoming_attachments/abc.jpg"
            $table->string('mime_type')->nullable();
            $table->bigInteger('size')->nullable();
            $table->timestamp('uploaded_at')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down()
    {
        Schema::dropIfExists('incoming_attachments');
        Schema::dropIfExists('incoming_transactions');
    }
}
