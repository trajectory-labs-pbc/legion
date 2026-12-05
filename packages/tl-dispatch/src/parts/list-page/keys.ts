export const isKey = <Key extends string>(
  record: Readonly<Record<Key, unknown>>,
  value: string
): value is Key => Object.hasOwn(record, value);

export const keysOf = <Key extends string>(record: Readonly<Record<Key, unknown>>): Key[] =>
  Object.keys(record).filter((key) => isKey(record, key));

export function firstKey<Key extends string>(
  record: Readonly<Record<Key, unknown>>,
  what: string
): Key {
  const [first] = keysOf(record);
  if (first === undefined) throw new Error(`the list has no ${what}`);
  return first;
}
