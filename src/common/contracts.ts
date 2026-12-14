import { BadRequestException, PipeTransform } from '@nestjs/common';
import Ajv from 'ajv';

export const id = { type: 'string', pattern: '^[1-9][0-9]{0,18}$' };
const text = (maxLength: number) => ({
  type: 'string',
  pattern: '\\S',
  maxLength,
});
const nullable = (schema: object) => ({ anyOf: [schema, { type: 'null' }] });
const number = { type: 'number', minimum: 0 };
const choice = (...values: string[]) => ({ type: 'string', enum: values });
const object = (
  properties: Record<string, any>,
  required: string[] = [],
  minProperties = 0,
) => ({
  type: 'object',
  properties,
  required,
  minProperties,
  additionalProperties: false,
});
const property = {
  title: text(250),
  description: text(12000),
  area_id: id,
  offer_type: choice('sale', 'rent', 'finishing', 'investment'),
  property_type: choice('house', 'shop', 'land'),
  status: choice('available', 'reserved', 'sold', 'rented'),
  area_sqm: { type: 'number', exclusiveMinimum: 0 },
  price: number,
  room_count: nullable({ type: 'integer', minimum: 0, maximum: 2147483647 }),
  latitude: nullable({ type: 'number', minimum: -90, maximum: 90 }),
  longitude: nullable({ type: 'number', minimum: -180, maximum: 180 }),
};
const amount = { type: 'string', pattern: '^[0-9]{1,15}(\\.[0-9]{1,8})?$' };
const date = { type: 'string', format: 'date' };
export const schemas = {
  NewOffice: object(
    {
      name: text(200),
      whatsapp_number: { type: 'string', pattern: '^\\+?[0-9]{7,15}$' },
    },
    ['name', 'whatsapp_number'],
  ),
  Office: object(
    {
      name: text(200),
      address: nullable(text(500)),
      whatsapp_number: { type: 'string', pattern: '^\\+?[0-9]{7,15}$' },
    },
    [],
    1,
  ),
  Area: object({ name: text(150) }, ['name']),
  Property: object(property, [
    'title',
    'description',
    'area_id',
    'offer_type',
    'property_type',
    'area_sqm',
    'price',
  ]),
  PropertyPatch: object(property, [], 1),
  Filters: object({
    office_id: id,
    q: text(150),
    area_id: id,
    offer_type: property.offer_type,
    property_type: property.property_type,
    status: property.status,
    min_price: amount,
    max_price: amount,
    limit: { type: 'string', pattern: '^([1-9][0-9]?|100)$' },
    offset: { type: 'string', pattern: '^[0-9]{1,8}$' },
  }),
  DateRange: object({ from: date, to: date }),
  Order: object(
    { sort_order: { type: 'integer', minimum: 0, maximum: 2147483647 } },
    ['sort_order'],
  ),
};
const ajv = new Ajv({ ownProperties: true });
export class Contract implements PipeTransform {
  private validate;
  constructor(schema: object) {
    this.validate = ajv.compile(schema);
  }
  transform(value: unknown) {
    if (!this.validate(value))
      throw new BadRequestException(ajv.errorsText(this.validate.errors));
    return value;
  }
}
export const idPipe = new Contract(id);
