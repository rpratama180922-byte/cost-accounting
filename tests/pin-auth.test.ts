import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPin,
  pinAuthService,
  validatePinFormat,
  validateUsername,
} from '../src/services/auth/pinAuthService.ts';

test('pinAuthService initializes starter Admin user with hashed PIN (no plaintext stored)', async () => {
  pinAuthService.resetStoreForTests();

  const users = await pinAuthService.listUsers();
  assert.equal(users.length, 1);
  assert.equal(users[0].username, 'admin');
  assert.equal(users[0].roleCode, 'ORGANIZATION_OWNER');
  assert.equal(users[0].isDefaultStarterPin, true);

  // Public user object must never expose pinHash or pinSalt
  assert.equal('pinHash' in users[0], false);
  assert.equal('pinSalt' in users[0], false);

  // Verify starter PIN works
  const authed = await pinAuthService.authenticate('ADMIN', '1234');
  assert.equal(authed.username, 'admin');
  const active = await pinAuthService.getActiveSessionUser();
  assert.equal(active?.id, authed.id);
});

test('pinAuthService validates username/PIN format, creates user without email, and changes PIN securely', async () => {
  pinAuthService.resetStoreForTests();

  assert.throws(() => validateUsername('a'), /2 sampai 32/);
  assert.throws(() => validateUsername('bad user!@#'), /hanya boleh/);
  assert.throws(() => validatePinFormat('123'), /4 sampai 8 digit/);
  assert.throws(() => validatePinFormat('abcd'), /4 sampai 8 digit/);

  const created = await pinAuthService.createUser({
    username: 'budi.cost',
    displayName: 'Budi Costing',
    pin: '654321',
    roleCode: 'COST_ACCOUNTANT',
    autoLogin: true,
  });
  assert.equal(created.username, 'budi.cost');
  assert.equal(created.roleCode, 'COST_ACCOUNTANT');

  // Lock & unlock with new user PIN
  pinAuthService.setActiveSessionUserId(null);
  assert.equal(await pinAuthService.getActiveSessionUser(), null);

  const unlocked = await pinAuthService.authenticate('budi.cost', '654321');
  assert.equal(unlocked.id, created.id);

  // Change PIN requires correct old PIN
  await assert.rejects(
    () =>
      pinAuthService.changePin({
        userId: created.id,
        currentPin: '000000',
        newPin: '888888',
      }),
    /PIN lama tidak sesuai/
  );

  await pinAuthService.changePin({
    userId: created.id,
    currentPin: '654321',
    newPin: '888888',
  });

  await assert.rejects(() => pinAuthService.authenticate('budi.cost', '654321'), /PIN tidak sesuai/);
  const reauthed = await pinAuthService.authenticate('budi.cost', '888888');
  assert.equal(reauthed.id, created.id);

  // SHA-256 salted hashes differ across distinct salts
  const h1 = await hashPin('1234', 'salt-a');
  const h2 = await hashPin('1234', 'salt-b');
  assert.notEqual(h1, h2);
  assert.equal(h1.length, 64);
});

test('pinAuthService locks out temporarily after 5 failed PIN attempts and protects last owner', async () => {
  pinAuthService.resetStoreForTests();
  const users = await pinAuthService.listUsers();
  const admin = users[0];

  // Cannot delete last remaining user / owner
  await assert.rejects(() => pinAuthService.removeUser(admin.id), /user terakhir/i);

  for (let i = 0; i < 4; i++) {
    await assert.rejects(() => pinAuthService.authenticate('admin', '9999'), /Sisa percobaan/);
  }
  await assert.rejects(() => pinAuthService.authenticate('admin', '9999'), /dikunci sementara/);
  await assert.rejects(() => pinAuthService.authenticate('admin', '1234'), /Tunggu/);
});
