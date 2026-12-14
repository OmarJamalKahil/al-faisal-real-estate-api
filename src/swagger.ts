import { INestApplication, RequestMethod } from '@nestjs/common';
import {
  GUARDS_METADATA,
  HTTP_CODE_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { ModulesContainer } from '@nestjs/core';
import type { Response } from 'express';
import { join, dirname } from 'node:path';
import { schemas, id } from './common/contracts';
import examples from './swagger-examples.json';

const string = { type: 'string' };
const fields = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
});
const list = (items: object) => ({ type: 'array', items });
const admin = fields({
  id,
  office_id: { anyOf: [id, { type: 'null' }] },
  username: string,
  role: { type: 'string', enum: ['office', 'platform'] },
});
const office = fields({
  id,
  name: string,
  address: { type: ['string', 'null'] },
  whatsapp_number: string,
});
const area = fields({ id, name: string });
const property = fields({
  ...schemas.Property.properties,
  id,
  created_by: id,
  office_id: id,
  area_sqm: string,
  price: string,
  latitude: { type: ['string', 'null'] },
  longitude: { type: ['string', 'null'] },
  published_at: { type: 'string', format: 'date-time' },
  updated_at: { type: 'string', format: 'date-time' },
});
const image = fields({
  id,
  property_id: id,
  sort_order: { type: 'integer' },
  storage_path: string,
  url: string,
});
const outputs: Record<string, object> = {
  'GET /': string,
  'POST /admins/login': fields({ access_token: string }),
  'GET /admins/me': admin,
  'PATCH /admins/me': admin,
  'GET /offices': list(office),
  'POST /offices': fields({ office, username: string, password: string }),
  'GET /properties/mine': list(
    fields({ ...property.properties, area_name: string }),
  ),
  'GET /offices/{id}': office,
  'PATCH /offices/me': office,
  'GET /areas': list(area),
  'POST /areas': area,
  'PATCH /areas/{id}': area,
  'GET /properties': list(
    fields({ ...property.properties, area_name: string }),
  ),
  'GET /properties/{id}': fields({
    ...property.properties,
    area_name: string,
    office_name: string,
    whatsapp_number: string,
  }),
  'POST /properties': property,
  'PATCH /properties/{id}': property,
  'GET /properties/{id}/images': list(image),
  'POST /properties/{id}/images': image,
  'PATCH /properties/{id}/images/{imageId}': image,
  'GET /properties/{id}/views': fields({
    property_id: id,
    total: string,
    daily: list(
      fields({ date: { type: 'string', format: 'date' }, count: string }),
    ),
  }),
};
const credentials = (keys: string[]) => ({
  type: 'object',
  additionalProperties: false,
  required: keys,
  properties: Object.fromEntries(keys.map((k) => [k, string])),
});
const contracts: Record<
  string,
  {
    body?: object;
    query?: { properties: Record<string, unknown> };
    summary: string;
  }
> = {
  'GET /': { summary: 'Check the API' },
  'POST /admins/login': {
    summary: 'Sign in and obtain a bearer token',
    body: credentials(['username', 'password']),
  },
  'GET /admins/me': { summary: 'Read your account' },
  'PATCH /admins/me': {
    summary: 'Rename your account',
    body: credentials(['username']),
  },
  'PATCH /admins/me/password': {
    summary: 'Change password and invalidate existing tokens',
    body: credentials(['currentPassword', 'newPassword']),
  },
  'POST /offices': {
    summary:
      'Platform administrator: create an office and return its initial credentials once',
    body: schemas.NewOffice,
  },
  'GET /properties/mine': {
    summary: 'Office account: list your own properties',
    query: schemas.Filters,
  },
  'GET /offices': { summary: 'List office contact details' },
  'GET /offices/{id}': { summary: 'Read office contact details' },
  'PATCH /offices/me': {
    summary: 'Update your office contact details',
    body: schemas.Office,
  },
  'GET /areas': { summary: 'List areas' },
  'POST /areas': { summary: 'Create an area', body: schemas.Area },
  'PATCH /areas/{id}': { summary: 'Rename an area', body: schemas.Area },
  'DELETE /areas/{id}': { summary: 'Delete an unused area' },
  'GET /properties': {
    summary: 'Search and filter listings',
    query: schemas.Filters,
  },
  'GET /properties/{id}': {
    summary: 'Read listing details and count one view',
  },
  'POST /properties': { summary: 'Publish a listing', body: schemas.Property },
  'PATCH /properties/{id}': {
    summary: 'Update your office listing',
    body: schemas.PropertyPatch,
  },
  'DELETE /properties/{id}': {
    summary: 'Delete your office listing and related records',
  },
  'GET /properties/{id}/images': { summary: 'List images in display order' },
  'POST /properties/{id}/images': {
    summary: 'Upload one JPEG, PNG or WebP (up to 8 MiB)',
    body: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  },
  'PATCH /properties/{id}/images/{imageId}': {
    summary: 'Move an image to an unused display position',
    body: schemas.Order,
  },
  'DELETE /properties/{id}/images/{imageId}': { summary: 'Remove an image' },
  'GET /properties/{id}/views': {
    summary: 'Read total and daily view counts for your office listing',
    query: schemas.DateRange,
  },
};
export function openapi(app: INestApplication) {
  const paths: Record<string, any> = {};
  for (const mod of app.get(ModulesContainer).values()) {
    for (const { metatype } of mod.controllers.values()) {
      if (!metatype) continue;
      for (const name of Object.getOwnPropertyNames(metatype.prototype)) {
        const handler = metatype.prototype[name];
        const method = Reflect.getMetadata(METHOD_METADATA, handler);
        if (method === undefined) continue;
        const verb = RequestMethod[method];
        const path =
          (
            '/' +
            [
              Reflect.getMetadata(PATH_METADATA, metatype),
              Reflect.getMetadata(PATH_METADATA, handler),
            ].join('/')
          )
            .replace(/\/+/g, '/')
            .replace(/\/$/, '')
            .replace(/:(\w+)/g, '{$1}') || '/';
        const key = verb + ' ' + path;
        const spec = contracts[key];
        const sample = (
          examples as Record<
            string,
            {
              request: string;
              body?: unknown;
              responses: Record<string, unknown>;
              failures?: Record<string, { path: string; body?: unknown }>;
            }
          >
        )[key];
        if (!spec)
          throw new Error('Missing API contract: ' + verb + ' ' + path);
        const guard =
          Reflect.getMetadata(GUARDS_METADATA, handler) ||
          Reflect.getMetadata(GUARDS_METADATA, metatype);
        const params: any[] = [...path.matchAll(/\{(\w+)\}/g)].map((m) => ({
          name: m[1],
          in: 'path',
          required: true,
          schema: id,
          example: '1',
        }));
        if (spec.query)
          for (const [key, schema] of Object.entries(spec.query.properties))
            params.push({ name: key, in: 'query', schema });
        const status =
          Reflect.getMetadata(HTTP_CODE_METADATA, handler) ??
          (verb === 'POST' ? 201 : 200);
        const multipart = verb === 'POST' && path.endsWith('/images');
        const responses: Record<string, object> = {
          [status]: { description: status === 204 ? 'No content' : 'Success' },
        };
        const output = outputs[verb + ' ' + path];
        if (output)
          responses[status] = {
            description: 'Success',
            content: {
              [path === '/' ? 'text/html' : 'application/json']: {
                schema: output,
                example: sample?.responses[status],
              },
            },
          };
        for (const [code, example] of Object.entries(sample?.responses ?? {})) {
          if (Number(code) < 400) continue;
          responses[code] = {
            description: (
              {
                403: 'Insufficient permissions',
                400: 'Invalid request',
                401: 'Authentication failed',
                404: 'Resource not found',
                409: 'Conflicting data',
                413: 'Image too large',
                502: 'Storage request failed',
                503: 'Service unavailable',
              } as Record<string, string>
            )[code],
            content: {
              'application/json': {
                example,
                schema: {
                  type: 'object',
                  properties: {
                    statusCode: { type: 'integer' },
                    message: { oneOf: [string, list(string)] },
                    error: string,
                  },
                  required: ['statusCode', 'message'],
                },
              },
            },
          };
        }
        (paths[path] ??= {})[verb.toLowerCase()] = {
          tags: [
            path.includes('/images')
              ? 'Images'
              : path.endsWith('/views')
                ? 'Views'
                : path.split('/')[1] || 'API',
          ],
          summary: spec.summary,
          description: sample
            ? 'Example: `' + verb + ' ' + sample.request + '`'
            : undefined,
          operationId: metatype.name + '_' + name,
          parameters: params,
          security: guard ? [{ bearerAuth: [] }] : [],
          responses,
          ...(spec.body
            ? {
                requestBody: {
                  required: true,
                  content: {
                    [multipart ? 'multipart/form-data' : 'application/json']: {
                      schema: spec.body,
                      ...(multipart
                        ? {}
                        : {
                            examples: {
                              success: {
                                summary:
                                  'Valid request (replace sample credentials and IDs)',
                                value: sample?.body,
                              },
                              ...Object.fromEntries(
                                Object.entries(sample?.failures ?? {})
                                  .filter(
                                    ([code, f]) =>
                                      ['400', '409'].includes(code) &&
                                      f.body !== undefined,
                                  )
                                  .map(([code, f]) => [
                                    'error' + code,
                                    {
                                      summary: 'Example returning HTTP ' + code,
                                      value: f.body,
                                    },
                                  ]),
                              ),
                            },
                          }),
                    },
                  },
                },
              }
            : {}),
        };
      }
    }
  }
  return {
    openapi: '3.1.0',
    info: { title: 'Al Faisal Real Estate API', version: '1.0.0' },
    paths,
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
    },
  };
}
export function setupSwagger(app: INestApplication) {
  const document = openapi(app),
    server = app.getHttpAdapter();
  server.get('/swagger.json', (_req, res: Response) => res.json(document));
  const assets = dirname(require.resolve('swagger-ui-dist/package.json'));
  for (const file of ['swagger-ui.css', 'swagger-ui-bundle.js']) {
    server.get('/swagger/' + file, (_req, res: Response) =>
      res.sendFile(join(assets, file)),
    );
  }
  server.get('/swagger', (_req, res: Response) =>
    res
      .type('html')
      .send(
        '<!doctype html><meta charset="utf-8"><title>Al Faisal API</title><link rel="stylesheet" href="/swagger/swagger-ui.css"><div id="api"></div><script src="/swagger/swagger-ui-bundle.js"></script><script>SwaggerUIBundle({url:"/swagger.json",dom_id:"#api",validatorUrl:null})</script>',
      ),
  );
}
