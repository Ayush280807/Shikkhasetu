-- The question bank now has questions in Bengali. Without this, a question such as "ডেডলক কী?" would
-- find every Bengali entry with the word "কী", because the search only knew the common words of English.

-- As before, with the words that Bengali questions are made of.
create or replace function public.library_search(p_subject uuid, p_query text, p_mixed boolean default false, p_limit int default 3)
returns jsonb language sql stable security definer set search_path = '' as $$
  with words as (
    select quote_literal(w) as w, ln((select count(*) + 1 from public.important_questions)::numeric
      / (1 + (select count(*) from public.important_questions q where q.fts @@ quote_literal(w)::tsquery))) as weight,
      exists (select 1 from public.important_questions q where q.fts @@ quote_literal(w)::tsquery) as known
    from unnest(tsvector_to_array(to_tsvector('english', left(p_query, 1500)))) w
    where char_length(w) > 1 and w <> all (tsvector_to_array(to_tsvector('english',
      'explain explanation describe define definition give example simple simply small short brief note write tell
       please help understand mean meaning detail step work question mark answer solve find state discuss list name
       main important use make show want need know teach exam topic problem thing way one two difference differentiate
       distinguish compare comparison versus vs prepare draw outline derive calculate compute prove good best many much
       like get let say come go take become question type kind different various student
       কী কি কে কারা কার কাকে কোন কোনটি কোনগুলি কোথায় কোথা কখন কবে কেন কীভাবে কিভাবে কেমন কত কয়টি এবং আর বা অথবা এর এই সেই
       তার তা থেকে জন্য সঙ্গে সাথে সহ মধ্যে হয় হল হলো ছিল আছে একটি একটা আমি আমাকে আমার বলতে বোঝো বোঝায় বোঝাও বুঝিয়ে বলো বল
       লেখো লেখ লিখ করো কর করুন দাও দিন আলোচনা ব্যাখ্যা বর্ণনা সংজ্ঞা উদাহরণ উদাহরণসহ সংক্ষেপে সহজ ভাষায় পার্থক্য প্রশ্ন উত্তর')))
  ),
  counted as (select w, weight from words where known or not p_mixed),
  found as (
    select q.id, q.set_id, q.topic, q.marks, q.prompt, q.answer,
      sum(c.weight * case when q.fts @@ (c.w || ':A')::tsquery then 1 else 0.4 end) / (select sum(weight) from counted) as share
    from counted c join public.important_questions q on q.fts @@ c.w::tsquery
    group by q.id
  )
  select coalesce(jsonb_agg(to_jsonb(x) - 'rank' order by x.rank desc), '[]') from (
    select f.topic, f.marks, f.prompt, f.answer, s.title, s.verification = 'verified' as checked,
      f.share + case when o.set_id is null then 0 else 0.15 end as rank
    from found f join public.question_sets s on s.id = f.set_id
    left join public.subject_question_sets o on o.set_id = f.set_id and o.subject_id = p_subject
    where f.share >= 0.5
    order by rank desc, f.marks, f.id limit least(greatest(p_limit, 1), 10)) x;
$$;
