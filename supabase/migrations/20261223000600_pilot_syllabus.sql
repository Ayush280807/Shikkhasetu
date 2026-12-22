-- Pilot syllabus: MAKAUT B.Tech CSE (AI & ML), programme code 308.
--
-- Unit text is copied from MAKAUT's own documents, with line breaks and spacing tidied.
-- Checked on 23 December 2026:
--   * makautwb.ac.in links to makautexam.net/new_syllabus.html for syllabi.
--   * That index lists the 2020-2021 syllabus as FINAL for this programme, and no later one
--     until the NEP 2020 curriculum, which applies to first-years from 2026-27.
--   * So the 2020-2021 version applies to admission years 2020 to 2025.
-- It stays "unverified" until an administrator compares it with the source and approves it.

do $$
declare
  uni uuid; prog uuid; ver uuid; subj uuid; un uuid;
  s record; u record; t record;
begin
  insert into public.universities (name, short_name)
  values ('Maulana Abul Kalam Azad University of Technology, West Bengal', 'MAKAUT') returning id into uni;
  insert into public.programmes (university_id, degree, branch, code, semesters)
  values (uni, 'B.Tech', 'Computer Science and Engineering (Artificial Intelligence and Machine Learning)', '308', 8)
  returning id into prog;
  insert into public.syllabus_versions (programme_id, label, from_year, to_year, source_url, source_status, notes)
  values (prog, 'AICTE model curriculum, 2020-21', 2020, 2025,
    'https://makautexam.net/aicte_details/aicteugdetails.html', 'Listed as FINAL on the MAKAUT syllabus index',
    'Autonomous colleges may publish their own syllabus. Students admitted from 2026-27 follow the NEP 2020 curriculum, which has not been added.')
  returning id into ver;

  for s in select * from jsonb_to_recordset('[
    {"code": "PCC-CS301", "semester": 3, "name": "Data Structure & Algorithms",
     "notes": "Source: Syllabus/CSEAIML/sem320.pdf. The same document also prints this code as PCC-CS(DS)301.",
     "units": [
      {"n": 1, "h": 10, "title": "Introduction and Searching",
       "content": "Introduction: Basic Terminologies: Elementary Data Organizations, Data Structure Operations: insertion, deletion, traversal etc.; Analysis of an Algorithm, Asymptotic Notations, Time-Space trade off. Searching: Linear Search and Binary Search Techniques and their complexity analysis.",
       "topics": ["Data structure operations", "Analysis of algorithms", "Asymptotic notations", "Time-space trade-off", "Linear search", "Binary search"]},
      {"n": 2, "h": 9, "title": "Stacks and Queues",
       "content": "Stacks and Queues: ADT Stack and its operations: Algorithms and their complexity analysis, Applications of Stacks: Expression Conversion and evaluation - corresponding algorithms and complexity analysis. ADT queue, Types of Queue: Simple Queue, Circular Queue, Priority Queue; Operations on each types of Queues: Algorithms and their analysis.",
       "topics": ["Stack operations", "Expression conversion and evaluation", "Simple queue", "Circular queue", "Priority queue"]},
      {"n": 3, "h": 10, "title": "Linked Lists and Trees",
       "content": "Linked Lists: Singly linked lists: Representation in memory, Algorithms of several operations: Traversing, Searching, Insertion into, Deletion from linked list; Linked representation of Stack and Queue, Header nodes, Doubly linked list: operations on it and algorithmic analysis; Circular Linked Lists: all operations their algorithms and the complexity analysis. Trees: Basic Tree Terminologies, Different types of Trees: Binary Tree, Threaded Binary Tree, Binary Search Tree, AVL Tree; Tree operations on each of the trees and their algorithms with complexity analysis. Applications of Binary Trees. B Tree, B+ Tree: definitions, algorithms and analysis.",
       "topics": ["Singly linked lists", "Doubly linked lists", "Circular linked lists", "Binary trees", "Binary search trees", "AVL trees", "B trees and B+ trees"]},
      {"n": 4, "h": 9, "title": "Sorting, Hashing and Graphs",
       "content": "Sorting and Hashing: Objective and properties of different sorting algorithms: Selection Sort, Bubble Sort, Insertion Sort, Quick Sort, Merge Sort, Heap Sort; Performance and Comparison among all the methods, Hashing. Graph: Basic Terminologies and Representations, Graph search and traversal algorithms and complexity analysis.",
       "topics": ["Selection, bubble and insertion sort", "Quick sort", "Merge sort", "Heap sort", "Hashing", "Graph representation and traversal"]}]},
    {"code": "PCC-CS401", "semester": 4, "name": "Discrete Mathematics",
     "notes": "Source: Syllabus/CSEAIML/sem420.pdf. The course structure PDF prints this code as PCCCS401.",
     "units": [
      {"n": 1, "h": 8, "title": "Sets, Relations, Functions and Induction",
       "content": "Sets, Relation and Function: Operations and Laws of Sets, Cartesian Products, Binary Relation, Partial Ordering Relation, Equivalence Relation, Image of a Set, Sum and Product of Functions, Bijective functions, Inverse and Composite Function, Size of a Set, Finite and infinite Sets, Countable and uncountable Sets, Cantor''s diagonal argument and The Power Set theorem, Schroeder-Bernstein theorem. Principles of Mathematical Induction: The Well-Ordering Principle, Recursive definition, The Division algorithm: Prime Numbers, The Greatest Common Divisor: Euclidean Algorithm, The Fundamental Theorem of Arithmetic.",
       "topics": ["Set operations and laws", "Relations", "Functions", "Countable and uncountable sets", "Mathematical induction", "Euclidean algorithm"]},
      {"n": 2, "h": 5, "title": "Basic Counting Techniques",
       "content": "Basic counting techniques - inclusion and exclusion, pigeon-hole principle, permutation and combination.",
       "topics": ["Inclusion and exclusion", "Pigeon-hole principle", "Permutations and combinations"]},
      {"n": 3, "h": 8, "title": "Propositional Logic and Proof Techniques",
       "content": "Propositional Logic: Syntax, Semantics, Validity and Satisfiability, Basic Connectives and Truth Tables, Logical Equivalence: The Laws of Logic, Logical Implication, Rules of Inference, The use of Quantifiers. Proof Techniques: Some Terminology, Proof Methods and Strategies, Forward Proof, Proof by Contradiction, Proof by Contraposition, Proof of Necessity and Sufficiency.",
       "topics": ["Truth tables and connectives", "Logical equivalence", "Rules of inference", "Quantifiers", "Proof techniques"]},
      {"n": 4, "h": 7, "title": "Algebraic Structures and Morphism",
       "content": "Algebraic Structures and Morphism: Algebraic Structures with one Binary Operation, Semi Groups, Monoids, Groups, Congruence Relation and Quotient Structures, Free and Cyclic Monoids and Groups, Permutation Groups, Substructures, Normal Subgroups, Algebraic Structures with two Binary Operation, Rings, Integral Domain and Fields. Boolean Algebra and Boolean Ring, Identities of Boolean Algebra, Duality, Representation of Boolean Function, Disjunctive and Conjunctive Normal Form.",
       "topics": ["Semigroups, monoids and groups", "Subgroups and normal subgroups", "Rings, integral domains and fields", "Boolean algebra"]},
      {"n": 5, "h": 8, "title": "Graphs and Trees",
       "content": "Graphs and Trees: Graphs and their properties, Degree, Connectivity, Path, Cycle, Sub Graph, Isomorphism, Eulerian and Hamiltonian Walks, Graph Colouring, Colouring maps and Planar Graphs, Colouring Vertices, Colouring Edges, List Colouring, Perfect Graph, definition properties and Example, rooted trees, trees and sorting, weighted trees and prefix codes, Bi-connected component and Articulation Points, Shortest distances.",
       "topics": ["Graph properties", "Isomorphism", "Eulerian and Hamiltonian walks", "Graph colouring", "Trees and prefix codes", "Shortest distances"]}]},
    {"code": "PCC-CS404", "semester": 4, "name": "Design and Analysis of Algorithms",
     "notes": "Source: Syllabus/CSEAIML/sem420.pdf. The course structure PDF prints this code as PCCCS404.",
     "units": [
      {"n": 1, "h": 8, "title": "Introduction and Recurrences",
       "content": "Introduction: Characteristics of algorithm. Analysis of algorithm: Asymptotic analysis of complexity bounds - best, average and worst-case behavior; Performance measurements of Algorithm, Time and space trade-offs, Analysis of recursive algorithms through recurrence relations: Substitution method, Recursion tree method and Masters'' theorem.",
       "topics": ["Best, average and worst case", "Substitution method", "Recursion tree method", "Master theorem"]},
      {"n": 2, "h": 8, "title": "Fundamental Algorithmic Strategies",
       "content": "Fundamental Algorithmic Strategies: Brute-Force, Greedy, Dynamic Programming, Branch and-Bound and Backtracking methodologies for the design of algorithms; Illustrations of these techniques for Problem-Solving, Bin Packing, Knap Sack TSP. Heuristics - characteristics and their application domains.",
       "topics": ["Greedy method", "Dynamic programming", "Branch and bound", "Backtracking", "Knapsack problem", "Heuristics"]},
      {"n": 3, "h": 6, "title": "Graph and Tree Algorithms",
       "content": "Graph and Tree Algorithms: Traversal algorithms: Depth First Search (DFS) and Breadth First Search (BFS); Shortest path algorithms, Transitive closure, Minimum Spanning Tree, Topological sorting, Network Flow Algorithm.",
       "topics": ["DFS and BFS", "Shortest path algorithms", "Minimum spanning tree", "Topological sorting", "Network flow"]},
      {"n": 4, "h": 10, "title": "Tractable and Intractable Problems",
       "content": "Tractable and Intractable Problems: Computability of Algorithms, Computability classes - P, NP, NP-complete and NP-hard. Cook''s theorem, Standard NP-complete problems and Reduction techniques.",
       "topics": ["P and NP", "NP-complete and NP-hard", "Reduction techniques"]},
      {"n": 5, "h": 4, "title": "Advanced Topics",
       "content": "Advanced Topics: Approximation algorithms, Randomized algorithms, Class of problems beyond NP - P SPACE.",
       "topics": ["Approximation algorithms", "Randomized algorithms", "PSPACE"]}]}
  ]'::jsonb) as x(code text, semester int, name text, notes text, units jsonb) loop
    insert into public.subjects (syllabus_version_id, semester, code, name, notes)
    values (ver, s.semester, s.code, s.name, s.notes) returning id into subj;
    for u in select * from jsonb_to_recordset(s.units) as y(n int, h int, title text, content text, topics jsonb) loop
      insert into public.units (subject_id, number, title, content, hours)
      values (subj, u.n, u.title, u.content, u.h) returning id into un;
      for t in select value, ordinality from jsonb_array_elements_text(u.topics) with ordinality loop
        insert into public.topics (unit_id, name, position) values (un, t.value, t.ordinality);
      end loop;
    end loop;
  end loop;
end $$;

-- Draft practice questions. They were written by AI, so they are marked "ai" and stay out of
-- the question bank until an administrator checks and approves each one.
do $$
declare q record; new_id uuid;
begin
  for q in select * from jsonb_to_recordset('[
    {"c":"PCC-CS301","t":"Binary search","d":1,"p":"A sorted array has 1000 elements. At most how many comparisons with middle elements does binary search need?","o":["10","32","500","1000"],"a":0,"h":"How many times can you halve 1000 before nothing is left?","e":"Each step halves the search range. Since 2^10 = 1024 > 1000, at most 10 steps are needed."},
    {"c":"PCC-CS301","t":"Binary search","d":1,"p":"Which condition must hold before binary search can be used on an array?","o":["All elements are positive","The array is sorted","The array length is a power of 2","There are no duplicates"],"a":1,"h":"Why is it safe to throw away half the array?","e":"Binary search discards a half by comparing with the middle element. That is only safe if the elements are in order."},
    {"c":"PCC-CS301","t":"Expression conversion and evaluation","d":2,"p":"What is the postfix form of A + B * C?","o":["A B + C *","A B C * +","A B C + *","+ A * B C"],"a":1,"h":"Which operator is applied first?","e":"Multiplication has higher precedence, so B * C becomes B C *, and then A is added: A B C * +."},
    {"c":"PCC-CS301","t":"Binary search trees","d":2,"p":"Which traversal of a binary search tree visits the keys in ascending order?","o":["Preorder","Inorder","Postorder","Level order"],"a":1,"h":"Smaller keys are on the left and larger keys are on the right.","e":"Inorder visits the left subtree, then the node, then the right subtree. In a BST that is ascending order."},
    {"c":"PCC-CS301","t":"Quick sort","d":2,"p":"Quick sort always picks the first element as pivot. Which input gives its worst-case time?","o":["A randomly shuffled array","An already sorted array of distinct elements","An array whose first element is always the median","An array of length 1"],"a":1,"h":"Think about how unequal the two partitions can be.","e":"On a sorted array the first element is the smallest, so one partition is empty and the other has n-1 elements. The recursion is n levels deep, giving O(n^2)."},
    {"c":"PCC-CS301","t":"Circular queue","d":2,"p":"A circular queue uses an array of size 8 and keeps one slot empty to tell full from empty. How many elements can it hold?","o":["6","7","8","9"],"a":1,"h":"One of the slots is never used.","e":"With one slot kept empty, a queue of array size n holds at most n - 1 elements, which is 7 here."},
    {"c":"PCC-CS401","t":"Set operations and laws","d":1,"p":"How many subsets does a set with 5 elements have?","o":["10","25","32","120"],"a":2,"h":"Each element is either in a subset or not.","e":"There are 2 choices for each of the 5 elements, so there are 2^5 = 32 subsets."},
    {"c":"PCC-CS401","t":"Relations","d":2,"p":"A relation on a set is an equivalence relation when it is:","o":["Reflexive, symmetric and transitive","Reflexive, antisymmetric and transitive","Symmetric and transitive only","Irreflexive and symmetric"],"a":0,"h":"Think about how equality behaves.","e":"An equivalence relation is reflexive, symmetric and transitive. Replacing symmetric with antisymmetric gives a partial order."},
    {"c":"PCC-CS401","t":"Pigeon-hole principle","d":1,"p":"What is the smallest number of people needed to be sure that at least two were born in the same month?","o":["12","13","24","367"],"a":1,"h":"Treat the months as boxes.","e":"There are 12 months. With 13 people, at least one month must contain two people."},
    {"c":"PCC-CS401","t":"Logical equivalence","d":2,"p":"Which statement is logically equivalent to p → q?","o":["q → p","¬p → ¬q","¬q → ¬p","p ∧ ¬q"],"a":2,"h":"Look for the contrapositive.","e":"An implication is equivalent to its contrapositive, ¬q → ¬p. The converse and the inverse are not equivalent to it."},
    {"c":"PCC-CS401","t":"Graph properties","d":2,"p":"A simple graph has 10 edges. What is the sum of the degrees of all its vertices?","o":["5","10","20","It depends on the number of vertices"],"a":2,"h":"How many endpoints does each edge have?","e":"Each edge adds 1 to the degree of two vertices, so the sum of degrees is 2 × 10 = 20."},
    {"c":"PCC-CS401","t":"Eulerian and Hamiltonian walks","d":3,"p":"A connected graph has an Eulerian circuit exactly when:","o":["Every vertex has even degree","It has exactly two vertices of odd degree","It has a Hamiltonian cycle","It is a tree"],"a":0,"h":"Each visit to a vertex uses one edge in and one edge out.","e":"Every pass through a vertex uses two of its edges, so every degree must be even. For a connected graph this is also sufficient."},
    {"c":"PCC-CS404","t":"Master theorem","d":2,"p":"What is the solution of T(n) = 2T(n/2) + n?","o":["Θ(n)","Θ(n log n)","Θ(n²)","Θ(log n)"],"a":1,"h":"Compare n with n^(log₂ 2).","e":"Here n^(log₂ 2) = n, which matches f(n) = n. That is case 2 of the Master theorem, so T(n) = Θ(n log n)."},
    {"c":"PCC-CS404","t":"Greedy method","d":2,"p":"For which problem does the greedy choice by value-to-weight ratio always give an optimal answer?","o":["0/1 knapsack","Fractional knapsack","Travelling salesman","Longest common subsequence"],"a":1,"h":"In which version can you take part of an item?","e":"If items can be split, filling the bag in order of value per weight is optimal. In 0/1 knapsack that choice can leave unused space."},
    {"c":"PCC-CS404","t":"Dynamic programming","d":2,"p":"Which pair of properties suggests that dynamic programming will help?","o":["Overlapping subproblems and optimal substructure","Sorted input and distinct keys","Randomness and independence","Linear time and constant space"],"a":0,"h":"Why would storing earlier results save time?","e":"Optimal substructure lets us build an answer from smaller answers. Overlapping subproblems make it worthwhile to store them."},
    {"c":"PCC-CS404","t":"DFS and BFS","d":1,"p":"Which algorithm finds a path with the fewest edges in an unweighted graph?","o":["Depth first search","Breadth first search","Topological sort","Prim''s algorithm"],"a":1,"h":"Which one explores level by level?","e":"BFS visits all vertices at distance k before any at distance k + 1, so it first reaches each vertex along a path with the fewest edges."},
    {"c":"PCC-CS404","t":"Minimum spanning tree","d":1,"p":"How many edges does a spanning tree of a connected graph with 12 vertices have?","o":["10","11","12","66"],"a":1,"h":"A tree has no cycles and is connected.","e":"A tree with n vertices has n - 1 edges, so the answer is 11."},
    {"c":"PCC-CS404","t":"NP-complete and NP-hard","d":3,"p":"Problem X is in NP, and a known NP-complete problem reduces to X in polynomial time. What follows?","o":["X is in P","X is NP-complete","X cannot be solved","X is easier than every problem in NP"],"a":1,"h":"Recall the two parts of the definition of NP-complete.","e":"X is in NP, and it is NP-hard because an NP-complete problem reduces to it. Together these mean X is NP-complete."}
  ]'::jsonb) as x(c text, t text, d int, p text, o jsonb, a int, h text, e text) loop
    insert into public.questions (subject_id, topic_id, kind, difficulty, prompt, options, hint, points, origin)
    select s.id, tp.id, 'mcq', q.d, q.p, q.o, q.h, 1, 'ai'
    from public.subjects s join public.units u on u.subject_id = s.id join public.topics tp on tp.unit_id = u.id
    where s.code = q.c and tp.name = q.t returning id into strict new_id;
    insert into public.question_answers (question_id, correct_option, explanation) values (new_id, q.a, q.e);
  end loop;
end $$;
