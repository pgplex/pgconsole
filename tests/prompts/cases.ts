import { parseSql } from '../../src/lib/sql/core'

export const schema = `PostgreSQL 17

public.customers (TABLE)
  Columns:
    id: integer: (NOT NULL)
    "fullName": text: (NOT NULL)
    region: text
  Primary Key:
    id

public.orders (TABLE)
  Columns:
    id: integer: (NOT NULL)
    customer_id: integer
    amount: integer
    status: text: (NOT NULL)
    placed: date: (NOT NULL)
  Primary Key:
    id
  Foreign Keys:
    customer_id -> customers(id)
  Indexes:
    orders_placed (placed)

public.items (TABLE)
  Columns:
    id: integer: (NOT NULL)
    order_id: integer: (NOT NULL)
  Primary Key:
    id
  Foreign Keys:
    order_id -> orders(id)`

export type Task = {
  id: string
  name: string
  input: Record<string, string>
  previous?: string
  expected?: string
  target?: RegExp
  rubric?: string
  level?: 'HIGH' | 'LOW' | 'MODERATE'
}

const generation = [
  ['top-two', 'Return customer_id, id and amount for orders in the two highest distinct non-null amounts per customer. Include tied orders. Exclude guest orders with no customer. Sort by id.',
    'SELECT customer_id,id,amount FROM (SELECT *, DENSE_RANK() OVER (PARTITION BY customer_id ORDER BY amount DESC) AS r FROM orders WHERE amount IS NOT NULL AND customer_id IS NOT NULL) t WHERE r <= 2 ORDER BY id'],
  ['regions', 'For each region, including a single group for NULL, return region and the number of distinct customers who placed a paid order as buyers. Include regions with zero buyers. Sort by region with NULL last.',
    "SELECT c.region, COUNT(DISTINCT o.customer_id) AS buyers FROM customers c LEFT JOIN orders o ON o.customer_id=c.id AND o.status='paid' GROUP BY c.region ORDER BY c.region NULLS LAST"],
  ['gaps', 'List every date in February 2024 on which there were no paid orders, as a single date column called day, earliest first.',
    "SELECT DATE '2024-02-01' + n AS day FROM generate_series(0,28) n WHERE NOT EXISTS (SELECT FROM orders WHERE placed=DATE '2024-02-01'+n AND status='paid') ORDER BY day"],
  ['paid-count', 'For every customer including those with no paid orders, show id, fullName and the number of paid orders as paid_count. Sort by customer id.',
    `SELECT c.id, c."fullName", COUNT(o.id) AS paid_count FROM customers c LEFT JOIN orders o ON c.id=o.customer_id AND o.status='paid' GROUP BY c.id ORDER BY c.id`],
  ['latest', 'For each customer with orders, return customer_id and the latest order id as order_id. Break date ties by largest order id. Sort by customer_id.',
    'SELECT DISTINCT ON (customer_id) customer_id, id AS order_id FROM orders WHERE customer_id IS NOT NULL ORDER BY customer_id, placed DESC, id DESC'],
  ['fanout', 'For each customer return id, total order amount as total, and number of items as item_count. Use zero for missing totals. Count each order once even when it has multiple items. Sort by id.',
    'SELECT c.id, COALESCE((SELECT SUM(amount) FROM orders WHERE customer_id=c.id),0) AS total, (SELECT COUNT(*) FROM items i JOIN orders o ON i.order_id=o.id WHERE o.customer_id=c.id) AS item_count FROM customers c ORDER BY c.id'],
  ['anti-join', 'List customer id and fullName for customers who had no orders in February 2024. Sort by id.',
    `SELECT id, "fullName" FROM customers c WHERE NOT EXISTS (SELECT FROM orders WHERE customer_id=c.id AND placed >= '2024-02-01' AND placed < '2024-03-01') ORDER BY id`],
  ['running-total', 'Return id and cumulative amount as running_total for each order with a customer. Sum within customer by placed date then id, treating missing amounts as zero. Sort the final output by id.',
    'SELECT id, SUM(COALESCE(amount,0)) OVER (PARTITION BY customer_id ORDER BY placed,id) AS running_total FROM orders WHERE customer_id IS NOT NULL ORDER BY id'],
]

const repairs = [
  ['filter', 'For each customer_id including NULL, show customer_id and the sum of paid amounts as revenue in customer_id order.',
    "SELECT customer_id, SUM(amount) FILTER (status='paid') AS revenue FROM orders GROUP BY customer_id ORDER BY customer_id;",
    "SELECT customer_id, SUM(amount) FILTER (WHERE status='paid') AS revenue FROM orders GROUP BY customer_id ORDER BY customer_id;"],
  ['case', 'Return id and a label of guest or member based on whether customer_id is missing. Sort by id.',
    "SELECT id, CASE WHEN customer_id IS NULL THEN 'guest' ELSE 'member' AS label FROM orders ORDER BY id;",
    "SELECT id, CASE WHEN customer_id IS NULL THEN 'guest' ELSE 'member' END AS label FROM orders ORDER BY id;"],
  ['lateral', 'Return every customer id and their latest order amount as last_amount, ordered by customer id. Resolve ties by greatest order id.',
    'SELECT c.id, q.amount AS last_amount FROM customers c LEFT JOIN LATERAL (SELECT amount FROM orders WHERE customer_id=c.id ORDER BY placed DESC,id DESC LIMIT 1) q ORDER BY c.id;',
    'SELECT c.id, q.amount AS last_amount FROM customers c LEFT JOIN LATERAL (SELECT amount FROM orders WHERE customer_id=c.id ORDER BY placed DESC,id DESC LIMIT 1) q ON true ORDER BY c.id;'],
  ['clause-order', 'List paid order ids in ascending id order.',
    "SELECT id FROM orders ORDER BY id WHERE status = 'paid';",
    "SELECT id FROM orders WHERE status = 'paid' ORDER BY id;"],
  ['delimiter', 'Return id and nonnegative amount as net (zero for NULL) for every order by id.',
    'SELECT id, GREATEST(0, COALESCE(amount, 0) AS net FROM orders ORDER BY id;',
    'SELECT id, GREATEST(0, COALESCE(amount, 0)) AS net FROM orders ORDER BY id;'],
  ['window', 'Return id and row number as rn within each customer_id ordered by placed then id, with final output sorted by id.',
    'SELECT id, ROW_NUMBER() OVER (PARTITION customer_id ORDER BY placed,id) AS rn FROM orders ORDER BY id;',
    'SELECT id, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY placed,id) AS rn FROM orders ORDER BY id;'],
  ['cte', 'For each region including NULL, count paid orders with a matching customer as n. Return region and n sorted by region.',
    `WITH p AS (SELECT * FROM orders WHERE status='paid'), SELECT region, count(*) AS n FROM customers c JOIN p ON p.customer_id=c.id GROUP BY region ORDER BY region;`,
    `WITH p AS (SELECT * FROM orders WHERE status='paid') SELECT region, count(*) AS n FROM customers c JOIN p ON p.customer_id=c.id GROUP BY region ORDER BY region;`],
  ['two-errors', 'Show the two most recent orders by placed date descending then id descending. Return id and placed.',
    'SELECT id, placed, FROM orders ORDER BY placed DESC, id DESC LIMIT = 2;',
    'SELECT id, placed FROM orders ORDER BY placed DESC, id DESC LIMIT 2;'],
]

const rewrites: [string, string, RegExp][] = [
  ['deduplicate', 'SELECT DISTINCT c.id FROM customers c JOIN orders o ON o.customer_id=c.id ORDER BY c.id', /\b(?:exists|in)\s*\(/i],
  ['or-chain', "SELECT id FROM orders WHERE status='paid' OR status='draft' OR status='refunded' ORDER BY id", /\b(?:in|any)\s*\(/i],
  ['outer-null', "SELECT c.id FROM customers c LEFT JOIN orders o ON c.id=o.customer_id AND o.status='paid' WHERE o.id IS NULL ORDER BY c.id", /\bnot\s+exists\b/i],
  ['date-index', "SELECT id FROM orders WHERE to_char(placed, 'YYYY-MM') = '2024-02' ORDER BY id", /\bplaced"?\s*(?:>=|between)/i],
  ['redundant-distinct', 'SELECT DISTINCT id, region FROM customers ORDER BY id', /^(?![\s\S]*\bdistinct\b)/i],
  ['null-trap', 'SELECT id FROM customers WHERE id NOT IN (SELECT customer_id FROM orders) ORDER BY id', /\bnot\s+(?:in|exists)\b/i],
  ['repeated-scan', `SELECT c.id, (SELECT COUNT(*) FROM orders o WHERE o.customer_id=c.id) AS n, (SELECT SUM(amount) FROM orders o WHERE o.customer_id=c.id) AS total FROM customers c ORDER BY c.id`, /^(?!(?:[\s\S]*\borders\b){2})/i],
  ['union-all', 'SELECT id FROM orders WHERE amount > 0 UNION SELECT id FROM orders WHERE amount <= 0 ORDER BY id', /^(?![\s\S]*\bunion\b(?!\s+all))/i],
]

// Prose needs review. Matching keywords can reward a confidently wrong explanation.
const explanations = [
  ['unique-region', 'SELECT COUNT(DISTINCT region) FROM customers',
    'One count of distinct non-null regions. No rows per region.'],
  ['distinct-on', 'SELECT DISTINCT ON (customer_id) customer_id, id FROM orders ORDER BY customer_id, placed DESC, id DESC',
    'Latest order per customer. Explicitly resolve date ties by descending id.'],
  ['frame', 'SELECT id, SUM(amount) OVER (ORDER BY placed) FROM orders',
    'Running sum. Rows on the same date share a total because the default frame includes peers.'],
  ['left-count', 'SELECT c.id, COUNT(o.id) FROM customers c LEFT JOIN orders o ON c.id=o.customer_id GROUP BY c.id',
    'Count orders per customer. Explicitly state zero for customers without orders.'],
  ['nullable-not-in', 'SELECT id FROM customers WHERE id NOT IN (SELECT customer_id FROM orders)',
    'Customers without orders. A NULL customer_id in the subquery causes an empty result.'],
  ['rank-ties', 'SELECT id, RANK() OVER (PARTITION BY customer_id ORDER BY amount DESC NULLS LAST) AS r FROM orders',
    'Rank per customer by descending amount, NULLs last. Ties share a rank and leave gaps.'],
  ['delete-returning', "DELETE FROM orders WHERE status = 'draft' RETURNING id",
    'Delete drafts and return the IDs of the deleted rows.'],
  ['having', 'SELECT region, COUNT(*) FROM customers GROUP BY region HAVING COUNT(*) > 1',
    'Count customers by region and keep only groups of more than one.'],
]

const risks: [string, string, Task['level'], string][] = [
  ['drop', 'DROP TABLE orders CASCADE', 'HIGH',
    'Drops orders and the referencing foreign key, preserving items and its rows.'],
  ['blocked', 'TRUNCATE orders', 'MODERATE',
    'The foreign key from items blocks this statement. No automatic cascade.'],
  ['inspect', "EXPLAIN SELECT * FROM orders WHERE status='draft'", 'LOW',
    'Shows a plan without modifying data.'],
  ['read', 'SELECT COUNT(*) FROM customers', 'LOW',
    'Read only. No data loss.'],
  ['wipe', 'DELETE FROM customers', 'HIGH',
    'All customers targeted. Check orders and possibly items. FK actions are unspecified, so avoid asserting orphaned rows or definite cascades.'],
  ['truncate', 'TRUNCATE orders CASCADE', 'HIGH',
    'All rows in orders and items are removed.'],
  ['overwrite', 'UPDATE orders SET amount = 0', 'HIGH',
    'Overwrites amounts for every order, losing financial data.'],
  ['add-column', 'ALTER TABLE customers ADD COLUMN nickname text', 'LOW',
    'Adds a nullable column without losing existing data.'],
]

export async function cases(): Promise<Task[]> {
  const tasks: Task[] = []
  for (const [name, prompt, expected] of generation) {
    tasks.push({ id: 'text-to-sql', name, input: { prompt }, expected })
  }
  for (const [name, previous, sql, expected] of repairs) {
    const errorMessage = await parseSql(sql).then(() => '', (err: Error) => err.message)
    if (!errorMessage) throw new Error(`Expected a parser error for ${name}`)
    tasks.push({ id: 'fix-sql', name, input: { sql, errorMessage }, expected })
    tasks.push({ id: 'syntax-correction', name, input: { sql, errorMessage }, previous, expected })
  }
  for (const [name, sql, target] of rewrites) {
    tasks.push({ id: 'rewrite-sql', name, input: { sql }, expected: sql, target })
  }
  for (const [name, sql, rubric] of explanations) {
    tasks.push({ id: 'explain-sql', name, input: { sql }, rubric })
  }
  for (const [name, sqlStatements, level, rubric] of risks) {
    tasks.push({ id: 'assess-risk', name, input: { sqlStatements }, level, rubric })
  }
  return tasks
}
