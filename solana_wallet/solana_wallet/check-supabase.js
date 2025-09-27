const { supabase } = require('./src/config/supabase');

async function checkSupabase() {
  console.log('🔍 Checking Supabase connection...\n');

  try {
    // Test basic connection
    console.log('1. Testing basic connection...');
    const { data, error } = await supabase
      .from('users')
      .select('count')
      .limit(1);

    if (error) {
      console.log('❌ Connection error:', error.message);
      console.log('   Code:', error.code);
      console.log('   Details:', error.details);
      console.log('   Hint:', error.hint);
      
      if (error.code === '42501') {
        console.log('\n📝 This means the table "users" exists but you may not have permission.');
        console.log('   Let\'s check what tables exist...');
      }
    } else {
      console.log('✅ Basic connection successful!');
    }

    // Try to list tables (this might not work with Supabase client)
    console.log('\n2. Checking for existing tables...');
    
    // Test if users_solana exists
    const { data: solanaData, error: solanaError } = await supabase
      .from('users_solana')
      .select('count')
      .limit(1);

    if (solanaError) {
      console.log('❌ users_solana table error:', solanaError.message);
      console.log('   Code:', solanaError.code);
      
      if (solanaError.code === '42501') {
        console.log('\n📝 The users_solana table does NOT exist yet.');
        console.log('   You need to create it in your Supabase dashboard.');
      }
    } else {
      console.log('✅ users_solana table exists and is accessible!');
    }

    // Test if original users table exists
    const { data: usersData, error: usersError } = await supabase
      .from('users')
      .select('count')
      .limit(1);

    if (usersError) {
      console.log('❌ users table error:', usersError.message);
    } else {
      console.log('✅ users table exists (original Starknet table)');
    }

    console.log('\n📋 Summary:');
    console.log('   - If you see "users_solana table does NOT exist", you need to create it');
    console.log('   - If you see "users table exists", your connection is working');
    console.log('\n🔧 Next steps:');
    console.log('   1. Go to your Supabase dashboard');
    console.log('   2. Open SQL Editor');
    console.log('   3. Run the migration SQL I provided earlier');

  } catch (error) {
    console.error('❌ Check failed:', error.message);
  }
}

checkSupabase(); 