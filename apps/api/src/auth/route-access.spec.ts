/**
 * Every route's access rule, checked from the decorators themselves, so a
 * new endpoint cannot quietly fall back to "any signed-in staff member".
 *
 * RolesGuard lets a route without @Roles through for every staff role,
 * viewers (auditors) included. A route that changes data must therefore
 * name its roles, and those roles must not include viewer.
 */
import 'reflect-metadata';

import { readdirSync, statSync } from 'fs';
import { join } from 'path';

import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';

import { IS_PUBLIC_KEY, ROLES_KEY } from './decorators';
import type { Role } from './roles';

type Ctor = { name: string; prototype: Record<string, unknown> };

interface Route {
  id: string;
  method: RequestMethod;
  isPublic: boolean;
  roles: Role[] | undefined;
}

const SRC = join(__dirname, '..');

function controllerFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return controllerFiles(path);
    return name.endsWith('.controller.ts') ? [path] : [];
  });
}

function routesOf(controller: Ctor): Route[] {
  const base = Reflect.getMetadata(PATH_METADATA, controller) ?? '';
  const proto = controller.prototype;
  return Object.getOwnPropertyNames(proto).flatMap((key) => {
    const handler = proto[key];
    if (key === 'constructor' || typeof handler !== 'function') return [];
    const method = Reflect.getMetadata(METHOD_METADATA, handler);
    if (method === undefined) return [];
    const pick = <T>(k: string): T | undefined =>
      Reflect.getMetadata(k, handler) ?? Reflect.getMetadata(k, controller);
    const path = Reflect.getMetadata(PATH_METADATA, handler);
    return [
      {
        id: `${RequestMethod[method]} /${base}/${path === '/' ? '' : path} (${controller.name}.${key})`,
        method,
        isPublic: pick<boolean>(IS_PUBLIC_KEY) === true,
        roles: pick<Role[]>(ROLES_KEY),
      },
    ];
  });
}

const controllers: Ctor[] = controllerFiles(SRC).flatMap((file) =>
  // Every controller file, found at run time: a new one cannot be missed.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  Object.values(require(file) as Record<string, unknown>).filter(
    (v): v is Ctor =>
      typeof v === 'function' && Reflect.hasMetadata(PATH_METADATA, v),
  ),
);
const routes = controllers.flatMap(routesOf);

const READS = new Set([
  RequestMethod.GET,
  RequestMethod.HEAD,
  RequestMethod.OPTIONS,
]);

/** Routes reachable without signing in. Add here only on purpose. */
const PUBLIC_ROUTES = new Set([
  'AppController.getHealth',
  'AppController.getReady',
  'AuthController.login',
  'AuthController.refresh',
  'AuthController.logout',
]);

/** A viewer's own account state: the only writes a viewer may make. */
const SELF_SERVICE = new Set([
  'AuthController.changePassword',
  'AuthController.logoutAll',
  'NotificationsController.markRead',
]);

const handlerOf = (r: Route) => r.id.replace(/^.*\((.*)\)$/, '$1');

describe('route access', () => {
  it('finds the controllers', () => {
    expect(controllers.length).toBeGreaterThanOrEqual(20);
    expect(routes.length).toBeGreaterThan(50);
  });

  it('makes only the listed routes public', () => {
    const publicRoutes = routes
      .filter((r) => r.isPublic)
      .map(handlerOf)
      .sort();
    expect(publicRoutes).toEqual([...PUBLIC_ROUTES].sort());
  });

  it('names the roles on every route that changes data', () => {
    const unguarded = routes
      .filter((r) => !READS.has(r.method) && !r.isPublic && !r.roles?.length)
      .map((r) => r.id);
    expect(unguarded).toEqual([]);
  });

  it('never lets a viewer change data', () => {
    const viewerWrites = routes
      .filter((r) => !READS.has(r.method) && r.roles?.includes('viewer'))
      .filter((r) => !SELF_SERVICE.has(handlerOf(r)))
      .map((r) => r.id);
    expect(viewerWrites).toEqual([]);
  });
});
