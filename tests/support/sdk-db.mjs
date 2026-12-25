// Stand-in for 'sdk/db': just enough of the table builder to turn
// tgcloud/schema.js into CREATE TABLE statements for local runs.
class Col {
  constructor(type, name) { this.type = type; this.name = name; this.parts = []; }
  primaryKey() { this.parts.push('PRIMARY KEY'); return this; }
  notNull() { this.parts.push('NOT NULL'); return this; }
  unique() { this.parts.push('UNIQUE'); return this; }
  default(v) { this.parts.push(`DEFAULT ${typeof v === 'string' ? `'${v}'` : v}`); return this; }
  get ddl() { return [`"${this.name}"`, this.type, ...this.parts].join(' '); }
}
export const text = (n) => new Col('TEXT', n);
export const integer = (n) => new Col('INTEGER', n);
export const real = (n) => new Col('REAL', n);
export const index = (name) => ({ on: (...cols) => ({ name, cols }) });
export function table(name, cols, extra) {
  const idx = extra ? Object.values(extra(cols)) : [];
  return {
    ddl: [
      `CREATE TABLE "${name}" (${Object.values(cols).map((c) => c.ddl).join(', ')})`,
      ...idx.map((i) => `CREATE INDEX "${i.name}" ON "${name}" (${i.cols.map((c) => `"${c.name}"`).join(', ')})`),
    ],
  };
}
