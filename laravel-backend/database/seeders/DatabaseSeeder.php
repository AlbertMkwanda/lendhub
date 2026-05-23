<?php

namespace Database\Seeders;

// use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use App\Models\User;
class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     *
     * @return void
     */
    public function run()
    {
        // 1. Seed 10 random test users using the built-in factory
        //User::factory(10)->create();

        // 2. Call your PostSeeder to create posts
        //$this->call(PostSeeder::class);
        $this->call([
            // Ensure users exist first!
            UserSeeder::class,

            // Core P2P Data
           LoanSeeder::class,
        InvestmentSeeder::class,
          TransactionSeeder::class,
            RepaymentScheduleSeeder::class,
        ]);
    }

}
