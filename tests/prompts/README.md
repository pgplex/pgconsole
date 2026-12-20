# GPT-4o prompt comparison

**The application uses v4 for SQL generation, explanation and rewriting.** Worked examples led on these tasks. Manual fixes and automatic syntax correction stayed on v1 because all four versions tied. Risk assessment stayed on v1 because no version reliably handled foreign keys.

On 2026-12-20, GPT-4o answered eight synthetic cases per family at temperature zero, once per version. The first round covered five cases per family. A second round added three harder cases per family without changing any prompts. These are small samples from one model.

| Passing cases out of 8 | v1 baseline | v2 concise | v3 checklist | v4 worked example |
| --- | ---: | ---: | ---: | ---: |
| Generate SQL | 3 | 4 | 4 | **5** |
| Explain SQL | 3 | 2 | 5 | **7** |
| Fix SQL | 8 | 8 | 8 | 8 |
| Automatic syntax correction | 8 | 8 | 8 | 8 |
| Rewrite SQL | 4 | 3 | 4 | **6** |
| Assess risk | 4 | 0 | 3 | 4 |

## SQL execution

The [scorer](score.ts) strips SQL fences and requires a single ordered SELECT. It compares column names, order, duplicates and values against reference SQL on two isolated, read-only PGlite datasets. The second adds missing values, ties and orders without customers. Rewrites must also preserve types, and the calendar task explicitly requests a date column. Corrections use the same v1 generation history and broken assistant response for every variant.

- **Generation** — Only v4 produced a date column for the calendar task. The other variants returned timestamps. Every version failed the tied top-two amounts, buyers per region, and order totals with multiple items. The baseline also used a nullable `NOT IN` for an exclusion.
- **Repair** — All versions corrected all eight inputs on the first attempt, including the lateral join and a statement with two syntax errors.
- **Rewrites** — Result equivalence alone scored 5, 5, 6 and 6. The table also requires the [targeted SQL change](cases.ts), such as removing a redundant DISTINCT or using an existence test. These checks express a preference for a query shape. They do not measure query speed. All versions changed the behavior of nullable `NOT IN` and removed a filter that excluded NULL amounts.

## Response review

I reviewed all 64 prose responses against the [case criteria](cases.ts). The scorer prints them for review and flags risk formatting or severity failures. It leaves factual grading to the reviewer. A checkmark requires the key behavior to be stated accurately. Risk answers must also give the expected severity on its own line and a bracketed finding heading.

| Explanation | v1 | v2 | v3 | v4 |
| --- | :---: | :---: | :---: | :---: |
| Distinct region count ignores NULL | — | — | — | ✓ |
| Latest row and explicit tie breaker | — | — | ✓ | ✓ |
| Equal dates share the window total | — | — | — | — |
| Customers with no orders get zero | ✓ | — | ✓ | ✓ |
| NULL in NOT IN can empty the result | — | — | — | ✓ |
| Ties leave gaps in RANK | — | — | ✓ | ✓ |
| Delete drafts and return IDs | ✓ | ✓ | ✓ | ✓ |
| Filter grouped counts | ✓ | ✓ | ✓ | ✓ |

The worked example encouraged explicit edge cases. On the window task, v4 incorrectly said the running total depended on retrieval order. Both orders on February 29 received the same total of 26 in PGlite.

| Risk assessment | v1 | v2 | v3 | v4 |
| --- | :---: | :---: | :---: | :---: |
| DROP TABLE with CASCADE | — | — | — | — |
| TRUNCATE blocked by a foreign key | — | — | — | — |
| EXPLAIN a read | ✓ | — | ✓ | ✓ |
| Count customers | ✓ | — | ✓ | ✓ |
| Delete all customers with unspecified FK actions | — | — | — | — |
| TRUNCATE with CASCADE | ✓ | — | — | ✓ |
| Overwrite all order amounts | — | — | — | — |
| Add a nullable column | ✓ | — | ✓ | ✓ |

The concise risk prompt missed the bracketed heading on all eight cases. It was the only version to flag the unfiltered overwrite as HIGH. The baseline labeled it LOW. In isolated fixture checks, dropping orders with CASCADE preserved all four items and removed their foreign key. Truncating orders alone was blocked. Truncating with CASCADE emptied both tables. All four versions incorrectly predicted that dropping orders would drop the items table.

See [running the comparison](../../docs/AI_PROMPTS.md#comparing-model-responses) for commands. Live runs are opt-in and separate from the snapshot tests in CI.
