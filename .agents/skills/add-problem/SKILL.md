---
name: add-problem
description: Creates and inserts a complete coding problem into the Supabase database, including problem metadata, examples, starter code, and test cases. Use when the user asks to add, seed, or create a new algorithm or coding problem in the database.
---

# Add Problem to Database

## Overview
This skill guides the creation and insertion of a complete coding problem into the public Supabase schema (`ylunidkinmvghjcucyjq`). A complete problem record spans four related tables and must be inserted in dependency order to satisfy foreign key constraints.

## Database Schema & Insertion Order

Insert records in this exact order:

1. **`public.problems`** (Parent record)
   - `id`: `uuid` (auto-generated)
   - `title`: `text` (Required — e.g., `"Two Sum"`, `"Valid Parentheses"`)
   - `difficulty`: `text` (Required — strictly `"Easy"`, `"Medium"`, or `"Hard"`)
   - `description`: `text` (Required — Markdown-formatted problem statement, constraints, and follow-ups)
   - `pattern`: `text` (Required — must match one of the supported pattern names below; do not use UI filter labels like `"Recommended"` or `"All"`):
    - `"Hash Table"`, `"Binary Search"`, `"Two Pointers"`, `"Sliding Window"`, `"Linked List"`, `"Stack"`, `"Tree Traversal"`, `"Dynamic Programming"`, `"DFS/BFS"`, `"Topological Sort"`, `"Fast & Slow Pointers"`, `"Intervals"`
   - `constraints`: `text[]` (Problem input bounds and constraints — e.g., array length or node count limits; verify exact column type in table definition before inserting)
   - `hints`: `text[]` (Progressive hints for solving the problem — e.g., ["Hint 1...", "Hint 2..."]; verify exact column type in table definition before inserting)
   - `is_recommended`: `boolean` (Whether the problem is featured under the "Recommended" filter — e.g., true or false)
   - `function_name`: text (Entrypoint function/method name invoked by the runner — e.g., "twoSum", "inorderTraversal", "floodFill")
   - `function_parameter_defaults`: `jsonb` (Default sample inputs keyed by parameter name — e.g., `{"nums": [2, 7, 11, 15], "target": 9}`)
   - `default_parameter_expected_output`: `jsonb` (Expected output corresponding to function_parameter_defaults — e.g., `[0, 1]`)
   - *(Optional columns if applicable: `lesson_id`, `category`, `slug` — verify exact columns before inserting)*
   - `data_structures`: `text[]` (List of data structures that are likely to be used for the problem, e.g. `["tree","stack","array","graph","graph_directed", "graph_undirected"]`)

2. **`public.problem_examples`** (References `problems.id`)
   - `problem_id`: `uuid` (Foreign key -> `problems.id`)
   - `input`: `text` (e.g., `"nums = [2,7,11,15], target = 9"`)
   - `output`: `text` (e.g., `"[0,1]"`)
   - `explanation`: `text` (Nullable — clear explanation of why the output matches)
   - `order_index` / `example_number`: `int` (If ordered)

3. **`public.problem_starter_code`** (References `problems.id`)
   - `problem_id`: `uuid` (Foreign key -> `problems.id`)
   - `language`: `text` (e.g., `"Python"`, `"JavaScript"`, `"TypeScript"`, `"Java"`)
   - `starter_code`: `text` (Function/class signature template with type hints and docstrings)

4. **`public.test_cases`** (References `problems.id`)
   - `problem_id`: `uuid` (Foreign key -> `problems.id`)
   - `input`: `jsonb` or `text` (Formatted to match the code execution runner's expected parser)
   - `expected_output`: `jsonb` or `text`
   - `is_hidden` / `is_sample`: `boolean` (Mark first 2–3 cases as visible/sample, remaining edge cases as hidden)

---

## Workflow

### Step 1: Verify Exact Table Columns
Before generating SQL or running an MCP/API insert, inspect the current table definitions if you are unsure of nullable columns or constraints:
```sql
SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('problems', 'problem_examples', 'problem_starter_code', 'test_cases')
ORDER BY table_name, ordinal_position;
```

### Step 2: Check for Existing Duplicates
Query `public.problems` to confirm a problem with the same `title` does not already exist:
```sql
SELECT id, title, difficulty
FROM public.problems
WHERE LOWER(title) = LOWER('<TITLE>');
```

### Step 3: Author Problem Content
When drafting a new problem from a user prompt, LeetCode-style specification, or problem title:

**Description (`problems.description`)**:

Write clean, readable Markdown matching existing problems in `public.problems`.

Use inline code backticks for variables, parameters, and return values (e.g., `nums`, `target`, `-1`).

Highlight algorithmic complexity requirements in bold inline code (e.g., O(log n)).

Use bulleted lists (`*`) or numbered lists (`1.`) for rules and conditions, and blockquotes (`> **Notice:** ...`) for critical edge-case notes.

**Examples (`problem_examples`)**:

Provide 2–3 representative examples covering standard cases and at least one boundary/edge case.

Keep `input` and `output` concise and consistent with parameter names in the starter code.

**Starter Code (`problem_starter_code`)**:

Provide clean, idiomatic signatures for supported languages (defaulting to Python unless otherwise requested).

Include clear parameter names and type annotations (e.g., `def solve(nums: list[int], target: int) -> list[int]:`).

#### Data Structure-Specific Starter Code

For every tree problem, the Python starter code must begin with this definition, before the solution signature:

```python
# Definition for a binary tree node.
# class TreeNode:
#     def __init__(self, val=0, left=None, right=None):
#         self.val = val
#         self.left = left
#         self.right = right
```

**Test Cases (test_cases)**:

Generate at least 15 test cases covering:

**Happy paths**: Exact matches for the visible examples (`is_hidden = false`).

**Boundary bounds**: Empty inputs, single-element arrays, minimum/maximum constraints, negative values (`is_hidden = true`).

**Algorithmic edge cases**: Duplicate values, disconnected components, cycles, already-sorted/reverse-sorted inputs, or worst-case time complexity inputs (`is_hidden = true`).

### Step 4: Insert Atomically via SQL Transaction
Wrap all inserts inside a `BEGIN; ... COMMIT;` SQL transaction using CTEs (`WITH new_problem AS (...)`) so that if any child insert fails, no orphaned problem row is left behind:

```sql
BEGIN;

WITH new_problem AS (
  INSERT INTO public.problems (
  title,
  difficulty,
  description,
  pattern,
  constraints,
  hints,
  is_recommended,
  function_name,
  function_parameters,
  function_parameter_defaults,
  default_parameter_expected_output,
  data_structures
)
VALUES (
  '<TITLE>',
  '<Easy|Medium|Hard>',
  $$<MARKDOWN_DESCRIPTION>$$,
  '<PATTERN>',
  ARRAY['<CONSTRAINT_1>', '<CONSTRAINT_2>']::jsonb,
  ARRAY['<HINT_1>', '<HINT_2>'],
  false,
  '<FUNCTION_NAME>',
  ARRAY['<PARAM_1>', '<PARAM_2>'],
  '{"<PARAM_1>": <VAL_1>, "<PARAM_2>": <VAL_2>}'::jsonb,
  '<EXPECTED_OUTPUT>'::jsonb,
  ARRAY['<DATA_STRUCTURE_1>', '<DATA_STRUCTURE_2>'],
)
RETURNING id;
),
inserted_examples AS (
  INSERT INTO public.problem_examples (problem_id, input, output, explanation)
  SELECT id, v.input, v.output, v.explanation
  FROM new_problem
  CROSS JOIN (VALUES
    ('<EXAMPLE_1_INPUT>', '<EXAMPLE_1_OUTPUT>', '<EXPLANATION_1>'),
    ('<EXAMPLE_2_INPUT>', '<EXAMPLE_2_OUTPUT>', NULL)
  ) AS v(input, output, explanation)
),
inserted_starter AS (
  INSERT INTO public.problem_starter_code (problem_id, language, code)
  SELECT id, v.language, v.code
  FROM new_problem
  CROSS JOIN (VALUES
    ('python', $$<PYTHON_STARTER_CODE>$$)
  ) AS v(language, code)
)
INSERT INTO public.test_cases (problem_id, input, expected_output, is_hidden)
SELECT id, v.input, v.expected_output, v.is_hidden
FROM new_problem
CROSS JOIN (VALUES
  ('<TEST_1_INPUT>', '<TEST_1_OUTPUT>', false),
  ('<TEST_2_INPUT>', '<TEST_2_OUTPUT>', true)
) AS v(input, expected_output, is_hidden);

COMMIT;
```

### Step 5: Verify Inserted Records
Run a quick join check after committing to verify that all child rows linked properly:

```sql
SELECT
  p.id,
  p.title,
  p.difficulty,
  COUNT(DISTINCT pe.id) AS example_count,
  COUNT(DISTINCT psc.id) AS starter_code_count,
  COUNT(DISTINCT tc.id) AS test_case_count
FROM public.problems p
LEFT JOIN public.problem_examples pe ON pe.problem_id = p.id
LEFT JOIN public.problem_starter_code psc ON psc.problem_id = p.id
LEFT JOIN public.test_cases tc ON tc.problem_id = p.id
WHERE p.title = '<TITLE>'
GROUP BY p.id, p.title, p.difficulty;
```

### Validation Checklist
- [ ] difficulty is capitalized strictly as Easy, Medium, or Hard.

- [ ] Dollar-quoting (`$$...$$`) is used for multi-line descriptions and starter code to avoid single-quote escaping bugs.

- [ ] At least 2 visible sample test cases (`is_hidden = false`) and 8+ hidden edge-case tests (`is_hidden = true`) are included.

- [ ] Starter code parameter names and return types align with how `test_cases` inputs are parsed by the execution sandbox.

- [ ] No duplicate `title` already exists in `public.problems`.