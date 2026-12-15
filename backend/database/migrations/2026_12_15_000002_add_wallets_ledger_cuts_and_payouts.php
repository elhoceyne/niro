<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('wallets')) {
            Schema::table('wallets', function (Blueprint $table): void {
                if (! Schema::hasColumn('wallets', 'school_id')) {
                    $table->uuid('school_id')->nullable()->index();
                }
                if (! Schema::hasColumn('wallets', 'auto_checkout')) {
                    $table->boolean('auto_checkout')->default(true);
                }
            });

            DB::table('wallets')
                ->whereNull('school_id')
                ->whereExists(function ($q): void {
                    $q->selectRaw('1')
                        ->from('users')
                        ->whereColumn('users.id', 'wallets.user_id')
                        ->whereNotNull('users.school_id');
                })
                ->orderBy('id')
                ->chunkById(200, function ($rows): void {
                    foreach ($rows as $row) {
                        $schoolId = DB::table('users')->where('id', $row->user_id)->value('school_id');
                        if ($schoolId) {
                            DB::table('wallets')->where('id', $row->id)->update(['school_id' => $schoolId]);
                        }
                    }
                });
        }

        if (Schema::hasTable('transactions')) {
            Schema::table('transactions', function (Blueprint $table): void {
                if (! Schema::hasColumn('transactions', 'school_id')) {
                    $table->uuid('school_id')->nullable()->index();
                }
                if (! Schema::hasColumn('transactions', 'department_id')) {
                    $table->uuid('department_id')->nullable()->index();
                }
                if (! Schema::hasColumn('transactions', 'actor_id')) {
                    $table->uuid('actor_id')->nullable()->index();
                }
                if (! Schema::hasColumn('transactions', 'direction')) {
                    $table->string('direction', 10)->default('in');
                }
                if (! Schema::hasColumn('transactions', 'type')) {
                    $table->string('type', 40)->default('wallet_deposit')->index();
                }
                if (! Schema::hasColumn('transactions', 'payment_method')) {
                    $table->string('payment_method', 30)->default('cash');
                }
                if (! Schema::hasColumn('transactions', 'reference_type')) {
                    $table->string('reference_type', 60)->nullable();
                }
                if (! Schema::hasColumn('transactions', 'reference_id')) {
                    $table->string('reference_id', 120)->nullable();
                }
                if (! Schema::hasColumn('transactions', 'notes')) {
                    $table->text('notes')->nullable();
                }
                if (! Schema::hasColumn('transactions', 'occurred_at')) {
                    $table->timestamp('occurred_at')->nullable();
                }
            });

            DB::table('transactions')
                ->whereNull('school_id')
                ->orderBy('id')
                ->chunkById(200, function ($rows): void {
                    foreach ($rows as $row) {
                        $schoolId = $row->user_id
                            ? DB::table('users')->where('id', $row->user_id)->value('school_id')
                            : null;
                        $updates = ['occurred_at' => $row->occurred_at ?? $row->created_at];
                        if ($schoolId) {
                            $updates['school_id'] = $schoolId;
                        }
                        if ((int) ($row->amount ?? 0) < 0 && empty($row->direction)) {
                            $updates['direction'] = 'out';
                        }
                        DB::table('transactions')->where('id', $row->id)->update($updates);
                    }
                });
        }

        if (Schema::hasTable('groups')) {
            Schema::table('groups', function (Blueprint $table): void {
                if (! Schema::hasColumn('groups', 'teacher_cut_type')) {
                    $table->string('teacher_cut_type', 20)->default('percentage');
                }
                if (! Schema::hasColumn('groups', 'teacher_fixed_cut')) {
                    $table->decimal('teacher_fixed_cut', 12, 2)->nullable();
                }
                if (! Schema::hasColumn('groups', 'teacher_fixed_scope')) {
                    $table->string('teacher_fixed_scope', 20)->default('per_month');
                }
            });
        }

        if (Schema::hasTable('checkouts')) {
            Schema::table('checkouts', function (Blueprint $table): void {
                if (! Schema::hasColumn('checkouts', 'teacher_cut_type')) {
                    $table->string('teacher_cut_type', 20)->default('percentage');
                }
                if (! Schema::hasColumn('checkouts', 'teacher_fixed_cut')) {
                    $table->decimal('teacher_fixed_cut', 12, 2)->nullable();
                }
                if (! Schema::hasColumn('checkouts', 'payment_method')) {
                    $table->string('payment_method', 30)->default('cash');
                }
            });
        }

        if (! Schema::hasTable('session_teachers')) {
            Schema::create('session_teachers', function (Blueprint $table): void {
                $table->uuid('id')->primary();
                $table->uuid('school_id')->nullable()->index();
                $table->uuid('schedule_session_id')->index();
                $table->foreign('schedule_session_id')
                    ->references('id')
                    ->on('schedule_sessions')
                    ->cascadeOnDelete();
                $table->uuid('teacher_id')->index();
                $table->foreign('teacher_id')
                    ->references('id')
                    ->on('teachers')
                    ->cascadeOnDelete();
                $table->string('cut_type', 20)->default('fixed');
                $table->decimal('cut_value', 12, 2)->default(0);
                $table->string('notes')->nullable();
                $table->timestamps();
                $table->unique(['schedule_session_id', 'teacher_id'], 'session_teachers_session_teacher_unique');
            });
        }

        if (Schema::hasTable('products')) {
            Schema::table('products', function (Blueprint $table): void {
                if (! Schema::hasColumn('products', 'ownership_type')) {
                    $table->string('ownership_type', 20)->default('school');
                }
                if (! Schema::hasColumn('products', 'author_teacher_id')) {
                    $table->uuid('author_teacher_id')->nullable()->index();
                }
                if (! Schema::hasColumn('products', 'author_name')) {
                    $table->string('author_name')->nullable();
                }
                if (! Schema::hasColumn('products', 'author_cut_type')) {
                    $table->string('author_cut_type', 20)->nullable();
                }
                if (! Schema::hasColumn('products', 'author_cut_value')) {
                    $table->decimal('author_cut_value', 12, 2)->nullable();
                }
            });
        }

        if (Schema::hasTable('order_product')) {
            Schema::table('order_product', function (Blueprint $table): void {
                if (! Schema::hasColumn('order_product', 'author_cut_type')) {
                    $table->string('author_cut_type', 20)->nullable();
                }
                if (! Schema::hasColumn('order_product', 'author_cut_value')) {
                    $table->decimal('author_cut_value', 12, 2)->nullable();
                }
                if (! Schema::hasColumn('order_product', 'author_cut_amount')) {
                    $table->decimal('author_cut_amount', 12, 2)->default(0);
                }
            });
        }

        if (! Schema::hasTable('payouts')) {
            Schema::create('payouts', function (Blueprint $table): void {
                $table->uuid('id')->primary();
                $table->uuid('school_id')->index();
                $table->uuid('department_id')->nullable()->index();
                $table->string('category', 30)->index();
                $table->string('recipient_type', 20)->default('teacher');
                $table->uuid('recipient_teacher_id')->nullable()->index();
                $table->string('recipient_name');
                $table->integer('period_month')->nullable();
                $table->integer('period_year')->nullable();
                $table->decimal('gross_amount', 14, 2)->default(0);
                $table->decimal('payout_amount', 14, 2)->default(0);
                $table->string('payment_method', 30)->default('cash');
                $table->string('status', 20)->default('paid');
                $table->string('reference_code', 60)->unique();
                $table->uuid('paid_by_user_id')->nullable();
                $table->timestamp('paid_at')->nullable();
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('payout_items')) {
            Schema::create('payout_items', function (Blueprint $table): void {
                $table->uuid('id')->primary();
                $table->uuid('payout_id')->index();
                $table->foreign('payout_id')->references('id')->on('payouts')->cascadeOnDelete();
                $table->uuid('school_id')->index();
                $table->string('source_type', 40);
                $table->string('source_id', 120);
                $table->string('recipient_key', 120);
                $table->decimal('gross_amount', 14, 2)->default(0);
                $table->decimal('payout_amount', 14, 2)->default(0);
                $table->json('meta')->nullable();
                $table->timestamps();
                $table->unique(['source_type', 'source_id', 'recipient_key'], 'payout_items_unique_active');
            });
        }

        if (Schema::hasTable('expenses')) {
            Schema::table('expenses', function (Blueprint $table): void {
                if (! Schema::hasColumn('expenses', 'department_id')) {
                    $table->uuid('department_id')->nullable()->index();
                }
            });
        }

        if (Schema::hasTable('permissions')) {
            Schema::table('permissions', function (Blueprint $table): void {
                if (! Schema::hasColumn('permissions', 'school_id')) {
                    $table->uuid('school_id')->nullable()->index();
                }
            });

            DB::table('permissions')
                ->whereNull('school_id')
                ->orderBy('id')
                ->chunkById(200, function ($rows): void {
                    foreach ($rows as $row) {
                        $schoolId = $row->user_id
                            ? DB::table('users')->where('id', $row->user_id)->value('school_id')
                            : null;
                        if ($schoolId) {
                            DB::table('permissions')->where('id', $row->id)->update(['school_id' => $schoolId]);
                        }
                    }
                });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('payout_items');
        Schema::dropIfExists('payouts');
        Schema::dropIfExists('session_teachers');
    }
};
