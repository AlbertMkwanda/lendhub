<?php

namespace Database\Seeders;

use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Faker\Factory as Faker; // 1. Import Faker

class UserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     *
     * @return void
     */
    public function run(): void
    {
        // Delete existing users
        DB::table('users')->delete();

        // Initialize Faker
        $faker = Faker::create();

        // ---------------------------------------------
        // 1. Define Fixed Test Users (Borrower, Lender)
        // ---------------------------------------------

        $users = [
            [
                'name' => 'Ariel Lender',
                'email' => 'ariel@lendhub.test',
                'phone_number' => '555-000-1111',
                'profile_type' => 'lender',
                'email_verified_at' => Carbon::now(),
                'password' => Hash::make('password'),
                'created_at' => Carbon::now(),
                'updated_at' => Carbon::now(),
            ],
            [
                'name' => 'Ben Borrower', // Added a default borrower test user
                'email' => 'ben@lendhub.test',
                'phone_number' => '555-000-2222',
                'profile_type' => 'borrower',
                'email_verified_at' => Carbon::now(),
                'password' => Hash::make('password'),
                'created_at' => Carbon::now(),
                'updated_at' => Carbon::now(),
            ],
        ];

        // ---------------------------------------------
        // 2. Generate 48 Additional Random Users (Total 50)
        // ---------------------------------------------

        for ($i = 0; $i < 48; $i++) {
            // Alternate between 'lender' and 'borrower' profile types
            $profileType = $i % 2 === 0 ? 'lender' : 'borrower';

            // Generate a fake phone number
            $phoneNumber = $faker->numerify('555-###-####');

            $users[] = [
                'name' => $faker->name,
                'email' => $faker->unique()->safeEmail,
                'phone_number' => $phoneNumber,
                'profile_type' => $profileType,
                'email_verified_at' => Carbon::now(),
                'password' => Hash::make('password'), // All seeded users use 'password'
                'created_at' => Carbon::now()->subDays(rand(1, 365)), // Random date
                'updated_at' => Carbon::now(),
            ];
        }

        // Insert all 50 users into the database
        DB::table('users')->insert($users);
    }
}
