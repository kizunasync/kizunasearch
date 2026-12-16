export const productConfig = {
  table: 'products',
  key: 'id',
  search: ['name', 'brand', 'price'],
  types: { name: 'text', brand: 'text', price: 'int4' },
  return: ['name', 'brand', 'price'],
  fragments: true,
  filters: true,
  roles: ['anon', 'authenticated'],
}

export const tunedProductConfig = { ...productConfig, tuning: {} }

export function priceFor(id) {
  return (Number(id) * 37) % 230 + 19
}
