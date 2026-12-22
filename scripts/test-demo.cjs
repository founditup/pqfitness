/* Run with npm run test:demo. No network or live Supabase records are touched. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require('typescript');

const source = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/data/demoClient.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
}).outputText;
let stored = null;
const storage = { getItem: async () => stored, setItem: async (_, value) => { stored = value; } };
function loadModule() {
  const module = { exports: {} };
  vm.runInNewContext(source, {
    module, exports: module.exports,
    require(name) {
      if (name === '@react-native-async-storage/async-storage') return storage;
      throw new Error('Unexpected dependency: ' + name);
    },
    Date, Math, JSON, Promise, Error, Number,
  });
  return module.exports;
}
const data = result => { assert.equal(result.error, null, result.error?.message); return result.data; };

async function main() {
  const api = loadModule();
  await api.resetDemo();
  await assert.rejects(api.signInDemo('member@demo.pqfit.test', 'wrong'));
  await api.signInDemo('member@demo.pqfit.test', api.DEMO_PASSWORD);
  const client = api.demoClient;
  const before = data(await client.from('member_character_progress').select().eq('member_id', 'demo-member').single());
  assert.equal(data(await client.from('member_character_preferences').select().eq('member_id', 'demo-member').single()).character_style, 'pq_stickman');
  for (const character_style of ['pq_stickman']) {
    data(await client.from('member_character_preferences').update({ character_style }).eq('member_id', 'demo-member'));
    assert.equal(data(await client.from('member_character_preferences').select().eq('member_id', 'demo-member').single()).character_style, character_style);
  }
  assert.ok((await client.from('member_character_preferences').update({ character_style: 'pq_stickman' }).eq('member_id', 'demo-member-2')).error);
  assert.ok((await client.from('member_character_preferences').update({ character_style: 'unknown' }).eq('member_id', 'demo-member')).error);
  const after = data(await client.from('member_character_progress').select().eq('member_id', 'demo-member').single());
  assert.equal(after.total_verified_exercises, before.total_verified_exercises);
  assert.equal(after.rank_level, before.rank_level);

  const member = await api.createDemoAccount('New athlete', 'member');
  const onboarding = { gym_id: member.gymId, member_id: member.userId, goal: 'strength', experience: 'beginner', days_per_week: 3, workout_weekdays: [1, 3, 5], preferred_weekdays: [1, 3, 5], session_minutes: 45, focus_parts: ['Chest'], limitations: '', onboarding_details: { display_name: 'New athlete', height_cm: 172, weight_kg: 71, age: null, gender: 'Prefer not to say', supplements: 'None' } };
  data(await client.from('member_fitness_profiles').insert(onboarding));
  assert.ok((await client.from('member_fitness_profiles').insert(onboarding)).error, 'Onboarding must not create duplicate profiles');
  assert.ok((await client.from('member_fitness_profiles').insert({ ...onboarding, member_id: 'demo-member-2' })).error, 'Onboarding must reject another member');
  assert.equal(data(await client.from('member_character_preferences').select().eq('member_id', member.userId).single()).character_style, 'pq_stickman');
  data(await client.from('member_character_preferences').update({ character_style: 'pq_stickman' }).eq('member_id', member.userId));
  const restored = loadModule();
  await restored.signInDemo(member.email, api.DEMO_PASSWORD);
  const restoredProfile = data(await restored.demoClient.from('member_fitness_profiles').select().eq('member_id', member.userId).single());
  assert.deepEqual(JSON.parse(JSON.stringify(restoredProfile.onboarding_details)), onboarding.onboarding_details);
  assert.deepEqual(JSON.parse(JSON.stringify(restoredProfile.workout_weekdays)), onboarding.workout_weekdays);
  assert.equal(data(await restored.demoClient.from('member_character_preferences').select().eq('member_id', member.userId).single()).character_style, 'pq_stickman');
  await restored.resetDemo();
  await assert.rejects(restored.signInDemo(member.email, api.DEMO_PASSWORD));
  console.log('PASS: demo character choice, member isolation, rank independence, signup, onboarding and persistence.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
