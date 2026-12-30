import assert from 'node:assert/strict';
import test from 'node:test';
import { companyEmail, resolveCompany } from './company.ts';

test('resolveCompany defaults to Bosch when the name is unset or blank', () => {
  const bosch = { name: 'Bosch', emailDomain: 'bosch.com', tagline: 'Invented for life' };
  assert.deepEqual(resolveCompany({}), bosch);
  assert.deepEqual(resolveCompany({ VITE_COMPANY_NAME: '  ', VITE_COMPANY_EMAIL_DOMAIN: '' }), bosch);
});

test('resolveCompany never gives another company the Bosch domain or tagline', () => {
  assert.deepEqual(resolveCompany({ VITE_COMPANY_NAME: ' Acme Labs ' }), {
    name: 'Acme Labs', emailDomain: null, tagline: '',
  });
  assert.equal(
    resolveCompany({ VITE_COMPANY_NAME: 'Acme', VITE_COMPANY_EMAIL_DOMAIN: '@acme.example' }).emailDomain,
    'acme.example',
  );
});

test('companyEmail completes a bare username only when the domain is known', () => {
  const bosch = resolveCompany({});
  assert.equal(companyEmail('alex', bosch), 'alex@bosch.com');
  assert.equal(companyEmail('alex@partner.example', bosch), 'alex@partner.example');
  assert.equal(companyEmail('alex', resolveCompany({ VITE_COMPANY_NAME: 'Acme' })), 'alex');
});
