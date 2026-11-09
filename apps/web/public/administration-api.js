import { isUuid } from './home.js';

export const roles = { OrgAdmin: 'Administrador de organización', Analyst: 'Analista', Viewer: 'Lector' };
export const statuses = { Active: 'Activa', Suspended: 'Suspendida', Revoked: 'Revocada' };
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const countryPattern = /^[A-Z]{2}$/;

export async function administrationContext(api) {
  const data = await api.request('/api/organizations/administration-context');
  if (!isUuid(data?.userId) || typeof data.canCreateOrganization !== 'boolean' ||
      !Array.isArray(data.managedOrganizationIds) || !data.managedOrganizationIds.every(isUuid)) throw new Error('Contexto administrativo inválido.');
  return data;
}
export function membershipPath(organization, membership) {
  if (!isUuid(organization) || (membership !== undefined && !isUuid(membership))) throw new Error('Ámbito de membresía inválido.');
  return '/api/organizations/' + organization + '/memberships' + (membership ? '/' + membership : '');
}
export function validateMembership(row, org) {
  if (!isUuid(row?.id) || !isUuid(row.userId) || row.organizationId !== org ||
      !Object.hasOwn(roles, row.role) || !Object.hasOwn(statuses, row.status) ||
      !(row.updatedAt === null || typeof row.updatedAt === 'string' && Number.isFinite(Date.parse(row.updatedAt))) ||
      !(row.email == null || typeof row.email === 'string')) throw new Error('La membresía no coincide con la organización.');
  return row;
}
export function organizationBody(fields) {
  const name = fields.name.trim();
  const slug = fields.slug.trim();
  const countryCode = fields.country.trim().toUpperCase();
  const email = fields.email.trim();
  if (!name || name.length > 200 || slug.length > 100 || !slugPattern.test(slug) || !countryPattern.test(countryCode) ||
      !email || email.length > 254 || fields.password.length < 12 || fields.password.length > 128) throw new Error('Revisa los datos de la organización y de la cuenta inicial.');
  return { name, slug, countryCode, firstAdministrator: { email, password: fields.password } };
}
export function membershipChange(row, org, role, status) {
  validateMembership(row, org);
  if (!Object.hasOwn(roles, role) || !Object.hasOwn(statuses, status) ||
      (role === row.role && status === row.status)) throw new Error('Selecciona un cambio de rol o de estado.');
  return { role, status, expectedUpdatedAt: row.updatedAt };
}
export function organizationReceipt(row, body) {
  if (!isUuid(row?.id) || row.name !== body.name || row.slug !== body.slug || row.countryCode !== body.countryCode) {
    throw new Error('La respuesta no confirma el alta de la organización.');
  }
  return row;
}
