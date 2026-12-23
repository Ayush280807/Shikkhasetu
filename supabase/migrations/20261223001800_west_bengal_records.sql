-- Made by scripts/build-institutions.mjs from content/west-bengal. Do not edit it by hand.
--
-- The universities of West Bengal from two official registers, and their colleges and courses from
-- the national directory of higher education (AISHE). The institutions report colleges and courses
-- themselves, so those records are marked "imported" and wait for a review.

insert into public.universities (directory_code, slug, name, short_name, kind, district, website,
    source_name, source_url, source_checked_on, verification, verified_at, notes)
  select split_part(line, '|', 1), split_part(line, '|', 2), split_part(line, '|', 3), split_part(line, '|', 4), split_part(line, '|', 5), split_part(line, '|', 6), split_part(line, '|', 7),
    case when both_agree then 'University Grants Commission, list of universities' else 'AISHE, national directory of higher education' end,
    case when both_agree then 'https://www.ugc.gov.in/universitydetails/university' else 'https://dashboard.aishe.gov.in/hedirectory/' end,
    date '2026-12-23',
    case when both_agree then 'verified' else 'imported' end::public.verification,
    case when both_agree then timestamptz '2026-12-23 12:00+05:30' end,
    trim(case when both_agree then 'The national directory AISHE lists it too. ' else '' end || split_part(line, '|', 9))
  from (select line, split_part(line, '|', 8) = 'both' as both_agree from string_to_table($records$U-0857|adamas-university|Adamas University|Adamas University|state_private|Kolkata|https://adamasuniversity.ac.in/|both|
U-0567|aliah-university|Aliah University|Aliah University|state|Kolkata|https://www.aliah.ac.in/|both|
U-1221|alipurduar-university|Alipurduar University|Alipurduar University|state|Alipurduar|https://www.alipurduaruniversity.ac.in/|both|
U-1052|aiims-kalyani|All India Institute of Medical Sciences, Kalyani|AIIMS Kalyani|national|Nadia|https://www.aiimskalyani.edu.in/|AISHE|
U-0779|amity-university-kolkata|Amity University, Kolkata|Amity Kolkata|state_private|North 24 Parganas|https://kolkata.amity.edu/|both|
U-0766|bsaeu|Baba Saheb Ambedkar Education University|BSAEU|state|Kolkata|https://www.bsaeu.in/|both|The UGC still lists its former name, West Bengal University of Teachers' Training, Education Planning and Administration.
U-0772|bankura-university|Bankura University|Bankura University|state|Bankura|https://www.bankurauniv.ac.in/|both|
U-0568|bckv|Bidhan Chandra Krishi Viswavidyalaya|BCKV|state|Nadia|https://www.bckv.edu.in/|both|A specialised university for agriculture.
U-1250|biswa-bangla-biswabidyalay|Biswa Bangla Biswabidyalay|BBB|state|Birbhum|https://www.bbb.ac.in/|both|
U-0846|brainware-university|Brainware University|Brainware University|state_private|Kolkata|https://www.brainwareuniversity.ac.in/|both|
U-0787|cooch-behar-panchanan-barma-university|Cooch Behar Panchanan Barma University|CBPBU|state|Cooch Behar|https://www.cbpbu.ac.in/|both|
U-1171|dakshin-dinajpur-university|Dakshin Dinajpur University|Dakshin Dinajpur University|state|Dakshin Dinajpur|https://www.dduniv.ac.in/|both|
U-1227|darjeeling-hills-university|Darjeeling Hills University|Darjeeling Hills University|state|Darjeeling|https://dhu.edu.in/|both|
U-0768|diamond-harbour-womens-university|Diamond Harbour Women's University|DHWU|state|South 24 Parganas|https://www.dhwu.ac.in/|both|
U-1172|harichand-guruchand-university|Harichand Guruchand University|Harichand Guruchand University|state|North 24 Parganas|https://www.harichandguruchanduniversity.ac.in/|both|
U-1168|hindi-university|Hindi University|Hindi University|state|Howrah|https://www.hindiuniv.ac.in/|both|
U-1049|iacs|Indian Association for the Cultivation of Science|IACS|deemed|Kolkata|https://www.iacs.res.in/|both|
U-0584|iiest-shibpur|Indian Institute of Engineering Science and Technology, Shibpur|IIEST Shibpur|national|Howrah|https://www.iiests.ac.in/|AISHE|The UGC still lists its former name, The Bengal Engineering and Science University.
U-0796|iiit-kalyani|Indian Institute of Information Technology Kalyani|IIIT Kalyani|national|Nadia|https://iiitkalyani.ac.in/|AISHE|
U-1019|iim-calcutta|Indian Institute of Management Calcutta|IIM Calcutta|national|South 24 Parganas|https://www.iimcal.ac.in/|AISHE|
U-0572|iiser-kolkata|Indian Institute of Science Education and Research Kolkata|IISER Kolkata|national|Nadia|https://www.iiserkol.ac.in/|AISHE|
U-0573|iit-kharagpur|Indian Institute of Technology Kharagpur|IIT Kharagpur|national|Paschim Medinipur|https://www.iitkgp.ac.in/|AISHE|
U-0574|isi-kolkata|Indian Statistical Institute, Kolkata|ISI Kolkata|national|North 24 Parganas|https://www.isical.ac.in/|AISHE|
U-0575|jadavpur-university|Jadavpur University|JU|state|South 24 Parganas|https://jadavpuruniversity.in/|both|
U-0861|jis-university|JIS University|JIS University|state_private|North 24 Parganas|https://www.jisuniversity.ac.in/|both|
U-1166|kanyashree-university|Kanyashree University|Kanyashree University|state|Nadia|https://www.kanyashreeuniversity.ac.in/|both|
U-0718|kazi-nazrul-university|Kazi Nazrul University|KNU|state|Paschim Bardhaman|https://www.knu.ac.in/|both|
U-1150|mahatma-gandhi-university|Mahatma Gandhi University, West Bengal|MGU West Bengal|state|Purba Medinipur|https://www.mguwb.ac.in/|both|
U-0592|makaut|Maulana Abul Kalam Azad University of Technology, West Bengal|MAKAUT|state|Nadia|https://makautwb.ac.in/|both|Formerly West Bengal University of Technology (WBUT).
U-1165|murshidabad-university|Murshidabad Maharaja Krishnanath University|Murshidabad University|state|Murshidabad|https://www.msduniv.ac.in/|both|The UGC lists its former name, Murshidabad University.
U-1330|nitttr-kolkata|National Institute of Technical Teachers' Training and Research, Kolkata|NITTTR Kolkata|deemed|North 24 Parganas|https://www.nitttrkol.ac.in/|both|
U-0577|nit-durgapur|National Institute of Technology Durgapur|NIT Durgapur|national|Paschim Bardhaman|https://nitdgp.ac.in/|AISHE|
U-0578|netaji-subhas-open-university|Netaji Subhas Open University|NSOU|state_open|Kolkata|https://www.wbnsou.ac.in/|both|
U-0580|presidency-university|Presidency University, Kolkata|Presidency|state|Kolkata|https://www.presiuniv.ac.in/web/|both|
U-0581|rabindra-bharati-university|Rabindra Bharati University|RBU|state|Kolkata|https://www.rbu.ac.in/|both|
U-0901|raiganj-university|Raiganj University|Raiganj University|state|Uttar Dinajpur|https://raiganjuniversity.ac.in/|both|
U-0582|rkmveri|Ramakrishna Mission Vivekananda Educational and Research Institute|RKMVERI|deemed|Howrah|https://rkmvu.ac.in/|both|
U-1095|rani-rashmoni-green-university|Rani Rashmoni Green University|RRGU|state|Hooghly|https://www.rrgu.in/|both|Formerly West Bengal Green University.
U-1144|sadhu-ram-chand-murmu-university|Sadhu Ram Chand Murmu University of Jhargram|SRCMU Jhargram|state|Jhargram|https://www.srcmujhargram.ac.in/|both|Formerly Jhargram University.
U-1460|srfti|Satyajit Ray Film and Television Institute|SRFTI|deemed|Kolkata|https://srfti.ac.in/|both|
U-0778|seacom-skills-university|Seacom Skills University|Seacom Skills University|state_private|Birbhum|http://www.seacomskillsuniversity.org/|both|
U-0583|sidho-kanho-birsha-university|Sidho-Kanho-Birsha University|SKBU|state|Purulia|https://www.skbu.ac.in/|both|
U-0939|sister-nivedita-university|Sister Nivedita University|SNU|state_private|North 24 Parganas|https://www.snuniv.ac.in/|both|
U-0911|st-xaviers-university-kolkata|St. Xavier's University, Kolkata|SXUK|state_private|North 24 Parganas|https://www.sxuk.edu.in/|both|
U-1086|swami-vivekananda-university|Swami Vivekananda University|SVU|state_private|North 24 Parganas|https://www.swamivivekanandauniversity.ac.in/|both|
U-1448|tcg-crest|TCG CREST|TCG CREST|deemed|Kolkata|https://www.tcgcrest.org/|both|
U-0865|techno-india-university|Techno India University, West Bengal|TIU|state_private|Kolkata|https://www.technoindiauniversity.ac.in/|both|
U-0866|the-neotia-university|The Neotia University|TNU|state_private|South 24 Parganas|https://www.tnu.in/|both|
U-0859|sanskrit-college-and-university|The Sanskrit College and University|Sanskrit College and University|state|Kolkata|https://www.sanskritcollegeanduniversity.ac.in/|both|
U-0569|university-of-burdwan|The University of Burdwan|Burdwan University|state|Purba Bardhaman|https://www.buruniv.ac.in/|both|
U-0585|wbnujs|The West Bengal National University of Juridical Sciences|WBNUJS|state|Kolkata|https://www.nujs.edu/|both|A specialised university for law.
U-0586|wbuhs|The West Bengal University of Health Sciences|WBUHS|state|North 24 Parganas|https://wbuhs.ac.in/|both|A specialised university for medicine, nursing and other health professions.
U-0570|university-of-calcutta|University of Calcutta|CU|state|Kolkata|https://www.caluniv.ac.in/|both|
U-0823|uem-kolkata|University of Engineering and Management, Kolkata|UEM Kolkata|state_private|North 24 Parganas|https://uem.edu.in/uem-kolkata/|both|
U-0571|university-of-gour-banga|University of Gour Banga|UGB|state|Malda|https://www.ugb.ac.in/|both|
U-0576|university-of-kalyani|University of Kalyani|Kalyani University|state|Nadia|https://klyuniv.ac.in/|both|
U-0579|university-of-north-bengal|University of North Bengal|NBU|state|Darjeeling|https://www.nbu.ac.in/|both|
U-0587|ubkv|Uttar Banga Krishi Viswavidyalaya|UBKV|state|Cooch Behar|https://www.ubkv.ac.in/|both|A specialised university for agriculture.
U-0588|vidyasagar-university|Vidyasagar University|VU|state|Paschim Medinipur|https://www.vidyasagar.ac.in/|both|
U-0589|visva-bharati|Visva-Bharati|Visva-Bharati|central|Birbhum|https://www.visvabharati.ac.in/|both|
U-0590|west-bengal-state-university|West Bengal State University|WBSU|state|North 24 Parganas|https://www.wbsu.ac.in/|both|
U-0591|wbuafs|West Bengal University of Animal and Fishery Sciences|WBUAFS|state|Kolkata|https://wbuafs.ac.in/|both|A specialised university for veterinary, dairy and fishery sciences.$records$, E'\n') line) x
  on conflict (short_name) do update set directory_code = excluded.directory_code, slug = excluded.slug,
    kind = excluded.kind, district = excluded.district, website = excluded.website,
    source_name = excluded.source_name, source_url = excluded.source_url,
    source_checked_on = excluded.source_checked_on, verification = excluded.verification,
    verified_at = excluded.verified_at, notes = excluded.notes;

-- These helpers exist only while the migration runs.
create temporary table listed_courses as
  select split_part(line, '|', 1)::int as number, u.id as university_id, split_part(line, '|', 3) as degree, split_part(line, '|', 4) as branch,
    split_part(line, '|', 5) as level, split_part(line, '|', 6) as term_kind, split_part(line, '|', 7) as regulator, split_part(line, '|', 8) as notes
  from string_to_table($records$1|U-0567|B.A.||undergraduate|semester||
2|U-0567|B.A. (Honours)|Bengali|undergraduate|semester||
3|U-0567|B.A. (Honours)|English|undergraduate|semester||
4|U-0567|B.A. (Honours)|Geography|undergraduate|semester||
5|U-0567|B.A. (Honours)|Religious Studies|undergraduate|semester||
6|U-0567|B.A. (Honours)|Theology|undergraduate|semester||
7|U-0567|B.A. (Honours)|Urdu|undergraduate|semester||
8|U-0567|B.C.A.||undergraduate|semester|AICTE|
9|U-0567|B.Ed.||undergraduate|semester|National Council for Teacher Education|
10|U-0567|B.Sc.||undergraduate|semester||
11|U-0567|B.Sc. (Honours)|Chemistry|undergraduate|semester||
12|U-0567|B.Sc. (Honours)|Economics|undergraduate|semester||
13|U-0567|B.Sc. (Honours)|Mathematics|undergraduate|semester||
14|U-0567|B.Sc. (Honours)|Physics|undergraduate|semester||
15|U-0567|B.Sc. (Honours)|Statistics|undergraduate|semester||
16|U-0567|B.Tech|Civil Engineering|undergraduate|semester|AICTE|
17|U-0567|B.Tech|Computer Engineering|undergraduate|semester|AICTE|
18|U-0567|B.Tech|Electrical Engineering|undergraduate|semester|AICTE|
19|U-0567|B.Tech|Electronics Engineering|undergraduate|semester|AICTE|
20|U-0567|B.Tech|Mechanical Engineering|undergraduate|semester|AICTE|
21|U-0567|Integrated M.B.A.||integrated|semester|AICTE|
22|U-0567|LL.M.||postgraduate|semester|Bar Council of India|
23|U-0567|M.A.|Bengali|postgraduate|semester||
24|U-0567|M.A.|Economics|postgraduate|semester||
25|U-0567|M.A.|Education|postgraduate|semester||
26|U-0567|M.A.|English|postgraduate|semester||
27|U-0567|M.A.|Geography|postgraduate|semester||
28|U-0567|M.A.|History|postgraduate|semester||
29|U-0567|M.A.|Islamic Studies|postgraduate|semester||
30|U-0567|M.A.|Journalism and Mass Communication|postgraduate|semester||
31|U-0567|M.A.|Theology|postgraduate|semester||
32|U-0567|M.A.|Urdu|postgraduate|semester||
33|U-0567|M.C.A.||postgraduate|semester|AICTE|
34|U-0567|M.Sc.|Bioscience|postgraduate|semester||
35|U-0567|M.Sc.|Botany|postgraduate|semester||
36|U-0567|M.Sc.|Chemistry|postgraduate|semester||
37|U-0567|M.Sc.|Mathematics|postgraduate|semester||
38|U-0567|M.Sc.|Physics|postgraduate|semester||
39|U-0567|M.Sc.|Statistics|postgraduate|semester||
40|U-0567|M.Sc.|Zoology|postgraduate|semester||
41|U-0567|M.Tech|Civil Engineering|postgraduate|semester|AICTE|
42|U-0567|M.Tech|Computer Engineering|postgraduate|semester|AICTE|
43|U-0567|M.Tech|Electrical Engineering|postgraduate|semester|AICTE|
44|U-0567|M.Tech|Electronics Engineering|postgraduate|semester|AICTE|
45|U-0567|M.Tech|Mechanical Engineering|postgraduate|semester|AICTE|
46|U-0568|B.Sc.|Agriculture|undergraduate|semester||
47|U-0568|B.Sc.|Horticulture|undergraduate|semester||
48|U-0568|B.Tech|Agricultural Engineering|undergraduate|semester|AICTE|
49|U-0568|M.Sc.|Agriculture|postgraduate|semester||
50|U-0568|M.Sc.|Horticulture|postgraduate|semester||
51|U-0568|M.Tech|Agricultural Engineering|postgraduate|semester|AICTE|
52|U-0569|B.A.||undergraduate|semester||
53|U-0569|B.A.|Bengali|undergraduate|semester||
54|U-0569|B.A.|History|undergraduate|semester||
55|U-0569|B.A.|Philosophy|undergraduate|semester||
56|U-0569|B.A.|Political Science|undergraduate|semester||
57|U-0569|B.A.|Sanskrit|undergraduate|semester||
58|U-0569|B.A.|Security Studies|undergraduate|semester||
59|U-0569|B.A. (Honours)|Area Studies|undergraduate|semester||
60|U-0569|B.A. (Honours)|Bengali|undergraduate|semester||
61|U-0569|B.A. (Honours)|Economics|undergraduate|semester||
62|U-0569|B.A. (Honours)|Education|undergraduate|semester||
63|U-0569|B.A. (Honours)|English|undergraduate|semester||
64|U-0569|B.A. (Honours)|Geography|undergraduate|semester||
65|U-0569|B.A. (Honours)|Hindi|undergraduate|semester||
66|U-0569|B.A. (Honours)|History|undergraduate|semester||
67|U-0569|B.A. (Honours)|Home Science|undergraduate|semester||
68|U-0569|B.A. (Honours)|Journalism and Mass Communication|undergraduate|semester||
69|U-0569|B.A. (Honours)|Music|undergraduate|semester||
70|U-0569|B.A. (Honours)|Philosophy|undergraduate|semester||
71|U-0569|B.A. (Honours)|Political Science|undergraduate|semester||
72|U-0569|B.A. (Honours)|Psychology|undergraduate|semester||
73|U-0569|B.A. (Honours)|Sanskrit|undergraduate|semester||
74|U-0569|B.A. (Honours)|Sociology|undergraduate|semester||
75|U-0569|B.B.A.||undergraduate|semester|AICTE|
76|U-0569|B.B.A. (Honours)||undergraduate|semester|AICTE|
77|U-0569|B.C.A.||undergraduate|semester|AICTE|
78|U-0569|B.C.A. (Honours)||undergraduate|semester|AICTE|
79|U-0569|B.Com.||undergraduate|semester||
80|U-0569|B.Com. (Honours)||undergraduate|semester||
81|U-0569|B.Ed.||undergraduate|semester|National Council for Teacher Education|
82|U-0569|B.L.||undergraduate|semester|Bar Council of India|
83|U-0569|B.P.E.||undergraduate|semester||
84|U-0569|B.P.E.|Physical Education and Sports|undergraduate|semester||
85|U-0569|B.P.Ed.||undergraduate|semester|National Council for Teacher Education|
86|U-0569|B.Sc.||undergraduate|semester||
87|U-0569|B.Sc.|Computer Science|undergraduate|semester||
88|U-0569|B.Sc.|Earth and Environmental Science|undergraduate|semester||
89|U-0569|B.Sc.|Economic Science|undergraduate|semester||
90|U-0569|B.Sc.|Nutrition|undergraduate|semester||
91|U-0569|B.Sc. (Honours)|Anthropology|undergraduate|semester||
92|U-0569|B.Sc. (Honours)|Biochemistry|undergraduate|semester||
93|U-0569|B.Sc. (Honours)|Bioscience|undergraduate|semester||
94|U-0569|B.Sc. (Honours)|Biotechnology|undergraduate|semester||
95|U-0569|B.Sc. (Honours)|Botany|undergraduate|semester||
96|U-0569|B.Sc. (Honours)|Chemistry|undergraduate|semester||
97|U-0569|B.Sc. (Honours)|Computer Science|undergraduate|semester||
98|U-0569|B.Sc. (Honours)|Economics|undergraduate|semester||
99|U-0569|B.Sc. (Honours)|Electronics|undergraduate|semester||
100|U-0569|B.Sc. (Honours)|Environmental Science|undergraduate|semester||
101|U-0569|B.Sc. (Honours)|Geography|undergraduate|semester||
102|U-0569|B.Sc. (Honours)|Geology|undergraduate|semester||
103|U-0569|B.Sc. (Honours)|Life Science|undergraduate|semester||
104|U-0569|B.Sc. (Honours)|Mathematics|undergraduate|semester||
105|U-0569|B.Sc. (Honours)|Microbiology|undergraduate|semester||
106|U-0569|B.Sc. (Honours)|Physics|undergraduate|semester||
107|U-0569|B.Sc. (Honours)|Psychology|undergraduate|semester||
108|U-0569|B.Sc. (Honours)|Zoology|undergraduate|semester||
109|U-0569|B.Stat.||undergraduate|semester||
110|U-0569|LL.B.||undergraduate|semester|Bar Council of India|
111|U-0569|LL.B. (Honours)||undergraduate|semester|Bar Council of India|
112|U-0569|LL.M.||postgraduate|semester|Bar Council of India|
113|U-0569|M.A.|Area Studies|postgraduate|semester||
114|U-0569|M.A.|Bengali|postgraduate|semester||
115|U-0569|M.A.|Cultural Studies|postgraduate|semester||
116|U-0569|M.A.|Economics|postgraduate|semester||
117|U-0569|M.A.|Education|postgraduate|semester||
118|U-0569|M.A.|English|postgraduate|semester||
119|U-0569|M.A.|French|postgraduate|semester||
120|U-0569|M.A.|Hindi|postgraduate|semester||
121|U-0569|M.A.|History|postgraduate|semester||Distance learning.
122|U-0569|M.A.|Philosophy|postgraduate|semester||
123|U-0569|M.A.|Political Science|postgraduate|semester||
124|U-0569|M.A.|Sanskrit|postgraduate|semester||
125|U-0569|M.A.|Sociology|postgraduate|semester||
126|U-0569|M.A.|Women Studies|postgraduate|semester||
127|U-0569|M.B.A.||postgraduate|semester|AICTE|
128|U-0569|M.Com.||postgraduate|semester||
129|U-0569|M.Ed.||postgraduate|semester|National Council for Teacher Education|
130|U-0569|M.J.M.C.||postgraduate|semester||
131|U-0569|M.Lib.I.Sc.||postgraduate|semester||
132|U-0569|M.Mus.||postgraduate|semester||
133|U-0569|M.P.Ed.||postgraduate|semester|National Council for Teacher Education|
134|U-0569|M.Sc.|Area Studies|postgraduate|semester||
135|U-0569|M.Sc.|Biotechnology|postgraduate|semester||
136|U-0569|M.Sc.|Botany|postgraduate|semester||
137|U-0569|M.Sc.|Chemistry|postgraduate|semester||
138|U-0569|M.Sc.|Computer Applications|postgraduate|semester||
139|U-0569|M.Sc.|Computer Science|postgraduate|semester||Distance learning.
140|U-0569|M.Sc.|Environmental Science|postgraduate|semester||
141|U-0569|M.Sc.|Geophysics|postgraduate|semester||
142|U-0569|M.Sc.|Mathematics|postgraduate|semester||
143|U-0569|M.Sc.|Microbiology|postgraduate|semester||
144|U-0569|M.Sc.|Physics|postgraduate|semester||
145|U-0569|M.Sc.|Statistics|postgraduate|semester||
146|U-0569|M.Sc.|Zoology|postgraduate|semester||
147|U-0570|B.A.||undergraduate|semester||
148|U-0570|B.A.|Bengali|undergraduate|semester||
149|U-0570|B.A.|Psychology|undergraduate|semester||
150|U-0570|B.A.|Sanskrit|undergraduate|semester||
151|U-0570|B.A. (Honours)|Area Studies|undergraduate|semester||
152|U-0570|B.A. (Honours)|Bengali|undergraduate|semester||
153|U-0570|B.A. (Honours)|Cultural Studies|undergraduate|semester||
154|U-0570|B.A. (Honours)|Economics|undergraduate|semester||
155|U-0570|B.A. (Honours)|Education|undergraduate|semester||
156|U-0570|B.A. (Honours)|English|undergraduate|semester||
157|U-0570|B.A. (Honours)|French|undergraduate|semester||
158|U-0570|B.A. (Honours)|Geography|undergraduate|semester||
159|U-0570|B.A. (Honours)|Hindi|undergraduate|semester||
160|U-0570|B.A. (Honours)|History|undergraduate|semester||
161|U-0570|B.A. (Honours)|Home Science|undergraduate|semester||
162|U-0570|B.A. (Honours)|Islamic Studies|undergraduate|semester||
163|U-0570|B.A. (Honours)|Journalism and Mass Communication|undergraduate|semester||
164|U-0570|B.A. (Honours)|Oriental Learning|undergraduate|semester||
165|U-0570|B.A. (Honours)|Philosophy|undergraduate|semester||
166|U-0570|B.A. (Honours)|Political Science|undergraduate|semester||
167|U-0570|B.A. (Honours)|Psychology|undergraduate|semester||
168|U-0570|B.A. (Honours)|Sanskrit|undergraduate|semester||
169|U-0570|B.A. (Honours)|Sociology|undergraduate|semester||
170|U-0570|B.A. (Honours)|Urdu|undergraduate|semester||
171|U-0570|B.A. LL.B.||integrated|semester|Bar Council of India|
172|U-0570|B.B.A.||undergraduate|semester|AICTE|
173|U-0570|B.B.A. (Honours)||undergraduate|semester|AICTE|
174|U-0570|B.C.A.||undergraduate|semester|AICTE|
175|U-0570|B.Com.||undergraduate|semester||
176|U-0570|B.Com.|Accountancy|undergraduate|semester||
177|U-0570|B.Com. (Honours)||undergraduate|semester||
178|U-0570|B.Ed.||undergraduate|semester|National Council for Teacher Education|
179|U-0570|B.F.A.|Visual Arts|undergraduate|semester||
180|U-0570|B.H.T.M.||undergraduate|semester||
181|U-0570|B.J.M.C.||undergraduate|semester||
182|U-0570|B.L.||undergraduate|semester|Bar Council of India|
183|U-0570|B.M.S.||undergraduate|semester|AICTE|
184|U-0570|B.Mus.||undergraduate|semester||
185|U-0570|B.P.Ed.||undergraduate|semester|National Council for Teacher Education|
186|U-0570|B.Sc.||undergraduate|semester||
187|U-0570|B.Sc.|Computer Applications|undergraduate|semester||
188|U-0570|B.Sc.|Computer Science|undergraduate|semester||
189|U-0570|B.Sc.|Earth and Environmental Science|undergraduate|semester||
190|U-0570|B.Sc.|Economic Science|undergraduate|semester||
191|U-0570|B.Sc.|Food Technology|undergraduate|semester||
192|U-0570|B.Sc.|Retail and Fashion Merchandise|undergraduate|semester||
193|U-0570|B.Sc.|Sericulture|undergraduate|semester||
194|U-0570|B.Sc. (Honours)|Anthropology|undergraduate|semester||
195|U-0570|B.Sc. (Honours)|Biochemistry|undergraduate|semester||
196|U-0570|B.Sc. (Honours)|Bioscience|undergraduate|semester||
197|U-0570|B.Sc. (Honours)|Botany|undergraduate|semester||
198|U-0570|B.Sc. (Honours)|Chemistry|undergraduate|semester||
199|U-0570|B.Sc. (Honours)|Computer Science|undergraduate|semester||
200|U-0570|B.Sc. (Honours)|Economics|undergraduate|semester||
201|U-0570|B.Sc. (Honours)|Electronics|undergraduate|semester||
202|U-0570|B.Sc. (Honours)|Environmental Science|undergraduate|semester||
203|U-0570|B.Sc. (Honours)|Geography|undergraduate|semester||
204|U-0570|B.Sc. (Honours)|Geology|undergraduate|semester||
205|U-0570|B.Sc. (Honours)|Life Science|undergraduate|semester||
206|U-0570|B.Sc. (Honours)|Mathematics|undergraduate|semester||
207|U-0570|B.Sc. (Honours)|Microbiology|undergraduate|semester||
208|U-0570|B.Sc. (Honours)|Physics|undergraduate|semester||
209|U-0570|B.Sc. (Honours)|Psychology|undergraduate|semester||
210|U-0570|B.Sc. (Honours)|Statistics|undergraduate|semester||
211|U-0570|B.Sc. (Honours)|Zoology|undergraduate|semester||
212|U-0570|B.T.T.M.||undergraduate|semester||
213|U-0570|B.Tech|Chemical Engineering|undergraduate|semester|AICTE|
214|U-0570|B.Tech|Computer Engineering|undergraduate|semester|AICTE|
215|U-0570|B.Tech|Electrical Engineering|undergraduate|semester|AICTE|
216|U-0570|B.Tech|Electronics Engineering|undergraduate|semester|AICTE|
217|U-0570|B.Tech|Information Technology|undergraduate|semester|AICTE|
218|U-0570|B.Tech|Oil Technology|undergraduate|semester|AICTE|
219|U-0570|B.Tech|Petrochemical Technology|undergraduate|semester|AICTE|
220|U-0570|B.Voc.||undergraduate|semester||
221|U-0570|B.Voc.|Management|undergraduate|semester||
222|U-0570|Integrated M.Sc.|Animation|integrated|semester||
223|U-0570|Integrated M.Sc.|Biotechnology|integrated|semester||
224|U-0570|LL.B.||undergraduate|semester|Bar Council of India|
225|U-0570|LL.B. (Honours)||undergraduate|semester|Bar Council of India|
226|U-0570|LL.M.||postgraduate|semester|Bar Council of India|
227|U-0570|M.A.|Area Studies|postgraduate|semester||
228|U-0570|M.A.|Bengali|postgraduate|semester||
229|U-0570|M.A.|Economics|postgraduate|semester||
230|U-0570|M.A.|Education|postgraduate|semester||
231|U-0570|M.A.|English|postgraduate|semester||
232|U-0570|M.A.|French|postgraduate|semester||
233|U-0570|M.A.|Hindi|postgraduate|semester||
234|U-0570|M.A.|History|postgraduate|semester||
235|U-0570|M.A.|Journalism and Mass Communication|postgraduate|semester||
236|U-0570|M.A.|Philosophy|postgraduate|semester||
237|U-0570|M.A.|Political Science|postgraduate|semester||
238|U-0570|M.A.|Religious Studies|postgraduate|semester||
239|U-0570|M.A.|Sanskrit|postgraduate|semester||
240|U-0570|M.A.|Sociology|postgraduate|semester||
241|U-0570|M.A.|Urdu|postgraduate|semester||
242|U-0570|M.B.A.||postgraduate|semester|AICTE|
243|U-0570|M.Com.||postgraduate|semester||
244|U-0570|M.H.R.D.||postgraduate|semester||
245|U-0570|M.Lib.I.Sc.||postgraduate|semester||
246|U-0570|M.Mus.||postgraduate|semester||
247|U-0570|M.Sc.|Agriculture|postgraduate|semester||
248|U-0570|M.Sc.|Biochemistry|postgraduate|semester||
249|U-0570|M.Sc.|Bioscience|postgraduate|semester||
250|U-0570|M.Sc.|Botany|postgraduate|semester||
251|U-0570|M.Sc.|Chemistry|postgraduate|semester||
252|U-0570|M.Sc.|Electronics|postgraduate|semester||
253|U-0570|M.Sc.|Environmental Science|postgraduate|semester||
254|U-0570|M.Sc.|Genetics|postgraduate|semester||
255|U-0570|M.Sc.|Geology|postgraduate|semester||
256|U-0570|M.Sc.|Home Science|postgraduate|semester||
257|U-0570|M.Sc.|Mathematics|postgraduate|semester||
258|U-0570|M.Sc.|Microbiology|postgraduate|semester||
259|U-0570|M.Sc.|Physics|postgraduate|semester||
260|U-0570|M.Sc.|Statistics|postgraduate|semester||
261|U-0570|M.Sc.|Zoology|postgraduate|semester||
262|U-0570|M.Tech|Chemical Engineering|postgraduate|semester|AICTE|
263|U-0570|M.Tech|Computer Engineering|postgraduate|semester|AICTE|
264|U-0570|M.Tech|Electrical Engineering|postgraduate|semester|AICTE|
265|U-0570|M.Tech|Electronics Engineering|postgraduate|semester|AICTE|
266|U-0570|M.Tech|Information Technology|postgraduate|semester|AICTE|
267|U-0571|B.A.||undergraduate|semester||
268|U-0571|B.A.|Bengali|undergraduate|semester||
269|U-0571|B.A.|Sanskrit|undergraduate|semester||
270|U-0571|B.A.|Santali|undergraduate|semester||
271|U-0571|B.A.|Security Studies|undergraduate|semester||
272|U-0571|B.A. (Honours)|Bengali|undergraduate|semester||
273|U-0571|B.A. (Honours)|Economics|undergraduate|semester||
274|U-0571|B.A. (Honours)|Education|undergraduate|semester||
275|U-0571|B.A. (Honours)|English|undergraduate|semester||
276|U-0571|B.A. (Honours)|Geography|undergraduate|semester||
277|U-0571|B.A. (Honours)|Hindi|undergraduate|semester||
278|U-0571|B.A. (Honours)|History|undergraduate|semester||
279|U-0571|B.A. (Honours)|Philosophy|undergraduate|semester||
280|U-0571|B.A. (Honours)|Political Science|undergraduate|semester||
281|U-0571|B.A. (Honours)|Sanskrit|undergraduate|semester||
282|U-0571|B.A. (Honours)|Sociology|undergraduate|semester||
283|U-0571|B.A. LL.B.||integrated|semester|Bar Council of India|
284|U-0571|B.C.A.||undergraduate|semester|AICTE|
285|U-0571|B.Com.||undergraduate|semester||
286|U-0571|B.Com. (Honours)||undergraduate|semester||
287|U-0571|B.Sc.||undergraduate|semester||
288|U-0571|B.Sc.|Nutrition|undergraduate|semester||
289|U-0571|B.Sc. (Honours)|Bioscience|undergraduate|semester||
290|U-0571|B.Sc. (Honours)|Botany|undergraduate|semester||
291|U-0571|B.Sc. (Honours)|Chemistry|undergraduate|semester||
292|U-0571|B.Sc. (Honours)|Computer Science|undergraduate|semester||
293|U-0571|B.Sc. (Honours)|Geography|undergraduate|semester||
294|U-0571|B.Sc. (Honours)|Mathematics|undergraduate|semester||
295|U-0571|B.Sc. (Honours)|Physics|undergraduate|semester||
296|U-0571|B.Sc. (Honours)|Zoology|undergraduate|semester||
297|U-0571|LL.M.||postgraduate|semester|Bar Council of India|
298|U-0571|M.A.|Bengali|postgraduate|semester||
299|U-0571|M.A.|Economics|postgraduate|semester||
300|U-0571|M.A.|Education|postgraduate|semester||
301|U-0571|M.A.|English|postgraduate|semester||
302|U-0571|M.A.|History|postgraduate|semester||
303|U-0571|M.A.|Journalism and Mass Communication|postgraduate|semester||
304|U-0571|M.A.|Mathematics|postgraduate|semester||
305|U-0571|M.A.|Philosophy|postgraduate|semester||
306|U-0571|M.A.|Political Science|postgraduate|semester||
307|U-0571|M.A.|Sanskrit|postgraduate|semester||
308|U-0571|M.A.|Sociology|postgraduate|semester||
309|U-0571|M.Com.||postgraduate|semester||
310|U-0571|M.Lib.I.Sc.||postgraduate|semester||
311|U-0571|M.Sc.|Botany|postgraduate|semester||
312|U-0571|M.Sc.|Chemistry|postgraduate|semester||
313|U-0571|M.Sc.|Computer Science|postgraduate|semester||
314|U-0571|M.Sc.|Life Science|postgraduate|semester||
315|U-0571|M.Sc.|Physics|postgraduate|semester||
316|U-0571|M.Sc.|Zoology|postgraduate|semester||
317|U-0572|B.S. and M.S. (dual degree)||integrated|semester||
318|U-0572|Integrated Ph.D.|Chemistry|integrated|semester||
319|U-0572|Integrated Ph.D.|Geology|integrated|semester||
320|U-0572|Integrated Ph.D.|Life Science|integrated|semester||
321|U-0572|Integrated Ph.D.|Mathematics|integrated|semester||
322|U-0572|Integrated Ph.D.|Physics|integrated|semester||
323|U-0572|M.Sc.|Chemistry|postgraduate|semester||
324|U-0572|M.Sc.|Mathematics|postgraduate|semester||
325|U-0573|B.Arch.||undergraduate|semester|Council of Architecture|
326|U-0573|B.Sc.||undergraduate|semester||
327|U-0573|B.Tech|Aeronautical Engineering|undergraduate|semester|AICTE|
328|U-0573|B.Tech|Agricultural Engineering|undergraduate|semester|AICTE|
329|U-0573|B.Tech|Chemical Engineering|undergraduate|semester|AICTE|
330|U-0573|B.Tech|Civil Engineering|undergraduate|semester|AICTE|
331|U-0573|B.Tech|Computer Engineering|undergraduate|semester|AICTE|
332|U-0573|B.Tech|Electrical Engineering|undergraduate|semester|AICTE|
333|U-0573|B.Tech|Electronics Engineering|undergraduate|semester|AICTE|
334|U-0573|B.Tech|Mechanical Engineering|undergraduate|semester|AICTE|
335|U-0573|B.Tech|Metallurgical Engineering|undergraduate|semester|AICTE|
336|U-0573|B.Tech|Mining Engineering|undergraduate|semester|AICTE|
337|U-0573|B.Tech and M.Tech (dual degree)|Aeronautical Engineering|integrated|semester|AICTE|
338|U-0573|B.Tech and M.Tech (dual degree)|Agricultural Engineering|integrated|semester|AICTE|
339|U-0573|B.Tech and M.Tech (dual degree)|Chemical Engineering|integrated|semester|AICTE|
340|U-0573|B.Tech and M.Tech (dual degree)|Civil Engineering|integrated|semester|AICTE|
341|U-0573|B.Tech and M.Tech (dual degree)|Computer Engineering|integrated|semester|AICTE|
342|U-0573|B.Tech and M.Tech (dual degree)|Electrical Engineering|integrated|semester|AICTE|
343|U-0573|B.Tech and M.Tech (dual degree)|Electronics Engineering|integrated|semester|AICTE|
344|U-0573|B.Tech and M.Tech (dual degree)|Mechanical Engineering|integrated|semester|AICTE|
345|U-0573|B.Tech and M.Tech (dual degree)|Metallurgical Engineering|integrated|semester|AICTE|
346|U-0573|B.Tech and M.Tech (dual degree)|Mining Engineering|integrated|semester|AICTE|
347|U-0573|Integrated M.Sc.|Chemistry|integrated|semester||
348|U-0573|Integrated M.Sc.|Mathematics|integrated|semester||
349|U-0573|Integrated M.Sc.|Physics|integrated|semester||
350|U-0573|LL.B.||undergraduate|semester|Bar Council of India|
351|U-0573|LL.M.||postgraduate|semester|Bar Council of India|
352|U-0573|M.B.A.||postgraduate|semester|AICTE|
353|U-0573|M.H.R.D.||postgraduate|semester||
354|U-0573|M.M.S.||postgraduate|semester|AICTE|
355|U-0573|M.M.S.T.||postgraduate|semester||
356|U-0573|M.Plan.||postgraduate|semester||
357|U-0573|M.S.|Agricultural Engineering|postgraduate|semester||
358|U-0573|M.S.|Civil Engineering|postgraduate|semester||
359|U-0573|M.S.|Computer Engineering|postgraduate|semester||
360|U-0573|M.S.|Electrical Engineering|postgraduate|semester||
361|U-0573|M.S.|Electronics Engineering|postgraduate|semester||
362|U-0573|M.S.|Mechanical Engineering|postgraduate|semester||
363|U-0573|M.Sc.|Chemistry|postgraduate|semester||
364|U-0573|M.Sc.|Geology|postgraduate|semester||
365|U-0573|M.Sc.|Mathematics|postgraduate|semester||
366|U-0573|M.Sc.|Physics|postgraduate|semester||
367|U-0573|M.Tech|Aeronautical Engineering|postgraduate|semester|AICTE|
368|U-0573|M.Tech|Agricultural Engineering|postgraduate|semester|AICTE|
369|U-0573|M.Tech|Chemical Engineering|postgraduate|semester|AICTE|
370|U-0573|M.Tech|Civil Engineering|postgraduate|semester|AICTE|
371|U-0573|M.Tech|Computer Engineering|postgraduate|semester|AICTE|
372|U-0573|M.Tech|Electrical Engineering|postgraduate|semester|AICTE|
373|U-0573|M.Tech|Electronics Engineering|postgraduate|semester|AICTE|
374|U-0573|M.Tech|Materials Science and Engineering|postgraduate|semester|AICTE|
375|U-0573|M.Tech|Mechanical Engineering|postgraduate|semester|AICTE|
376|U-0573|M.Tech|Metallurgical Engineering|postgraduate|semester|AICTE|
377|U-0573|M.Tech|Mining Engineering|postgraduate|semester|AICTE|
378|U-0573|P.G.D.B.A.||postgraduate|semester||
379|U-0574|B.Sc.||undergraduate|semester||
380|U-0574|B.Stat.||undergraduate|semester||
381|U-0574|M.Lib.I.Sc.||postgraduate|semester||
382|U-0574|M.Sc.|Mathematics|postgraduate|semester||
383|U-0574|M.Stat.||postgraduate|semester||
384|U-0574|M.Tech|Computer Engineering|postgraduate|semester|AICTE|
385|U-0575|B.A.||undergraduate|semester||
386|U-0575|B.A. (Honours)|Bengali|undergraduate|semester||
387|U-0575|B.A. (Honours)|Economics|undergraduate|semester||
388|U-0575|B.A. (Honours)|English|undergraduate|semester||
389|U-0575|B.A. (Honours)|History|undergraduate|semester||
390|U-0575|B.A. (Honours)|Political Science|undergraduate|semester||
391|U-0575|B.A. (Honours)|Sanskrit|undergraduate|semester||
392|U-0575|B.A. (Honours)|Sociology|undergraduate|semester||
393|U-0575|B.Arch.||undergraduate|semester|Council of Architecture|
394|U-0575|B.B.A.||undergraduate|semester|AICTE|
395|U-0575|B.C.E.||undergraduate|semester|AICTE|
396|U-0575|B.Chem.Tech.||undergraduate|semester|AICTE|
397|U-0575|B.Com.||undergraduate|semester||
398|U-0575|B.E.|Civil Engineering|undergraduate|semester|AICTE|
399|U-0575|B.E.|Computer Engineering|undergraduate|semester|AICTE|
400|U-0575|B.E.|Electrical Engineering|undergraduate|semester|AICTE|
401|U-0575|B.E.|Electronics Engineering|undergraduate|semester|AICTE|
402|U-0575|B.E.|Food Technology|undergraduate|semester|AICTE|
403|U-0575|B.E.|Information Technology|undergraduate|semester|AICTE|
404|U-0575|B.E.|Mechanical Engineering|undergraduate|semester|AICTE|
405|U-0575|B.E.|Metallurgical Engineering|undergraduate|semester|AICTE|
406|U-0575|B.Ed.||undergraduate|semester|National Council for Teacher Education|
407|U-0575|B.Lib.I.Sc.||undergraduate|semester||
408|U-0575|B.P.Ed.||undergraduate|semester|National Council for Teacher Education|
409|U-0575|B.Sc.|Home Science|undergraduate|semester||
410|U-0575|B.Sc. (Honours)|Chemistry|undergraduate|semester||
411|U-0575|B.Sc. (Honours)|Mathematics|undergraduate|semester||
412|U-0575|B.Sc. (Honours)|Physics|undergraduate|semester||
413|U-0575|M.A.|Bengali|postgraduate|semester||
414|U-0575|M.A.|Economics|postgraduate|semester||
415|U-0575|M.A.|Education|postgraduate|semester||
416|U-0575|M.A.|English|postgraduate|semester||
417|U-0575|M.A.|History|postgraduate|semester||
418|U-0575|M.A.|Journalism and Mass Communication|postgraduate|semester||
419|U-0575|M.A.|Philosophy|postgraduate|semester||
420|U-0575|M.A.|Political Science|postgraduate|semester||
421|U-0575|M.A.|Sanskrit|postgraduate|semester||
422|U-0575|M.A.|Sociology|postgraduate|semester||
423|U-0575|M.A.|Statistics|postgraduate|semester||
424|U-0575|M.Arch.||postgraduate|semester|Council of Architecture|
425|U-0575|M.C.A.||postgraduate|semester|AICTE|
426|U-0575|M.E.|Chemical Engineering|postgraduate|semester|AICTE|
427|U-0575|M.E.|Civil Engineering|postgraduate|semester|AICTE|
428|U-0575|M.E.|Computer Engineering|postgraduate|semester|AICTE|
429|U-0575|M.E.|Electrical Engineering|postgraduate|semester|AICTE|
430|U-0575|M.E.|Electronics Engineering|postgraduate|semester|AICTE|
431|U-0575|M.E.|Food Technology|postgraduate|semester|AICTE|
432|U-0575|M.E.|Information Technology|postgraduate|semester|AICTE|
433|U-0575|M.E.|Mechanical Engineering|postgraduate|semester|AICTE|
434|U-0575|M.E.|Metallurgical Engineering|postgraduate|semester|AICTE|
435|U-0575|M.Lib.I.Sc.||postgraduate|semester||
436|U-0575|M.Sc.|Biotechnology|postgraduate|semester||
437|U-0575|M.Sc.|Chemistry|postgraduate|semester||
438|U-0575|M.Sc.|Electronics|postgraduate|semester||
439|U-0575|M.Sc.|Geology|postgraduate|semester||
440|U-0575|M.Sc.|Mathematics|postgraduate|semester||
441|U-0575|M.Sc.|Physics|postgraduate|semester||
442|U-0575|M.Tech|Metallurgical Engineering|postgraduate|semester|AICTE|
443|U-0576|B.A.||undergraduate|semester||
444|U-0576|B.A.|Bengali|undergraduate|semester||
445|U-0576|B.A.|Sanskrit|undergraduate|semester||
446|U-0576|B.A.|Security Studies|undergraduate|semester||
447|U-0576|B.A. (Honours)|Bengali|undergraduate|semester||
448|U-0576|B.A. (Honours)|Economics|undergraduate|semester||
449|U-0576|B.A. (Honours)|Education|undergraduate|semester||
450|U-0576|B.A. (Honours)|English|undergraduate|semester||
451|U-0576|B.A. (Honours)|Geography|undergraduate|semester||
452|U-0576|B.A. (Honours)|Hindi|undergraduate|semester||
453|U-0576|B.A. (Honours)|History|undergraduate|semester||
454|U-0576|B.A. (Honours)|Islamic Studies|undergraduate|semester||
455|U-0576|B.A. (Honours)|Philosophy|undergraduate|semester||
456|U-0576|B.A. (Honours)|Political Science|undergraduate|semester||
457|U-0576|B.A. (Honours)|Sanskrit|undergraduate|semester||
458|U-0576|B.A. (Honours)|Sociology|undergraduate|semester||
459|U-0576|B.A. LL.B.||integrated|semester|Bar Council of India|
460|U-0576|B.Com.||undergraduate|semester||
461|U-0576|B.Com. (Honours)||undergraduate|semester||
462|U-0576|B.Ed.||undergraduate|semester|National Council for Teacher Education|
463|U-0576|B.F.A.||undergraduate|semester||
464|U-0576|B.F.A.|Visual Arts|undergraduate|semester||
465|U-0576|B.J.M.C.||undergraduate|semester||
466|U-0576|B.L.||undergraduate|semester|Bar Council of India|
467|U-0576|B.Mus.||undergraduate|semester||
468|U-0576|B.P.E.||undergraduate|semester||
469|U-0576|B.P.Ed.||undergraduate|semester|National Council for Teacher Education|
470|U-0576|B.Sc.||undergraduate|semester||
471|U-0576|B.Sc.|Earth and Environmental Science|undergraduate|semester||
472|U-0576|B.Sc.|Economic Science|undergraduate|semester||
473|U-0576|B.Sc. (Honours)|Bioscience|undergraduate|semester||
474|U-0576|B.Sc. (Honours)|Biotechnology|undergraduate|semester||
475|U-0576|B.Sc. (Honours)|Botany|undergraduate|semester||
476|U-0576|B.Sc. (Honours)|Chemistry|undergraduate|semester||
477|U-0576|B.Sc. (Honours)|Computer Science|undergraduate|semester||
478|U-0576|B.Sc. (Honours)|Economics|undergraduate|semester||
479|U-0576|B.Sc. (Honours)|Environmental Science|undergraduate|semester||
480|U-0576|B.Sc. (Honours)|Geography|undergraduate|semester||
481|U-0576|B.Sc. (Honours)|Life Science|undergraduate|semester||
482|U-0576|B.Sc. (Honours)|Mathematics|undergraduate|semester||
483|U-0576|B.Sc. (Honours)|Microbiology|undergraduate|semester||
484|U-0576|B.Sc. (Honours)|Physics|undergraduate|semester||
485|U-0576|B.Sc. (Honours)|Statistics|undergraduate|semester||
486|U-0576|B.Sc. (Honours)|Zoology|undergraduate|semester||
487|U-0576|B.Tech|Computer Engineering|undergraduate|semester|AICTE|
488|U-0576|B.Tech|Electronics and Communication Engineering|undergraduate|semester|AICTE|
489|U-0576|B.Tech|Electronics Engineering|undergraduate|semester|AICTE|
490|U-0576|B.Tech|Information Technology|undergraduate|semester|AICTE|
491|U-0576|LL.B.||undergraduate|semester|Bar Council of India|
492|U-0576|LL.M.||postgraduate|semester|Bar Council of India|
493|U-0576|M.A.|Bengali|postgraduate|semester||
494|U-0576|M.A.|Cultural Studies|postgraduate|semester||
495|U-0576|M.A.|Economics|postgraduate|semester||
496|U-0576|M.A.|Education|postgraduate|semester||
497|U-0576|M.A.|English|postgraduate|semester||
498|U-0576|M.A.|Hindi|postgraduate|semester||
499|U-0576|M.A.|History|postgraduate|semester||
500|U-0576|M.A.|Philosophy|postgraduate|semester||
501|U-0576|M.A.|Political Science|postgraduate|semester||
502|U-0576|M.A.|Sanskrit|postgraduate|semester||
503|U-0576|M.A.|Sociology|postgraduate|semester||
504|U-0576|M.B.A.||postgraduate|semester|AICTE|
505|U-0576|M.C.A.||postgraduate|semester|AICTE|
506|U-0576|M.Com.||postgraduate|semester||
507|U-0576|M.Ed.||postgraduate|semester|National Council for Teacher Education|
508|U-0576|M.F.A.||postgraduate|semester||
509|U-0576|M.Lib.I.Sc.||postgraduate|semester||
510|U-0576|M.P.Ed.||postgraduate|semester|National Council for Teacher Education|
511|U-0576|M.Sc.|Bioscience|postgraduate|semester||
512|U-0576|M.Sc.|Botany|postgraduate|semester||
513|U-0576|M.Sc.|Chemistry|postgraduate|semester||
514|U-0576|M.Sc.|Computer Science|postgraduate|semester||
515|U-0576|M.Sc.|Environmental Science|postgraduate|semester||
516|U-0576|M.Sc.|Geology|postgraduate|semester||
517|U-0576|M.Sc.|Life Science|postgraduate|semester||
518|U-0576|M.Sc.|Mathematics|postgraduate|semester||
519|U-0576|M.Sc.|Physics|postgraduate|semester||
520|U-0576|M.Sc.|Zoology|postgraduate|semester||
521|U-0576|M.Tech|Computer Engineering|postgraduate|semester|AICTE|
522|U-0576|M.Tech|Information Technology|postgraduate|semester|AICTE|
523|U-0577|B.Tech|Chemical Engineering|undergraduate|semester|AICTE|
524|U-0577|B.Tech|Civil Engineering|undergraduate|semester|AICTE|
525|U-0577|B.Tech|Computer Engineering|undergraduate|semester|AICTE|
526|U-0577|B.Tech|Electrical Engineering|undergraduate|semester|AICTE|
527|U-0577|B.Tech|Electronics Engineering|undergraduate|semester|AICTE|
528|U-0577|B.Tech|Mechanical Engineering|undergraduate|semester|AICTE|
529|U-0577|B.Tech|Metallurgical Engineering|undergraduate|semester|AICTE|
530|U-0577|B.Tech and M.Tech (dual degree)|Chemical Engineering|integrated|semester|AICTE|
531|U-0577|Integrated M.Sc.|Chemistry|integrated|semester||
532|U-0577|M.B.A.||postgraduate|semester|AICTE|
533|U-0577|M.S.W.||postgraduate|semester||
534|U-0577|M.Sc.|Chemistry|postgraduate|semester||
535|U-0577|M.Sc.|Environmental Science|postgraduate|semester||
536|U-0577|M.Sc.|Life Science|postgraduate|semester||
537|U-0577|M.Sc.|Mathematics|postgraduate|semester||
538|U-0577|M.Sc.|Physics|postgraduate|semester||
539|U-0577|M.Tech|Civil Engineering|postgraduate|semester|AICTE|
540|U-0577|M.Tech|Computer Engineering|postgraduate|semester|AICTE|
541|U-0577|M.Tech|Electrical Engineering|postgraduate|semester|AICTE|
542|U-0577|M.Tech|Electronics Engineering|postgraduate|semester|AICTE|
543|U-0577|M.Tech|Mechanical Engineering|postgraduate|semester|AICTE|
544|U-0578|B.A.||undergraduate|semester||Distance learning.
545|U-0578|B.Com.||undergraduate|semester||Distance learning.
546|U-0578|B.Ed.||undergraduate|semester|National Council for Teacher Education|Distance learning.
547|U-0578|B.Lib.I.Sc.||undergraduate|semester||Distance learning.
548|U-0578|B.Sc.||undergraduate|semester||Distance learning.
549|U-0578|Executive M.B.A.||postgraduate|semester|AICTE|Distance learning.
550|U-0578|M.A.|Area Studies|postgraduate|semester||Distance learning.
551|U-0578|M.A.|Bengali|postgraduate|semester||Distance learning.
552|U-0578|M.A.|Education|postgraduate|semester||Distance learning.
553|U-0578|M.A.|English|postgraduate|semester||Distance learning.
554|U-0578|M.A.|History|postgraduate|semester||Distance learning.
555|U-0578|M.A.|Journalism and Mass Communication|postgraduate|semester||Distance learning.
556|U-0578|M.A.|Political Science|postgraduate|semester||Distance learning.
557|U-0578|M.A.|Public Administration|postgraduate|semester||Distance learning.
558|U-0578|M.A.|Sociology|postgraduate|semester||Distance learning.
559|U-0578|M.Com.||postgraduate|semester||Distance learning.
560|U-0578|M.Ed.||postgraduate|semester|National Council for Teacher Education|Distance learning.
561|U-0578|M.Lib.I.Sc.||postgraduate|semester||Distance learning.
562|U-0578|M.S.W.||postgraduate|semester||Distance learning.
563|U-0578|M.Sc.|Environmental Science|postgraduate|semester||Distance learning.
564|U-0578|M.Sc.|Mathematics|postgraduate|semester||Distance learning.
565|U-0578|M.Sc.|Zoology|postgraduate|semester||Distance learning.
566|U-0579|B.A.||undergraduate|semester||
567|U-0579|B.A.|Bengali|undergraduate|semester||
568|U-0579|B.A.|Hindi|undergraduate|semester||
569|U-0579|B.A.|Sanskrit|undergraduate|semester||
570|U-0579|B.A. (Honours)|Area Studies|undergraduate|semester||
571|U-0579|B.A. (Honours)|Bengali|undergraduate|semester||
572|U-0579|B.A. (Honours)|Economics|undergraduate|semester||
573|U-0579|B.A. (Honours)|Education|undergraduate|semester||
574|U-0579|B.A. (Honours)|English|undergraduate|semester||
575|U-0579|B.A. (Honours)|Geography|undergraduate|semester||
576|U-0579|B.A. (Honours)|Hindi|undergraduate|semester||
577|U-0579|B.A. (Honours)|History|undergraduate|semester||
578|U-0579|B.A. (Honours)|Journalism and Mass Communication|undergraduate|semester||
579|U-0579|B.A. (Honours)|Philosophy|undergraduate|semester||
580|U-0579|B.A. (Honours)|Political Science|undergraduate|semester||
581|U-0579|B.A. (Honours)|Public Administration|undergraduate|semester||
582|U-0579|B.A. (Honours)|Sanskrit|undergraduate|semester||
583|U-0579|B.A. (Honours)|Sociology|undergraduate|semester||
584|U-0579|B.A. (Honours)|Urdu|undergraduate|semester||
585|U-0579|B.A. LL.B.||integrated|semester|Bar Council of India|
586|U-0579|B.B.A.||undergraduate|semester|AICTE|
587|U-0579|B.B.A. (Honours)||undergraduate|semester|AICTE|
588|U-0579|B.B.A. LL.B. (Honours)||integrated|semester|Bar Council of India|
589|U-0579|B.C.A.||undergraduate|semester|AICTE|
590|U-0579|B.C.A. (Honours)||undergraduate|semester|AICTE|
591|U-0579|B.Com.||undergraduate|semester||
592|U-0579|B.Com.|Accountancy|undergraduate|semester||
593|U-0579|B.Com.|Business Management|undergraduate|semester||
594|U-0579|B.Com. (Honours)||undergraduate|semester||
595|U-0579|B.Com. LL.B.||integrated|semester|Bar Council of India|
596|U-0579|B.Ed.||undergraduate|semester|National Council for Teacher Education|
597|U-0579|B.L.||undergraduate|semester|Bar Council of India|
598|U-0579|B.Lib.I.Sc.||undergraduate|semester||
599|U-0579|B.P.E.||undergraduate|semester||
600|U-0579|B.P.Ed.||undergraduate|semester|National Council for Teacher Education|
601|U-0579|B.Sc.||undergraduate|semester||
602|U-0579|B.Sc.|Computer Applications|undergraduate|semester||
603|U-0579|B.Sc.|Computer Science|undergraduate|semester||
604|U-0579|B.Sc. (Honours)|Bioscience|undergraduate|semester||
605|U-0579|B.Sc. (Honours)|Botany|undergraduate|semester||
606|U-0579|B.Sc. (Honours)|Chemistry|undergraduate|semester||
607|U-0579|B.Sc. (Honours)|Computer Science|undergraduate|semester||
608|U-0579|B.Sc. (Honours)|Geography|undergraduate|semester||
609|U-0579|B.Sc. (Honours)|Geology|undergraduate|semester||
610|U-0579|B.Sc. (Honours)|Life Science|undergraduate|semester||
611|U-0579|B.Sc. (Honours)|Mathematics|undergraduate|semester||
612|U-0579|B.Sc. (Honours)|Microbiology|undergraduate|semester||
613|U-0579|B.Sc. (Honours)|Physics|undergraduate|semester||
614|U-0579|B.Sc. (Honours)|Statistics|undergraduate|semester||
615|U-0579|B.Sc. (Honours)|Zoology|undergraduate|semester||
616|U-0579|B.T.T.M.|Hospitality and Tourism Management|undergraduate|semester||
617|U-0579|LL.M.||postgraduate|semester|Bar Council of India|
618|U-0579|M.A.|Area Studies|postgraduate|semester||
619|U-0579|M.A.|Bengali|postgraduate|semester||
620|U-0579|M.A.|Economics|postgraduate|semester||
621|U-0579|M.A.|Education|postgraduate|semester||
622|U-0579|M.A.|English|postgraduate|semester||
623|U-0579|M.A.|Geography|postgraduate|semester||
624|U-0579|M.A.|Hindi|postgraduate|semester||
625|U-0579|M.A.|History|postgraduate|semester||
626|U-0579|M.A.|Journalism and Mass Communication|postgraduate|semester||
627|U-0579|M.A.|Philosophy|postgraduate|semester||
628|U-0579|M.A.|Political Science|postgraduate|semester||
629|U-0579|M.A.|Sanskrit|postgraduate|semester||
630|U-0579|M.A.|Sociology|postgraduate|semester||
631|U-0579|M.B.A.||postgraduate|semester|AICTE|
632|U-0579|M.C.A.||postgraduate|semester|AICTE|
633|U-0579|M.Com.||postgraduate|semester||
634|U-0579|M.Lib.I.Sc.||postgraduate|semester||
635|U-0579|M.Sc.|Botany|postgraduate|semester||
636|U-0579|M.Sc.|Chemistry|postgraduate|semester||
637|U-0579|M.Sc.|Geology|postgraduate|semester||
638|U-0579|M.Sc.|Mathematics|postgraduate|semester||
639|U-0579|M.Sc.|Physics|postgraduate|semester||
640|U-0579|M.Sc.|Zoology|postgraduate|semester||
641|U-0580|B.A.||undergraduate|semester||
642|U-0580|B.A. (Honours)|Bengali|undergraduate|semester||
643|U-0580|B.A. (Honours)|English|undergraduate|semester||
644|U-0580|B.A. (Honours)|Hindi|undergraduate|semester||
645|U-0580|B.A. (Honours)|History|undergraduate|semester||
646|U-0580|B.A. (Honours)|Music|undergraduate|semester||
647|U-0580|B.A. (Honours)|Philosophy|undergraduate|semester||
648|U-0580|B.Sc.||undergraduate|semester||
649|U-0580|B.Sc. (Honours)|Chemistry|undergraduate|semester||
650|U-0580|B.Sc. (Honours)|Geology|undergraduate|semester||
651|U-0580|B.Sc. (Honours)|Life Science|undergraduate|semester||
652|U-0580|B.Sc. (Honours)|Mathematics|undergraduate|semester||
653|U-0580|M.A.|Bengali|postgraduate|semester||
654|U-0580|M.A.|English|postgraduate|semester||
655|U-0580|M.A.|Hindi|postgraduate|semester||
656|U-0580|M.A.|History|postgraduate|semester||
657|U-0580|M.A.|Philosophy|postgraduate|semester||
658|U-0580|M.A.|Political Science|postgraduate|semester||
659|U-0580|M.A.|Sociology|postgraduate|semester||
660|U-0580|M.P.A.||postgraduate|semester||
661|U-0580|M.Sc.|Chemistry|postgraduate|semester||
662|U-0580|M.Sc.|Geology|postgraduate|semester||
663|U-0580|M.Sc.|Life Science|postgraduate|semester||
664|U-0580|M.Sc.|Mathematics|postgraduate|semester||
665|U-0580|M.Sc.|Physics|postgraduate|semester||
666|U-0580|M.Sc.|Statistics|postgraduate|semester||
667|U-0581|B.A.||undergraduate|semester||
668|U-0581|B.A.|Bengali|undergraduate|semester||
669|U-0581|B.A.|Psychology|undergraduate|semester||
670|U-0581|B.A.|Sanskrit|undergraduate|semester||
671|U-0581|B.A. (Honours)|English|undergraduate|semester||
672|U-0581|B.A. (Honours)|Music|undergraduate|semester||
673|U-0581|B.A. (Honours)|Performing Arts|undergraduate|semester||
674|U-0581|B.Ed.||undergraduate|semester|National Council for Teacher Education|
675|U-0581|B.F.A.||undergraduate|semester||
676|U-0581|B.F.A.|Visual Arts|undergraduate|semester||
677|U-0581|M.A.||postgraduate|semester||
678|U-0581|M.A.|Bengali|postgraduate|semester||
679|U-0581|M.A.|Cultural Studies|postgraduate|semester||Distance learning.
680|U-0581|M.A.|Economics|postgraduate|semester||
681|U-0581|M.A.|Education|postgraduate|semester||
682|U-0581|M.A.|English|postgraduate|semester||
683|U-0581|M.A.|Geography|postgraduate|semester||
684|U-0581|M.A.|Hindi|postgraduate|semester||
685|U-0581|M.A.|History|postgraduate|semester||
686|U-0581|M.A.|Journalism and Mass Communication|postgraduate|semester||
687|U-0581|M.A.|Performing Arts|postgraduate|semester||
688|U-0581|M.A.|Philosophy|postgraduate|semester||
689|U-0581|M.A.|Political Science|postgraduate|semester||
690|U-0581|M.A.|Sanskrit|postgraduate|semester||
691|U-0581|M.A.|Sociology|postgraduate|semester||
692|U-0581|M.F.A.||postgraduate|semester||Distance learning.
693|U-0581|M.F.A.|Visual Arts|postgraduate|semester||
694|U-0581|M.Lib.I.Sc.||postgraduate|semester||
695|U-0582|B.Ed.||undergraduate|semester|National Council for Teacher Education|
696|U-0582|B.P.Ed.||undergraduate|semester|National Council for Teacher Education|
697|U-0582|B.Sc.||undergraduate|semester||
698|U-0582|B.Sc.|Agriculture|undergraduate|semester||
699|U-0582|B.Voc.||undergraduate|semester||
700|U-0582|Integrated M.A.|Philosophy|integrated|semester||
701|U-0582|M.A.|Sanskrit|postgraduate|semester||Online.
702|U-0582|M.Ed.||postgraduate|semester|National Council for Teacher Education|
703|U-0582|M.P.Ed.||postgraduate|semester|National Council for Teacher Education|
704|U-0582|M.Sc.|Agriculture|postgraduate|semester||
705|U-0582|M.Sc.|Area Studies|postgraduate|semester||
706|U-0582|M.Sc.|Biotechnology|postgraduate|semester||
707|U-0582|M.Sc.|Computer Applications|postgraduate|semester||
708|U-0582|M.Sc.|Computer Science|postgraduate|semester||
709|U-0582|M.Sc.|Horticulture|postgraduate|semester||
710|U-0582|M.Sc.|Mathematics|postgraduate|semester||
711|U-0582|M.Sc.|Physics|postgraduate|semester||
712|U-0583|B.A.||undergraduate|semester||
713|U-0583|B.A.|Bengali|undergraduate|semester||
714|U-0583|B.A.|Hindi|undergraduate|semester||
715|U-0583|B.A.|Sanskrit|undergraduate|semester||
716|U-0583|B.A. (Honours)|Anthropology|undergraduate|semester||
717|U-0583|B.A. (Honours)|Area Studies|undergraduate|semester||
718|U-0583|B.A. (Honours)|Bengali|undergraduate|semester||
719|U-0583|B.A. (Honours)|Economics|undergraduate|semester||
720|U-0583|B.A. (Honours)|Education|undergraduate|semester||
721|U-0583|B.A. (Honours)|English|undergraduate|semester||
722|U-0583|B.A. (Honours)|Geography|undergraduate|semester||
723|U-0583|B.A. (Honours)|Hindi|undergraduate|semester||
724|U-0583|B.A. (Honours)|History|undergraduate|semester||
725|U-0583|B.A. (Honours)|Music|undergraduate|semester||
726|U-0583|B.A. (Honours)|Performing Arts|undergraduate|semester||
727|U-0583|B.A. (Honours)|Philosophy|undergraduate|semester||
728|U-0583|B.A. (Honours)|Political Science|undergraduate|semester||
729|U-0583|B.A. (Honours)|Sanskrit|undergraduate|semester||
730|U-0583|B.A. (Honours)|Sociology|undergraduate|semester||
731|U-0583|B.B.A.||undergraduate|semester|AICTE|
732|U-0583|B.C.A.||undergraduate|semester|AICTE|
733|U-0583|B.Com.||undergraduate|semester||
734|U-0583|B.Com. (Honours)||undergraduate|semester||
735|U-0583|B.Mus.||undergraduate|semester||
736|U-0583|B.P.E.||undergraduate|semester||
737|U-0583|B.P.Ed.||undergraduate|semester|National Council for Teacher Education|
738|U-0583|B.Sc.||undergraduate|semester||
739|U-0583|B.Sc.|Area Studies|undergraduate|semester||
740|U-0583|B.Sc.|Computer Science|undergraduate|semester||
741|U-0583|B.Sc.|Earth and Environmental Science|undergraduate|semester||
742|U-0583|B.Sc.|Nutrition|undergraduate|semester||
743|U-0583|B.Sc. (Honours)|Bioscience|undergraduate|semester||
744|U-0583|B.Sc. (Honours)|Botany|undergraduate|semester||
745|U-0583|B.Sc. (Honours)|Chemistry|undergraduate|semester||
746|U-0583|B.Sc. (Honours)|Computer Science|undergraduate|semester||
747|U-0583|B.Sc. (Honours)|Geography|undergraduate|semester||
748|U-0583|B.Sc. (Honours)|Geology|undergraduate|semester||
749|U-0583|B.Sc. (Honours)|Mathematics|undergraduate|semester||
750|U-0583|B.Sc. (Honours)|Microbiology|undergraduate|semester||
751|U-0583|B.Sc. (Honours)|Physics|undergraduate|semester||
752|U-0583|B.Sc. (Honours)|Zoology|undergraduate|semester||
753|U-0583|LL.M.||postgraduate|semester|Bar Council of India|
754|U-0583|M.A.|Anthropology|postgraduate|semester||
755|U-0583|M.A.|Bengali|postgraduate|semester||
756|U-0583|M.A.|Cultural Studies|postgraduate|semester||
757|U-0583|M.A.|Economics|postgraduate|semester||
758|U-0583|M.A.|Education|postgraduate|semester||
759|U-0583|M.A.|English|postgraduate|semester||
760|U-0583|M.A.|Geography|postgraduate|semester||
761|U-0583|M.A.|History|postgraduate|semester||
762|U-0583|M.A.|Philosophy|postgraduate|semester||
763|U-0583|M.A.|Political Science|postgraduate|semester||
764|U-0583|M.A.|Sanskrit|postgraduate|semester||
765|U-0583|M.A.|Sociology|postgraduate|semester||
766|U-0583|M.B.A.||postgraduate|semester|AICTE|
767|U-0583|M.Com.||postgraduate|semester||
768|U-0583|M.J.M.C.||postgraduate|semester||
769|U-0583|M.Lib.I.Sc.||postgraduate|semester||
770|U-0583|M.Sc.|Biotechnology|postgraduate|semester||
771|U-0583|M.Sc.|Botany|postgraduate|semester||
772|U-0583|M.Sc.|Chemistry|postgraduate|semester||
773|U-0583|M.Sc.|Computer Science|postgraduate|semester||
774|U-0583|M.Sc.|Environmental Science|postgraduate|semester||
775|U-0583|M.Sc.|Mathematics|postgraduate|semester||
776|U-0583|M.Sc.|Physics|postgraduate|semester||
777|U-0583|M.Sc.|Zoology|postgraduate|semester||
778|U-0584|B.Arch.||undergraduate|semester|Council of Architecture|
779|U-0584|B.Tech|Aeronautical Engineering|undergraduate|semester|AICTE|
780|U-0584|B.Tech|Civil Engineering|undergraduate|semester|AICTE|
781|U-0584|B.Tech|Computer Science and Design|undergraduate|semester|AICTE|
782|U-0584|B.Tech|Electrical Engineering|undergraduate|semester|AICTE|
783|U-0584|B.Tech|Electronics and Communication Engineering|undergraduate|semester|AICTE|
784|U-0584|B.Tech|Information Technology|undergraduate|semester|AICTE|
785|U-0584|B.Tech|Mechanical Engineering|undergraduate|semester|AICTE|
786|U-0584|B.Tech|Metallurgical Engineering|undergraduate|semester|AICTE|
787|U-0584|B.Tech|Mining Engineering|undergraduate|semester|AICTE|
788|U-0584|M.B.A.||postgraduate|semester|AICTE|
789|U-0584|M.Plan.||postgraduate|semester||
790|U-0584|M.Sc.|Chemistry|postgraduate|semester||
791|U-0584|M.Sc.|Geology|postgraduate|semester||
792|U-0584|M.Sc.|Mathematics|postgraduate|semester||
793|U-0584|M.Sc.|Physics|postgraduate|semester||
794|U-0584|M.Tech|Aeronautical Engineering|postgraduate|semester|AICTE|
795|U-0584|M.Tech|Civil Engineering|postgraduate|semester|AICTE|
796|U-0584|M.Tech|Computer Engineering|postgraduate|semester|AICTE|
797|U-0584|M.Tech|Electrical Engineering|postgraduate|semester|AICTE|
798|U-0584|M.Tech|Electronics Engineering|postgraduate|semester|AICTE|
799|U-0584|M.Tech|Information Technology|postgraduate|semester|AICTE|
800|U-0584|M.Tech|Mechanical Engineering|postgraduate|semester|AICTE|
801|U-0584|M.Tech|Metallurgical Engineering|postgraduate|semester|AICTE|
802|U-0584|M.Tech|Mining Engineering|postgraduate|semester|AICTE|
803|U-0585|LL.B.||undergraduate|semester|Bar Council of India|
804|U-0585|LL.M.||postgraduate|semester|Bar Council of India|
805|U-0585|M.Sc.|Forensic Science|postgraduate|semester||
806|U-0586|B.A.M.S.||undergraduate|year|National Commission for Indian System of Medicine|
807|U-0586|B.D.S.||undergraduate|year||
808|U-0586|B.Ed.||undergraduate|semester|National Council for Teacher Education|
809|U-0586|B.H.A. (Hospital Administration)||undergraduate|semester||
810|U-0586|B.H.M. (Hospital Management)|Medical Science|undergraduate|semester||
811|U-0586|B.H.M.S.||undergraduate|year|National Commission for Homoeopathy|
812|U-0586|B.M.L.T.||undergraduate|semester||
813|U-0586|B.N.Y.S.||undergraduate|year||
814|U-0586|B.O.T.||undergraduate|semester||
815|U-0586|B.Optom.||undergraduate|semester||
816|U-0586|B.P.T.||undergraduate|semester||
817|U-0586|B.Pharm.||undergraduate|semester|Pharmacy Council of India|
818|U-0586|B.Sc.||undergraduate|semester||
819|U-0586|B.Sc.|Cardiac Technology|undergraduate|semester||
820|U-0586|B.Sc.|Medical Laboratory Technology|undergraduate|semester||
821|U-0586|B.Sc.|Medical Science|undergraduate|semester||
822|U-0586|B.Sc.|Medical Technology|undergraduate|semester||
823|U-0586|B.Sc.|Nursing|undergraduate|semester||
824|U-0586|B.Sc.|Operation Theater Technician|undergraduate|semester||
825|U-0586|B.Sc.|Operation Theatre Technology|undergraduate|semester||
826|U-0586|B.Sc. (Physician Assistant or Emergency and Trauma Care)||undergraduate|semester||
827|U-0586|B.Sc. Nursing||undergraduate|semester|Indian Nursing Council|
828|U-0586|B.U.M.S.||undergraduate|year|National Commission for Indian System of Medicine|
829|U-0586|M.B.B.S.||undergraduate|year|National Medical Commission|
830|U-0586|M.D.|Anatomy|postgraduate|semester|National Medical Commission|
831|U-0586|M.D.|Anesthesiology|postgraduate|semester|National Medical Commission|
832|U-0586|M.D.|Microbiology|postgraduate|semester|National Medical Commission|
833|U-0586|M.D.|Pharmacy|postgraduate|semester|National Medical Commission|
834|U-0586|M.D.|Physiology|postgraduate|semester|National Medical Commission|
835|U-0586|M.D.|Psychiatry|postgraduate|semester|National Medical Commission|
836|U-0586|M.D.|Public Health|postgraduate|semester|National Medical Commission|
837|U-0586|M.H.A.||postgraduate|semester||
838|U-0586|M.S. (Surgery)|ENT|postgraduate|semester|National Medical Commission|
839|U-0586|M.S. (Surgery)|General Surgery|postgraduate|semester|National Medical Commission|
840|U-0586|M.S. (Surgery)|Gynaecology|postgraduate|semester|National Medical Commission|
841|U-0586|Post Basic B.Sc. Nursing||undergraduate|semester|Indian Nursing Council|
842|U-0587|B.Sc. (Honours) Agriculture||undergraduate|semester||
843|U-0587|B.Sc. (Honours) Agriculture|Horticulture|undergraduate|semester||
844|U-0587|B.Tech|Agricultural Engineering|undergraduate|semester|AICTE|
845|U-0587|M.Sc.|Agriculture|postgraduate|semester||
846|U-0587|M.Sc.|Horticulture|postgraduate|semester||
847|U-0588|B.A.||undergraduate|semester||
848|U-0588|B.A. (Honours)|Area Studies|undergraduate|semester||
849|U-0588|B.A. (Honours)|Bengali|undergraduate|semester||
850|U-0588|B.A. (Honours)|Cultural Studies|undergraduate|semester||
851|U-0588|B.A. (Honours)|Economics|undergraduate|semester||
852|U-0588|B.A. (Honours)|Education|undergraduate|semester||
853|U-0588|B.A. (Honours)|English|undergraduate|semester||
854|U-0588|B.A. (Honours)|Geography|undergraduate|semester||
855|U-0588|B.A. (Honours)|Hindi|undergraduate|semester||
856|U-0588|B.A. (Honours)|History|undergraduate|semester||
857|U-0588|B.A. (Honours)|Human Rights|undergraduate|semester||
858|U-0588|B.A. (Honours)|Library and Information Science|undergraduate|semester||
859|U-0588|B.A. (Honours)|Music|undergraduate|semester||
860|U-0588|B.A. (Honours)|Philosophy|undergraduate|semester||
861|U-0588|B.A. (Honours)|Political Science|undergraduate|semester||
862|U-0588|B.A. (Honours)|Sanskrit|undergraduate|semester||
863|U-0588|B.A. (Honours)|Sociology|undergraduate|semester||
864|U-0588|B.A. LL.B.||integrated|semester|Bar Council of India|
865|U-0588|B.B.A.||undergraduate|semester|AICTE|
866|U-0588|B.B.A. (Honours)||undergraduate|semester|AICTE|
867|U-0588|B.C.A.||undergraduate|semester|AICTE|
868|U-0588|B.Com.||undergraduate|semester||
869|U-0588|B.Com.|Accountancy|undergraduate|semester||
870|U-0588|B.Com. (Honours)||undergraduate|semester||
871|U-0588|B.Ed.||undergraduate|semester|National Council for Teacher Education|
872|U-0588|B.H.M. (Hospital Management)|Medical Science|undergraduate|semester||
873|U-0588|B.Lib.I.Sc.||undergraduate|semester||
874|U-0588|B.M.L.T.||undergraduate|semester||
875|U-0588|B.P.E.|Yoga|undergraduate|semester||
876|U-0588|B.P.Ed.||undergraduate|semester|National Council for Teacher Education|
877|U-0588|B.S.W.||undergraduate|semester||
878|U-0588|B.Sc.||undergraduate|semester||
879|U-0588|B.Sc.|Agriculture|undergraduate|semester||
880|U-0588|B.Sc.|Computer Science|undergraduate|semester||
881|U-0588|B.Sc.|Fisheries Science|undergraduate|semester||
882|U-0588|B.Sc.|Home Science|undergraduate|semester||
883|U-0588|B.Sc.|Medical Laboratory Technology|undergraduate|semester||
884|U-0588|B.Sc.|Medical Radiology Technology|undergraduate|semester||
885|U-0588|B.Sc.|Medical Technology|undergraduate|semester||
886|U-0588|B.Sc.|Nutrition|undergraduate|semester||
887|U-0588|B.Sc. (Honours)|Anthropology|undergraduate|semester||
888|U-0588|B.Sc. (Honours)|Bioscience|undergraduate|semester||
889|U-0588|B.Sc. (Honours)|Biotechnology|undergraduate|semester||
890|U-0588|B.Sc. (Honours)|Botany|undergraduate|semester||
891|U-0588|B.Sc. (Honours)|Chemistry|undergraduate|semester||
892|U-0588|B.Sc. (Honours)|Computer Science|undergraduate|semester||
893|U-0588|B.Sc. (Honours)|Economics|undergraduate|semester||
894|U-0588|B.Sc. (Honours)|Electronics|undergraduate|semester||
895|U-0588|B.Sc. (Honours)|Geography|undergraduate|semester||
896|U-0588|B.Sc. (Honours)|Geology|undergraduate|semester||
897|U-0588|B.Sc. (Honours)|Life Science|undergraduate|semester||
898|U-0588|B.Sc. (Honours)|Mathematics|undergraduate|semester||
899|U-0588|B.Sc. (Honours)|Microbiology|undergraduate|semester||
900|U-0588|B.Sc. (Honours)|Philosophy|undergraduate|semester||
901|U-0588|B.Sc. (Honours)|Physics|undergraduate|semester||
902|U-0588|B.Sc. (Honours)|Statistics|undergraduate|semester||
903|U-0588|B.Sc. (Honours)|Zoology|undergraduate|semester||
904|U-0588|B.T.T.M.||undergraduate|semester||
905|U-0588|B.Voc.||undergraduate|semester||
906|U-0588|B.Voc.|Management|undergraduate|semester||
907|U-0588|B.Voc.|Retail Management|undergraduate|semester||
908|U-0588|B.Voc.|Tourism Management|undergraduate|semester||
909|U-0588|LL.B.||undergraduate|semester|Bar Council of India|
910|U-0588|M.A.|Bengali|postgraduate|semester||
911|U-0588|M.A.|Economics|postgraduate|semester||
912|U-0588|M.A.|English|postgraduate|semester||
913|U-0588|M.A.|Hindi|postgraduate|semester||
914|U-0588|M.A.|History|postgraduate|semester||
915|U-0588|M.A.|Philosophy|postgraduate|semester||
916|U-0588|M.A.|Political Science|postgraduate|semester||
917|U-0588|M.A.|Sanskrit|postgraduate|semester||
918|U-0588|M.A.|Sociology|postgraduate|semester||
919|U-0588|M.B.A.||postgraduate|semester|AICTE|
920|U-0588|M.C.A.||postgraduate|semester|AICTE|
921|U-0588|M.Com.||postgraduate|semester||
922|U-0588|M.Lib.I.Sc.||postgraduate|semester||
923|U-0588|M.Sc.|Bioscience|postgraduate|semester||
924|U-0588|M.Sc.|Botany|postgraduate|semester||
925|U-0588|M.Sc.|Chemistry|postgraduate|semester||
926|U-0588|M.Sc.|Computer Science|postgraduate|semester||
927|U-0588|M.Sc.|Electronics|postgraduate|semester||
928|U-0588|M.Sc.|Fisheries Science|postgraduate|semester||
929|U-0588|M.Sc.|Geography|postgraduate|semester||
930|U-0588|M.Sc.|Geology|postgraduate|semester||
931|U-0588|M.Sc.|Lab Medicine|postgraduate|semester||
932|U-0588|M.Sc.|Life Science|postgraduate|semester||
933|U-0588|M.Sc.|Mathematics|postgraduate|semester||
934|U-0588|M.Sc.|Nutrition|postgraduate|semester||
935|U-0588|M.Sc.|Physics|postgraduate|semester||
936|U-0588|M.Sc.|Zoology|postgraduate|semester||
937|U-0589|B.A.||undergraduate|semester||
938|U-0589|B.A.|Odia|undergraduate|semester||
939|U-0589|B.A. (Honours)|Bengali|undergraduate|semester||
940|U-0589|B.A. (Honours)|Economics|undergraduate|semester||
941|U-0589|B.A. (Honours)|English|undergraduate|semester||
942|U-0589|B.A. (Honours)|French|undergraduate|semester||
943|U-0589|B.A. (Honours)|Geography|undergraduate|semester||
944|U-0589|B.A. (Honours)|German|undergraduate|semester||
945|U-0589|B.A. (Honours)|Hindi|undergraduate|semester||
946|U-0589|B.A. (Honours)|History|undergraduate|semester||
947|U-0589|B.A. (Honours)|Philosophy|undergraduate|semester||
948|U-0589|B.A. (Honours)|Sanskrit|undergraduate|semester||
949|U-0589|B.Des.||undergraduate|semester||
950|U-0589|B.Des.|Interior Design|undergraduate|semester||
951|U-0589|B.Ed.||undergraduate|semester|National Council for Teacher Education|
952|U-0589|B.F.A.||undergraduate|semester||
953|U-0589|B.P.A.||undergraduate|semester||
954|U-0589|B.P.E.||undergraduate|semester||
955|U-0589|B.P.Ed.||undergraduate|semester|National Council for Teacher Education|
956|U-0589|B.S.W.||undergraduate|semester||
957|U-0589|B.Sc. (Honours)|Botany|undergraduate|semester||
958|U-0589|B.Sc. (Honours)|Chemistry|undergraduate|semester||
959|U-0589|B.Sc. (Honours)|Mathematics|undergraduate|semester||
960|U-0589|B.Sc. (Honours)|Physics|undergraduate|semester||
961|U-0589|B.Sc. (Honours)|Zoology|undergraduate|semester||
962|U-0589|B.Sc. (Honours) Agriculture||undergraduate|semester||
963|U-0589|M.A.|Anthropology|postgraduate|semester||
964|U-0589|M.A.|Area Studies|postgraduate|semester||
965|U-0589|M.A.|Bengali|postgraduate|semester||
966|U-0589|M.A.|Economics|postgraduate|semester||
967|U-0589|M.A.|Education|postgraduate|semester||
968|U-0589|M.A.|English|postgraduate|semester||
969|U-0589|M.A.|French|postgraduate|semester||
970|U-0589|M.A.|Geography|postgraduate|semester||
971|U-0589|M.A.|German|postgraduate|semester||
972|U-0589|M.A.|Hindi|postgraduate|semester||
973|U-0589|M.A.|History|postgraduate|semester||
974|U-0589|M.A.|Odia|postgraduate|semester||
975|U-0589|M.A.|Philosophy|postgraduate|semester||
976|U-0589|M.A.|Sanskrit|postgraduate|semester||
977|U-0589|M.A.|Tamil|postgraduate|semester||
978|U-0589|M.Dance||postgraduate|semester||
979|U-0589|M.Des.||postgraduate|semester||
980|U-0589|M.Des.|Interior Design|postgraduate|semester||
981|U-0589|M.Ed.||postgraduate|semester|National Council for Teacher Education|
982|U-0589|M.F.A.||postgraduate|semester||
983|U-0589|M.J.M.C.||postgraduate|semester||
984|U-0589|M.Mus.||postgraduate|semester||
985|U-0589|M.P.A.||postgraduate|semester||
986|U-0589|M.P.Ed.||postgraduate|semester|National Council for Teacher Education|
987|U-0589|M.S.W.||postgraduate|semester||
988|U-0589|M.Sc.|Agriculture|postgraduate|semester||
989|U-0589|M.Sc.|Bioscience|postgraduate|semester||
990|U-0589|M.Sc.|Botany|postgraduate|semester||
991|U-0589|M.Sc.|Chemistry|postgraduate|semester||
992|U-0589|M.Sc.|Environmental Science|postgraduate|semester||
993|U-0589|M.Sc.|Horticulture|postgraduate|semester||
994|U-0589|M.Sc.|Mathematics|postgraduate|semester||
995|U-0589|M.Sc.|Physics|postgraduate|semester||
996|U-0589|M.Sc.|Veterinary and Animal Sciences|postgraduate|semester||
997|U-0589|M.Sc.|Zoology|postgraduate|semester||
998|U-0590|B.A.||undergraduate|semester||
999|U-0590|B.A.|Bengali|undergraduate|semester||
1000|U-0590|B.A.|Psychology|undergraduate|semester||
1001|U-0590|B.A.|Sanskrit|undergraduate|semester||
1002|U-0590|B.A. (Honours)|Anthropology|undergraduate|semester||
1003|U-0590|B.A. (Honours)|Bengali|undergraduate|semester||
1004|U-0590|B.A. (Honours)|Economics|undergraduate|semester||
1005|U-0590|B.A. (Honours)|Education|undergraduate|semester||
1006|U-0590|B.A. (Honours)|English|undergraduate|semester||
1007|U-0590|B.A. (Honours)|Geography|undergraduate|semester||
1008|U-0590|B.A. (Honours)|Hindi|undergraduate|semester||
1009|U-0590|B.A. (Honours)|History|undergraduate|semester||
1010|U-0590|B.A. (Honours)|Home Science|undergraduate|semester||
1011|U-0590|B.A. (Honours)|Journalism and Mass Communication|undergraduate|semester||
1012|U-0590|B.A. (Honours)|Music|undergraduate|semester||
1013|U-0590|B.A. (Honours)|Philosophy|undergraduate|semester||
1014|U-0590|B.A. (Honours)|Political Science|undergraduate|semester||
1015|U-0590|B.A. (Honours)|Sanskrit|undergraduate|semester||
1016|U-0590|B.A. (Honours)|Sociology|undergraduate|semester||
1017|U-0590|B.A. (Honours)|Urdu|undergraduate|semester||
1018|U-0590|B.A. LL.B.||integrated|semester|Bar Council of India|
1019|U-0590|B.B.A.||undergraduate|semester|AICTE|
1020|U-0590|B.B.A. LL.B.||integrated|semester|Bar Council of India|
1021|U-0590|B.C.A.||undergraduate|semester|AICTE|
1022|U-0590|B.Com.||undergraduate|semester||
1023|U-0590|B.Com. (Honours)||undergraduate|semester||
1024|U-0590|B.Ed.||undergraduate|semester|National Council for Teacher Education|
1025|U-0590|B.P.Ed.||undergraduate|semester|National Council for Teacher Education|
1026|U-0590|B.S.S.|Social Science|undergraduate|semester||
1027|U-0590|B.Sc.||undergraduate|semester||
1028|U-0590|B.Sc.|Computer Applications|undergraduate|semester||
1029|U-0590|B.Sc.|Computer Science|undergraduate|semester||
1030|U-0590|B.Sc.|Earth and Environmental Science|undergraduate|semester||
1031|U-0590|B.Sc.|Economic Science|undergraduate|semester||
1032|U-0590|B.Sc.|Fisheries Science|undergraduate|semester||
1033|U-0590|B.Sc.|Home Science|undergraduate|semester||
1034|U-0590|B.Sc.|Nutrition|undergraduate|semester||
1035|U-0590|B.Sc. (Honours)|Anthropology|undergraduate|semester||
1036|U-0590|B.Sc. (Honours)|Bioscience|undergraduate|semester||
1037|U-0590|B.Sc. (Honours)|Botany|undergraduate|semester||
1038|U-0590|B.Sc. (Honours)|Chemistry|undergraduate|semester||
1039|U-0590|B.Sc. (Honours)|Computer Science|undergraduate|semester||
1040|U-0590|B.Sc. (Honours)|Economics|undergraduate|semester||
1041|U-0590|B.Sc. (Honours)|Electronics|undergraduate|semester||
1042|U-0590|B.Sc. (Honours)|Geography|undergraduate|semester||
1043|U-0590|B.Sc. (Honours)|Geology|undergraduate|semester||
1044|U-0590|B.Sc. (Honours)|Mathematics|undergraduate|semester||
1045|U-0590|B.Sc. (Honours)|Microbiology|undergraduate|semester||
1046|U-0590|B.Sc. (Honours)|Physics|undergraduate|semester||
1047|U-0590|B.Sc. (Honours)|Psychology|undergraduate|semester||
1048|U-0590|B.Sc. (Honours)|Statistics|undergraduate|semester||
1049|U-0590|B.Sc. (Honours)|Zoology|undergraduate|semester||
1050|U-0590|B.Voc.||undergraduate|semester||
1051|U-0590|Integrated M.B.A.||integrated|semester|AICTE|
1052|U-0590|LL.B.||undergraduate|semester|Bar Council of India|
1053|U-0590|M.A.|Bengali|postgraduate|semester||
1054|U-0590|M.A.|English|postgraduate|semester||
1055|U-0590|M.A.|Hindi|postgraduate|semester||
1056|U-0590|M.A.|History|postgraduate|semester||
1057|U-0590|M.A.|Journalism and Mass Communication|postgraduate|semester||
1058|U-0590|M.A.|Philosophy|postgraduate|semester||
1059|U-0590|M.A.|Political Science|postgraduate|semester||
1060|U-0590|M.A.|Sanskrit|postgraduate|semester||
1061|U-0590|M.A.|Sociology|postgraduate|semester||
1062|U-0590|M.A.|Urdu|postgraduate|semester||
1063|U-0590|M.B.A.||postgraduate|semester|AICTE|
1064|U-0590|M.Com.||postgraduate|semester||
1065|U-0590|M.Sc.|Biochemistry|postgraduate|semester||
1066|U-0590|M.Sc.|Botany|postgraduate|semester||
1067|U-0590|M.Sc.|Chemistry|postgraduate|semester||
1068|U-0590|M.Sc.|Computer Science|postgraduate|semester||
1069|U-0590|M.Sc.|Electronics|postgraduate|semester||
1070|U-0590|M.Sc.|Mathematics|postgraduate|semester||
1071|U-0590|M.Sc.|Microbiology|postgraduate|semester||
1072|U-0590|M.Sc.|Physics|postgraduate|semester||
1073|U-0590|M.Sc.|Physiology|postgraduate|semester||
1074|U-0590|M.Sc.|Statistics|postgraduate|semester||
1075|U-0590|M.Sc.|Zoology|postgraduate|semester||
1076|U-0591|B.F.Sc.||undergraduate|semester||
1077|U-0591|B.Tech|Dairy Technology|undergraduate|semester|AICTE|
1078|U-0591|B.V.Sc. and A.H.||undergraduate|year|Veterinary Council of India|
1079|U-0591|M.F.Sc.||postgraduate|semester||
1080|U-0591|M.Sc.|Dairy Science|postgraduate|semester||
1081|U-0591|M.Tech|Dairy Technology|postgraduate|semester|AICTE|
1082|U-0591|M.V.Sc.||postgraduate|semester|Veterinary Council of India|
1083|U-0592|B.Arch.||undergraduate|semester|Council of Architecture|
1084|U-0592|B.B.A.||undergraduate|semester|AICTE|
1085|U-0592|B.B.A.|Financial Management|undergraduate|semester|AICTE|
1086|U-0592|B.B.A. (Honours)||undergraduate|semester|AICTE|
1087|U-0592|B.B.A. (Honours)|Medical Management|undergraduate|semester|AICTE|
1088|U-0592|B.B.M.||undergraduate|semester|AICTE|
1089|U-0592|B.B.M.|Hotel Management|undergraduate|semester|AICTE|
1090|U-0592|B.C.A.||undergraduate|semester|AICTE|
1091|U-0592|B.C.A. (Honours)||undergraduate|semester|AICTE|
1092|U-0592|B.Des.|Interior Design|undergraduate|semester||
1093|U-0592|B.Ed.||undergraduate|semester|National Council for Teacher Education|
1094|U-0592|B.H.A. (Hospital Administration)||undergraduate|semester||
1095|U-0592|B.H.M. (Hospital Management)|Medical Science|undergraduate|semester||
1096|U-0592|B.H.M. (Hotel Management)||undergraduate|semester||
1097|U-0592|B.H.M.C.T.||undergraduate|semester|AICTE|
1098|U-0592|B.H.T.M.||undergraduate|semester||
1099|U-0592|B.J.M.C.||undergraduate|semester||
1100|U-0592|B.M.L.T.||undergraduate|semester||
1101|U-0592|B.M.M.|Visual Arts|undergraduate|semester||
1102|U-0592|B.Optom.||undergraduate|semester||
1103|U-0592|B.P.S.|Commerce|undergraduate|semester||
1104|U-0592|B.Pharm.||undergraduate|semester|Pharmacy Council of India|
1105|U-0592|B.Sc.||undergraduate|semester||
1106|U-0592|B.Sc.|3D Animation and Visual Effects|undergraduate|semester||
1107|U-0592|B.Sc.|Animation|undergraduate|semester||
1108|U-0592|B.Sc.|Computer Applications|undergraduate|semester||
1109|U-0592|B.Sc.|Computer Science|undergraduate|semester||
1110|U-0592|B.Sc.|Criminology and Forensic Science|undergraduate|semester||
1111|U-0592|B.Sc.|Earth and Environmental Science|undergraduate|semester||
1112|U-0592|B.Sc.|Economic Science|undergraduate|semester||
1113|U-0592|B.Sc.|Fashion and Apparel Design|undergraduate|semester||
1114|U-0592|B.Sc.|Fashion and Interior Design|undergraduate|semester||
1115|U-0592|B.Sc.|Fashion Technology|undergraduate|semester||
1116|U-0592|B.Sc.|Food Technology|undergraduate|semester||
1117|U-0592|B.Sc.|Graphics|undergraduate|semester||
1118|U-0592|B.Sc.|Hospitality and Hotel Administration|undergraduate|semester||
1119|U-0592|B.Sc.|Hotel Management and Catering Technology|undergraduate|semester||
1120|U-0592|B.Sc.|Information Technology|undergraduate|semester||
1121|U-0592|B.Sc.|Medical Laboratory Technology|undergraduate|semester||
1122|U-0592|B.Sc.|Medical Science|undergraduate|semester||
1123|U-0592|B.Sc.|Medical Technology|undergraduate|semester||
1124|U-0592|B.Sc.|Multi Media|undergraduate|semester||
1125|U-0592|B.Sc.|Nutrition|undergraduate|semester||
1126|U-0592|B.Sc.|Operation Theatre Technology|undergraduate|semester||
1127|U-0592|B.Sc.|Radiology and Imaging Techniques|undergraduate|semester||
1128|U-0592|B.Sc. (Honours)|Bioscience|undergraduate|semester||
1129|U-0592|B.Stat.||undergraduate|semester||
1130|U-0592|B.Voc.||undergraduate|semester||
1131|U-0592|B.Voc.|Information Technology|undergraduate|semester||
1132|U-0592|B.Voc.|Management|undergraduate|semester||
1133|U-0592|LL.M.||postgraduate|semester|Bar Council of India|
1134|U-0592|M.B.A.||postgraduate|semester|AICTE|
1135|U-0592|M.C.A.||postgraduate|semester|AICTE|
1136|U-0592|M.Pharm.||postgraduate|semester|Pharmacy Council of India|
1137|U-0592|M.Sc.|Bioscience|postgraduate|semester||
1138|U-0592|M.Sc.|Chemistry|postgraduate|semester||
1139|U-0592|M.Sc.|Criminology and Forensic Science|postgraduate|semester||
1140|U-0592|M.Sc.|Cyber Security and Forensics|postgraduate|semester||
1141|U-0592|M.Sc.|Economic Science|postgraduate|semester||
1142|U-0592|M.Sc.|Genetics|postgraduate|semester||
1143|U-0592|M.Sc.|Information Technology|postgraduate|semester||
1144|U-0592|M.Sc.|Mathematics|postgraduate|semester||
1145|U-0592|M.Sc.|Statistics|postgraduate|semester||
1146|U-0592|M.Tech|Computer Engineering|postgraduate|semester|AICTE|
1147|U-0718|B.A.||undergraduate|semester||
1148|U-0718|B.A.|Santali|undergraduate|semester||
1149|U-0718|B.A. (Honours)|Bengali|undergraduate|semester||
1150|U-0718|B.A. (Honours)|Cultural Studies|undergraduate|semester||
1151|U-0718|B.A. (Honours)|Economics|undergraduate|semester||
1152|U-0718|B.A. (Honours)|Education|undergraduate|semester||
1153|U-0718|B.A. (Honours)|English|undergraduate|semester||
1154|U-0718|B.A. (Honours)|Geography|undergraduate|semester||
1155|U-0718|B.A. (Honours)|Hindi|undergraduate|semester||
1156|U-0718|B.A. (Honours)|History|undergraduate|semester||
1157|U-0718|B.A. (Honours)|Oriental Learning|undergraduate|semester||
1158|U-0718|B.A. (Honours)|Philosophy|undergraduate|semester||
1159|U-0718|B.A. (Honours)|Political Science|undergraduate|semester||
1160|U-0718|B.A. (Honours)|Sanskrit|undergraduate|semester||
1161|U-0718|B.A. (Honours)|Sociology|undergraduate|semester||
1162|U-0718|B.A. (Honours)|Urdu|undergraduate|semester||
1163|U-0718|B.A. LL.B.||integrated|semester|Bar Council of India|
1164|U-0718|B.B.A.||undergraduate|semester|AICTE|
1165|U-0718|B.B.A. (Honours)||undergraduate|semester|AICTE|
1166|U-0718|B.C.A.||undergraduate|semester|AICTE|
1167|U-0718|B.C.A. (Honours)||undergraduate|semester|AICTE|
1168|U-0718|B.Com.||undergraduate|semester||
1169|U-0718|B.Com. (Honours)||undergraduate|semester||
1170|U-0718|B.Com. LL.B.||integrated|semester|Bar Council of India|
1171|U-0718|B.H.M. (Hotel Management)||undergraduate|semester||
1172|U-0718|B.L.||undergraduate|semester|Bar Council of India|
1173|U-0718|B.Optom.||undergraduate|semester||
1174|U-0718|B.P.T.||undergraduate|semester||
1175|U-0718|B.S. and M.S. (dual degree)||integrated|semester||
1176|U-0718|B.Sc.||undergraduate|semester||
1177|U-0718|B.Sc.|Earth and Environmental Science|undergraduate|semester||
1178|U-0718|B.Sc.|Economic Science|undergraduate|semester||
1179|U-0718|B.Sc.|Medical Laboratory Technology|undergraduate|semester||
1180|U-0718|B.Sc.|Radiology and Imaging Techniques|undergraduate|semester||
1181|U-0718|B.Sc. (Honours)|Biochemistry|undergraduate|semester||
1182|U-0718|B.Sc. (Honours)|Bioscience|undergraduate|semester||
1183|U-0718|B.Sc. (Honours)|Biotechnology|undergraduate|semester||
1184|U-0718|B.Sc. (Honours)|Botany|undergraduate|semester||
1185|U-0718|B.Sc. (Honours)|Chemistry|undergraduate|semester||
1186|U-0718|B.Sc. (Honours)|Economics|undergraduate|semester||
1187|U-0718|B.Sc. (Honours)|Electronics|undergraduate|semester||
1188|U-0718|B.Sc. (Honours)|Geography|undergraduate|semester||
1189|U-0718|B.Sc. (Honours)|Geology|undergraduate|semester||
1190|U-0718|B.Sc. (Honours)|Life Science|undergraduate|semester||
1191|U-0718|B.Sc. (Honours)|Mathematics|undergraduate|semester||
1192|U-0718|B.Sc. (Honours)|Microbiology|undergraduate|semester||
1193|U-0718|B.Sc. (Honours)|Physics|undergraduate|semester||
1194|U-0718|B.Sc. (Honours)|Psychology|undergraduate|semester||
1195|U-0718|B.Sc. (Honours)|Statistics|undergraduate|semester||
1196|U-0718|B.Sc. (Honours)|Zoology|undergraduate|semester||
1197|U-0718|B.Tech|Computer Science and Design|undergraduate|semester|AICTE|
1198|U-0718|B.Tech|Metallurgical Engineering|undergraduate|semester|AICTE|
1199|U-0718|B.Tech|Mining Engineering|undergraduate|semester|AICTE|
1200|U-0718|LL.B.||undergraduate|semester|Bar Council of India|
1201|U-0718|LL.M.||postgraduate|semester|Bar Council of India|
1202|U-0718|M.A.||postgraduate|semester||
1203|U-0718|M.A.|Bengali|postgraduate|semester||
1204|U-0718|M.A.|Education|postgraduate|semester||
1205|U-0718|M.A.|English|postgraduate|semester||
1206|U-0718|M.A.|Hindi|postgraduate|semester||
1207|U-0718|M.A.|History|postgraduate|semester||
1208|U-0718|M.A.|Philosophy|postgraduate|semester||
1209|U-0718|M.A.|Political Science|postgraduate|semester||
1210|U-0718|M.A.|Urdu|postgraduate|semester||
1211|U-0718|M.B.A.||postgraduate|semester|AICTE|
1212|U-0718|M.Com.||postgraduate|semester||
1213|U-0718|M.Sc.|Chemistry|postgraduate|semester||
1214|U-0718|M.Sc.|Computer Science|postgraduate|semester||
1215|U-0718|M.Sc.|Mathematics|postgraduate|semester||
1216|U-0718|M.Sc.|Physics|postgraduate|semester||
1217|U-0718|M.Sc.|Veterinary and Animal Sciences|postgraduate|semester||
1218|U-0766|B.A. (Honours)|Education|undergraduate|semester||
1219|U-0766|B.A. B.Ed.||integrated|semester|National Council for Teacher Education|
1220|U-0766|B.Ed.||undergraduate|semester|National Council for Teacher Education|
1221|U-0766|B.M.L.T.||undergraduate|semester||
1222|U-0766|B.P.Ed.||undergraduate|semester|National Council for Teacher Education|
1223|U-0766|B.P.T.||undergraduate|semester||
1224|U-0766|B.Pharm.||undergraduate|semester|Pharmacy Council of India|
1225|U-0766|B.Sc.|Education|integrated|semester||
1226|U-0766|B.Sc. (Physician Assistant or Emergency and Trauma Care)||undergraduate|semester||
1227|U-0766|M.Ed.||postgraduate|semester|National Council for Teacher Education|
1228|U-0768|B.A.||undergraduate|semester||
1229|U-0768|B.A.|Sanskrit|undergraduate|semester||
1230|U-0768|B.Sc.||undergraduate|semester||
1231|U-0768|M.A.|Bengali|postgraduate|semester||
1232|U-0768|M.A.|Education|postgraduate|semester||
1233|U-0768|M.A.|English|postgraduate|semester||
1234|U-0768|M.A.|History|postgraduate|semester||
1235|U-0768|M.A.|Philosophy|postgraduate|semester||
1236|U-0768|M.A.|Political Science|postgraduate|semester||
1237|U-0768|M.A.|Sanskrit|postgraduate|semester||
1238|U-0768|M.A.|Women Studies|postgraduate|semester||
1239|U-0768|M.S.|Chemistry|postgraduate|semester||
1240|U-0768|M.Sc.|Botany|postgraduate|semester||
1241|U-0768|M.Sc.|Mathematics|postgraduate|semester||
1242|U-0768|M.Sc.|Physics|postgraduate|semester||
1243|U-0768|M.Sc.|Zoology|postgraduate|semester||
1244|U-0772|B.A.||undergraduate|semester||
1245|U-0772|B.A.|Bengali|undergraduate|semester||
1246|U-0772|B.A.|Sanskrit|undergraduate|semester||
1247|U-0772|B.A.|Santali|undergraduate|semester||
1248|U-0772|B.A. (Honours)|Bengali|undergraduate|semester||
1249|U-0772|B.A. (Honours)|Economics|undergraduate|semester||
1250|U-0772|B.A. (Honours)|Education|undergraduate|semester||
1251|U-0772|B.A. (Honours)|English|undergraduate|semester||
1252|U-0772|B.A. (Honours)|Geography|undergraduate|semester||
1253|U-0772|B.A. (Honours)|History|undergraduate|semester||
1254|U-0772|B.A. (Honours)|Philosophy|undergraduate|semester||
1255|U-0772|B.A. (Honours)|Political Science|undergraduate|semester||
1256|U-0772|B.A. (Honours)|Sanskrit|undergraduate|semester||
1257|U-0772|B.A. (Honours)|Sociology|undergraduate|semester||
1258|U-0772|B.B.M.||undergraduate|semester|AICTE|
1259|U-0772|B.B.M.|Hotel Management|undergraduate|semester|AICTE|
1260|U-0772|B.C.A.||undergraduate|semester|AICTE|
1261|U-0772|B.Com.||undergraduate|semester||
1262|U-0772|B.Com.|Accountancy|undergraduate|semester||
1263|U-0772|B.Com. (Honours)||undergraduate|semester||
1264|U-0772|B.Ed.||undergraduate|semester|National Council for Teacher Education|
1265|U-0772|B.P.E.||undergraduate|semester||
1266|U-0772|B.P.E.|Physical Education and Sports|undergraduate|semester||
1267|U-0772|B.Sc.||undergraduate|semester||
1268|U-0772|B.Sc.|Area Studies|undergraduate|semester||
1269|U-0772|B.Sc.|Economic Science|undergraduate|semester||
1270|U-0772|B.Sc. (Honours)|Botany|undergraduate|semester||
1271|U-0772|B.Sc. (Honours)|Chemistry|undergraduate|semester||
1272|U-0772|B.Sc. (Honours)|Computer Science|undergraduate|semester||
1273|U-0772|B.Sc. (Honours)|Economics|undergraduate|semester||
1274|U-0772|B.Sc. (Honours)|Electronics|undergraduate|semester||
1275|U-0772|B.Sc. (Honours)|Environmental Science|undergraduate|semester||
1276|U-0772|B.Sc. (Honours)|Geography|undergraduate|semester||
1277|U-0772|B.Sc. (Honours)|Geology|undergraduate|semester||
1278|U-0772|B.Sc. (Honours)|Mathematics|undergraduate|semester||
1279|U-0772|B.Sc. (Honours)|Physics|undergraduate|semester||
1280|U-0772|B.Sc. (Honours)|Zoology|undergraduate|semester||
1281|U-0772|LL.M.||postgraduate|semester|Bar Council of India|
1282|U-0772|M.A.||postgraduate|semester||
1283|U-0772|M.A.|Bengali|postgraduate|semester||
1284|U-0772|M.A.|Education|postgraduate|semester||
1285|U-0772|M.A.|English|postgraduate|semester||
1286|U-0772|M.A.|History|postgraduate|semester||
1287|U-0772|M.A.|Philosophy|postgraduate|semester||
1288|U-0772|M.A.|Political Science|postgraduate|semester||
1289|U-0772|M.A.|Sanskrit|postgraduate|semester||
1290|U-0772|M.J.M.C.||postgraduate|semester||
1291|U-0772|M.Lib.I.Sc.||postgraduate|semester||
1292|U-0772|M.S.W.||postgraduate|semester||
1293|U-0772|M.Sc.|Chemistry|postgraduate|semester||
1294|U-0772|M.Sc.|Mathematics|postgraduate|semester||
1295|U-0772|M.Sc.|Physics|postgraduate|semester||
1296|U-0778|B.A.||undergraduate|semester||
1297|U-0778|B.A. LL.B.||integrated|semester|Bar Council of India|
1298|U-0778|B.B.A.||undergraduate|semester|AICTE|
1299|U-0778|B.C.A.||undergraduate|semester|AICTE|
1300|U-0778|B.Com.||undergraduate|semester||
1301|U-0778|B.F.A.|Visual Arts|undergraduate|semester||
1302|U-0778|B.H.M. (Hospital Management)|Medical Science|undergraduate|semester||
1303|U-0778|B.H.M. (Hotel Management)||undergraduate|semester||
1304|U-0778|B.Lib.I.Sc.||undergraduate|semester||
1305|U-0778|B.M.L.T.||undergraduate|semester||
1306|U-0778|B.Pharm.||undergraduate|semester|Pharmacy Council of India|
1307|U-0778|B.R.S.||undergraduate|semester||
1308|U-0778|B.S.W.||undergraduate|semester||
1309|U-0778|B.Sc.||undergraduate|semester||
1310|U-0778|B.Sc.|Agriculture|undergraduate|semester||
1311|U-0778|B.Tech|Civil Engineering|undergraduate|semester|AICTE|
1312|U-0778|B.Tech|Computer Engineering|undergraduate|semester|AICTE|
1313|U-0778|B.Tech|Electrical Engineering|undergraduate|semester|AICTE|
1314|U-0778|B.Tech|Electronics and Communication Engineering|undergraduate|semester|AICTE|
1315|U-0778|B.Tech|Mechanical Engineering|undergraduate|semester|AICTE|
1316|U-0778|B.Tech and M.Tech (dual degree)|Civil Engineering|integrated|semester|AICTE|
1317|U-0778|B.Tech and M.Tech (dual degree)|Electrical Engineering|integrated|semester|AICTE|
1318|U-0778|B.Tech and M.Tech (dual degree)|Mechanical Engineering|integrated|semester|AICTE|
1319|U-0778|LL.B.||undergraduate|semester|Bar Council of India|
1320|U-0778|LL.M.||postgraduate|semester|Bar Council of India|
1321|U-0778|LL.M.|Cyber Crime|postgraduate|semester|Bar Council of India|
1322|U-0778|M.A.|Cultural Studies|postgraduate|semester||
1323|U-0778|M.A.|Education|postgraduate|semester||
1324|U-0778|M.B.A.||postgraduate|semester|AICTE|
1325|U-0778|M.B.A.|Logistics and Supply Chain Management|postgraduate|semester|AICTE|
1326|U-0778|M.C.A.||postgraduate|semester|AICTE|
1327|U-0778|M.Com.||postgraduate|semester||
1328|U-0778|M.F.A.|Visual Arts|postgraduate|semester||
1329|U-0778|M.F.Sc.||postgraduate|semester||
1330|U-0778|M.H.A.||postgraduate|semester||
1331|U-0778|M.Lib.I.Sc.||postgraduate|semester||
1332|U-0778|M.Pharm.||postgraduate|semester|Pharmacy Council of India|
1333|U-0778|M.S.|Bioscience|postgraduate|semester||
1334|U-0778|M.S.|Microbiology|postgraduate|semester||
1335|U-0778|M.S.W.||postgraduate|semester||
1336|U-0778|M.Sc.|Agriculture|postgraduate|semester||
1337|U-0778|M.Sc.|Bioscience|postgraduate|semester||
1338|U-0778|M.Sc.|Chemistry|postgraduate|semester||
1339|U-0778|M.Sc.|Environmental Science|postgraduate|semester||
1340|U-0778|M.Sc.|Mathematics|postgraduate|semester||
1341|U-0778|M.Sc.|Physics|postgraduate|semester||
1342|U-0778|M.Tech|Civil Engineering|postgraduate|semester|AICTE|
1343|U-0778|M.Tech|Computer Engineering|postgraduate|semester|AICTE|
1344|U-0778|M.Tech|Electrical Engineering|postgraduate|semester|AICTE|
1345|U-0778|M.Tech|Electronics Engineering|postgraduate|semester|AICTE|
1346|U-0778|M.Tech|Mechanical Engineering|postgraduate|semester|AICTE|
1347|U-0779|B.A.||undergraduate|semester||
1348|U-0779|B.A.|Psychology|undergraduate|semester||
1349|U-0779|B.A. LL.B.||integrated|semester|Bar Council of India|
1350|U-0779|B.Arch.||undergraduate|semester|Council of Architecture|
1351|U-0779|B.B.A. (Honours)||undergraduate|semester|AICTE|
1352|U-0779|B.B.A. LL.B.||integrated|semester|Bar Council of India|
1353|U-0779|B.C.A.||undergraduate|semester|AICTE|
1354|U-0779|B.Com.||undergraduate|semester||
1355|U-0779|B.Com. LL.B.||integrated|semester|Bar Council of India|
1356|U-0779|B.Des.||undergraduate|semester||
1357|U-0779|B.Des.|Communication Design|undergraduate|semester||
1358|U-0779|B.Des.|Interior Design|undergraduate|semester||
1359|U-0779|B.Ed.||undergraduate|semester|National Council for Teacher Education|
1360|U-0779|B.F.A.||undergraduate|semester||
1361|U-0779|B.F.Tech.||undergraduate|semester||
1362|U-0779|B.H.M. (Hotel Management)||undergraduate|semester||
1363|U-0779|B.J.M.C.||undergraduate|semester||
1364|U-0779|B.Pharm.||undergraduate|semester|Pharmacy Council of India|
1365|U-0779|B.Sc.||undergraduate|semester||
1366|U-0779|B.Sc.|Area Studies|undergraduate|semester||
1367|U-0779|B.Sc.|Economic Science|undergraduate|semester||
1368|U-0779|B.Stat.||undergraduate|semester||
1369|U-0779|B.T.T.M.||undergraduate|semester||
1370|U-0779|B.Tech|Artificial Intelligence|undergraduate|semester|AICTE|
1371|U-0779|B.Tech|Civil Engineering|undergraduate|semester|AICTE|
1372|U-0779|B.Tech|Computer Engineering|undergraduate|semester|AICTE|
1373|U-0779|B.Tech|Electronics and Communication Engineering|undergraduate|semester|AICTE|
1374|U-0779|B.Tech|Mechanical Engineering|undergraduate|semester|AICTE|
1375|U-0779|Integrated M.C.A.||integrated|semester|AICTE|
1376|U-0779|LL.B.||undergraduate|semester|Bar Council of India|
1377|U-0779|LL.M.||postgraduate|semester|Bar Council of India|
1378|U-0779|M.A.||postgraduate|semester||
1379|U-0779|M.A.|Geography|postgraduate|semester||
1380|U-0779|M.A.|Journalism and Mass Communication|postgraduate|semester||
1381|U-0779|M.A.|Political Science|postgraduate|semester||
1382|U-0779|M.A.|Psychology|postgraduate|semester||
1383|U-0779|M.B.A.|Human Resource Management|postgraduate|semester|AICTE|
1384|U-0779|M.B.A.|Logistics and Supply Chain Management|postgraduate|semester|AICTE|
1385|U-0779|M.C.A.||postgraduate|semester|AICTE|
1386|U-0779|M.Com.||postgraduate|semester||
1387|U-0779|M.F.A.||postgraduate|semester||
1388|U-0779|M.J.M.C.||postgraduate|semester||
1389|U-0779|M.Sc.|Biosciences and Bioinformatics|postgraduate|semester||
1390|U-0779|M.Sc.|Chemistry|postgraduate|semester||
1391|U-0779|M.Sc.|Economic Science|postgraduate|semester||
1392|U-0779|M.Sc.|Mathematics|postgraduate|semester||
1393|U-0779|M.Sc.|Physics|postgraduate|semester||
1394|U-0779|M.Stat.||postgraduate|semester||
1395|U-0779|M.T.T.M.||postgraduate|semester||
1396|U-0787|B.A.||undergraduate|semester||
1397|U-0787|B.A.|Bengali|undergraduate|semester||
1398|U-0787|B.A. (Honours)|Bengali|undergraduate|semester||
1399|U-0787|B.A. (Honours)|Economics|undergraduate|semester||
1400|U-0787|B.A. (Honours)|Education|undergraduate|semester||
1401|U-0787|B.A. (Honours)|English|undergraduate|semester||
1402|U-0787|B.A. (Honours)|Geography|undergraduate|semester||
1403|U-0787|B.A. (Honours)|History|undergraduate|semester||
1404|U-0787|B.A. (Honours)|Philosophy|undergraduate|semester||
1405|U-0787|B.A. (Honours)|Political Science|undergraduate|semester||
1406|U-0787|B.A. (Honours)|Sanskrit|undergraduate|semester||
1407|U-0787|B.A. (Honours)|Sociology|undergraduate|semester||
1408|U-0787|B.A. LL.B.||integrated|semester|Bar Council of India|
1409|U-0787|B.A. LL.B. (Honours)||integrated|semester|Bar Council of India|
1410|U-0787|B.Com.||undergraduate|semester||
1411|U-0787|B.Com. (Honours)||undergraduate|semester||
1412|U-0787|B.Lib.I.Sc.||undergraduate|semester||
1413|U-0787|B.P.E.||undergraduate|semester||
1414|U-0787|B.P.Ed.||undergraduate|semester|National Council for Teacher Education|
1415|U-0787|B.Sc.||undergraduate|semester||
1416|U-0787|B.Sc. (Honours)|Botany|undergraduate|semester||
1417|U-0787|B.Sc. (Honours)|Chemistry|undergraduate|semester||
1418|U-0787|B.Sc. (Honours)|Life Science|undergraduate|semester||
1419|U-0787|B.Sc. (Honours)|Mathematics|undergraduate|semester||
1420|U-0787|B.Sc. (Honours)|Physics|undergraduate|semester||
1421|U-0787|B.Sc. (Honours)|Zoology|undergraduate|semester||
1422|U-0787|LL.B.||undergraduate|semester|Bar Council of India|
1423|U-0787|LL.M.||postgraduate|semester|Bar Council of India|
1424|U-0787|M.A.|Bengali|postgraduate|semester||
1425|U-0787|M.A.|Economics|postgraduate|semester||
1426|U-0787|M.A.|Education|postgraduate|semester||
1427|U-0787|M.A.|English|postgraduate|semester||
1428|U-0787|M.A.|Hindi|postgraduate|semester||
1429|U-0787|M.A.|History|postgraduate|semester||
1430|U-0787|M.A.|Philosophy|postgraduate|semester||
1431|U-0787|M.A.|Political Science|postgraduate|semester||
1432|U-0787|M.A.|Sanskrit|postgraduate|semester||
1433|U-0787|M.Com.||postgraduate|semester||
1434|U-0787|M.Lib.I.Sc.||postgraduate|semester||
1435|U-0787|M.Sc.|Botany|postgraduate|semester||
1436|U-0787|M.Sc.|Chemistry|postgraduate|semester||
1437|U-0787|M.Sc.|Mathematics|postgraduate|semester||
1438|U-0787|M.Sc.|Physics|postgraduate|semester||
1439|U-0787|M.Sc.|Zoology|postgraduate|semester||
1440|U-0796|B.Tech|Computer Engineering|undergraduate|semester|AICTE|
1441|U-0796|B.Tech|Electronics and Communication Engineering|undergraduate|semester|AICTE|
1442|U-0796|M.Tech|Computer Engineering|postgraduate|semester|AICTE|Online.
1443|U-0823|B.B.A.||undergraduate|semester|AICTE|
1444|U-0823|B.C.A.||undergraduate|semester|AICTE|
1445|U-0823|B.H.M. (Hotel Management)||undergraduate|semester||
1446|U-0823|B.Tech|Computer Engineering|undergraduate|semester|AICTE|
1447|U-0823|B.Tech|Electrical and Electronics Engineering|undergraduate|semester|AICTE|
1448|U-0823|B.Tech|Electrical Engineering|undergraduate|semester|AICTE|
1449|U-0823|B.Tech|Electronics Engineering|undergraduate|semester|AICTE|
1450|U-0823|B.Tech|Information Technology|undergraduate|semester|AICTE|
1451|U-0823|B.Tech|Mechanical Engineering|undergraduate|semester|AICTE|
1452|U-0823|LL.B.||undergraduate|semester|Bar Council of India|
1453|U-0823|M.B.A.||postgraduate|semester|AICTE|
1454|U-0823|M.C.A.||postgraduate|semester|AICTE|
1455|U-0823|M.Tech|Computer Engineering|postgraduate|semester|AICTE|
1456|U-0823|M.Tech|Electronics Engineering|postgraduate|semester|AICTE|
1457|U-0846|B.A. (Honours)|English|undergraduate|semester||
1458|U-0846|B.B.A.||undergraduate|semester|AICTE|
1459|U-0846|B.B.A. (Honours)||undergraduate|semester|AICTE|
1460|U-0846|B.C.A.||undergraduate|semester|AICTE|
1461|U-0846|B.C.A. (Honours)||undergraduate|semester|AICTE|
1462|U-0846|B.Com.||undergraduate|semester||
1463|U-0846|B.H.A. (Hospital Administration)||undergraduate|semester||
1464|U-0846|B.J.M.C.||undergraduate|semester||
1465|U-0846|B.L.||undergraduate|semester|Bar Council of India|
1466|U-0846|B.M.L.T.||undergraduate|semester||
1467|U-0846|B.Optom.||undergraduate|semester||
1468|U-0846|B.P.T.||undergraduate|semester||
1469|U-0846|B.Pharm.||undergraduate|semester|Pharmacy Council of India|
1470|U-0846|B.Sc.|Computer Science|undergraduate|semester||
1471|U-0846|B.Sc.|Information Technology|undergraduate|semester||
1472|U-0846|B.Sc.|Medical Science|undergraduate|semester||
1473|U-0846|B.Sc.|Multi Media|undergraduate|semester||
1474|U-0846|B.Sc.|Operation Theatre Technology|undergraduate|semester||
1475|U-0846|B.Sc. (Honours)|Biotechnology|undergraduate|semester||
1476|U-0846|B.Sc. (Honours)|Psychology|undergraduate|semester||
1477|U-0846|B.Sc. (Honours) Agriculture||undergraduate|semester||
1478|U-0846|B.Sc. (Physician Assistant or Emergency and Trauma Care)||undergraduate|semester||
1479|U-0846|B.Sc. Nursing||undergraduate|semester|Indian Nursing Council|
1480|U-0846|B.Tech|Civil Engineering|undergraduate|semester|AICTE|
1481|U-0846|B.Tech|Computer Engineering|undergraduate|semester|AICTE|
1482|U-0846|B.Tech|Electrical Engineering|undergraduate|semester|AICTE|
1483|U-0846|B.Tech|Electronics Engineering|undergraduate|semester|AICTE|
1484|U-0846|B.Tech|Mechanical Engineering|undergraduate|semester|AICTE|
1485|U-0846|LL.B.||undergraduate|semester|Bar Council of India|
1486|U-0846|LL.M.||postgraduate|semester|Bar Council of India|
1487|U-0846|M.A.|English|postgraduate|semester||
1488|U-0846|M.B.A.||postgraduate|semester|AICTE|
1489|U-0846|M.C.A.||postgraduate|semester|AICTE|
1490|U-0846|M.Com.||postgraduate|semester||
1491|U-0846|M.H.A.||postgraduate|semester||
1492|U-0846|M.J.M.C.||postgraduate|semester||
1493|U-0846|M.Optom.||postgraduate|semester||
1494|U-0846|M.Pharm.||postgraduate|semester|Pharmacy Council of India|
1495|U-0846|M.Sc.|Biotechnology|postgraduate|semester||
1496|U-0846|M.Sc.|Computer Science|postgraduate|semester||
1497|U-0846|M.Sc.|Mathematics|postgraduate|semester||
1498|U-0846|M.Sc.|Medical Laboratory Technology|postgraduate|semester||
1499|U-0846|M.Sc.|Microbiology|postgraduate|semester||
1500|U-0846|M.Sc.|Multi Media|postgraduate|semester||
1501|U-0846|M.Tech|Computer Engineering|postgraduate|semester|AICTE|
1502|U-0846|M.Tech|Electronics Engineering|postgraduate|semester|AICTE|
1503|U-0857|B.A.||undergraduate|semester||
1504|U-0857|B.A. (Honours)|Bengali|undergraduate|semester||
1505|U-0857|B.A. (Honours)|Education|undergraduate|semester||
1506|U-0857|B.A. (Honours)|English|undergraduate|semester||
1507|U-0857|B.A. (Honours)|History|undergraduate|semester||
1508|U-0857|B.A. (Honours)|Political Science|undergraduate|semester||
1509|U-0857|B.A. (Honours)|Sociology|undergraduate|semester||
1510|U-0857|B.A. LL.B.||integrated|semester|Bar Council of India|
1511|U-0857|B.B.A.||undergraduate|semester|AICTE|
1512|U-0857|B.B.A. LL.B.||integrated|semester|Bar Council of India|
1513|U-0857|B.C.A.||undergraduate|semester|AICTE|
1514|U-0857|B.Com. (Honours)||undergraduate|semester||
1515|U-0857|B.Ed.||undergraduate|semester|National Council for Teacher Education|
1516|U-0857|B.Optom.||undergraduate|semester||
1517|U-0857|B.Pharm.||undergraduate|semester|Pharmacy Council of India|
1518|U-0857|B.Sc.||undergraduate|semester||
1519|U-0857|B.Sc.|Agriculture|undergraduate|semester||
1520|U-0857|B.Sc.|Food Technology|undergraduate|semester||
1521|U-0857|B.Sc.|Medical Laboratory Technology|undergraduate|semester||
1522|U-0857|B.Sc. (Honours)|Biochemistry|undergraduate|semester||
1523|U-0857|B.Sc. (Honours)|Chemistry|undergraduate|semester||
1524|U-0857|B.Sc. (Honours)|Environmental Science|undergraduate|semester||
1525|U-0857|B.Sc. (Honours)|Geography|undergraduate|semester||
1526|U-0857|B.Sc. (Honours)|Mathematics|undergraduate|semester||
1527|U-0857|B.Sc. (Honours)|Microbiology|undergraduate|semester||
1528|U-0857|B.Sc. (Honours)|Physics|undergraduate|semester||
1529|U-0857|B.Sc. (Honours)|Psychology|undergraduate|semester||
1530|U-0857|B.Sc. LL.B.||integrated|semester|Bar Council of India|
1531|U-0857|B.Tech|Civil Engineering|undergraduate|semester|AICTE|
1532|U-0857|B.Tech|Computer Engineering|undergraduate|semester|AICTE|
1533|U-0857|B.Tech|Electrical Engineering|undergraduate|semester|AICTE|
1534|U-0857|B.Tech|Electronics Engineering|undergraduate|semester|AICTE|
1535|U-0857|B.Tech|Mechanical Engineering|undergraduate|semester|AICTE|
1536|U-0857|LL.M.||postgraduate|semester|Bar Council of India|
1537|U-0857|M.A.|Bengali|postgraduate|semester||
1538|U-0857|M.A.|Education|postgraduate|semester||
1539|U-0857|M.A.|English|postgraduate|semester||
1540|U-0857|M.A.|History|postgraduate|semester||
1541|U-0857|M.A.|Journalism and Mass Communication|postgraduate|semester||
1542|U-0857|M.A.|Political Science|postgraduate|semester||
1543|U-0857|M.A.|Psychology|postgraduate|semester||
1544|U-0857|M.A.|Sociology|postgraduate|semester||
1545|U-0857|M.B.A.||postgraduate|semester|AICTE|
1546|U-0857|M.C.A.||postgraduate|semester|AICTE|
1547|U-0857|M.Com.||postgraduate|semester||
1548|U-0857|M.Pharm.||postgraduate|semester|Pharmacy Council of India|
1549|U-0857|M.Sc.|Biochemistry|postgraduate|semester||
1550|U-0857|M.Sc.|Biotechnology|postgraduate|semester||
1551|U-0857|M.Sc.|Chemistry|postgraduate|semester||
1552|U-0857|M.Sc.|Environmental Science|postgraduate|semester||
1553|U-0857|M.Sc.|Mathematics|postgraduate|semester||
1554|U-0857|M.Sc.|Microbiology|postgraduate|semester||
1555|U-0857|M.Sc.|Physics|postgraduate|semester||
1556|U-0857|M.Tech|Civil Engineering|postgraduate|semester|AICTE|
1557|U-0857|M.Tech|Computer Engineering|postgraduate|semester|AICTE|
1558|U-0859|Acharya||postgraduate|semester||
1559|U-0859|B.A. (Honours)|Bengali|undergraduate|semester||
1560|U-0859|B.A. (Honours)|Cultural Studies|undergraduate|semester||
1561|U-0859|B.A. (Honours)|English|undergraduate|semester||
1562|U-0859|B.A. (Honours)|History|undergraduate|semester||
1563|U-0859|B.A. (Honours)|Sanskrit|undergraduate|semester||
1564|U-0859|M.A.|Bengali|postgraduate|semester||
1565|U-0859|M.A.|Cultural Studies|postgraduate|semester||
1566|U-0859|M.A.|English|postgraduate|semester||
1567|U-0859|M.A.|History|postgraduate|semester||
1568|U-0859|M.A.|Philosophy|postgraduate|semester||
1569|U-0859|M.A.|Sanskrit|postgraduate|semester||
1570|U-0859|Shastri||undergraduate|semester||
1571|U-0861|B.A. (Honours)|Home Science|undergraduate|semester||
1572|U-0861|B.B.A.||undergraduate|semester|AICTE|
1573|U-0861|B.B.A. (Honours)||undergraduate|semester|AICTE|
1574|U-0861|B.B.A. LL.B.||integrated|semester|Bar Council of India|
1575|U-0861|B.C.A.||undergraduate|semester|AICTE|
1576|U-0861|B.Ed.||undergraduate|semester|National Council for Teacher Education|
1577|U-0861|B.H.M. (Hospital Management)|Medical Science|undergraduate|semester||
1578|U-0861|B.H.T.M.||undergraduate|semester||
1579|U-0861|B.M.L.T.||undergraduate|semester||
1580|U-0861|B.Pharm.||undergraduate|semester|Pharmacy Council of India|
1581|U-0861|B.Sc.||undergraduate|semester||
1582|U-0861|B.Sc.|Home Science|undergraduate|semester||
1583|U-0861|B.Sc. (Honours)|Bioscience|undergraduate|semester||
1584|U-0861|B.Sc. (Honours) Agriculture||undergraduate|semester||
1585|U-0861|B.Tech|Artificial Intelligence and Machine Learning|undergraduate|semester|AICTE|
1586|U-0861|B.Tech|Computer Engineering|undergraduate|semester|AICTE|
1587|U-0861|B.Tech|Data Science|undergraduate|semester|AICTE|
1588|U-0861|LL.B.||undergraduate|semester|Bar Council of India|
1589|U-0861|LL.M.||postgraduate|semester|Bar Council of India|
1590|U-0861|M.B.A.||postgraduate|semester|AICTE|
1591|U-0861|M.B.B.S.||undergraduate|year|National Medical Commission|
1592|U-0861|M.Pharm.||postgraduate|semester|Pharmacy Council of India|
1593|U-0861|M.Sc.|Bioscience|postgraduate|semester||
1594|U-0861|M.Sc.|Chemistry|postgraduate|semester||
1595|U-0861|M.Sc.|Physics|postgraduate|semester||
1596|U-0861|M.Tech|Computer Engineering|postgraduate|semester|AICTE|
1597|U-0865|B.A.||undergraduate|semester||
1598|U-0865|B.A. (Honours)|English|undergraduate|semester||
1599|U-0865|B.Arch.||undergraduate|semester|Council of Architecture|
1600|U-0865|B.B.A.||undergraduate|semester|AICTE|
1601|U-0865|B.C.A.||undergraduate|semester|AICTE|
1602|U-0865|B.Com.||undergraduate|semester||
1603|U-0865|B.L.||undergraduate|semester|Bar Council of India|
1604|U-0865|B.Pharm.||undergraduate|semester|Pharmacy Council of India|
1605|U-0865|B.Sc.||undergraduate|semester||
1606|U-0865|B.Sc.|Information Technology|undergraduate|semester||
1607|U-0865|B.Sc. (Honours)|Bioscience|undergraduate|semester||
1608|U-0865|B.Sc. (Honours)|Biotechnology|undergraduate|semester||
1609|U-0865|B.Sc. Nursing||undergraduate|semester|Indian Nursing Council|
1610|U-0865|B.Tech|Civil Engineering|undergraduate|semester|AICTE|
1611|U-0865|B.Tech|Computer Engineering|undergraduate|semester|AICTE|
1612|U-0865|B.Tech|Electrical Engineering|undergraduate|semester|AICTE|
1613|U-0865|B.Tech|Electronics Engineering|undergraduate|semester|AICTE|
1614|U-0865|B.Tech|Mechanical Engineering|undergraduate|semester|AICTE|
1615|U-0865|LL.B.||undergraduate|semester|Bar Council of India|
1616|U-0865|LL.M.||postgraduate|semester|Bar Council of India|
1617|U-0865|M.A.||postgraduate|semester||
1618|U-0865|M.Arch.||postgraduate|semester|Council of Architecture|
1619|U-0865|M.B.A.||postgraduate|semester|AICTE|
1620|U-0865|M.C.A.||postgraduate|semester|AICTE|
1621|U-0865|M.Sc.|Bioscience|postgraduate|semester||
1622|U-0865|M.Sc.|Biotechnology|postgraduate|semester||
1623|U-0865|M.Sc.|Chemistry|postgraduate|semester||
1624|U-0865|M.Sc.|Geology|postgraduate|semester||
1625|U-0865|M.Sc.|Mathematics|postgraduate|semester||
1626|U-0865|M.Sc.|Physics|postgraduate|semester||
1627|U-0865|M.Tech|Civil Engineering|postgraduate|semester|AICTE|
1628|U-0865|M.Tech|Computer Engineering|postgraduate|semester|AICTE|
1629|U-0865|M.Tech|Electrical Engineering|postgraduate|semester|AICTE|
1630|U-0865|M.Tech|Electronics Engineering|postgraduate|semester|AICTE|
1631|U-0865|M.Tech|Mechanical Engineering|postgraduate|semester|AICTE|
1632|U-0866|B.B.A.||undergraduate|semester|AICTE|
1633|U-0866|B.C.A.||undergraduate|semester|AICTE|
1634|U-0866|B.Com.||undergraduate|semester||
1635|U-0866|B.F.Sc.||undergraduate|semester||
1636|U-0866|B.H.M. (Hospital Management)|Medical Science|undergraduate|semester||
1637|U-0866|B.M.L.T.||undergraduate|semester||
1638|U-0866|B.Optom.||undergraduate|semester||
1639|U-0866|B.P.T.||undergraduate|semester||
1640|U-0866|B.Pharm.||undergraduate|semester|Pharmacy Council of India|
1641|U-0866|B.Sc.|Agriculture|undergraduate|semester||
1642|U-0866|B.Sc.|Hospitality and Hotel Administration|undergraduate|semester||
1643|U-0866|B.Sc.|Marine Science or Oceanography|undergraduate|semester||
1644|U-0866|B.Sc.|Medical Science|undergraduate|semester||
1645|U-0866|B.Sc.|Operation Theatre Technology|undergraduate|semester||
1646|U-0866|B.Sc.|Physician Assistance|undergraduate|semester||
1647|U-0866|B.Sc. (Honours)|Bioscience|undergraduate|semester||
1648|U-0866|B.Sc. (Honours)|Psychology|undergraduate|semester||
1649|U-0866|B.Sc. Nursing||undergraduate|semester|Indian Nursing Council|
1650|U-0866|B.Tech|Computer Engineering|undergraduate|semester|AICTE|
1651|U-0866|B.Tech|Marine Engineering|undergraduate|semester|AICTE|
1652|U-0866|B.Voc.||undergraduate|semester||
1653|U-0866|B.Voc.|Hotel Management|undergraduate|semester||
1654|U-0866|B.Voc.|Logistics Management|undergraduate|semester||
1655|U-0866|LL.B.||undergraduate|semester|Bar Council of India|
1656|U-0866|M.B.A.||postgraduate|semester|AICTE|
1657|U-0866|M.H.A.||postgraduate|semester||
1658|U-0866|M.P.T.||postgraduate|semester||
1659|U-0866|M.Pharm.||postgraduate|semester|Pharmacy Council of India|
1660|U-0866|M.Sc.|Agriculture|postgraduate|semester||
1661|U-0866|M.Sc.|Bioscience|postgraduate|semester||
1662|U-0866|M.Sc.|Horticulture|postgraduate|semester||
1663|U-0901|B.A.||undergraduate|semester||
1664|U-0901|B.A. (Honours)|Bengali|undergraduate|semester||
1665|U-0901|B.A. (Honours)|Economics|undergraduate|semester||
1666|U-0901|B.A. (Honours)|Education|undergraduate|semester||
1667|U-0901|B.A. (Honours)|English|undergraduate|semester||
1668|U-0901|B.A. (Honours)|Geography|undergraduate|semester||
1669|U-0901|B.A. (Honours)|History|undergraduate|semester||
1670|U-0901|B.A. (Honours)|Philosophy|undergraduate|semester||
1671|U-0901|B.A. (Honours)|Political Science|undergraduate|semester||
1672|U-0901|B.A. (Honours)|Sanskrit|undergraduate|semester||
1673|U-0901|B.A. (Honours)|Sociology|undergraduate|semester||
1674|U-0901|B.B.A.||undergraduate|semester|AICTE|
1675|U-0901|B.B.A. (Honours)||undergraduate|semester|AICTE|
1676|U-0901|B.C.A.||undergraduate|semester|AICTE|
1677|U-0901|B.C.A. (Honours)||undergraduate|semester|AICTE|
1678|U-0901|B.Com.||undergraduate|semester||
1679|U-0901|B.Sc.||undergraduate|semester||
1680|U-0901|B.Sc.|Earth and Environmental Science|undergraduate|semester||
1681|U-0901|B.Sc. (Honours)|Bioscience|undergraduate|semester||
1682|U-0901|B.Sc. (Honours)|Botany|undergraduate|semester||
1683|U-0901|B.Sc. (Honours)|Chemistry|undergraduate|semester||
1684|U-0901|B.Sc. (Honours)|Computer Science|undergraduate|semester||
1685|U-0901|B.Sc. (Honours)|Life Science|undergraduate|semester||
1686|U-0901|B.Sc. (Honours)|Mathematics|undergraduate|semester||
1687|U-0901|B.Sc. (Honours)|Physics|undergraduate|semester||
1688|U-0901|B.Sc. (Honours)|Statistics|undergraduate|semester||
1689|U-0901|B.Sc. (Honours)|Zoology|undergraduate|semester||
1690|U-0901|LL.M.||postgraduate|semester|Bar Council of India|
1691|U-0901|M.A.|Bengali|postgraduate|semester||
1692|U-0901|M.A.|Economics|postgraduate|semester||
1693|U-0901|M.A.|Education|postgraduate|semester||
1694|U-0901|M.A.|English|postgraduate|semester||
1695|U-0901|M.A.|Geography|postgraduate|semester||
1696|U-0901|M.A.|History|postgraduate|semester||
1697|U-0901|M.A.|Philosophy|postgraduate|semester||
1698|U-0901|M.A.|Political Science|postgraduate|semester||
1699|U-0901|M.A.|Sanskrit|postgraduate|semester||
1700|U-0901|M.A.|Sociology|postgraduate|semester||
1701|U-0901|M.B.A.||postgraduate|semester|AICTE|
1702|U-0901|M.Com.||postgraduate|semester||
1703|U-0901|M.Sc.|Bioscience|postgraduate|semester||
1704|U-0901|M.Sc.|Botany|postgraduate|semester||
1705|U-0901|M.Sc.|Chemistry|postgraduate|semester||
1706|U-0901|M.Sc.|Computer Science|postgraduate|semester||
1707|U-0901|M.Sc.|Information Technology|postgraduate|semester||
1708|U-0901|M.Sc.|Mathematics|postgraduate|semester||
1709|U-0901|M.Sc.|Physics|postgraduate|semester||
1710|U-0901|M.Sc.|Sericulture|postgraduate|semester||
1711|U-0901|M.Sc.|Statistics|postgraduate|semester||
1712|U-0901|M.Sc.|Zoology|postgraduate|semester||
1713|U-0911|B.A.|Psychology|undergraduate|semester||
1714|U-0911|B.A. (Honours)|Economics|undergraduate|semester||
1715|U-0911|B.A. (Honours)|English|undergraduate|semester||
1716|U-0911|B.A. (Honours)|Journalism and Mass Communication|undergraduate|semester||
1717|U-0911|B.Com.||undergraduate|semester||
1718|U-0911|B.M.S.||undergraduate|semester|AICTE|
1719|U-0911|Executive M.B.A.||postgraduate|semester|AICTE|
1720|U-0911|LL.B.||undergraduate|semester|Bar Council of India|
1721|U-0911|M.A.|Economics|postgraduate|semester||
1722|U-0911|M.A.|English|postgraduate|semester||
1723|U-0911|M.A.|Journalism and Mass Communication|postgraduate|semester||
1724|U-0911|M.A.|Psychology|postgraduate|semester||
1725|U-0911|M.B.A.||postgraduate|semester|AICTE|
1726|U-0911|M.Com.||postgraduate|semester||
1727|U-0911|M.S.W.||postgraduate|semester||
1728|U-0911|M.Sc.|Statistics|postgraduate|semester||
1729|U-0939|B.A.||undergraduate|semester||
1730|U-0939|B.A. (Honours)|English|undergraduate|semester||
1731|U-0939|B.A. (Honours)|Journalism and Mass Communication|undergraduate|semester||
1732|U-0939|B.A. (Honours)|Oriental Learning|undergraduate|semester||
1733|U-0939|B.A. (Honours)|Political Science|undergraduate|semester||
1734|U-0939|B.A. (Honours)|Sociology|undergraduate|semester||
1735|U-0939|B.Arch.||undergraduate|semester|Council of Architecture|
1736|U-0939|B.B.A.||undergraduate|semester|AICTE|
1737|U-0939|B.C.A.||undergraduate|semester|AICTE|
1738|U-0939|B.Com.||undergraduate|semester||
1739|U-0939|B.Des.||undergraduate|semester||
1740|U-0939|B.F.A.||undergraduate|semester||
1741|U-0939|B.L.||undergraduate|semester|Bar Council of India|
1742|U-0939|B.Pharm.||undergraduate|semester|Pharmacy Council of India|
1743|U-0939|B.Sc.||undergraduate|semester||
1744|U-0939|B.Sc.|Medical Laboratory Technology|undergraduate|semester||
1745|U-0939|B.Sc.|Medical Science|undergraduate|semester||
1746|U-0939|B.Sc.|Operation Theatre Technology|undergraduate|semester||
1747|U-0939|B.Sc. (Honours)|Bioscience|undergraduate|semester||
1748|U-0939|B.Sc. (Honours)|Chemistry|undergraduate|semester||
1749|U-0939|B.Sc. (Honours)|Mathematics|undergraduate|semester||
1750|U-0939|B.Sc. (Honours)|Physics|undergraduate|semester||
1751|U-0939|B.Sc. (Honours)|Statistics|undergraduate|semester||
1752|U-0939|B.Tech|Computer Engineering|undergraduate|semester|AICTE|
1753|U-0939|B.Tech|Electronics Engineering|undergraduate|semester|AICTE|
1754|U-0939|LL.B.||undergraduate|semester|Bar Council of India|
1755|U-0939|LL.M.||postgraduate|semester|Bar Council of India|
1756|U-0939|M.A.|English|postgraduate|semester||
1757|U-0939|M.A.|Journalism and Mass Communication|postgraduate|semester||
1758|U-0939|M.A.|Sociology|postgraduate|semester||
1759|U-0939|M.B.A.||postgraduate|semester|AICTE|
1760|U-0939|M.C.A.||postgraduate|semester|AICTE|
1761|U-0939|M.Com.||postgraduate|semester||
1762|U-0939|M.F.A.||postgraduate|semester||
1763|U-0939|M.Sc.|Agriculture|postgraduate|semester||
1764|U-0939|M.Sc.|Biotechnology|postgraduate|semester||
1765|U-0939|M.Sc.|Chemistry|postgraduate|semester||
1766|U-0939|M.Sc.|Mathematics|postgraduate|semester||
1767|U-0939|M.Sc.|Microbiology|postgraduate|semester||
1768|U-0939|M.Sc.|Nutrition|postgraduate|semester||
1769|U-0939|M.Sc.|Physics|postgraduate|semester||
1770|U-0939|M.Sc.|Statistics|postgraduate|semester||
1771|U-0939|M.Sc. Nursing||postgraduate|semester|Indian Nursing Council|
1772|U-0939|M.Tech|Computer Engineering|postgraduate|semester|AICTE|
1773|U-0939|M.Tech|Electronics Engineering|postgraduate|semester|AICTE|
1774|U-0939|Post Basic B.Sc. Nursing||undergraduate|semester|Indian Nursing Council|
1775|U-1049|B.Sc.||undergraduate|semester||
1776|U-1049|Integrated Ph.D.|Bioscience|integrated|semester||
1777|U-1049|Integrated Ph.D.|Chemistry|integrated|semester||
1778|U-1049|Integrated Ph.D.|Physics|integrated|semester||
1779|U-1049|M.S.|Chemistry|postgraduate|semester||
1780|U-1049|M.S.|Mathematics|postgraduate|semester||
1781|U-1049|M.S.|Physics|postgraduate|semester||
1782|U-1049|M.Sc.|Chemistry|postgraduate|semester||
1783|U-1049|M.Sc.|Physics|postgraduate|semester||
1784|U-1052|B.Sc. Nursing||undergraduate|semester|Indian Nursing Council|
1785|U-1052|M.B.B.S.||undergraduate|year|National Medical Commission|
1786|U-1086|B.A.||undergraduate|semester||
1787|U-1086|B.B.A.||undergraduate|semester|AICTE|
1788|U-1086|B.C.A.||undergraduate|semester|AICTE|
1789|U-1086|B.P.T.||undergraduate|semester||
1790|U-1086|B.Sc.||undergraduate|semester||
1791|U-1086|B.Sc.|Agriculture|undergraduate|semester||
1792|U-1086|B.Sc.|Information Technology|undergraduate|semester||
1793|U-1086|B.Sc.|Medical Laboratory Technology|undergraduate|semester||
1794|U-1086|B.Sc.|Nutrition|undergraduate|semester||
1795|U-1086|B.Sc.|Ophthalmic Technology and Optometry|undergraduate|semester||
1796|U-1086|B.Sc.|Radiology and Imaging Techniques|undergraduate|semester||
1797|U-1086|B.Sc. (Honours)|Computer Science and Game Development|undergraduate|semester||
1798|U-1086|B.Tech|Civil Engineering|undergraduate|semester|AICTE|
1799|U-1086|B.Tech|Computer Engineering|undergraduate|semester|AICTE|
1800|U-1086|B.Tech|Electrical Engineering|undergraduate|semester|AICTE|
1801|U-1086|B.Tech|Electronics Engineering|undergraduate|semester|AICTE|
1802|U-1086|B.Tech|Mechanical Engineering|undergraduate|semester|AICTE|
1803|U-1086|M.A.|Education|postgraduate|semester||
1804|U-1086|M.A.|English|postgraduate|semester||
1805|U-1086|M.A.|Journalism and Mass Communication|postgraduate|semester||
1806|U-1086|M.B.A.||postgraduate|semester|AICTE|
1807|U-1086|M.C.A.||postgraduate|semester|AICTE|
1808|U-1086|M.H.A.||postgraduate|semester||
1809|U-1086|M.Optom.||postgraduate|semester||
1810|U-1086|M.P.T.||postgraduate|semester||
1811|U-1086|M.Sc.|Agriculture|postgraduate|semester||
1812|U-1086|M.Sc.|Bioscience|postgraduate|semester||
1813|U-1086|M.Sc.|Computer Science|postgraduate|semester||
1814|U-1086|M.Sc.|Nutrition|postgraduate|semester||
1815|U-1086|M.Sc.|Psychiatry|postgraduate|semester||
1816|U-1086|M.Tech|Civil Engineering|postgraduate|semester|AICTE|
1817|U-1086|M.Tech|Computer Engineering|postgraduate|semester|AICTE|
1818|U-1086|M.Tech|Electrical Engineering|postgraduate|semester|AICTE|
1819|U-1086|M.Tech|Electronics Engineering|postgraduate|semester|AICTE|
1820|U-1086|M.Tech|Mechanical Engineering|postgraduate|semester|AICTE|
1821|U-1095|M.A.|Bengali|postgraduate|semester||
1822|U-1095|M.A.|English|postgraduate|semester||
1823|U-1095|M.Sc.|Chemistry|postgraduate|semester||
1824|U-1095|M.Sc.|Computer Science|postgraduate|semester||
1825|U-1095|M.Sc.|Environmental Science|postgraduate|semester||
1826|U-1095|M.Sc.|Nutrition|postgraduate|semester||
1827|U-1144|M.A.||postgraduate|semester||
1828|U-1144|M.A.|Bengali|postgraduate|semester||
1829|U-1144|M.A.|Cultural Studies|postgraduate|semester||
1830|U-1144|M.A.|English|postgraduate|semester||
1831|U-1144|M.A.|History|postgraduate|semester||
1832|U-1144|M.A.|Journalism and Mass Communication|postgraduate|semester||
1833|U-1144|M.Lib.I.Sc.||postgraduate|semester||
1834|U-1144|M.Sc.|Geology|postgraduate|semester||
1835|U-1144|M.Sc.|Mathematics|postgraduate|semester||
1836|U-1144|M.Sc.|Nutrition|postgraduate|semester||
1837|U-1150|M.A.|Bengali|postgraduate|semester||
1838|U-1150|M.A.|English|postgraduate|semester||
1839|U-1150|M.A.|History|postgraduate|semester||
1840|U-1150|M.Sc.|Mathematics|postgraduate|semester||
1841|U-1165|B.A.||undergraduate|semester||
1842|U-1165|LL.M.||postgraduate|semester|Bar Council of India|
1843|U-1165|M.A.||postgraduate|semester||
1844|U-1165|M.A.|Bengali|postgraduate|semester||
1845|U-1165|M.A.|Economics|postgraduate|semester||
1846|U-1165|M.A.|Education|postgraduate|semester||
1847|U-1165|M.A.|English|postgraduate|semester||
1848|U-1165|M.A.|Geography|postgraduate|semester||
1849|U-1165|M.A.|History|postgraduate|semester||
1850|U-1165|M.A.|Philosophy|postgraduate|semester||
1851|U-1165|M.A.|Political Science|postgraduate|semester||
1852|U-1165|M.A.|Sanskrit|postgraduate|semester||
1853|U-1165|M.Sc.|Botany|postgraduate|semester||
1854|U-1165|M.Sc.|Chemistry|postgraduate|semester||
1855|U-1165|M.Sc.|Mathematics|postgraduate|semester||
1856|U-1165|M.Sc.|Physics|postgraduate|semester||
1857|U-1165|M.Sc.|Physiology|postgraduate|semester||
1858|U-1165|M.Sc.|Sericulture|postgraduate|semester||
1859|U-1165|M.Sc.|Zoology|postgraduate|semester||
1860|U-1166|LL.M.||postgraduate|semester|Bar Council of India|
1861|U-1166|M.A.|Education|postgraduate|semester||
1862|U-1166|M.A.|Journalism and Mass Communication|postgraduate|semester||
1863|U-1166|M.A.|Sanskrit|postgraduate|semester||
1864|U-1166|M.S.W.||postgraduate|semester||
1865|U-1166|M.Sc.|Geography|postgraduate|semester||
1866|U-1166|M.Sc.|Mathematics|postgraduate|semester||
1867|U-1168|M.A.|Hindi|postgraduate|semester||
1868|U-1168|M.A.|History|postgraduate|semester||
1869|U-1168|M.A.|Political Science|postgraduate|semester||
1870|U-1171|M.A.||postgraduate|semester||
1871|U-1171|M.Sc.|Mathematics|postgraduate|semester||
1872|U-1172|M.A.||postgraduate|semester||
1873|U-1172|M.A.|Bengali|postgraduate|semester||
1874|U-1172|M.A.|Education|postgraduate|semester||
1875|U-1172|M.A.|Journalism and Mass Communication|postgraduate|semester||
1876|U-1221|M.A.|Bengali|postgraduate|semester||
1877|U-1221|M.A.|English|postgraduate|semester||
1878|U-1221|M.A.|History|postgraduate|semester||
1879|U-1221|M.A.|Political Science|postgraduate|semester||
1880|U-1221|M.A.|Psychology|postgraduate|semester||
1881|U-1221|M.A.|Sanskrit|postgraduate|semester||
1882|U-1221|M.Com.||postgraduate|semester||
1883|U-1221|M.Sc.|Botany|postgraduate|semester||
1884|U-1221|M.Sc.|Chemistry|postgraduate|semester||
1885|U-1221|M.Sc.|Mathematics|postgraduate|semester||
1886|U-1221|M.Sc.|Physics|postgraduate|semester||
1887|U-1221|M.Sc.|Zoology|postgraduate|semester||
1888|U-1227|M.A.|English|postgraduate|semester||
1889|U-1227|M.A.|History|postgraduate|semester||
1890|U-1227|M.A.|Journalism and Mass Communication|postgraduate|semester||
1891|U-1227|M.A.|Political Science|postgraduate|semester||
1892|U-1227|M.Sc.|Mathematics|postgraduate|semester||
1893|U-1250|M.A.||postgraduate|semester||
1894|U-1250|M.A.|History|postgraduate|semester||
1895|U-1250|M.A.|Political Science|postgraduate|semester||
1896|U-1250|M.B.A.||postgraduate|semester|AICTE|
1897|U-1250|M.Com.||postgraduate|semester||
1898|U-1250|M.Dance||postgraduate|semester||
1899|U-1250|M.Ed.||postgraduate|semester|National Council for Teacher Education|
1900|U-1250|M.F.A.|Visual Arts|postgraduate|semester||
1901|U-1250|M.Mus.||postgraduate|semester||
1902|U-1250|M.P.E.S.||postgraduate|semester||
1903|U-1250|M.S.|Chemistry|postgraduate|semester||
1904|U-1250|M.S.|Life Science|postgraduate|semester||
1905|U-1250|M.S.|Mathematics|postgraduate|semester||
1906|U-1250|M.S.|Physics|postgraduate|semester||
1907|U-1250|M.Sc.|Geography|postgraduate|semester||
1908|U-1330|M.Tech|Civil Engineering|postgraduate|semester|AICTE|
1909|U-1330|M.Tech|Computer Engineering|postgraduate|semester|AICTE|
1910|U-1330|M.Tech|Electrical Engineering|postgraduate|semester|AICTE|
1911|U-1330|M.Tech|Mechanical Engineering|postgraduate|semester|AICTE|$records$, E'\n') line
  join public.universities u on u.directory_code = split_part(line, '|', 2);
create temporary table listed_colleges as
  select split_part(line, '|', 1) as code, u.id as university_id, split_part(line, '|', 3) as name, split_part(line, '|', 4) as district,
    split_part(line, '|', 5) as kind, split_part(line, '|', 6) as management, split_part(line, '|', 7) as website,
    nullif(split_part(line, '|', 8), '')::int as founded, split_part(line, '|', 9) as notes, split_part(line, '|', 10) as courses
  from string_to_table($records$C-76316|U-0568|Ramakrishna Mission Vidyapith Agriculture College, Purulia|Purulia|affiliated|private|http://rkmvac.org|2025||
C-44693|U-0569|A M E X|Purba Bardhaman|affiliated|private|http://www.amexindia.in|2001||75,76,78
C-44682|U-0569|Abhedananda Mahavidyalaya|Birbhum|affiliated|local|http://www.abhedanandamahavidyalaya.ac.in|1965||52,60,61,63-66,70,71,73,79,80,86,93,96,104,106
C-49451|U-0569|Acharya Sukumar Sen Mahavidyalaya, Burdwan|Purba Bardhaman|affiliated|state|http://www.sukumarsencollege.ac.in|2013||52
C-44736|U-0569|Aghore Kamini Prakash Chandra Mahavidyalaya|Hooghly|affiliated|aided|http://akpcmahavidyalaya.org|1959||52,54-56,60,62-64,66,68-71,73,74,79,80,86,93,96,104,106,108
C-61543|U-0569|Amex Law College|Purba Bardhaman|affiliated|private|http://www.amexlaw.in|2018||110
C-44690|U-0569|Arambag Girls College|Hooghly|affiliated|aided|http://www.arambaghgirlscollege.ac.in|1995||52,53,83
C-44722|U-0569|Asleha Girls College|Birbhum|affiliated|aided|http://www.aslehagirlscollege.org|2009||52
C-44697|U-0569|Balagarh Bijoy Krishna Mahavidyalaya|Hooghly|affiliated|state|https://www.bbkm.ac.in/|1985||52,53,57,79,80,86
C-44658|U-0569|Bejoy Narayan Mahavidyalaya|Hooghly|affiliated|aided|https://www.bnmv.ac.in|1950||52,60,61,63,66,67,70,71,73,86,95,96,104,106,108
C-44766|U-0569|Birbhum Mahavidyalaya|Birbhum|affiliated|state|http://www.bmsiuri.org|1979||52,62
C-44635|U-0569|Bolpur College|Birbhum|affiliated|state|http://www.bolpurcollege.edu.in|1950||52,70,79,80,95,96,104,106,108
C-44700|U-0569|Burdwan Institute of Management & Computer Science|Purba Bardhaman|affiliated|private|http://www.bims.co.in|2000||76,77,92,94
C-44787|U-0569|Burdwan Raj College|Purba Bardhaman|constituent|state|http://www.burdwanrajcollege.ac.in|1881||52,60-66,69-71,73-75,77,79,80,86,88,89,91,95-97,99,104,108
C-44744|U-0569|Chandernagore College|Hooghly|constituent|state|http://www.chandernagorecollege.ac.in|1862||52,62-64,66,70,71,74,79,86,93,96,97,100,104,106,108
C-44636|U-0569|Chandernagore Institute of Management & Technology|Hooghly|affiliated|private|http://www.cimthooghly.in|2001||75,77
C-44788|U-0569|Chandidas Mahavidyalaya|Birbhum|affiliated|aided|http://www.chandidasmahavidyalaya.ac.in|1972||52,60,61,63,64,66,70,71,73,79,86,104
C-44634|U-0569|Chandrapur College|Purba Bardhaman|affiliated|aided|http://www.chandrapurcollege.ac.in|1985||52,59,60,62-64,66,68,70,71,73,79,80
C-44684|U-0569|College of Art & Design|Purba Bardhaman|affiliated|private|http://www.collegeofartanddesign.co.in|2004||
C-44771|U-0569|Cyber Research & Training Institute|Purba Bardhaman|affiliated|private|http://www.bcrti.co.in|2000||75,77,86
C-49352|U-0569|Dasharathi Hajra Memorial College, Burdwan|Purba Bardhaman|affiliated|university|http://www.bhatardhmc.in|2013||52,60,63,66,73
C-44784|U-0569|Dr. Bhupendra Nath Dutta Smriti Mahavidyalaya|Purba Bardhaman|affiliated|aided|http://www.dbndsm.edu.in|1996||52,60,63,64,66,68-71,73,79,83,86,95,96,104,108
C-44728|U-0569|Dr. Gourmohan Roy College|Purba Bardhaman|affiliated|state|http://www.monteswardrgmroycollege.com|1986||52
C-44650|U-0569|Galsi Mahavidyalaya|Purba Bardhaman|affiliated|university|http://www.galsimahavidyalaya.ac.in|2007||52
C-66151|U-0569|Gitanjali College of Physical Education|Birbhum|affiliated|private|https://www.gitanjaliped.org/|2017||85
C-66362|U-0569|Government Centre of Legal Education|Hooghly|affiliated|state|http://gcle.ac.in|2021||111
C-53565|U-0569|Government General Degree College, Kalna-I|Purba Bardhaman|affiliated|state|http://www.ggdck.ac.in|2015||52,53,86
C-52871|U-0569|Government General Degree College, Mangalkote|Purba Bardhaman|affiliated|state|https://mangalkotegovtcollege.org|2015||52
C-49358|U-0569|Government General Degree College, Singur|Hooghly|affiliated|state|http://singurgovtcollege.org|2013||60,63,66,71-74,104,107,108
C-44733|U-0569|Government Physical Education College for Women|Hooghly|affiliated|state|http://www.gpecwhooghly.org|1984||83
C-44767|U-0569|Gushkara Mahavidyalaya|Purba Bardhaman|affiliated|state|http://www.gushkaramahavidyalaya.ac.in|1965||52,60,63,64,66,70,71,73,79,86,93,95,96,106,108
C-44743|U-0569|Hiralal Bhakat College|Birbhum|affiliated|state|http://www.hbcnht.edu.in|1986||52,79,86
C-44699|U-0569|Hooghly Mohsin College|Hooghly|constituent|state|http://www.hooghlymohsincollege.ac.in|1836||60,63,65,66,70,71,73,86,95,96,98,102-104,106,108,109
C-44701|U-0569|Hooghly Womens College|Hooghly|affiliated|aided|http://hooghlywomenscollege.ac.in|1949||52,60,61,63,64,66,69-71,73,86,96,98,101,103,104,106,108
C-44763|U-0569|Jamalpur Mahavidyalaya|Purba Bardhaman|affiliated|aided|http://www.jamalpurmahavidyalaya.ac.in|2009||52,53,57,60,63,66,70,71,73
C-44687|U-0569|Kabi Joydeb Mahavidyalaya|Birbhum|affiliated|aided|http://www.kjmahavidyalaya.co.in|2007||52,60,62,63,66
C-44783|U-0569|Kabi Nazrul College|Birbhum|affiliated|state|http://www.kabinazrulcollege.ac.in|1985||52,79,86
C-44673|U-0569|Kabi Sukanta Mahavidyalaya|Hooghly|affiliated|state|http://www.ksmv.ac.in|1986||52,60,63,64,66,71,73,74,79
C-44751|U-0569|Kabikankan Mukundaram Mahavidyalaya|Hooghly|affiliated|aided|http://www.kabikankanmukundarammahavidyalaya.org|2007||52,60,63,66,71,73
C-44707|U-0569|Kalna College|Purba Bardhaman|affiliated|local|http://www.kalnacollege.ac.in|1943||52,60-64,66,70,71,73,79,81,86,95,96,104,106,108
C-44752|U-0569|Kandra Radha Kanta Kundu Mahavidyalaya|Purba Bardhaman|affiliated|state|http://www.kandrarkkmahavidyalaya.org|2001||52,86
C-44651|U-0569|Katwa College|Purba Bardhaman|affiliated|university|http://www.katwacollege.ac.in|1948||52,53,57,79,81,86
C-44706|U-0569|Khalisani Mahavidyalaya|Hooghly|affiliated|state|http://www.khalisanicollege.ac.in|1970||60,61,63,64,66,70,71,73,79,80,86,96,104,106
C-44739|U-0569|Krishna Chandra College|Birbhum|affiliated|state|http://www.kccollege.ac.in|1897||52,60-64,66,70,71,73,79,86,95,96,106,108
C-44777|U-0569|Lokepara Mahavidyalaya|Birbhum|affiliated|aided|http://www.lokeparamahavidyalaya.in|2010||52,60
C-44657|U-0569|M.U.C. Women's College|Purba Bardhaman|constituent|state|http://www.mucwcburdwan.org|1955||52,53,60,61,63,64,66,70,71,73,86,93,95-97,104,106,108
C-44719|U-0569|Mankar College|Purba Bardhaman|affiliated|aided|http://www.mankarcollege.ac.in|1987||52,60,63-66,70,71,73,79,80,86,93,97
C-44633|U-0569|Memari College|Purba Bardhaman|affiliated|university|http://www.memaricollege.com|1981||52,79,86
C-44652|U-0569|Netaji Mahavidyalaya|Hooghly|constituent|local|http://www.netajimahavidyalaya.ac.in|1948||60,62,63,66,69-71,73,75,77,80,83,86,95-98,100,101,104,106,108
C-44648|U-0569|Polba Mahavidyalaya|Hooghly|affiliated|aided|http://www.polbamahavidyalaya.ac.in|2005||52,60,62-64,73,86,101
C-66951|U-0569|Prithwish Chandra Biswas Kanya Mahavidyalaya|Hooghly|affiliated|private|http://www.pcbkmv.org.in|2017||52,60,62,63,66,69,73
C-44689|U-0569|Purbasthali College|Purba Bardhaman|affiliated|state|http://www.purbasthalicollege.com|2009||52,60,62,66,70,73
C-44629|U-0569|Purni Devi Chaudhuri Girls' College|Birbhum|affiliated|university|http://www.pdcgc.in|2004||52,60,63,64,66,69,73,74
C-44647|U-0569|Rabindra Mahavidyalaya|Hooghly|affiliated|state|https://rabindramahavidyalaya.ac.in/|1971||52,53,57,58,60-64,66,70,71,73,80,86,95,96,104-106,108
C-44662|U-0569|Raja Rammohan Roy Mahavidyalaya|Hooghly|affiliated|aided|https://www.rrrmahavidyalaya.edu.in/|1964||60,62-64,66,70,71,73,95,96,104,106,108
C-44664|U-0569|Rajnagar Mahavidyalaya|Birbhum|affiliated|state|http://www.rajnagarmahavidyalaya.in|2009||52,53,57
C-44754|U-0569|Rampurhat College|Birbhum|affiliated|aided|http://www.rampurhatcollege.ac.in|1950||52,60,61,63,64,66,70,71,73,79,80,86,87,95,96,104,106,108
C-44765|U-0569|Sailajananda Falguni Smriti Mahavidyalaya|Birbhum|affiliated|university|http://sfsmahavidyalaya.ac.in|1998||52,60,63,64,66,70,73
C-44737|U-0569|Sambhunath College|Birbhum|affiliated|local|http://www.sambhunathcollege.ac.in|1963||52,60,63,70,71,73,79,80,86,96,100,104,106
C-44781|U-0569|Sarat Centenary College|Hooghly|affiliated|aided|http://sccollegednk.ac.in|1976||52,79,80,86
C-44626|U-0569|Sir Rashbehari Ghosh Mahavidyalaya|Purba Bardhaman|affiliated|aided|http://www.srgm.ac.in|2010||52
C-44756|U-0569|Sofia Girls College|Birbhum|affiliated|aided|http://www.sofiagirlscollege.org|2009||52
C-44716|U-0569|Sree Ramkrishna Sarada Vidya Mahapith|Hooghly|affiliated|aided|http://www.srsvidyamahapitha.org|1959||52,60,61,63,64,66,70,71,73,86,87,90,96,97,104,106
C-44778|U-0569|Sreegopal Banerjee College|Hooghly|affiliated|aided|http://www.sgbcollege.ac.in|1958||52,61,63,66,70,71,73,79,86,89,95,96,106
C-50787|U-0569|ST Xaviers College, Burdwan|Purba Bardhaman|affiliated|private|http://sxcb.edu.in|2014||62,75,77,79,94,97
C-44791|U-0569|Suri Vidyasagar College|Birbhum|constituent|aided|http://www.surividyasagarcollege.org.in|1942||52,60,61,63,64,66,68,70,71,73,79,80,86,95,96,98,104-106,108
C-44639|U-0569|Syamsundar College|Purba Bardhaman|affiliated|state|http://www.syamsundarcollege.ac.in|1948||52,60,63,64,66,70,71,73,79,80,86,95,96,100,104,106,108
C-44663|U-0569|Tarakeswar Degree College|Hooghly|affiliated|local|http://www.tarakeswardegreecollege.org|1986||52,60,63,64,66,69,70,73-75,79,80,84,86,96,97
C-49452|U-0569|Tehatta Sadananda Mahavidyalaya|Purba Bardhaman|affiliated|aided|https://www.collegetsm.in|2013||52,53,57,60,62,64,66,70,73
C-44645|U-0569|Turku Hansda-Lapsa Hemram Mahavidyalaya|Birbhum|affiliated|state|http://www.thlhmahavidyalay.ac.in|2006||
C-61540|U-0569|University Institute of Technology|Purba Bardhaman|constituent|university||||
C-76333|U-0569|Uttaran Institute of Social Sciences|Purba Bardhaman|affiliated|private|http://uissbwn.in|2025||
C-44732|U-0569|Vivekananda Mahavidyalaya, Burdwan|Purba Bardhaman|constituent|aided|http://www.vmbdn.in|1964||52,60,61,63,64,66,68,70,71,73,86,95,96,105,106,108
C-44637|U-0569|Vivekananda Mahavidyalaya, Haripal|Hooghly|affiliated|university|http://www.vmharipal.ac.in|1966||52,77,80,86
C-69476|U-0570|A R Law College|South 24 Parganas|affiliated|private|http://www.arlawcollege.in|2022||224
C-11861|U-0570|Acharya Girish Chandra Bose College|Kolkata|affiliated|university|http://www.agcbosecollege.org|1964||147,152,156,175,176
C-11938|U-0570|Acharya Jagadish Chandra Bose College|Kolkata|affiliated|aided|http://www.ajcbosecollege.org|1968||147,152,155,156,159,166,173,175,178,186,198,199,203,206,208,211
C-11912|U-0570|Al- Ameen Memorial Minority College|South 24 Parganas|affiliated|aided|http://www.alameenmemorial.org|2004||147,152,160,164,165
C-11879|U-0570|Anandamohan College|Kolkata|affiliated|aided|http://www.anandamohancollege.ac.in|1961||147,152,156,160,165,166,175,177,186,197-200,205,206,208,211
C-11866|U-0570|Asutosh College|Kolkata|affiliated|aided|https://asutoshcollege.in/new-web/|1916||147,152,156,160,163,165,166,168,169,172,186,195-198,200-204,206,208,210,211,220
C-11922|U-0570|Azad Hind Fouz Smriti Mahavidyalaya|Howrah|affiliated|aided|http://www.ahfsm.ac.in|1986||147,152,155,156,158,160,175
C-11852|U-0570|Bagnan College|Howrah|affiliated|local|http://www.bagnancollege.in|1958||147,152,156,160,165,166,168,175,177,186,198,200,206,208
C-12006|U-0570|Bangabasi College|Kolkata|affiliated|state|http://www.bangabasi.org|1887||147,152,156,158,160,165-169,175,186,194,197-200,203,206,208,209,211
C-11890|U-0570|Bangabasi Evening College|Kolkata|affiliated|aided|http://www.bangabasieveninng.edu.in|1965||147,152,156,159,160,165,166,168,175,177,186,194,197,198,200,206,220
C-11960|U-0570|Bangabasi Morning College|Kolkata|affiliated|local|http://bangabasimorning.edu.in|1965||147,152,156,159,160,175,177,186,198,199,206,208,211
C-11951|U-0570|Bankim Sardar College|South 24 Parganas|affiliated|state|http://www.bankimsardarcollege.ac.in|1955||147,152,155,156,160,166,168,175,177,186,197,198,208
C-11969|U-0570|Baruipur College|South 24 Parganas|affiliated|state|http://www.baruipurcollege.ac.in|1981||147,152,155,156,160,163,165,166,175,186,203
C-11894|U-0570|Basanti Devi College|Kolkata|affiliated|aided|http://www.basantidevicollege.edu.in|1959||152,160,165,166,168,169,198,200,206,208,210
C-11849|U-0570|Behala College|Kolkata|affiliated|state|http://www.behalacollege.org|1963||147,152,154,158,160,165,166,196-199,201,206,208,211
C-11850|U-0570|Bengal Music College|Kolkata|affiliated|university|http://www.bmc-cu.in/|1940||184
C-11991|U-0570|Bethune College|Kolkata|affiliated|state|http://www.bethunecollege.ac.in|1879||156,160,165-168,197,198,200,206,208-211
C-11968|U-0570|Bhangar Mahavidyalaya|South 24 Parganas|affiliated|university|http://bhangarmahavidyalaya.in|1997||147,175,186
C-11913|U-0570|Bidhan Chandra College|Hooghly|affiliated|state|http://www.bccrishra.in|1957||152,154,155,158,160,165,166,168,175,177,186,206
C-11992|U-0570|Bijoy krishna Girls' College|Howrah|affiliated|state|http://www.bkgc.in|1947||147,152,154,156,160,163,165-169,197-199,203,207,208,211
C-11980|U-0570|Bikash Bharati Law College|South 24 Parganas|affiliated|private|http://www.bblc.co.in|2006||171
C-11902|U-0570|Budge Budge College|South 24 Parganas|affiliated|state|http://www.wbbudgebudgecollege.org|1971||155,197,211
C-11956|U-0570|Calcutta Girls' College|Kolkata|affiliated|state|http://www.calcuttagirlscollege.ac.in|1963||147,175,177,200
C-11972|U-0570|Charu Chandra College|Kolkata|affiliated|university|http://www.charuchandracollege.com|1947||147,152,156,166,175,177,186,197,198,200,206,208,211
C-11856|U-0570|Chittaranjan College|Kolkata|affiliated|state|http://www.chittaranjancollege.com|1967||147,175
C-11934|U-0570|City College|Kolkata|affiliated|aided|http://www.citycollegekolkata.org|1881||147,152,156,160,165,166,168,175,186,197,198
C-11958|U-0570|City College of Commerce & Business Administration|Kolkata|affiliated|local|https://www.cccba.ac.in|1961||
C-57128|U-0570|Debendranath Mondal (D.N.Mondal) College|South 24 Parganas|affiliated|private|http://www.pirkhalipathikrit.in|2013||
C-11961|U-0570|Deshbandhu College for Girls'|Kolkata|affiliated|university|http://www.deshbandhucollegeforgirls.net|1955||147,152,155,156,160,165,166,168,172,175,177,186,203
C-11978|U-0570|Dhola Mahavidyalaya|South 24 Parganas|affiliated|local|http://www.dholamahavidyalaya.ac.in|2009||147,152,156,158,160
C-11993|U-0570|Dhruba Chand Halder College|South 24 Parganas|affiliated|university|http://www.dchcollege.org|1965||160,166,168,177,200,203,206,207
C-11955|U-0570|Dinabandhu Andrews College|Kolkata|affiliated|aided|http://www.dacollege.org|1956||147,152,156,160,165,166,175,186,193,197,198,201,206,207,211
C-42788|U-0570|Dr. Kanailal Bhattacharya College|Howrah|affiliated|aided|http://www.drklbcollege.com|1985||147,152,155,156,158,160,165,166,175,186,196,197,211
C-12018|U-0570|Fakir Chand College|South 24 Parganas|affiliated|state|http://fccollege.ac.in|1948||147,175,178,186,196-200,203,206,208
C-12015|U-0570|Gangadharpur Mahavidyamandir|Howrah|affiliated|state|http://www.gmvm.ac.in|1981||147,152,155,156,165,166,168,175,177
C-45926|U-0570|George School of Law|Hooghly|affiliated|private|http://www.georgecollege.org|2012||171,224
C-11988|U-0570|Goenka College of Commerce & Business Administration|Kolkata|affiliated|state|http://www.goenkacollege.net|1905||175
C-11946|U-0570|Gokhale Memorial Girls College|Kolkata|affiliated|state|https://www.gokhalecollegekolkata.edu.in|1938||152,155,156,159,160,165,166,198,200,203,206,208,209,220,221
C-11877|U-0570|Gourmohan Sachin Mondol Mahavidyalaya|South 24 Parganas|affiliated|aided|http://www.gmsmmahavidyalaya.ac.in|1968||147,175,177,186,203
C-11895|U-0570|Government College of Art & Craft, Calcutta|Kolkata|affiliated|state|http://www.gcaccal.edu.in|1864||179
C-57125|U-0570|Government Girls' General Degree College|Kolkata|affiliated|state|https://www.gggdckolkata.ac.in|2016||177
C-11999|U-0570|Gurudas College|Kolkata|affiliated|local|http://www.gurudascollege.edu.in|1956||147,152,153,156,163,165,166,168,169,175,186,196-199,206,208,211
C-11864|U-0570|Harimohan Ghosh College|Kolkata|affiliated|state|http://www.harimohanghosecollegekol24.ac.in|1963||147,152,156,160,166,170,175,186,196,200,206
C-11974|U-0570|Heramba Chandra College|Kolkata|affiliated|state|http://www.herambachanadracollege.ac.in|1857||152,155,156,160,166,175,177,203
C-53237|U-0570|Heritage Law College|Kolkata|affiliated|private|http://www.hlc.edu.in|2014||
C-11977|U-0570|Jibantala Rokeya Mahavidyalaya|South 24 Parganas|affiliated|aided|http://jibantalarokeyamahavidyalaya.in|2001||147,152,155,156,160,165,166,168,186
C-11885|U-0570|Jogamaya Devi College|Kolkata|affiliated|aided|http://www.jogamayadevicollege.ac.in|1932||147,152,156,160,165,166,168,169,175,186,197,198,204,206,208,211
C-11898|U-0570|Jogesh Chandra Chaudhuri College|Kolkata|affiliated|state|https://jcccollege.ac.in/|1965||147,152,155,156,159,160,165,166,175,177,186,198-201,203,206,208
C-11962|U-0570|Jogesh Chandra Chaudhuri Law College|Kolkata|affiliated|state|http://www.jcclawcollege.in|1970||224,225
C-11893|U-0570|Joypur Panchanan Roy College|Howrah|affiliated|state|http://www.joypurproycollege.in|1986||147,153,175
C-11901|U-0570|Jyotirmoy School of Law|South 24 Parganas|affiliated|aided|http://www.jsl.org.in|2008||171
C-11854|U-0570|K. K. Das College|Kolkata|affiliated|aided|http://www.kkdascollege.ac.in|1964||147,152,156,160,175,177,186,200,206
C-66116|U-0570|Kanyashree College|Kolkata|affiliated|state|http://www.kanyashreecollegecollege.ac.in|2020||158,174
C-11947|U-0570|Khudiram Bose Central College|Kolkata|affiliated|aided|http://www.khudirambosecentralcollege.com|1894||147,175,189
C-11967|U-0570|Kidderpore College|Kolkata|affiliated|aided|http://www.kidderporecollege.com|1966||152,155,156,159,160,163,165,166,170,175,186,200
C-11892|U-0570|Kishore Bharati Bhagini Nivedita College Co Ed|Kolkata|affiliated|local|http://www.kbbnc.ac.in|2001||147,152,155,156,158,160,175,186
C-59786|U-0570|Kolkata Police Law Institute|Kolkata|affiliated|private|http://www.kplawinstitute.edu.in|2016||171,224
C-11914|U-0570|Kultali Dr. B. R. Ambedkar College|South 24 Parganas|affiliated|state|http://www.kdbracollege.ac.in|2005||147,152,156,158,160,165,166,169
C-11971|U-0570|Lady Brabourne College|Kolkata|affiliated|state|https://www.ladybrabourne.ac.in|1939||152,156,159,160,165,166,168-170,197,198,200,203,206-208,210,211
C-11959|U-0570|Lalbaba College|Howrah|affiliated|aided|http://lalbabacollege.in|1964||147,152,155,156,159,160,165,166,168,170,177,186,189,200,203,206
C-58404|U-0570|LJD Law College Falta|South 24 Parganas|affiliated|aided|http://www.ljdlawcollege.org|2016||171
C-11986|U-0570|Loreto College|Kolkata|affiliated|aided|https://loretocollege.edu.in/|1912||147,155,156,160,166,178,186,200,203,209
C-11936|U-0570|Magrahat College|South 24 Parganas|affiliated|university|http://www.magrahatcollege.com|1996||147,152,155,156,158,160,165,166
C-11889|U-0570|Maharaja Manindra Ch. College|Kolkata|affiliated|aided|http://www.mmccollege.ac.in|1941||147,152,156,159,162-164,166,175,186,198-200,208
C-11997|U-0570|Maharaja Sris Chandra College|Kolkata|affiliated|aided|http://www.maharajasrischandracollege.in|1964||147,156,175,186,200,203
C-11970|U-0570|Maharani Kasiswari College|Kolkata|affiliated|state|http://www.mkc.ac.in|1964||147,153,175,186,191,199
C-11937|U-0570|Maheshtala College|Kolkata|affiliated|aided|https://www.maheshtalacollege.ac.in|1971||147,175,186,188
C-11943|U-0570|Mahitosh Nandi Mahavidyalaya|Hooghly|affiliated|local|https://mahitoshnm.ac.in|2007||147,152,155,156,160,165,168
C-12002|U-0570|Matiaburj College|Kolkata|affiliated|state|http://www.matiaburjcollege.ac.in|2008||147,152,156,160,166,170
C-11930|U-0570|Maulana Azad College|Kolkata|affiliated|state|http://maulanaazadcollegekolkata.ac.in|1926||147,151,152,156,160,165,166,168-170,175,197,198,200,206-208,210,211
C-11939|U-0570|Milli-Al-Ameen College for Girls|Kolkata|affiliated|state|http://www.millialameencollege.edu.in|1992||155,156,160,166,170,175,186
C-12000|U-0570|Muralidhar Girls' College|Kolkata|affiliated|aided|https://muralidhargirlscollege.ac.in/|1940||147,149,150,152,186,190,212
C-11921|U-0570|Naba Ballygunge Mahavidyalaya|Kolkata|affiliated|state|https://nbmahavidyalaya.in|1985||147,175
C-11949|U-0570|Nabagram Hiralal Paul College|Hooghly|affiliated|state|http://www.hiralalpaulcollege.ac.in|1957||147,152,155,156,160,165,166,168,175,177,180,186,192,198,200,206,208
C-11884|U-0570|Narasinha Dutt College|Howrah|affiliated|local|http://www.narasinhaduttcollege.edu.in|1924||147,152,155,156,160,165,166,168,170,175,177,186,194,197-200,206,208,211
C-42803|U-0570|Netaji Nagar College|Kolkata|affiliated|aided|http://www.netajinagarcollege.ac.in|1967||147,152,156,158,160,163,175
C-11931|U-0570|Netaji Nagar College for Women|Kolkata|affiliated|aided|http://www.netajinagarcollegeforwomen.in|1986||147,152,155,160,165,166,186,197,198,202,205,211
C-11883|U-0570|Netaji Nagar Day College|Kolkata|affiliated|aided|https://www.nndc.ac.in/|1967||177,197-200,203,206,208
C-11944|U-0570|New Alipore College|Kolkata|affiliated|aided|http://www.newaliporecollege.ac.in|1963||147,155,156,175,186
C-12012|U-0570|Panchla Mahavidyalaya|Howrah|affiliated|aided|http://www.panchlamv.ac.in|2010||147,153,155,156,166,175
C-12020|U-0570|Panchur College|Kolkata|affiliated|aided|http://www.panchurcollege.ac.in|2008||147,152,156,160,165,166
C-11918|U-0570|Pathar Pratima Mahavidyalaya|South 24 Parganas|affiliated|aided|http://www.patharpratimamahavidyalaya.in|2001||147,152,155,156,160,165,166,168,175,186,200,203
C-12005|U-0570|Prabhu Jagatbandhu College|Howrah|affiliated|aided|https://www.pjc.ac.in/|1964||147,152,155,156,160,165,166,168,175,186,198,199,206,208
C-42812|U-0570|Prafulla Chandra College|Kolkata|affiliated|aided|http://www.prafullachandracollege.ac.in|1954||147,175
C-42790|U-0570|Puras - Kanpure Haridas Nandi Mahavidyalaya|Howrah|affiliated|aided|http://www.pkhnm.ac.in|1966||147,152,156,160,166,175,177,186,200,203,206
C-11862|U-0570|Rabin Mukherjee College|Kolkata|affiliated|aided|http://www.rabinmukherjeecollege.org|1967||147,156,175,177
C-11994|U-0570|Rabindra Siksha Sammilani Law College|Kolkata|affiliated|private|http://www.r3scollege.org|2008||182
C-11979|U-0570|Raidighi College|South 24 Parganas|affiliated|aided|https://www.raidighicollege.in/index.aspx|1995||147,152,155,156,158,160,166,186,197,198,205-208,211
C-11953|U-0570|Raja Peary Mohan College|Hooghly|affiliated|aided|https://www.website.rpmcollege.edu.in/|1887||147,177,197,198,200,205,206,208
C-42792|U-0570|Ramakrishna Mission Blind Boys Academy|Kolkata|affiliated|aided|http://www.rkmbba.org|1965||178
C-42814|U-0570|Ramakrishna Mission Residential College|Kolkata|affiliated|aided|https://rkmrc.in|1960||147,152,156,160,165,166,168,186,198-200,206,208,210
C-11990|U-0570|Ramakrishna Mission Sikshanamandira|Howrah|affiliated|aided|http://rkmsm.org|1958||178
C-11926|U-0570|Ramakrishna Mission Vidyamandira|Howrah|affiliated|aided|https://www.vidyamandira.ac.in|1941||152,156,160,165,166,168,195,198-200,206-208,211
C-11983|U-0570|Rammohan College|Kolkata|affiliated|state|https://www.rammohancollege.ac.in/|1961||147,155,175,186,196,198,200,201,206
C-12010|U-0570|Ramsaday College|Howrah|affiliated|state|http://www.ramsadaycollege.com|1946||165,169,175,177,194,197,203,206,208,211
C-11928|U-0570|Rani Birla Girls' College|Kolkata|affiliated|aided|http://www.rbgc.ac.in|1961||155,156,159,160,163,166,169,203
C-11896|U-0570|Sadhan Chandra Mahavidyalaya|South 24 Parganas|affiliated|aided|http://www.scm.ac.in|2007||165
C-11917|U-0570|Sagar Mahavidyalaya|South 24 Parganas|affiliated|aided|http://www.sagarmv.ac.in|1998||147,186
C-11863|U-0570|Saheed Anurup Chandra Mahavidyalaya|South 24 Parganas|affiliated|aided|http://www.sacm.ac.in|1991||147,152,160,165,166,175
C-11948|U-0570|Sammilani Mahavidyalaya|Kolkata|affiliated|aided|https://sammilanimahavidyalaya.ac.in|1996||147,175,198,199,203,206,208
C-11886|U-0570|Sarsuna College|Kolkata|affiliated|state|http://www.sarsunacollege.ac.in|1999||147,148,175,177,186,188
C-11975|U-0570|Savitri Girls' College|Kolkata|affiliated|state|http://www.savitrigirlscollege.edu.in|1972||156,159,160,177
C-11964|U-0570|Scottish Church College|Kolkata|affiliated|aided|http://www.scottishchurch.ac.in|1830||147,165,166,175,197-200,206-208,211
C-11907|U-0570|Serampore College|Hooghly|affiliated|aided|http://www.seramporecollege.ac.in|1818||147,152,155,156,160,165,166,168,175,180,186,196
C-11984|U-0570|Serampore Girls'College|Hooghly|affiliated|state|http://www.seramporegirlscollege.org|1981||147,152,155,156,160,165,166,168,186,199,203
C-11873|U-0570|Seth Anandram Jaipuria College|Kolkata|affiliated|aided|https://www.sajaipuriacollege.ac.in|1945||147,152,154-156,159-161,163,165-167,175,198,199,206,208,211
C-11905|U-0570|Seth Soorajmull Jalan Girls ' College|Kolkata|affiliated|state|http://ssjalangirlscollege.org|1954||147,175
C-11897|U-0570|Shibpur Dinobundhoo Institution (College)|Howrah|affiliated|local|http://www.sdbic.ac.in|1948||147,152,155,156,168,175,186
C-11954|U-0570|Shirakole Mahavidyalaya|South 24 Parganas|affiliated|state|http://www.shirakolemv.ac.in|2007||147
C-49870|U-0570|Shishuram Das College|South 24 Parganas|affiliated|aided|http://www.shishuramdascollege.com|2010||147
C-11880|U-0570|Shri Shikshayatan College|Kolkata|affiliated|aided|https://shrishikshayatancollege.org|1955||147,172,175,178,186
C-11872|U-0570|Shyamaprasad College|Kolkata|affiliated|local|http://www.syamaprasadcollege.in|1958||147,152,156,157,160,165,166,175,199-201,203,206
C-45929|U-0570|Shyambazar Law College|Kolkata|affiliated|private|http://www.shyambazarlawcollege.com|2012||182
C-42804|U-0570|Shyampur Siddheswari Mahavidyalaya|Howrah|affiliated|aided|https://ssmahavidyalaya.edu.in|1964||147,152,155,156,160,165,166,168,175,177,186,198,199,203,206,208,211
C-49871|U-0570|Sibani Mandal Mahavidyalaya|South 24 Parganas|affiliated|aided|http://www.namkhanasibanimandalmahavidyalaya.in|2013||147,152,155,158,160,166,168,186
C-12001|U-0570|Sir Gurudas Mahavidyalaya|Kolkata|affiliated|aided|http://www.sirgurudasmahavidyalaya.ac.in|1968||147,152,155,156,160,166,175,186,199,206,208
C-52937|U-0570|Sister Nibedita Government General Degree College for Girls|Kolkata|affiliated|state|https://www.snggdcg.ac.in|2015||196,197,199,200,203,204,206,208,210,211
C-12024|U-0570|Sivanath Sastri College|Kolkata|affiliated|state|http://www.sivanathsastricollege.org|1955||147,152,155,156,158,160,166,177,186,200
C-11935|U-0570|Sonarpur Mahavidyalaya|South 24 Parganas|affiliated|state|http://www.sonarpurmahavidyalaya.com|1985||152,155,156,158,160,165,166,175,186,196,199,206
C-11929|U-0570|South Calcutta Girls' College|Kolkata|affiliated|aided|http://www.southcalcuttagirlscollege.com|1932||147,155,186,197,200,203,209,211
C-11909|U-0570|South Calcutta Law College|Kolkata|affiliated|aided|http://www.southcalcuttalawcollege.ac.in|1970||224
C-12008|U-0570|Sovarani Memorial College|Howrah|affiliated|local|http://www.smc.edu.in|1971||147,152,154,156,160,165,166,175,177,186,198,206,208,211
C-12021|U-0570|Sree Agrasain College|Howrah|affiliated|private|http://www.shreeagrasaincollege.net|2004||147,156,159,160,172,175,187,199,206
C-11869|U-0570|St. Paul's Cathedral Mission College|Kolkata|affiliated|aided|https://www.spcmc.ac.in|1865||147,186,198,200,206,208
C-11881|U-0570|St. Xavier's College|Kolkata|affiliated|aided|http://www.sxccal.edu|1860||147,177,178,183,186,222,223
C-11911|U-0570|State Institute of Physical Education for Women|Kolkata|affiliated|state|http://www.sipew.org|1975||185
C-11945|U-0570|Sukanta College|South 24 Parganas|affiliated|state|http://www.sukantacollege.org|2008||147,152,160,166,168
C-11904|U-0570|Sundarban Hazi Desarat College|South 24 Parganas|affiliated|local|https://hazidesaratcollege.ac.in/|1961||147,152,155,156,160,166,175,177,186,206
C-11882|U-0570|Sundarban Mahavidyalaya|South 24 Parganas|affiliated|aided|http://www.sundarbanmahavidyalaya.in|1965||147,152,155,156,158,168,175,186
C-11851|U-0570|Surendranath College|Kolkata|affiliated|university|http://www.surendranathcollege.ac.in|1884||147,152,154,156,158,160,163,166,168,175,186,199,206,207,210
C-12011|U-0570|Surendranath College for Women|Kolkata|affiliated|aided|http://www.sncwcal.ac.in|1948||147,148,175,186
C-11900|U-0570|Surendranath Evening College|Kolkata|affiliated|aided|https://www.surendranatheveningcollege.com|1961||147,175,177,186
C-11891|U-0570|Surendranath Law College|Kolkata|affiliated|state|http://www.snlawcollege.ac.in|1885||224
C-57124|U-0570|Sureswar Dutta Law College|Howrah|affiliated|private|http://www.sdlawcollege.co.in|2014||171
C-12025|U-0570|Susil Kar College|South 24 Parganas|affiliated|aided|http://www.susilkarcollege.com|1968||147,152,154-156,160,165,166,168,175,198,206,208
C-12016|U-0570|Swami Niswambalananda Girls' College|Hooghly|affiliated|state|http://www.sngirlscollege.com|1978||147,152,155,175,186
C-11924|U-0570|Taradevi Harakhchand Kankaria Jain College|Kolkata|affiliated|private|http://www.thkjaincollege.ac.in|2006||147,156,159,172,175,177,181,188,197,203,207,211
C-12009|U-0570|The Bhawanipur Education Society College|Kolkata|affiliated|aided|http://www.thebges.edu.in|1966||147,156,160,166,172,175,186,188,190,206
C-61202|U-0570|The Heritage College|Kolkata|affiliated|private|http://www.thc.edu.in|2016||175,198,200,206,208
C-11919|U-0570|Udaynarayanpur Madhabilata Mahavidyalaya|Howrah|affiliated|aided|http://udaynarayanpurmahavidyalaya.org|2006||147,186
C-11998|U-0570|Uluberia College|Howrah|affiliated|local|https://www.uluberiacollege.in/|1948||147,152,156,165,177,178,186,206,208,211
C-11995|U-0570|Umes Chandra College|Kolkata|affiliated|state|http://www.umeschandracollege.org|1961||177
C-64709|U-0570|Vedanta College|Kolkata|affiliated|private|http://vedantakc.edu.in|2020||147,175,186
C-42806|U-0570|Victoria Institution|Kolkata|affiliated|state|http://victoriacollege.co.in|1932||147,152,156,158,160,165-168,175,186,197,198,206,208,211
C-11996|U-0570|Vidyanagar College|South 24 Parganas|affiliated|aided|http://vidyanagarcollege.net|1963||147,152,156,160,165,166,175,186,200,206,211
C-11942|U-0570|Vidyasagar College|Kolkata|affiliated|aided|http://www.vidyasagarcollege.edu.in|1872||147,152,154,156,158,160,163,165,166,168,186,197,199,206,208,209,211
C-11982|U-0570|Vidyasagar College for Women|Kolkata|affiliated|aided|http://www.vcfw.org|1960||147,152,156,159,160,165,166,186,196-198,200,203,206,211
C-11989|U-0570|Vidyasagar Mahavidyalaya|Kolkata|affiliated|aided|http://www.vidyasagarmahavidyalaya.org.in|1998||147,152,155,156,160,166,168,175
C-11871|U-0570|Vidyasagar Metropolitan College|Kolkata|affiliated|aided|http://www.vec.ac.in|1961||147,166,175,186,196,206,208
C-11846|U-0570|Vijaygarh Jyotish Roy College|Kolkata|affiliated|state|http://www.vijaygarhjrcollege.com|1950||147,175,186,189,190
C-11981|U-0570|Vivekananda College|Kolkata|affiliated|aided|https://vivekanandacollegekolkata.ac.in|1950||147,152,156,160,163,165,166,168,175,176,196-203,206,208,210,211
C-12022|U-0570|Vivekananda College for Women|Kolkata|affiliated|university|http://www.vivekanandacollegeforwomen.com|1961||147,156,160,165,166,168,169,175,200,203,206
C-11920|U-0570|Women's Christian College|Kolkata|affiliated|aided|http://www.womenschristiancollege.net|1945||152,155,156,160,165,166,168,169,200
C-12014|U-0570|Women's College Calcutta|Kolkata|affiliated|state|http://www.womenscollegekolkata.ac.in|1937||147,152,155,156,159,160,163,165,166,168,169,186
C-42670|U-0571|Balurghat College|Dakshin Dinajpur|affiliated|aided|http://www.balurghatcollege.com|1948||267,272-276,278-281,285,287-289
C-42701|U-0571|Balurghat Law College|Dakshin Dinajpur|affiliated|aided|http://www.balurghatlawcollege.ac.in|2001||283
C-42699|U-0571|Balurghat Mahila Mahavidyalaya|Dakshin Dinajpur|affiliated|aided|http://www.balurghatmmv.in|1970||267,287
C-42679|U-0571|Buniadpur Mahavidyalaya|Dakshin Dinajpur|affiliated|aided|http://www.buniadpurmahavidyalaya.ac.in|2007||267,272,274,275,279-282
C-42672|U-0571|Chanchal College|Malda|affiliated|local|http://www.chanchalcollege.ac.in|1969||267,272-275,278-282,285,287,291,293,295
C-42684|U-0571|Dewan Abdul Gani College|Dakshin Dinajpur|affiliated|aided|http://www.dagcol.ac.in|1994||267,287
C-42674|U-0571|Dr. Meghnad Saha College|Uttar Dinajpur|affiliated|state|http://www.drmscollege.ac.in|2000||267,272,274,275,287
C-42681|U-0571|Gangarampur College|Dakshin Dinajpur|affiliated|local|http://www.gmpcollege.ac.in|1981||267,272-276,278,280,281,284,285,287,290,291,295,296
C-42702|U-0571|Gazole Mahavidyalaya|Malda|affiliated|state|http://www.gmg.ac.in|2006||267,274,275
C-42686|U-0571|Gour Mahavidyalaya|Malda|affiliated|state|http://www.gourmaha.ac.in|1985||267
C-42696|U-0571|Harishchandrapur College|Malda|affiliated|state|http://harishchandrapurcollege.org.in/|2008||267
C-42703|U-0571|Jamini Mazumder Memorial College|Dakshin Dinajpur|affiliated|state|https://jmmcollege.in/|2008||267
C-42698|U-0571|Kaliachak College|Malda|affiliated|aided|http://www.kaliachakcollege.edu.in|1995||267,272-276,278-280,282,287,290,296
C-42689|U-0571|Kaliyaganj College|Uttar Dinajpur|affiliated|aided|http://www.kaliyaganjcollege.ac.in|1968||267,272,275,277,279-281,285,287,291,292,294,295
C-55940|U-0571|Kumarganj College|Dakshin Dinajpur|affiliated|state|http://www.kumarganjcollege.in|2016||267,272,274,275,278-281
C-52836|U-0571|Kushmandi Government College|Dakshin Dinajpur|affiliated|state|http://www.kushmandiggdc.in|2014||267,287
C-42700|U-0571|Malda College|Malda|affiliated|aided|http://www.maldacollege.ac.in|1944||267,272-276,278-282,285-287,290-292,294-296
C-42673|U-0571|Malda Women's College|Malda|affiliated|aided|http://www.mwc.ac.in|1970||267,287
C-50818|U-0571|Manikchak College|Malda|affiliated|state|https://manikchakcollege.ac.in/|2014||267,272,274,275,278-282
C-46602|U-0571|Nathaniyal Murmu Memorial College, Dakshin Dijnapur|Dakshin Dinajpur|affiliated|local|http://www.nmmcollege.ac.in|2011||268,272,274,275,278,282
C-42695|U-0571|Pakuahat Degree College|Malda|affiliated|state|http://pdc.ac.in|1997||267,270-272,274,275,278-282,293
C-42697|U-0571|Raiganj Surendranath Mahavidyalaya|Uttar Dinajpur|affiliated|aided|http://www.rsmraiganj.in|1986||267,272-275,278,280,282,287,290,291,294-296
C-52911|U-0571|S.B.S. Government College, Hili|Dakshin Dinajpur|affiliated|state|http://sbsgch.ac.in|2015||267-269,287
C-42687|U-0571|Samsi College|Malda|affiliated|aided|http://samsicollege.ac.in|1968||272,273,275,276,278-282,285
C-42691|U-0571|Shree Agrasen Mahavidyalaya|Uttar Dinajpur|affiliated|aided|http://www.samdlk.ac.in|1995||267,285
C-42690|U-0571|South Malda College|Malda|affiliated|aided|https://www.southmaldacollege.ac.in/|1995||267,274,278,280,282,285,293
C-57248|U-0575|Institute of Business Management|South 24 Parganas|affiliated|private|http://www.ibmnce.in|1984||394
C-42666|U-0575|J.D. Birla Institute|Kolkata|affiliated|private|http://www.jdbikolkata.ac.in|1962||394,397,409
C-55062|U-0576|Angel Teachers Training Acdemy|Murshidabad|affiliated|private|http://www.angelacademy.org.in|2014||462
C-7063|U-0576|Asannagar Madan Mohan Tarkalankar College|Nadia|affiliated|aided|https://www.ammtcollege.ac.in/|2007||443,446,447,449,450,453,455-457
C-7109|U-0576|Berhampore College|Murshidabad|affiliated|aided|http://www.berhamporecollege.in|1963||447,450,453,455-457,460,461,470,478,480,482
C-44038|U-0576|Berhampore Girls' College|Murshidabad|affiliated|aided|https://berhamporegirlscollege.ac.in/|1946||443,444,470,471
C-7078|U-0576|Bethuadahari College|Nadia|affiliated|state|http://www.bethuacollege.in|1986||443,447,450,451,453,456,460,461
C-7055|U-0576|Bimal Chandra College of Law|Murshidabad|constituent|private|http://bcckandi.org|2002||
C-44043|U-0576|Central Sericultural Research & Training Institute|Murshidabad|recognised|central|http://www.csrtiber.res.in|1943||
C-7057|U-0576|Chakdaha College|Nadia|affiliated|state|http://www.chakdahacollege.ac.in|1972||447,449,450,453,455,456,461,475,476,478,480,482,484,486
C-7095|U-0576|Chapra Bangaljhi Mahavidyalaya|Nadia|affiliated|state|http://www.cbmahavidyalaya.ac.in|2001||443
C-53416|U-0576|Domkal Girls College|Murshidabad|affiliated|aided|http://www.domkalgirlscollege.ac.in|2011||443,447,449,450,453,456
C-44044|U-0576|Dr. B.R. Ambedkar College|Nadia|affiliated|aided|http://www.dbrac.ac.in|1973||443,447,449-451,453,455-457,461,478
C-7064|U-0576|Dr. K.R. Adhikary College of Optometry & Paramedical Technology|Nadia|recognised|private||2003||
C-7124|U-0576|Dukhulal Nibaran Chandra College|Murshidabad|affiliated|state|http://dnccollege.ac.in|1967||443,447-450,453,455-457,475,476,480,482,484,486
C-7062|U-0576|Dumkal College|Murshidabad|affiliated|aided|http://dumkalcollege.in|1999||443,447,450,451,453,455,456,460,461,468,470,476,477,482,484
C-7070|U-0576|Dwijendralal College|Nadia|affiliated|aided|http://www.dwijendralalcollege.org|1968||443,447,449-451,453,455-457,460,461
C-53230|U-0576|G. D. College|Murshidabad|affiliated|private|http://www.gdcollege.ac.in|2007||451,453-458,476,479,482
C-52908|U-0576|Government General Degree College Chapra|Nadia|affiliated|state|http://www.chapragovtcollege.org|2015||443,447,450,453,456,458,470,476,482,484
C-52651|U-0576|Government General Degree College, Kaliganj|Nadia|affiliated|state|http://www.kaliganjgovtcollege.ac.in|2015||443,447,450,470,475,476,486
C-52910|U-0576|Government General Degree College, Nakashipara|Nadia|affiliated|state|http://muragachhagovtcollege.in/|2014||443,447,449,450,453,456,470,476,482,484
C-53097|U-0576|Government General Degree College, Tehatta|Nadia|affiliated|state|http://www.tehattagovtcollege.ac.in|2014||443,447,450,453,455,456,470,476,482,484
C-7091|U-0576|Haringhata Mahavidyalaya|Nadia|affiliated|aided|http://www.haringhatamahavidyalaya.org|1986||443,447-451,453,455-458,460,461,469,470,476,477,482,484
C-7073|U-0576|Hazi A.K. Khan College|Murshidabad|affiliated|aided|http://www.haziakkhancollege.ac.in|2008||443
C-44055|U-0576|Institute of Mass Communication Film & Television|Kolkata|recognised|local|http://www.imcfts.com|2002||443
C-7075|U-0576|J.R.S.E.T College of Law|Nadia|constituent|aided|http://www.jrslawcollege.com|2009||491
C-56718|U-0576|Jagatbandhu Teachers Training Institute|Murshidabad|affiliated|private|http://www.jagatbandhutti.in|2016||462
C-7114|U-0576|Jalangi Mahavidyalaya|Murshidabad|affiliated|aided|http://www.jalangimahavidyalaya.com|2010||443,447,449-451,453,455,456
C-7067|U-0576|Jangipur College|Murshidabad|affiliated|aided|http://www.jangipurcollege.in|1950||443,447,448,450,451,453,455-457,460,470,475,476,479,482,484,486
C-7077|U-0576|Jatindra Rajendra Mahavidyalaya|Murshidabad|affiliated|aided|http://www.jrm.org.in|1986||443,447,449,450,453,455-457
C-7123|U-0576|Kalyani Mahavidyalaya|Nadia|affiliated|local|http://www.kalyanimahavidyalaya.ac.in|1999||443,447-451,453,456-458,460,473-477,482-485
C-48715|U-0576|Kalyani Technology Academy|Nadia|affiliated|private|http://www.ktagroup.org|2012||
C-7060|U-0576|Kanchrapara College|North 24 Parganas|affiliated|aided|http://www.kanchraparacollege.ac.in|1972||443,452,455,460,470,474-476,479,482-484,486
C-7119|U-0576|Kandi Raj College|Murshidabad|affiliated|aided|http://www.krc.edu.in|1950||443,447,449-451,453,455-457,470,475,476,478,482
C-44056|U-0576|Karimpur Pannadevi College|Nadia|affiliated|aided|http://www.karimpurpannadevicollege.ac.in|1968||443,445,447,450,451,453,455,456,470,476,484
C-7093|U-0576|Krishnagar Government College|Nadia|affiliated|state|http://www.krishnagargovtcollege.ac.in|1846||447,450,453,455-457,475,476,478,480-482,484-486
C-44047|U-0576|Krishnagar Womens College|Nadia|affiliated|local|http://www.kwc.ac.in|1958||443,447,450,453,455-457,470,476,478,480,482,484
C-7121|U-0576|Krishnanath College|Murshidabad|affiliated|aided|http://www.krishnathcollege.ac.in|1853||443,447,448,450,453,455-457,470,480
C-7053|U-0576|Lalgola College|Murshidabad|affiliated|local|http://www.lalgolacollege.ac.in|2005||443
C-76987|U-0576|MCG College of Health Science|Nadia|affiliated|private||2025||
C-7120|U-0576|Mohammad Abdul Bari Institute of Juridical Science|Murshidabad|constituent|private|http://www.mabijs.in|2008||459
C-7111|U-0576|Monarch College of Art & Technology|Murshidabad|recognised|private|http://www.monarchanimation.org|2008||463,464
C-7113|U-0576|Murshidabad Adarsha Mahavidyalaya|Murshidabad|affiliated|aided|http://www.mam.ac.in|1981||443,447,449-451,453,455,456
C-7126|U-0576|Muzaffar Ahmed Mahavidyalaya|Murshidabad|affiliated|state|http://www.muzaffarahmedmahavidyalaya.ac.in|1986||443,447,449-451,453,455-458
C-7089|U-0576|Nabadwip Vidyasagar College|Nadia|affiliated|aided|http://nvc.ac.in|1942||443,447-451,453,455-457,460,461,468,470,472,475-477,479,482,484,486
C-7100|U-0576|Nabagram Amar Chand Kundu College|Murshidabad|affiliated|aided|http://nabagramackcollege.in|2009||443,447,449,450,453,456,457
C-7125|U-0576|Nagar College|Murshidabad|affiliated|aided|http://www.nagarcollege.in|1998||443,447-451,453,455,456,468,470,482
C-44040|U-0576|Nur Mohammad Smriti Mahavidyalaya|Murshidabad|affiliated|university|http://www.nurmohammadsmritimahavidyalaya.com|2008||447,449,450,453,455,458
C-7066|U-0576|Panchthupi Haripada Gouribala College|Murshidabad|affiliated|aided|http://panchthupihgcollege.in|1996||443
C-44039|U-0576|Plassey College|Nadia|affiliated|aided|http://www.plasseycollege.ac.in|2010||443,447,449,450,456
C-44046|U-0576|Prabharani Institute of Education (Physical Education)|Murshidabad|constituent|private|http://prabharaniinstitutebed.in|2006||469
C-7081|U-0576|Pritilata Waddedar Mahavidyalaya|Nadia|affiliated|aided|http://www.pwm.ac.in|2007||443
C-44041|U-0576|Prof. S. Nurul Hasan College|Murshidabad|affiliated|aided|https://profsnhcollegefarakka.in|1994||443
C-55268|U-0576|Provadebi B.Ed. College|Nadia|affiliated|private|http://www.probhadevibedcollege.org.in|2014||462
C-7065|U-0576|Raja Birendra Chandra College|Murshidabad|affiliated|aided|http://www.rbcckandi.in|1965||449-451,457,460,468
C-7115|U-0576|Ranaghat College|Nadia|affiliated|state|https://www.ranaghatcollege.org.in/|1950||443,447,449-451,453,455-458,460,461,470,475-480,482,484,486
C-7059|U-0576|Rani Dhanya Kumari College|Murshidabad|affiliated|state|http://www.rdkcollege.in|1962||443,445,447,449-451,453,456,458,460,461
C-7106|U-0576|S.K. Acharya Institute of Law|Nadia|constituent|private|http://www.skail.org|2004||466
C-7088|U-0576|Sagardighi Kamada Kinkar Smriti Mahavidyalaya|Murshidabad|affiliated|aided|http://www.skksm.ac.in|2008||443,453,470,476,482,484
C-7097|U-0576|Santipur College|Nadia|affiliated|aided|http://www.santipurcollege.ac.in|1948||443,460,470
C-44050|U-0576|Sewnarayan Rameswar Fatepuria College|Murshidabad|affiliated|aided|http://www.srfatepuriacollege.in|1965||443,447,449-451,453,455-457,460,461,470,476,479,480,482,484
C-53094|U-0576|Sri Ramkrishna Sarada College of Education|Murshidabad|affiliated|private|https://sriramkrishnasaradacollegeofeducation.org|2014||462
C-7083|U-0576|Srikrishna College|Nadia|affiliated|state|http://www.srikrishnacollegebagula.ac.in|1950||443,447-451,453,455-458,460,468,470,476,482,484
C-7074|U-0576|Sripat Singh College|Murshidabad|affiliated|aided|http://www.sripatsinghcollege.edu.in|1949||453,455-457,474-476,478-480,482,484,486
C-47806|U-0576|ST Marys College Bachelor of Education and Higher Studies|Nadia|affiliated|aided|http://stmaryseducollege.com|2012||462
C-7108|U-0576|Subhas Chandra Bose Centenary College|Murshidabad|affiliated|state|http://scbcc.ac.in|1998||443
C-44049|U-0576|Sudhiranjan Lahiri Mahavidyalaya|Nadia|affiliated|aided|http://www.srlm.ac.in|1966||445,447,450,451,453,455,456,458,461
C-44054|U-0576|Sunil Dhar Memorial B.P.Ed. College|Murshidabad|constituent|private|http://sdmemorialcollege.org|2007||469
C-64939|U-0576|Susrijo Institute of Agricultural Science Technology and Management|Nadia|affiliated|private|http://www.siastm.org|2020||467
C-63695|U-0576|Susrijo Institute of Paramedical Technology and Optometry|Nadia|affiliated|private|http://www.sipto.org|2019||
C-47773|U-0576|Syed Muztaba Ali College of Education|Murshidabad|affiliated|private|http://www.smaced.org|2009||462
C-7087|U-0576|Tagore School of Rural Development & Agriculture|Nadia|recognised|private|http://www.tsrdam.org|2010||
C-45353|U-0579|Acharya Prafulla Chandra Roy Government College|Darjeeling|affiliated|state|http://www.apcrgc.org|2010||571,572,574,580,583,605,606,611,613,615
C-45777|U-0579|Alipurduar Mahila Mahavidyalaya|Alipurduar|affiliated|state|http://www.alipurduargirlscollege.org|2007||566,571,573,574,577,579,580,582
C-45355|U-0579|Ananda Chandra College of Commerce, Jalpaiguri|Jalpaiguri|affiliated|aided|http://www.accommercejpg.org|1962||566,591
C-45354|U-0579|Ananda Chandra College, Jalpaiguri|Jalpaiguri|affiliated|state|http://www.accollege.in|1942||566,571-575,577,579-582,601,604,605,610,611,613,615
C-52382|U-0579|Banarhat Kartick Oraon Hindi Government College|Jalpaiguri|affiliated|state|https://bkohindigovernmentcollege.ac.in/|2014||566,574,576,577,579,580
C-45332|U-0579|Bijanbari Degree College|Darjeeling|affiliated|state|http://www.bijanbaridegreecollege.org|1995||
C-45356|U-0579|Birpara College, Jalpaiguri|Jalpaiguri|affiliated|aided|http://www.birparacollege.ac.in|1986||566,591,601
C-60841|U-0579|Birsa Munda College|Darjeeling|affiliated|state|https://birsamundacollege.ac.in/|2018||566,568
C-55418|U-0579|Chopra Kamala Paul Smriti Mahavidyalaya|Uttar Dinajpur|affiliated|aided|http://www.chopracollege.ac.in|2013||566,571,574,577,580,584
C-45340|U-0579|Cluny College for Women, Darjeeling|Darjeeling|affiliated|aided|http://www.clunycollege.ac.in|1998||566,573,590,591,594
C-45333|U-0579|Darjeeling Government College, Darjeeling|Darjeeling|constituent|state|http://www.dgc.ac.in|1948||575,577,579,580,605,606,611-613,615
C-55419|U-0579|Dhupguri Girls College|Jalpaiguri|affiliated|aided|http://www.dhupgurigirlscollege.ac.in|2013||566,571,574,575,577,580
C-45358|U-0579|Falakata College, Jalpaiguri|Jalpaiguri|affiliated|aided|http://www.falakatacollege.ac.in|1981||566,601
C-45334|U-0579|Ghoom Jorebunglow Degree College, Darjeeling|Darjeeling|affiliated|aided|http://www.ghoomjorebunglowcollege.com|2004||566
C-60842|U-0579|Ghoshpukur College|Darjeeling|affiliated|state|http://ghoshpukurcollege.com|2018||566,571,573,576,591,601
C-53418|U-0579|Gorubathan Government College|Kalimpong|affiliated|state|http://www.gorubathanggdc.co.in|2015||566,571,572,574,576,577,580,601,605,615
C-55421|U-0579|Government General Degree College at Pedong|Kalimpong|affiliated|state|http://pedongcollege.in|2015||566,574,577,580,583,601,606,609,611,613
C-45785|U-0579|Indian Institute of Legal Studies, Darjiling|Darjeeling|affiliated|private|http://www.iilsindia.com|2009||585,588,595
C-45790|U-0579|Islampur College, Uttar Dinajpur|Uttar Dinajpur|affiliated|state|http://www.islampurcollege.ac.in|1973||566,571-577,579,580,583,584,591,601,606,611,613
C-45359|U-0579|Jalpaiguri Law College, Jalpaiguri|Jalpaiguri|affiliated|state|http://www.jalpaigurilawcollege.in|1981||585
C-45335|U-0579|Kalimpong College, Darjeeling|Darjeeling|affiliated|state|http://www.kalimpongcollege.ac.in|1962||566,572,574,575,577,579,580,586,591,594,601,605,611,615
C-45336|U-0579|Kalipada Ghosh Tarai Mahavidyalaya, Darjeeling|Darjeeling|affiliated|state|http://www.kgtm.in|1988||566,571,572,574-577,579,580,582,583,591,594,601,606,611,613
C-45337|U-0579|Kurseong College, Darjeeling|Darjeeling|affiliated|aided|http://www.kurseongcollege.net|1967||566,574,575,577,580,591,601,606,611,613,615
C-55420|U-0579|Lilabati Mahavidyalaya|Jalpaiguri|affiliated|local|http://lilabatimahavidyalaya.ac.in|2013||566,571,573,574,577,580
C-45360|U-0579|Maynaguri College, Jalpaiguri|Jalpaiguri|affiliated|aided|https://www.maynaguricollege.ac.in/|1999||566,571-575,577,579,580,582,583,601,606,611,613
C-45339|U-0579|Mirik College, Darjeeling|Darjeeling|affiliated|state|http://www.mirikcollege.co.in|2000||566
C-45778|U-0579|Model B.P.Ed. College, Jalpaiguri|Jalpaiguri|affiliated|private|http://www.modelbpedjal.in|2008||600
C-45784|U-0579|Munshi Premchand Mahavidyalaya, Siliguri, Darjeeling|Darjeeling|affiliated|state|http://www.munshipremchandm.ac.in|2008||566,571,573-575,577,580,583
C-45782|U-0579|Nakshalbari College, Darjiling|Darjeeling|affiliated|state|http://www.nakshalbaricollege.com|2008||566,571,573,574,577,580,583,599,601,605,615
C-45361|U-0579|Nani Bhattacharya Smarak Mahavidyalaya, Alipurduar|Alipurduar|affiliated|aided|http://www.nbsmjaigaon.ac.in|2000||566
C-45362|U-0579|North Bengal ST Xaviers College, Jalpaiguri|Jalpaiguri|affiliated|private|http://nbxc.edu.in|2007||574,575,577,580,583,586,591,596,605,612,615
C-45365|U-0579|Parimal Mitra Smriti Mahavidyalaya, Jalpaiguri|Jalpaiguri|affiliated|state|http://www.pmsm.org|1985||566,594,601
C-55424|U-0579|Pijush Kanti Mukherjee Mahavidyalaya|Jalpaiguri|affiliated|state|http://www.pkmmahavidyalaya.in|2015||566
C-45364|U-0579|Prasannadeb Womens College|Jalpaiguri|affiliated|local|http://www.pdwomenscollege.org|1950||566,571-575,577,579,580,582,586,601,605-607,611,613,615
C-45779|U-0579|Rajganj College|Jalpaiguri|affiliated|aided|http://www.rajganjcollege.ac.in|2009||571
C-45366|U-0579|Saheed Kshudiram College, Jalpaiguri|Jalpaiguri|affiliated|state|http://www.saheedkshudiramcollege.ac.in|1996||566,571,574,575,577,579,580,582,601
C-45781|U-0579|Salesian College (Siliguri Campas), Darjiling|Darjeeling|affiliated|aided|http://www.salesiancollege.ac.in|2009||566,591,616
C-45342|U-0579|Salesian College, Darjeeling|Darjeeling|affiliated|private|http://www.salesiancollge.ac.in|1933||566,574,589
C-45780|U-0579|Samuktala Sidhu Kanhu College, Jalpaiguri|Jalpaiguri|affiliated|state|http://www.sskc.ac.in|2010||566
C-45345|U-0579|Siliguri College of Commerce, Darjeeling|Darjeeling|affiliated|aided|http://www.siliguricollegeofcommerce.ac.in|1968||587,591-594
C-45344|U-0579|Siliguri College, Darjeeling|Darjeeling|affiliated|aided|http://www.siliguricollege.org.in|1950||566,571-580,582,583,586,589,601,604-607,611,613-615
C-45346|U-0579|Siliguri Mahila Mahavidyalaya, Darjeeling|Darjeeling|affiliated|state|http://www.smm.ac.in|1981||566,571-573,575,577,579,580,582,583
C-45347|U-0579|Sonada Degree College, Darjeeling|Darjeeling|affiliated|state|http://sonadadegreecollege.org|1985||566
C-45338|U-0579|South Field College, Darjeeling|Darjeeling|affiliated|state|http://www.southfieldcollege.org|1960||566,573
C-45349|U-0579|ST. Joseph's College, Darjeeling|Darjeeling|constituent|state|http://www.sjcdarjeeling.edu.in|1927||566,586,591,601-603
C-45367|U-0579|Sukanta Mahavidyalaya, Jalpaiguri|Jalpaiguri|affiliated|state|http://www.sukantamahavidyalaya.ac.in|1981||566,567,569,601,603
C-45350|U-0579|Surya Sen Mahavidyalaya, Darjeeling|Darjeeling|affiliated|aided|http://www.suryasencollege.org.in|1998||566,571-575,577,580,583,586,591,594,601,606,608,611,613
C-45331|U-0579|University B T and Evening College, Coochbehar|Cooch Behar|affiliated|university|http://www.ubtec.ac.in|1968||566,570,571,574,582,591,594,596,611
C-73675|U-0579|Uttar Banga Maheshwari College|Darjeeling|affiliated|private|http://www.ubmcollege.com|2022||566,574,575,577,580,583,587,590,591
C-45368|U-0579|Vivekananda College, Alipurduar|Alipurduar|affiliated|aided|http://www.vivekanandacollegealipurduar.ac.in|1985||566,571,573,574,601,606,611,613
C-44803|U-0581|The Indian College of Arts and Draftsmanship|Kolkata|affiliated|university|http://www.indianartcollege.com|1893||675
C-35001|U-0582|FoIRDM, Ramakrishna Mission Vivekananda University|South 24 Parganas|centre|private|http://www.rkmvu.ac.in|2009||
C-44790|U-0583|Achhruram Memorial College|Purulia|affiliated|local|http://www.amcollege.ac.in|1975||712,718,719,721-724,727-729,738,744,745,749,751,752
C-44630|U-0583|Ananda Marg College|Purulia|affiliated|private|http://www.anandamargacollege.org|1966||712,722,724,738
C-44789|U-0583|Arsha College|Purulia|affiliated|private|http://arshacollege.org|2009||712,718,720-722,724,728,729,738,749
C-44724|U-0583|Balarampur College|Purulia|affiliated|central|http://www.balarampurcollege.in|1985||712,718,721-724,727-729,733,744,745,749,751,752
C-44659|U-0583|Bandwan Mahavidyalaya|Purulia|affiliated|aided|http://www.bandwanmahavidyalaya.com|2010||
C-44679|U-0583|Barabazar Bikram Tudu Memorial College|Purulia|affiliated|aided|http://www.bbtmc.co.in|2006||718
C-44661|U-0583|Bengal Institute of Science & Technology|Purulia|affiliated|private|http://www.bistpurulia.org|2001||731
C-44655|U-0583|Bikramjeet Goswami Memorial College|Purulia|affiliated|state|http://www.bgmcollegejoypur.in|2009||717,739,743,749
C-44694|U-0583|Chitta Mahato Memorial College|Purulia|affiliated|aided|http://www.chittamahatomemorialcollege.ac.in|2010||712
C-52909|U-0583|Chunaram Gobinda Memorial Government College|Purulia|affiliated|state|http://www.ggdcm.ac.in|2015||718,721,727,728,730,738,748,749,752
C-44713|U-0583|J.K.College|Purulia|constituent|aided|http://jkcprl.ac.in|1948||712,718-724,726-729,733,738,744,745,748-752
C-44705|U-0583|Kashipur Michael Madhusudan Mahavidyalaya|Purulia|affiliated|local|http://www.kashipurmmm.org|2000||712,718,719,721,722,724,727,728,730,735,737,738,744
C-44770|U-0583|Kotshila Mahavidyalaya|Purulia|affiliated|state|http://www.kotshilamahavidyalaya.ac.in|2010||712,718,721,724
C-44646|U-0583|Mahatma Gandhi College|Purulia|affiliated|aided|http://www.mahatmagandhicollegelalpur.ac.in|1981||712,718-722,724,727-729,733,734,738,752
C-44642|U-0583|Manbhum Mahavidyalaya|Purulia|constituent|aided|http://manbhummv.ac.in|1986||713,728,730,745-747,749,751
C-44688|U-0583|Netaji Subhas Ashram Mahavidyalaya|Purulia|affiliated|local|http://www.nsamsuisa.org.in|1985||712,714,728
C-44760|U-0583|Nistarini College|Purulia|affiliated|aided|http://www.nistarinicollege.ac.in|1957||712-714,719-722,724,725,727-729,737,738,740,742,743,745,749,751
C-44628|U-0583|Panchokot Mahavidyalaya|Purulia|affiliated|aided|http://www.panchakotmv.ac.in|2000||712,718,721-724,727-729,733,734,738,744-746,749,751,752
C-44692|U-0583|Raghunathpur College|Purulia|affiliated|state|https://raghunathpurcollege.ac.in/|1961||712,713,715,732,733,736,738,741
C-44640|U-0583|Ramananda Centenary College|Purulia|affiliated|aided|http://ramanandacentenarycollege.in|1971||712,719,720,722,724,728,738,745,749,751,752
C-44721|U-0583|Santaldih College|Purulia|affiliated|local|http://santaldihcollege.ac.in|2008||712,718,721,724,728,729
C-50001|U-0583|Sitaram Mahato Memorial College|Purulia|affiliated|state|https://smmcollege.ac.in/|2013||712,716,718,720-722,724,727-729
C-64020|U-0586|Aastha Nursing Institute|Murshidabad|affiliated|private|http://asthanursinginstitute.org|2020||827
C-70087|U-0586|ABS Academy of Nursing and Health Sciences|Paschim Bardhaman|affiliated|private|http://www.absacademy.com|2022||827
C-70178|U-0586|Adan Institute of Nursing Science|Darjeeling|affiliated|private|http://www.adaninstituteofnursingscience.com|2022||827
C-74145|U-0586|Agnibina College of Pharmacy|Murshidabad|affiliated|private|https://agnibinapharmacollege.com/|2023||817
C-69416|U-0586|Agragati Institute of Health Sciences Nursing Education Unit|Howrah|affiliated|private|https://www.aihs.in/|2022||827
C-74575|U-0586|Alex Institute of Nursing|Purba Bardhaman|affiliated|private|https://www.alexnursinginstitute.in/|2022||
C-16448|U-0586|Ali Yabar Jung National Institute of Hearing Handicapped|Kolkata|affiliated|central|http://www.ayjnihh.nic.in|1983||808
C-16390|U-0586|All India Institute of Hygiene and Public Health|Kolkata|affiliated|central|http://aiihph.gov.in|1932||
C-66355|U-0586|Anindita Institute of Nursing|Paschim Medinipur|affiliated|aided|https://ainonline.org.in/|2021||
C-66396|U-0586|Antara Institute of Health Sciences|South 24 Parganas|affiliated|private|http://www.antaraglobal.org|2016||
C-16417|U-0586|Apollo College of Nursing|Kolkata|affiliated|private|http://www.apollohospitals.com|2008||827
C-74610|U-0586|Ashok Nilay Prabhabasu Paramedical College|South 24 Parganas|affiliated|private|http://www.ashoknilay.in|2024||809,825,826
C-16413|U-0586|B M Birla College of Nursing|Kolkata|affiliated|private|http://www.bmb.ckbirlahospitals.com|2003||827
C-66394|U-0586|B P Poddar and Parvati Devi Academy of Nursing|Kolkata|affiliated|private|http://www.bppoddarnursing.com|2021||827
C-67849|U-0586|B P Poddar and Parvati Devi Foundation for Education|Kolkata|affiliated|private|http://www.bppoddarfoundation.com|2022||809,812,816,822,825,826
C-16386|U-0586|Bankura Sammilani Medical College|Bankura|affiliated|state|http://www.bsmedicalcollege.org.in|1956||829
C-67878|U-0586|Barackpore College of Education|North 24 Parganas|affiliated|private|http://www.bceweb.in|2021||816
C-68907|U-0586|Barasat Government Medical College and Hospital, Barasat|North 24 Parganas|affiliated|state|https://barasatgmch.ac.in/|2021||829
C-65742|U-0586|Basumati Institute of Nursing|Murshidabad|affiliated|private|http://basumatiinstituteofnursing.co.in/|2021||
C-76589|U-0586|BCDA College of Paramedical Science|North 24 Parganas|affiliated|private|http://bcdaparamedical.co.in|2025||
C-74968|U-0586|Bcet Institute of Nursing Sciences|Paschim Bardhaman|affiliated|private|http://www.binsdgp.ac.in|2023||827
C-74747|U-0586|Belarani Institute of Medical Science|Bankura|affiliated|private|https://pharmacy.belarani.com/|2019||
C-65494|U-0586|Belarani Institute of Nursing|Bankura|affiliated|private|http://www.nursing.belarani.com|2021||827
C-67877|U-0586|Belarani Institute of Paramedical and Allied Sciences|Bankura|affiliated|private|https://paramedical.belarani.com/|2021||820,822,825
C-65200|U-0586|Belur Sramajibi Swasthya Prakalpa Samity|Howrah|affiliated|private|http://sramajibi.com|2020||820
C-16398|U-0586|Bengal Homoeopathic Medical College & Hospital|Purba Bardhaman|affiliated|aided|http://www.bhmch.org|1980||811
C-42664|U-0586|Bengal Institute of pharmaceutical Sciences|Nadia|affiliated|private|http://www.bips.co.in|2006||817
C-65201|U-0586|Benoy Chowdhury Memorial and Health Research Institute|Paschim Bardhaman|affiliated|private|http://www.bcmhri.org|2019||812,814,822
C-68202|U-0586|Bhagwangola Nursing Institute|Murshidabad|affiliated|private|http://www.bninursinginstitute.com|2022||827
C-69954|U-0586|Birbhum Institute of Nursing|Birbhum|affiliated|private||2022||827
C-16445|U-0586|Birbhum Vivekananda Homoeopathic Medical College & Hospital|Birbhum|affiliated|aided|http://www.bvhmch.com|1972||811
C-65830|U-0586|Bishnupur Public School and College of Nursing|Bankura|affiliated|private|https://nursing.bimsc.org/|2021||827
C-16412|U-0586|Burdwan Dental College|Purba Bardhaman|affiliated|state|http://www.burdwandentalcollege.org|2003||807
C-16453|U-0586|Burdwan Homoeopathic Medical College & Hospital|Purba Bardhaman|affiliated|state|http://www.bwnhmch.com|1978||811
C-16431|U-0586|Burdwan Institute of Medical and Life Sciences|Purba Bardhaman|affiliated|private|http://www.bimls.in|2001||816
C-16374|U-0586|Burdwan Medical College|Purba Bardhaman|affiliated|state|http://www.burdwanmedicalcollege.org|1969||829
C-71475|U-0586|Burdwan Rural Medical Training and Treatment Center|Purba Bardhaman|affiliated|private|http://www.brmttc.org|2002||812,816
C-16377|U-0586|Calcutta Homoeopathic Medical College & Hospital|Kolkata|affiliated|state|http://www.chmch.in|1881||811
C-16391|U-0586|Calcutta National Medical College|Kolkata|affiliated|state|https://www.cnmckolkata.com|1948||829
C-16405|U-0586|Calcutta Unani Medical College|Kolkata|affiliated|private|http://www.calumch.org|1994||828
C-66366|U-0586|Care and Cure Institute of Nursing and Research|North 24 Parganas|affiliated|private|http://ccnr.co.in|2021||827
C-16396|U-0586|Central Research Institute of Ayurveda|Kolkata|recognised|central|http://www.cria.org|1997||
C-58409|U-0586|Charnock College of Paramedics (B.SC OTT and CCT)|Kolkata|affiliated|aided|http://www.charnockinstitute.in|2014||823,825
C-50922|U-0586|Charnock Healthcare Institute|North 24 Parganas|affiliated|private|http://www.charnockinstitute.in|2011||827
C-16423|U-0586|Charnock Hospital|Kolkata|affiliated|private|http://www.charnockinstitute.in|2009||826
C-16410|U-0586|Chittaranjan National Cancer Institute|Kolkata|recognised|central|http://www.cnci.ac.in|1987||
C-16401|U-0586|Chittaranjan Seva Sadan Sishu Sadan & College of Obstetics and Gynaecology|Kolkata|affiliated|state|http://www.csspgi.in|1974||
C-67846|U-0586|College and School of Nursing Narayana Hospital|Howrah|affiliated|aided|http://nhwbnursing.in|2012||827
C-16415|U-0586|College and School of Nursing, R N Tagore Hospital, a Unit of Asia Heart Foundation|Kolkata|affiliated|private|http://www.ahf.net.in|2005||827,841
C-16379|U-0586|College of Medicine and Sagar Dutta Hospital|North 24 Parganas|affiliated|state|http://comsdh.org.in|2010||829
C-61538|U-0586|College of Nursing ESI Hospital Asansol|Paschim Bardhaman|affiliated|state|http://www.esias.org|2017||827
C-16421|U-0586|College of Nursing, Bankura Sammilani Medical College|Bankura|affiliated|state|http://bsmedicalcollege.org.in|2009||827,841
C-16439|U-0586|College of Nursing, Calcutta National Medical College|Kolkata|affiliated|state|http://www.cnmc.com|2010||841
C-16434|U-0586|College of Nursing, Command Hospital|Kolkata|affiliated|central|https://echs.gov.in|2010||827
C-16452|U-0586|College of Nursing, ID & BG Hospital|Kolkata|affiliated|state|http://wbhealth.gov.in|2011||827,841
C-16380|U-0586|College of Nursing, Medical College|Kolkata|affiliated|state|https://www.medicalcollegekolkata.in|2006||827,841
C-16422|U-0586|College of Nursing, Midnapore Medical College|Paschim Medinipur|affiliated|state|http://www.midnaporemch.org|2010||827
C-16376|U-0586|College of Nursing, N R S Medical College|Kolkata|affiliated|state|http://www.wbuhs.ac.in|2008||827,841
C-16384|U-0586|College of Nursing, NIOH|Kolkata|affiliated|private|http://www.nioh.in|2001||827
C-16397|U-0586|College of Nursing, North Bengal Medical College|Darjeeling|affiliated|state|http://www.wbhealth.gov.in|2009||827,841
C-16442|U-0586|College of Nursing, R G Kar Medical College|Kolkata|affiliated|state|https://www.grkmch.in|2008||827,841
C-16395|U-0586|College of Physiotherapy, Peerless Hospital|Kolkata|affiliated|private|http://www.peerlesshospital.com|2006||816
C-16409|U-0586|Command Hospital|Kolkata|affiliated|central|http://www.commadhospital.in|1863||
C-61545|U-0586|Coochbehar Government Medical College Hospital|Cooch Behar|affiliated|state|http://www.mjnmch.ac.in|2018||829
C-16378|U-0586|D N De Homoeopathic Medical College & Hospital|Kolkata|affiliated|state|https://www.dndeofficial.org|1927||811
C-64121|U-0586|Deben Mahata Government Medical College and Hospital|Purulia|affiliated|state|http://www.dmgmch.edu.in|2018||
C-68185|U-0586|Deepsikha Nursing Institute|Purulia|affiliated|aided|https://dninursing.in|2022||827
C-67876|U-0586|Desun Hospital, Kolkata|Kolkata|affiliated|private|http://www.desunacademy.com|2021||809,825
C-77266|U-0586|Desun Nursing School and College (A Unit of Desun Health City Foundation)|Jalpaiguri|affiliated|private|https://www.desunnursing.in/siliguri/|2024||
C-64943|U-0586|Desun Nursing School and Desun College of Nursing|North 24 Parganas|affiliated|aided|https://desunnursing.in|2011||827
C-61428|U-0586|Diamond Harbour Government Medical College and Hospital|South 24 Parganas|affiliated|state|http://www.dhgmc.edu.in|2018||829
C-66364|U-0586|Disha Nursing Institute|Bankura|affiliated|aided|http://www.dishanursinginstitute.in|2021||827
C-66368|U-0586|Dishari Institute of Nursing Science|Malda|affiliated|aided|http://www.dinsmalda.com|2021||821
C-68051|U-0586|Dishari Institute of Paramedical and Allied Health Science|South 24 Parganas|affiliated|private|http://www.dishariparamedical.org|2021||812,814,816,819
C-72159|U-0586|Dishari Institute of Paramedical and Allied Health Science Malda|Malda|affiliated|private|https://dipahsmalda.org|2023||812,816,825
C-74702|U-0586|Dooars Institute of Pharmaceutical Sciences and Research|Cooch Behar|affiliated|private|http://www.dipsarwb.com|2024||
C-16387|U-0586|Dr B C Roy Post Graduate Institute of Peadiatric Sciences|Kolkata|affiliated|state|http://wbhealth.gov.in|1967||
C-68053|U-0586|DR Kadambini Ganguly Institute of Nursing|North 24 Parganas|affiliated|private|http://kadambiniganguly.in|2022||827
C-16375|U-0586|Dr. R Ahmed Dental College|Kolkata|affiliated|state|http://www.radch.edu.in|1920||807
C-65202|U-0586|DSMS College of Health Care Management|Paschim Bardhaman|affiliated|private|https://www.dsmsindia.org|2010||
C-16373|U-0586|DSMS College of Healthcare Management - in association with CMRI|Kolkata|affiliated|private|http://www.dsmsindia.com|1990||
C-66357|U-0586|DSMS Institute of Nursing|Paschim Bardhaman|affiliated|private|https://www.dsmsnursing.com|2021||
C-16381|U-0586|Duargapur Paramedical Institute|Purba Bardhaman|affiliated|private|http://www.paramedicalcollege.org|2002||809,815,816
C-68201|U-0586|Dubrajpur Nursing and Medical Research Institute|Birbhum|affiliated|private|http://www.dnmri.in|2022||
C-16426|U-0586|E S I, Joka|South 24 Parganas|affiliated|central|http://www.esi-pgimsrkolkata.org|2011||829
C-74520|U-0586|East West Institute of Medical Sciences and Reseasrch|Purba Bardhaman|affiliated|university|http://eastwestedu.org|2024||829
C-67874|U-0586|Elite Institute of Nursing Sciences|Paschim Bardhaman|affiliated|private|http://eins.org.in|2021||827
C-74723|U-0586|Elitte College of Health Science|North 24 Parganas|affiliated|private|http://www.echs.ac.in|2023||809,812
C-74705|U-0586|Falta JIS Nursing Institute|South 24 Parganas|affiliated|private|http://www.faltajisnursinginstitute.org|2021||827
C-73105|U-0586|Gani Nursing Institute|Hooghly|affiliated|private|http://www.ganinursing.com|2022||827
C-16441|U-0586|Genesis Institute of Management and Technology|South 24 Parganas|affiliated|private|http://www.gimt.co|2009||
C-65824|U-0586|Gitanjali Institute of Nursing|Birbhum|affiliated|aided|https://gitanjalicn.in/|2021||
C-66369|U-0586|Global Hiramoni Memorial Nursing Institution|Nadia|affiliated|private|http://www.ghm.org.in|2021||827
C-75778|U-0586|Global Institute of Health Science|Purba Bardhaman|affiliated|private|http://www.giihs.org.in|2025||
C-68055|U-0586|Glorious Institute of Nursing|Birbhum|affiliated|private|https://ginursing.in/|2022||827
C-66395|U-0586|Gokul Institute of Nursing|North 24 Parganas|affiliated|private|https://www.gokulnursing.org/|2021||827
C-64898|U-0586|Gouri Devi Institute of Medical Sciences and Hospital|Paschim Bardhaman|affiliated|private|http://www.gimsh.in|2016||829
C-71958|U-0586|Government College of Nursing|Kalimpong|affiliated|state|https://www.wbhealth.gov.in/|2021||827,841
C-67615|U-0586|Government College of Nursing District Hospital Howrah|Howrah|affiliated|university|https://wbuhs.ac.in/Affiliated%20Courses/govt-college-of-nursing-district-hospital-howrah/|2020||827
C-66353|U-0586|Government College of Nursing Kharagpur S D Hospital|Paschim Medinipur|affiliated|state|http://gconkgp.in|2021||827
C-67575|U-0586|Government College of Nursing Murshidabad Medical College and Hospital|Murshidabad|affiliated|state|http://www.msdmch.org|2017||827
C-67200|U-0586|Government College of Nursing Rampurhat|Birbhum|affiliated|state|https://www.wbhealth.gov.in/|2021||
C-66361|U-0586|Govt College of Nursing Diamond Harbour Medical College Diamond Harbour Health District|South 24 Parganas|affiliated|state|http://www.dhgmc.edu.in|2021||
C-67316|U-0586|Govt College of Nursing Serampore Walsh SD SS Hospital|Hooghly|affiliated|state|http://www.na|2021||827
C-67296|U-0586|Govt College of Nursing Suri Sadar Hospital Suri|Birbhum|affiliated|state|http://www.wbuhs.ac.in|2021||
C-67400|U-0586|Govt College of Nursing Uluberia S D Hospital|Howrah|affiliated|state|https://sccgmch.ac.in/|2018||827
C-16440|U-0586|Govt. College of Nursing, Burdwan Medical College|Purba Bardhaman|affiliated|state||2008||827,841
C-66365|U-0586|Govtcollege of Nursing College of Medicine Sagore Dutta Hospital|North 24 Parganas|affiliated|state|http://www.comsdh.org.in|2021||
C-16436|U-0586|Guru Nanak Institute of Dental Sciences & Research|North 24 Parganas|affiliated|private|http://www.gnidsr.ac.in|2003||807
C-73740|U-0586|Gurukul Institute of Nursing|North 24 Parganas|affiliated|private||2024||827
C-16437|U-0586|Haldia Institute of Dental Sciencess and Research|Purba Medinipur|affiliated|private|http://www.hidsar.in|2007||807
C-16444|U-0586|Haldia Institute of Health Sciences|Purba Medinipur|affiliated|private|http://www.hihshaldia.in|2003||
C-60107|U-0586|Haldia Institute of Pharmacy|Purba Medinipur|affiliated|private|http://www.hiphaldia.ac.in|2018||817
C-66363|U-0586|Himalayan Nursing College and Himalayan Nursing School|Darjeeling|affiliated|private|http://hncsiliguri.org/|2021||
C-61542|U-0586|HLG Institute|Paschim Bardhaman|affiliated|private|http://www.higinstitute.com|2018||809,814,818,821
C-70736|U-0586|HLG Institute of Nursing|Paschim Bardhaman|affiliated|private|http://www.hlginstituteofnursing.com|2022||
C-57119|U-0586|ICARE Institute of Medical Sciences and Research, Haldia, West Bengal|Purba Medinipur|affiliated|private|http://www.icaremedicalcollege.in|2010||829
C-66356|U-0586|Ideal Institute of Nursing|Nadia|affiliated|private|http://www.iinkalyani.org|2021||827
C-16419|U-0586|Institute of Biomedical Sciences|Purba Bardhaman|affiliated|private|http://www.ibsburdwan.in|2010||812
C-16446|U-0586|Institute of Child Health|Kolkata|affiliated|aided|http://www.ichcalcutta.org|1953||
C-16429|U-0586|Institute of Genetic Medicine & Genomic Science|North 24 Parganas|affiliated|private|http://www.igmgs-india.com|2009||
C-70813|U-0586|Institute of Neurosciences, Kolkata|Kolkata|affiliated|private|https://neurokolkata.org/|2023||814,816
C-16394|U-0586|Institute of Paramedical and Therapeutic Sciences and Technology|Purba Bardhaman|affiliated|private|http://www.iptst.in|2002||816
C-16406|U-0586|Institute of Pharmacy|Jalpaiguri|affiliated|state|http://iopj.wbhealth.gov.in|1949||817
C-16456|U-0586|Institute of Post Graduate Ayurvedic Education & Research|Kolkata|affiliated|state|http://wbhealth.gov.in|1921||
C-16428|U-0586|Institute of Post Graduate Medical Education & Research|Kolkata|affiliated|state|http://www.ipgmer.gov.in|1957||
C-68054|U-0586|International Institute of Hospital Management and Allied Health Sciences|Nadia|affiliated|aided|http://www.iihmahs.in|2020||
C-61324|U-0586|International Institute of Nursing and Research|Nadia|affiliated|private|http://www.iinr.in|2018||827,841
C-72535|U-0586|International Institute of Pharmaceutical Science and Research|Nadia|affiliated|private|http://www.iipsr.org|2022||817
C-63356|U-0586|IQ City Institute of Nursing Sciences|Paschim Bardhaman|affiliated|private|http://www.iqcitynursingcollege.in|2015||827
C-71493|U-0586|IQ City Institute of Pharmaceutical Sciences|Paschim Bardhaman|affiliated|private|https://pharmacy.iqcity.in/|2023||
C-57101|U-0586|IQ City Medical College|Paschim Bardhaman|affiliated|private|http://www.iqcitymedicalcollege.in|2013||829
C-16408|U-0586|J B Roy Ayurvedic Medical College & Hospital|Kolkata|affiliated|state|https://jbrsamch.org.in|1916||806
C-60105|U-0586|Jagannath Gupta Institute of Medical Sciences and Hospital|South 24 Parganas|affiliated|private|http://www.jimsh.org|2016||
C-76778|U-0586|Jagannath Gupta Institute of Medical Sciences and Hospital, North Kolkata|North 24 Parganas|affiliated|private|https://jimsh-nk.org/|2025||
C-61222|U-0586|Jagannath Gupta Institute of Nursing Sciences|South 24 Parganas|affiliated|private|http://www.jimsh.org|2017||827
C-75645|U-0586|Jagannath Gupta Institute of Pharmacy|South 24 Parganas|affiliated|private|https://www.jimsh.org/pharmacycollege/index.html|2024||
C-74909|U-0586|Jakir Hossain Medical College and Research Institute|Murshidabad|affiliated|private|http://www.jhmcri.com|2024||829
C-68889|U-0586|Jalpaiguri Government Medical College and Hospital|Jalpaiguri|affiliated|state|http://www.jgmch.edu.in|2022||
C-68910|U-0586|Jhargram Government Medical College and Hospital|Jhargram|affiliated|state|https://www.jgmch.ac.in/|2021||
C-64394|U-0586|Jiaganj School and College of Nursing|Murshidabad|affiliated|private|http://www.jsnursing.com/|2018||827
C-70912|U-0586|JMN Medical College|Nadia|affiliated|private|https://www.jmnmedicalcollege.org.in|2023||829
C-16383|U-0586|K P C medical College|Kolkata|affiliated|private|http://www.kpcmedicalcollege.in|2007||829
C-66358|U-0586|Kabiguru Nursing Institute|Birbhum|affiliated|aided||2021||827
C-70088|U-0586|Kalna Nursing Institute|Purba Bardhaman|affiliated|private|http://kalnani.org|2021||827
C-16385|U-0586|Kharagpur Homoeopathic Medical College & Hospital|Paschim Medinipur|affiliated|aided|http://www.kharagpurhomoeopathicmedicalcollege.com|1971||811
C-64899|U-0586|Kothari Institute of Nursing|Kolkata|affiliated|private||||
C-67851|U-0586|Krishna Nursing Institute|Nadia|affiliated|private|https://krishnanursinginstitute.in/|2022||827
C-73942|U-0586|Krishnanagar Institute of Medical Science|Nadia|affiliated|private|https://kimsmh.in/|2024||
C-68895|U-0586|Kshudiram Bose Institute of Health Education and Research|Purba Medinipur|affiliated|aided|http://kbiher.in|2022||809,816,820,822,825
C-58881|U-0586|Kusum Devi Sunderlal Dugar Jain Dental College and Hospital|Kolkata|affiliated|private|http://www.ksdjaindentalcollege.edu.in|2011||
C-65772|U-0586|M.R. Institute of Nursing|North 24 Parganas|affiliated|private|http://www.mrin.co.in|2021||827
C-16443|U-0586|Maa Sarada College of Nursing|Kolkata|affiliated|aided|http://www.rkmsevapratisthan.org|2005||827,841
C-61535|U-0586|Maa Sarada Institute of Nursing|Paschim Bardhaman|affiliated|private|http://www.msin.setgoi.ac.in|2017||827
C-16402|U-0586|Mahesh Bhattacharya Homoeopathic Medical College & Hospital|Howrah|affiliated|state|http://www.mbhmch.org|1967||811
C-67317|U-0586|Malda Paramedical College|Malda|affiliated|private|http://maldaparamedicalcollege.com/|2021||816,820,824,825
C-16407|U-0586|Maldah Medical College|Malda|affiliated|state|http://www.maldamedicalcollege.com|2010||829
C-64021|U-0586|Manmohini Academic Institution|Murshidabad|affiliated|private|https://nursingmai.org/|2020||827
C-70305|U-0586|Marina Institute of Nursing|Jalpaiguri|affiliated|private|https://marinainstitute.org.in/|2023||827
C-66359|U-0586|Matangini Govt College of Nursing Purba Medinipur District Hospital Tamluk|Purba Medinipur|affiliated|state||2021||827
C-68048|U-0586|Mathura Nath Memorial Nursing Institution|Alipurduar|affiliated|private|http://www.mnmnursingcollege.com|2022||823
C-16424|U-0586|Medical College|Kolkata|affiliated|state|http://www.medicalcollegekolkata.in|1835||829
C-70869|U-0586|Medisky Nursing Institute|Hooghly|affiliated|private|https://mediskynursing.com|2022||827
C-74326|U-0586|Meditech Nursing Institute|Purba Bardhaman|affiliated|private|http://www.mcrs.in|2022||827
C-16388|U-0586|Metropolitan Homoeopathic Medical College & Hospital|North 24 Parganas|affiliated|private|http://www.metropolitanhmch.co.in|1972||811
C-16411|U-0586|Midnapore Homoeopathic Medical College & Hospital|Paschim Medinipur|affiliated|state|http://www.mhmch.org|1945||811
C-16404|U-0586|Midnapore Medical College|Paschim Medinipur|affiliated|state|http://midnaporemmc.ac.in|2004||829
C-67893|U-0586|Minerva School and College of Nursing|Nadia|affiliated|private|https://minervanusing.com/|2017||827
C-68892|U-0586|Misra Nursing Institute of Asansol|Paschim Bardhaman|affiliated|private|http://www.mniawb.co.in|2022||827
C-68888|U-0586|Mother Mary Institute of Nursing|North 24 Parganas|affiliated|private|https://www.mmin.co.in|2022||827
C-69417|U-0586|Mother Rijiya Institute of Nursing|North 24 Parganas|affiliated|private|https://mrin.org.in/|2022||827
C-65773|U-0586|Mother Teresa Institute of Nursing|North 24 Parganas|affiliated|private|http://motherterasai.in|2021||827
C-16451|U-0586|MRCC College of Physiotherapy|Paschim Medinipur|affiliated|private|http://www.mrccedu.in|1983||816
C-65205|U-0586|Mrinalini Devi College of Nursing|Birbhum|affiliated|aided|http://www.mrinalinidevicollegeofnursing.org|2004||
C-77928|U-0586|Muktadhara Institute of Medical Science|Bankura|affiliated|private||||
C-77890|U-0586|Muktadhara Nursing Institution|Bankura|affiliated|private||||
C-47719|U-0586|Murshidabad Medical College and Hospital|Murshidabad|affiliated|state|http://www.msdmch.org|2010||829
C-67848|U-0586|Murshidabad Nursing Institute|Murshidabad|affiliated|private|https://murshidabadnursinginstitute.in/|2022||
C-16425|U-0586|N R S Medical College|Kolkata|affiliated|state|http://www.nrsmc.edu.in|1948||826,829
C-68715|U-0586|Nakshatra Institute of Nursing|Bankura|affiliated|private|http://www.nakshatrain.com|2022||827
C-67847|U-0586|Nalanda Nursing Institute|Paschim Bardhaman|affiliated|private|https://nninursing.in|2022||827
C-16392|U-0586|National Institute of Homoeopathy|North 24 Parganas|affiliated|central|http://www.nih.nic.in|1975||811
C-16399|U-0586|National Institute of Locomotor Disabilities|Kolkata|affiliated|central|http://www.niohkol.nic.in|1978||814,816,821
C-69314|U-0586|Navjeevan College of Nursing|Darjeeling|affiliated|private|https://www.navjeevancollegeofnursing.org|2021||818
C-71016|U-0586|Nawjan Institute of Nursing|North 24 Parganas|affiliated|private|http://nawjangroupofinstitutes.in|2023||
C-19291|U-0586|Neotia Academy Nursing Training Institute|Kolkata|affiliated|private|http://www.neotiaacademy.com|2011||827
C-16393|U-0586|Netai Charan Chakraborty Homoeopathic Medical College & Hospital|Howrah|affiliated|aided|http://www.ncchmchospital.in|1983||
C-65821|U-0586|NH Rabindranath Tagore International Institute of Cardiac Sciences|South 24 Parganas|affiliated|private|http://www.narayanahealth.org|2000||818
C-69211|U-0586|Nilachal Institute of Nursing and Health Sciences|Nadia|affiliated|private|http://www.nilachalinhs.co.in|2022||827
C-16454|U-0586|Nopany Institute of healthcare Studies|Kolkata|affiliated|private|http://www.nihs.ac.in|2004||816
C-16435|U-0586|North Bengal Dental College|Darjeeling|affiliated|state|https://www.nbdch.ac.in/|1990||807
C-16414|U-0586|North Bengal Medical College|Darjeeling|affiliated|state|http://www.nbmch.ac.in|1968||829
C-70798|U-0586|NSHM Institute of Nursing|Paschim Bardhaman|affiliated|private|https://www.nshm.com|2023||827
C-74711|U-0586|NSHM Institute of Pharmaceutical Technology, Durgapur|Paschim Bardhaman|affiliated|private|http://www.nshm.com|2024||
C-65829|U-0586|NSMS Nursing Institute|Paschim Bardhaman|affiliated|private|http://www.nsmsnursing.com|2021||827
C-59380|U-0586|Oriental Institute of Health Sciences|Purba Bardhaman|affiliated|private|http://www.oihs.edu.in|2017||
C-68050|U-0586|Panchkot Institute of Nursing|Purulia|affiliated|private|http://pionpurulia.org|2019||
C-74701|U-0586|Pandaveswar Institute of Health and Allied Sciences|Paschim Bardhaman|affiliated|private|https://pihas.in/|2024||812,815,816
C-16400|U-0586|Peerless College of Nursing|Kolkata|affiliated|private|http://www.peerlesshospital.com|2006||827
C-74922|U-0586|PKG Medical College|Kolkata|affiliated|private|http://pkgmedicalcollege.in|2023||
C-76807|U-0586|PKG Nursing College|Kolkata|affiliated|private|http://www.pkgnursingcollege.in|2024||
C-68897|U-0586|Prafulla Chandra Sen Government Medical College and Hospital|Hooghly|affiliated|state|http://www.pcsgmch.ac.in|2022||829
C-70807|U-0586|Pragati Nursing College and Pragati Nursing School|Darjeeling|affiliated|private|http://www.pncsiliguri.in|2022||827
C-66636|U-0586|Pramoth Nath Das Academy of Nursing|Paschim Bardhaman|affiliated|private|https://pndasnursing.org|2021||827
C-16432|U-0586|Pratap Chandra Memorial Homoeopathic Medical College & Hospital|Kolkata|affiliated|private|http://www.pcmhhc.org|1926||811
C-68052|U-0586|Pratima Institute of Nursing and Health Science|Paschim Medinipur|affiliated|private|http://www.pratimanursingcollege.com|2021||827
C-64942|U-0586|Priyamvada Birla Institute of Nursing|North 24 Parganas|affiliated|private|http://pbin.co.in|2019||827
C-69955|U-0586|Purnadisha Nursing Training Institute|Purulia|affiliated|private|http://www.pnti.in|2022||
C-70879|U-0586|Queensland Academy of Nursing|Howrah|affiliated|aided|http://www.queeenslandnursingacademy.in|2023||818
C-16416|U-0586|R G Kar Medical College|Kolkata|affiliated|state|https://www.rgkarmch.in|1916||829
C-61429|U-0586|Raiganj Government Medical College and Hospital|Uttar Dinajpur|affiliated|state|http://www.raiganjgmch.org|2019||
C-67875|U-0586|Raipur Rabindra Vivek Nursing Institute|Purba Bardhaman|affiliated|private|https://rrvni.org/|2022||818
C-16447|U-0586|Rajib Gandhi Memorial Ayurvedic Medical College & Hospital|North 24 Parganas|affiliated|aided|https://www.rgmach.org/|2002||806
C-16450|U-0586|Ramkrishna Mission Seva Pratisthan and Vivekananda Institute of Medical Sciences|Kolkata|affiliated|private|http://www.vimsrkmsp.org|1963||816,818
C-61539|U-0586|Rampurhat Government Medical College|Birbhum|affiliated|state|http://www.rampurhatgmch.edu.in|2018||829
C-65827|U-0586|Rampurhat Nursing Institution|Birbhum|affiliated|private|https://rnibirbhum.in|2019||827
C-76553|U-0586|Raniganj Institute of Medical Science|Paschim Bardhaman|affiliated|private|http://rimsdh.in|2025||
C-69313|U-0586|Rashbehari Pharmaceutical Institute|Purba Medinipur|affiliated|private|https://rashbeharipharma.in/|2022||817
C-65822|U-0586|Rasulpur Protik Nursing Institution|Bankura|affiliated|private|http://www.rpninstitution.com|2021||827
C-68190|U-0586|Ravel Institute of Nursing|North 24 Parganas|affiliated|private|http://www.ravelinstitute.com|2022||827
C-64393|U-0586|Royal College of Nursing|Paschim Bardhaman|affiliated|aided|http://www.royalnursing.in|2020||827
C-65826|U-0586|Sainthia Nursing Institute|Birbhum|affiliated|private|https://www.snibirbhum.in|2019||827
C-70593|U-0586|Salboni Institute of Nursing|Paschim Medinipur|affiliated|private|http://www.salboniin.org|2022||827
C-65825|U-0586|Samajkalyan Nursing Institute|Purba Medinipur|affiliated|private|http://www.skni.ac.in|2021||827
C-70816|U-0586|Samriddhi Institute of Nursing|Purba Bardhaman|affiliated|private|http://www.sionbwn.com|||
C-76788|U-0586|Sanaka Institute of Dental Sciences|Paschim Bardhaman|affiliated|private|https://sids.setgoi.ac.in|2025||
C-67852|U-0586|Sanjoy Memorial Academy of Nursing and Research|Nadia|affiliated|private|http://www.smanr.co.in/|2022||827
C-66352|U-0586|Santiniketan Government College of Nursing|Birbhum|affiliated|state|https://wbuhs.ac.in|2021||827
C-67196|U-0586|Santiniketan Medical College|Birbhum|affiliated|private|https://smcbangla.com/|2021||
C-66354|U-0586|Santiniketan Nursing Institute|Birbhum|affiliated|private|https://santiniketannursing.in|2021||827
C-69953|U-0586|Santiniketan Paramedical College|Birbhum|affiliated|aided|https://spcbengal.in/|2022||
C-67873|U-0586|Sarat Chandra Chattopadhyay Government Medical College and Hospital, Uluberia, Howrah|Howrah|affiliated|state|https://sccgmch.ac.in/|2021||829
C-74574|U-0586|Sarojini Institute of Nursing|Bankura|affiliated|private|http://sarojininursing.in|2022||827
C-76545|U-0586|SBSF College of Pharmacy|Purba Bardhaman|affiliated|private|http://www.sbsfcollegeofpharmacy.in|2025||
C-16455|U-0586|School of Tropical Medicine|Kolkata|affiliated|state|http://www.stmkolkata.org|1928||820
C-65820|U-0586|Sebabrata Institute of Nursing|Howrah|affiliated|private|http://www.sebabratanursing.com|2021||827
C-65828|U-0586|Sephali Memorial Nursing Institute|Purba Bardhaman|affiliated|private|https://sephalinursing.in/|2021||827
C-55885|U-0586|Sevayatan School of Medical Technology|Hooghly|affiliated|private|https://sevayatan.in/|2007||820
C-70306|U-0586|Seven Rangers Institute of Nursing|Hooghly|affiliated|private|https://sevenrangersnursing.com|2022||827
C-61427|U-0586|Shri Ramkrishna Institute of Medical Sciences and Sanaka Hospitals|Paschim Bardhaman|affiliated|private|http://www.srims.setgoi.ac.in|2011||
C-72198|U-0586|Siliguri Institute of Nursing|Jalpaiguri|affiliated|private|http://www.siliguriinstituteofnursing.in|2022||
C-67850|U-0586|Siliguri Paramedical College|Jalpaiguri|affiliated|private|https://www.siliguriparamedicalcollege.education/|2021||816,824,825
C-16433|U-0586|Sister Florence College of Nursing|Kolkata|affiliated|aided|http://www.sfcollegeofnursing.org|2006||827
C-77840|U-0586|SKS Medical College|Paschim Bardhaman|affiliated|private|http://www.sksmedicalcollegedurgapur.com|2026||
C-67308|U-0586|Skylark Institute of Nursing|Howrah|affiliated|private|http://www.skylarkinstitute.org|2021||
C-16449|U-0586|Sovarani Nursing College|Kolkata|affiliated|private|https://kpcmedicalcollege.in/page.php?page-id=125|2005||841
C-71836|U-0586|Spandan College of Pharmacy|Bankura|affiliated|private|http://www.spandancedu.com|2022||
C-67889|U-0586|ST Pauls College of Nursing|Hooghly|affiliated|aided|http://www.stpaulsnursing.com|2021||
C-70086|U-0586|Suncity Institute of Nursing|North 24 Parganas|affiliated|private|http://www.suncitygi.com|2021||
C-68738|U-0586|Swami Vivekananda Institute of Nursing|Purba Bardhaman|affiliated|private|http://www.svinursing.org|2022||827
C-68681|U-0586|Tamralipto Government Medical College and Hospital|Purba Medinipur|affiliated|state|http://www.tgmch.ac.in|2021||829
C-64900|U-0586|Tata Medical Centre|Kolkata|affiliated|aided|https://tmckolkata.com/in/|2011||
C-67309|U-0586|Techno India College and School of Nursing Kankinara|North 24 Parganas|affiliated|private|http://www.technoin.org|2019||827
C-73798|U-0586|TLM Institute of Health Sciences and Research|Purulia|affiliated|private|https://www.leprosymission.in/tlm-institute-of-health-sciences-research/tlm-purulia/|2024||816
C-60540|U-0586|University College of Nursing Com and JNM Hospital, WBUHS, Kalyani, Nadia|Nadia|constituent|university||||
C-16389|U-0586|Vidyasagar Institute of Health|Paschim Medinipur|affiliated|private|http://www.vihmid.org.in|2002||816,818,820
C-67634|U-0586|Vidyasagar Paramedical Institute|Nadia|affiliated|aided|http://vidyasagarparamedinstitute.com/|2021||820
C-68923|U-0586|Vivekananda Nursing Institute|Purba Medinipur|affiliated|private|http://www.vivekanandanursing.org|2022||827
C-65199|U-0586|Vivodhananda Saraswati Nursing Institute|North 24 Parganas|affiliated|aided|http://vsnursingcollege.org|2020||827
C-16430|U-0586|W B Govt College of Nursing, SSKM Hospital Campus|Kolkata|affiliated|state|https://www.ipgmer.gov.in|1974||827,841
C-16403|U-0586|Woodlands College of Nursing|Kolkata|affiliated|private|http://www.woodlandshospital.in|2009||827
C-71472|U-0586|Yoga Shri Yoga and Naturopathy Govt Medical College and Hospital|Howrah|affiliated|state||2023||813
C-70882|U-0586|Zenith Institute of Nursing Sciences|North 24 Parganas|affiliated|private|http://www.zenithinstitut.org.in|2023||827
C-19079|U-0588|AMIK Institute of Management Science & Technology|Purba Bardhaman|recognised|private|http://www.amikinstitute.org|2006||877
C-19063|U-0588|Bajkul Milani Mahavidyalaya|Purba Medinipur|affiliated|state|http://www.bajkulcollege.org|1964||847,849,852,853,856,859-863,878,888,890,891,893,895,898,901,903
C-19057|U-0588|Belda College|Paschim Medinipur|affiliated|state|http://www.beldacollege.ac.in|1963||847,849,852,853,856,859,861-863,869,878
C-61894|U-0588|Bengal Institute of Business Studies|Kolkata|affiliated|private|http://www.bibs.co.in|2008||
C-19076|U-0588|Bhatter College|Paschim Medinipur|affiliated|state|https://bhattercollege.ac.in/|1963||847,849,852,853,856,859-862,868,878,891,893,895,898,901
C-19106|U-0588|Chaipat Saheed Pradyot Bhattacharya Mahavidyalaya|Paschim Medinipur|affiliated|aided|http://www.chaipatspbmahavidyalaya.ac.in|2007||847,849,853,856,862
C-19082|U-0588|Chandrakona Vidyasagar Mahavidyalaya|Paschim Medinipur|affiliated|state|http://www.chandrakonavm.ac.in|1985||847,849,852,853,856,860,862,878,891,893,898,901
C-19090|U-0588|Debra Thana Sahid Kshudiram Smriti Mahavidyalaya|Paschim Medinipur|affiliated|state|http://debracollege.ac.in/|2006||847,849,852,853,856,860-862,867,878,883,888,891,892,898,901
C-19071|U-0588|Deshapran Mahavidyalaya|Purba Medinipur|affiliated|state|https://www.deshapranmahavidyalaya.edu.in|2010||847,849,852,853,856,862
C-75316|U-0588|Durgapur Institute of Paramedical Science|Paschim Bardhaman|affiliated|state|http://www.dipscollege.org|2011||874
C-48349|U-0588|Eastern Institute for Integrated Learning in Management|Kolkata|affiliated|private|http://www.eiilm.co.in|1995||865
C-19107|U-0588|Egra Sarada Shashi Bhusan College|Purba Medinipur|affiliated|aided|http://www.egrassbcollege.ac.in|1968||847,849,853,854,856,860-862,868,878,880,888
C-19080|U-0588|Garhbeta College|Paschim Medinipur|affiliated|aided|http://www.garhbetacollege.ac.in|1948||847,849,853,856,860,862,867,868,878,888,890,891,895,898,901,903
C-19050|U-0588|Gourav Guin Memorial Collegew|Paschim Medinipur|affiliated|state|http://ggmc.ac.in|2008||847,849,852,853,856,861
C-52881|U-0588|Government General Degree College at Keshiary|Paschim Medinipur|affiliated|state|http://ggdckeshiary.ac.in|2015||847,849,853,856,861,878,890,903
C-52304|U-0588|Government General Degree College Lalgarh|Jhargram|affiliated|state|http://www.lalgarhgovtcollege.org|2014||847,849,853,856,860-863,878,886,892,895
C-52305|U-0588|Government General Degree College Salboni|Paschim Medinipur|affiliated|state|https://ggdcsalboni.in|2014||847,849,862,878
C-54367|U-0588|Government General Degree College, Dantan II|Paschim Medinipur|affiliated|state|http://www.dantan2govtcollege.ac.in|2015||847,849,853,856,861,878,901
C-52906|U-0588|Government General Degree College, Gopiballavpur-II|Jhargram|affiliated|state|http://www.ggdcgopi2.ac.in|2015||847,849,853,863,896
C-54361|U-0588|Government General Degree College, Kharagpur II|Paschim Medinipur|affiliated|state|https://ggdckharagpur2.ac.in|2015||847,849,853,856,860,861,878,888,890,903
C-54448|U-0588|Government General Degree College, Mohanpur|Paschim Medinipur|affiliated|state|http://www.ggdcmohanpur.ac.in|2015||847
C-58410|U-0588|Govt. General Degree College, Narayangarh|Paschim Medinipur|affiliated|state|http://www.ngc.ac.in|2017||847,849,852,853,856,862,878,895,899
C-19049|U-0588|Haldia Government College|Purba Medinipur|affiliated|state|http://www.haldiagovtcollege.ac.in|1988||847,849,852,853,863,878,887,891,893,895,898,901,902
C-19105|U-0588|Haldia Institute of Health Sciences|Purba Medinipur|recognised|aided|http://www.hihshaldia.in|2003||883
C-19089|U-0588|Haldia Law College|Purba Medinipur|affiliated|private|http://www.hlc.in|2002||909
C-19046|U-0588|Hijli College|Paschim Medinipur|affiliated|state|http://www.hijlicollege.ac.in|1995||847,849,852,853,856,860,862,863,867,878,891,892,895,898,901
C-64579|U-0588|IQ City United World School of Business|North 24 Parganas|affiliated|aided|http://www.uwsbkolkata.com|2019||866
C-19039|U-0588|Jhargram Raj College|Jhargram|affiliated|state|https://jrc.ac.in|1949||847,849,853,856,860-862,868,878,890,891,893,897,898,901,903
C-19074|U-0588|K. D. College of Commerce and General Studies|Paschim Medinipur|affiliated|aided|http://www.kdcollege.ac.in|1961||847,849,853,868,895
C-19091|U-0588|Kharagpur College|Paschim Medinipur|affiliated|aided|http://www.kharagpurcollege.ac.in|1949||849,853,855,860-862,890,891,893,895,898,901,903
C-19072|U-0588|Khejuri College|Purba Medinipur|affiliated|state|https://khejuricollege.org/|1999||847,849,852,853,856,862,863,878,895
C-19092|U-0588|Maharaja Nandakumar Mahavidyalaya|Purba Medinipur|affiliated|aided|http://www.maharajanandakumarmahavidyalaya.org|2007||847,848,853,878,895
C-19085|U-0588|Mahishadal Girl's College|Purba Medinipur|affiliated|state|http://www.mgcwb.ac.in|1969||847,849,853,856,859-863,888,891,892,898
C-19045|U-0588|Mahishadal Raj College|Purba Medinipur|affiliated|aided|http://www.mahishadalrajcollege.com|1946||847,856,860,861,863,890-893,895,896,898,901,903,906
C-58142|U-0588|Midnapore City College|Paschim Medinipur|affiliated|aided|http://www.mcconline.org.in|2017||849,852,853,856,867,872,874,879-881,883-886,890,891,895,898,901,903
C-19103|U-0588|Midnapore College|Paschim Medinipur|affiliated|state|http://www.midnaporecollege.ac.in|1873||847,849,851-856,860-863,867,875,876,890-892,894,895,897-899,901-904
C-19067|U-0588|Midnapore Law College|Paschim Medinipur|affiliated|private|http://www.mlc.co.in|2000||864,909
C-63212|U-0588|Mies R M Law College|South 24 Parganas|affiliated|private|http://www.mies-lawcollege.com|2015||909
C-19069|U-0588|Moyna College|Purba Medinipur|affiliated|aided|http://www.moynacollege.ac.in|1972||847,878,890,898
C-19112|U-0588|Mugberia Gangadhar Mahavidyalaya|Purba Medinipur|affiliated|aided|http://www.mugberiagangadharmahavidyalaya.ac.in|1964||847,849,853,856,860-862,868,878,886,891,893,895,898,901,903,905
C-19086|U-0588|Narajole Raj College|Paschim Medinipur|affiliated|aided|http://www.narajolerajcollege.ac.in|1966||847,849,853,856,860-862,878,890,891,895,898,901,903
C-52306|U-0588|Nayagram Pandit Raghunath Murmu Government College|Jhargram|affiliated|state|http://nayagramprmgovtcollege.ac.in|2014||847,849,853,856,860-863
C-19075|U-0588|Oriental Institute of Science and Technology|Purba Bardhaman|recognised|private|http://www.oist.edu.in|2006||889,899
C-19060|U-0588|Panskura Banamali College|Purba Medinipur|affiliated|state|http://www.panskurabanamalicollege.ac.in|1960||847,849,852,853,856,859-862,867,868,870,871,876,878,888,890,891,898,901,903
C-19053|U-0588|Pingla Thana Mahavidyalaya|Paschim Medinipur|affiliated|local|http://www.pinglacollege.ac.in|1965||849,853,856,860-862,890,891,898,901,903
C-19087|U-0588|Prabhat Kumar College|Purba Medinipur|affiliated|aided|https://www.pkcollegecontai.ac.in|1926||847,849,850,852,853,856,860-863,867,870,871,878,880,887,888,890-893,895,898,901,903
C-19095|U-0588|Rabindra Bharati Mahavidyalaya|Purba Medinipur|affiliated|university|http://www.rabindrabharatmv.ac.in|2010||847,849,850,852,853,862,895
C-19047|U-0588|Rabindra Satabarshiki Mahavidyalaya|Paschim Medinipur|affiliated|state|http://www.grsm.ac.in|1961||847,868,878
C-19059|U-0588|Raja Narendralal Khan Women's College|Paschim Medinipur|affiliated|aided|http://rnlkwc.ac.in|1957||849,853,855,856,860-862,888,890,891,893,895,898,899,901,903
C-19101|U-0588|Ramnagar College|Purba Medinipur|affiliated|state|https://ramnagarcollege.ac.in|1972||847,849,853,856,860-863,870,878,890,891,895,898,901,903,905-908
C-52360|U-0588|Rani Indira Debi Government Girls College|Jhargram|affiliated|state|https://ridggc.ac.in/|2014||847,849,853,856,860-863,878
C-19111|U-0588|Sabang Sajani Kanta Mahavidyalaya|Paschim Medinipur|affiliated|aided|http://www.sabangcollege.ac.in|1970||847,849,852-854,856,858,860-862,868,878,893,898,903
C-19110|U-0588|Sankrail Anil Biswas Smriti Mahavidyalaya|Paschim Medinipur|affiliated|university|http://www.sabsmkultikri.org|2007||847
C-19068|U-0588|Santal Bidroha Sardha Satabarsiki Mahavidyalaya|Paschim Medinipur|affiliated|state|http://www.sbssmahavidyalaya.ac.in|2005||847,849,852,853,856,860-862,878,888,891,895,898,901,903
C-19037|U-0588|Sarsuna Law College|Kolkata|affiliated|private|http://www.sarsunalawcollege.org|2004||909
C-19098|U-0588|Seva Bharati Mahavidyalaya|Jhargram|affiliated|aided|http://www.sbmahavidyalaya.ac.in|1964||847,849,853,860,862,868,878,887,891,895,898
C-19078|U-0588|Sevayatan Sikshan Mahavidyalaya|Jhargram|affiliated|aided|http://www.ssmahavidyalaya.ac.in|1959||871
C-53413|U-0588|Shahid Matangini Hazra Government General Degree College for Women|Purba Medinipur|affiliated|state|http://matanginicollege.ac.in|2015||847,860,861,878,891,893,895,896,898,901
C-57291|U-0588|Siddhinath Mahavidyalaya|Purba Medinipur|affiliated|state|http://www.siddhinathmahavidyalaya.ac.in|2013||847,849,852,853,856,860,862,878,891,895,898,901
C-19054|U-0588|Silda Chandrasekhar College|Jhargram|affiliated|aided|http://www.scscollege.ac.in|1971||847,849,853,856,860-862,867,878,895,898
C-19081|U-0588|Sitananda College|Purba Medinipur|affiliated|aided|http://www.sitanandacollege.ac.in|1960||847,849,852,853,857,861-863,878,882,888,891,898,901
C-19084|U-0588|Subarnarekha Mahavidyalaya|Jhargram|affiliated|local|http://www.srmv.ac.in|1988||847,849,853,856,862,887,895
C-19061|U-0588|Sukumar Sengupta Mahavidyalaya|Paschim Medinipur|affiliated|local|http://www.ssmahavidyalaya.org.in|2004||847,849,852,853,856,862,878,888,891,895,898,901,903
C-53246|U-0588|Swarnamoyee Jogendranath Mahavidyalaya|Purba Medinipur|affiliated|aided|http://www.sjmahavidyalaya.in|2014||847,849,852,853,862,863,878,895
C-19042|U-0588|Tamralipta Mahavidyalaya|Purba Medinipur|affiliated|university|https://tmv.ac.in|1948||847,856,860-862,870,888,890,891,898,900,901,903
C-19056|U-0588|Vidyasagar School of Social Works|Kolkata|recognised|private|http://www.jpinstitute.org|1994||877
C-19108|U-0588|Vivekananda Mission Ashram|Purba Medinipur|recognised|private|http://www.vmaindia.org|2000||871
C-19070|U-0588|Vivekananda Mission Mahavidyalaya|Purba Medinipur|affiliated|state|http://vmmahavidyalaya.in|1968||847,849,856,860-862,868,878,888,891,892,898,901
C-19109|U-0588|Vivekananda Satavarshiki Mahavidyalaya|Jhargram|affiliated|local|https://www.vsm.org.in|1964||849,851,853,856,860-862,868,878,891,898,901
C-19062|U-0588|Yogoda Satsanga Palpara Mahavidyalaya|Purba Medinipur|affiliated|aided|http://www.yspm.edu.in|1964||847,849,853,860-862,871,878,891,892
C-43362|U-0590|Acharya Prafulla Chandra College|North 24 Parganas|affiliated|state|http://www.apccollege.ac.in|1960||998,1003,1005,1006,1009-1011,1013-1015,1027,1035-1038,1040-1042,1044-1046,1048,1049
C-43376|U-0590|Amdanga Jugal Kishore Mahavidyalaya|North 24 Parganas|affiliated|state|http://ajkm.ac.in|2007||998,1003,1005,1006,1009,1013,1014
C-43394|U-0590|Bamanpukur Humayun Kabir Mahavidyalaya|North 24 Parganas|affiliated|state|http://www.bhkm.ac.in|2007||1003,1005,1009,1014,1015
C-43389|U-0590|Banipur Mahila Mahavidyalaya|North 24 Parganas|affiliated|university|http://www.banipurmahilamahavidyalaya.in|1999||1003,1009,1014,1016
C-43351|U-0590|Barasat College|North 24 Parganas|affiliated|aided|http://www.barasatcollege.ac.in|1972||998,1003,1009,1013,1014,1016,1037-1039,1044,1046,1049
C-43373|U-0590|Barasat Government College|North 24 Parganas|affiliated|state|https://www.bgc.ac.in|1950||998,1003,1006,1009,1013-1015,1027,1037,1038,1040,1042,1044,1046,1049
C-43400|U-0590|Barrackpore Rastraguru Surendranath College|North 24 Parganas|affiliated|aided|http://www.brsnc.ac.in|1953||998,1003,1005,1006,1008,1011,1013,1016,1019,1022,1023,1027,1037-1042,1044-1047,1049
C-43395|U-0590|Basirhat College|North 24 Parganas|affiliated|aided|http://www.basirhatcollege.org|1947||998,1005,1006,1009,1013,1014,1022,1023,1027,1036-1038,1040,1042,1044,1046,1049
C-43363|U-0590|Bhairab Ganguly College|North 24 Parganas|affiliated|state|http://www.bhairabgangulycollege.ac.in|1968||998,1003,1005,1006,1009,1011,1013-1015,1017,1022,1027,1036-1038,1040,1041,1044,1046,1049
C-43378|U-0590|Bidhannagar College|North 24 Parganas|affiliated|state|https://bnc.ac.in/|1984||1003,1005,1006,1009,1013,1014,1035,1037,1038,1040,1042,1044-1046,1048,1049
C-43365|U-0590|Brahmananda Keshab Chandra College|North 24 Parganas|affiliated|aided|http://www.bkcc.ac.in|1956||998,1003,1006,1009,1013-1015,1027,1031,1032,1037,1038,1044,1046,1049
C-43360|U-0590|Chandraketugarh sahidullah Smriti Mahavidyalaya|North 24 Parganas|affiliated|local|http://www.cssmberachampa.org|1997||998,1003,1005,1006,1009,1014-1016,1027
C-43392|U-0590|Derozio Memorial College|North 24 Parganas|affiliated|aided|https://dmc.ac.in/|1996||998,1003,1009,1013,1014,1037-1040,1044,1046,1049,1050
C-43372|U-0590|Dinabandhu Mahavidyalaya|North 24 Parganas|affiliated|state|http://www.dinabandhumahavidyalaya.org|1947||998,1003,1005,1006,1009,1013-1015,1022,1027,1031,1036,1038,1039
C-52303|U-0590|Dr. A. P. J. Abdul Kalam Government College, New Town Rajarhat|North 24 Parganas|affiliated|state|https://www.apjakgc.in|2013||1003,1006,1009,1013,1014,1016,1035,1037,1049
C-43341|U-0590|Dr. B.R. Ambedkar Satabarshiki Mahavidyalaya|North 24 Parganas|affiliated|aided|http://drbrasmahavidyalayahelencha.ac.in|2005||998,1003,1013-1015
C-43352|U-0590|DumDum Motijheel College|North 24 Parganas|affiliated|state|http://www.dumdummotijheelcollege.ac.in|1950||998,1005,1006,1027,1045
C-43380|U-0590|DumDum Motijheel Rabindra Mahavidyalaya|North 24 Parganas|affiliated|aided|http://www.ddmrm.org|1968||998,1003,1006,1009,1011,1022,1027,1042
C-43357|U-0590|East Calcutta Girls College|North 24 Parganas|affiliated|aided|http://www.ecgcollege.ac.in|1992||998,1003-1006,1009,1013,1014,1016,1022,1027,1037,1039,1042,1049
C-51701|U-0590|GLF Business School|North 24 Parganas|affiliated|private|http://www.glfbusinessschool.ac.in|2010||1019,1051
C-43353|U-0590|Gobardanga Hindu College|North 24 Parganas|affiliated|aided|http://www.ghcollege.in|1947||1002,1003,1005-1007,1009,1011-1015,1022-1024,1027,1037,1038,1040,1044,1046,1049
C-43403|U-0590|Hingalganj Mahavidyalaya|North 24 Parganas|affiliated|aided|http://www.hingalganjmahavidyalaya.ac.in|2005||998,1003,1005,1006,1009,1014,1015,1027,1042
C-43396|U-0590|Hiralal Mazumdar Memorial College for Women|North 24 Parganas|affiliated|aided|https://hmmcollege.ac.in|1959||998,1013,1014,1016,1022,1027,1037,1038,1040,1042,1047,1049
C-43375|U-0590|Kalinagar Mahavidyalaya|North 24 Parganas|affiliated|aided|http://www.kalinagarmahavidyalaya.ac.in|1985||998,1005,1027
C-43342|U-0590|Kingston College of Science|North 24 Parganas|affiliated|private|http://www.keical.edu.in|2004||1021,1022,1027,1036,1038,1041
C-43349|U-0590|Kingston Law College|North 24 Parganas|affiliated|aided|http://www.keical.edu.in|2004||1018,1020,1052
C-43350|U-0590|Mahadevananda Mahavidyalaya|North 24 Parganas|affiliated|aided|http://www.mmbkp.ac.in|1968||998,1003,1004,1006,1008,1009,1013,1014,1022,1023,1027,1037,1038,1042,1044,1046,1049
C-43404|U-0590|Morning Star College|North 24 Parganas|affiliated|private|https://morningstarcollegebkp.in/index.html|1971||998
C-43347|U-0590|Mrinalini Datta Mahavidyapith|North 24 Parganas|affiliated|aided|http://www.mdmbirati.org|1964||998,1022,1027
C-43359|U-0590|Naba Barrackpur Prafulla Chandra Mahavidyalaya|North 24 Parganas|affiliated|aided|https://nbpcm.org/|1966||998,1003,1005,1006,1009,1014,1022,1023,1027,1042
C-43340|U-0590|Nahata Jogendranath Mondal Smriti Mahavidyalaya|North 24 Parganas|affiliated|aided|https://nahatajnmsm.ac.in|1985||1003,1005,1006,1009,1014,1015,1023,1027,1042
C-43354|U-0590|National Institute for Mentally Handicapped|North 24 Parganas|affiliated|central|http://nimhindia.gov.in|1986||1024
C-43382|U-0590|Netaji Satabarshiki Mahavidyalaya|North 24 Parganas|affiliated|aided|http://www.nsmashoknagar.ac.in|2000||998,1003,1005,1006,1009,1011,1012,1014-1016,1027
C-43367|U-0590|P. N. Das College|North 24 Parganas|affiliated|aided|http://pndascollege.in|1962||998,1003,1005-1007,1009,1014,1022,1023,1027,1042
C-51850|U-0590|P. R. Thakur Govt. College|North 24 Parganas|affiliated|state|http://www.prtgc.ac.in|2013||998,1003,1006,1013,1015,1016,1026,1027,1036,1038,1039,1044-1046,1049
C-43405|U-0590|Panihati Mahavidyalaya|North 24 Parganas|affiliated|state|http://www.pmv.ac.in|1976||998,1003,1005-1007,1009,1013-1015,1022,1027,1036,1038,1039,1044,1046,1049
C-43393|U-0590|Post Graduate Govt.Institute for Physical Education|North 24 Parganas|affiliated|state|http://www.pggipe.in|1932||1025
C-43356|U-0590|Prasanta Chandra Mahalanobish Mahavidyalaya|North 24 Parganas|affiliated|state|http://www.pcmm.edu.in|1965||998,1003,1005,1006,1009,1010,1013,1014,1016,1022,1023,1027,1039,1040,1042,1044
C-43370|U-0590|Ramakrishna Sarada Mission Vivekananda Vidyabhavan|North 24 Parganas|affiliated|aided|http://www.rksmvv.ac.in|1961||998,999,1005,1009,1011,1015,1031
C-43402|U-0590|Ramkrishna Mission Vivekananda Centenary College|North 24 Parganas|autonomous|local|http://rkmvccrahara.org|1963||1037,1038,1044-1046,1049
C-43343|U-0590|Rishi Bankim Chandra College|North 24 Parganas|affiliated|aided|http://www.rbccollege.ac.in|1947||998,1003,1006,1008,1009,1011,1013-1015,1017,1022,1023,1027,1037-1039,1041,1044-1046,1049
C-43381|U-0590|Rishi Bankim Chandra College for Women|North 24 Parganas|affiliated|state|http://www.rbccwomen.org|1984||998,1005,1008,1009,1011,1013-1015,1027,1037,1038,1042,1044,1049
C-43399|U-0590|Rishi Bankim Chandra Evening College|North 24 Parganas|affiliated|state|http://www.rbcec.in|1947||998,1003,1006,1008,1009,1013-1015,1022,1027,1040,1042
C-43368|U-0590|Saheed Nurul Islam Mahavidyalaya|North 24 Parganas|affiliated|aided|http://www.snim.in|2001||998,1003,1005,1006,1009,1013-1015,1027
C-43377|U-0590|Saradama Girls College|North 24 Parganas|affiliated|private|http://www.smgc.co.in|2006||998,1003,1005,1006,1009,1027-1030,1033,1034,1036,1039,1043
C-43390|U-0590|Sarojini Naidu College for Women|North 24 Parganas|affiliated|state|http://www.sncwgs.ac.in|1956||998,1000,1003,1006,1008,1009,1013-1016,1035,1037-1040,1042,1044,1046,1047,1049
C-70175|U-0590|Shree Ramakrishna Vivekananda Mission College of Juridical Studies|Howrah|affiliated|private|https://www.srvmcjs.org.in/|2016||1018,1052
C-43401|U-0590|Sree Chaitanya College Habra|North 24 Parganas|affiliated|state|http://www.sreechaitanyacollege.ac.in|1956||998,999,1001,1035,1037,1038,1044,1046,1049
C-43379|U-0590|Sree Chaitanya Mahavidyalaya|North 24 Parganas|affiliated|state|http://www.sreechaitanyamahavidyalaya.ac.in|1965||998,1003,1006,1009,1015,1022
C-43344|U-0590|Taki Government College|North 24 Parganas|affiliated|state|https://www.tgc.ac.in|1950||1003,1004,1007,1009,1013-1015,1037,1038,1044,1046,1049
C-43346|U-0590|Vivekananda College|North 24 Parganas|affiliated|state|https://www.vivekanandacollegemmg.edu.in/|1986||998,1027,1029
C-77182|U-0591|JIS College of Veterinary and Animal Sciences|Hooghly|affiliated|private|http://www.jiscovas.org|2023||
C-6310|U-0592|ABACUS Institute of Engineering and Management|Hooghly|affiliated|private|http://www.abacusinstitute.org|2008|College code at MAKAUT: 240.|1090
C-6195|U-0592|ABS Academy of Science, Technology and Management|Paschim Bardhaman|affiliated|private|http://www.absacademy.com|2008|College code at MAKAUT: 216, 328.|1084,1090,1094,1100,1102
C-6232|U-0592|Academy of Technology|Hooghly|affiliated|private|http://www.aot.edu.in|2003|College code at MAKAUT: 169.|
C-6205|U-0592|Advanced Information and Management Studies|Paschim Bardhaman|affiliated|private|http://www.aimscollege.in|1996|College code at MAKAUT: 198.|1084,1090,1094,1096
C-71200|U-0592|Alipurduar Government Engineering and Management College|Alipurduar|affiliated|state|https://agemc.ac.in/|2023||
C-63213|U-0592|Anand College of Education|Paschim Bardhaman|affiliated|private|http://www.collegeanand.net|2015|College code at MAKAUT: 365.|
C-6284|U-0592|Army Institute of Management|Kolkata|affiliated|private|http://www.aim.ac.in|1997|College code at MAKAUT: 136.|
C-6333|U-0592|Asansol Engineering College|Paschim Bardhaman|affiliated|private|http://www.aecwb.edu.in|1998|College code at MAKAUT: 108, 322.|1084,1090
C-6226|U-0592|B. P. Poddar Institute of Management and Technology|North 24 Parganas|affiliated|private|http://www.bppimt.ac.in|1999|College code at MAKAUT: 115, 301.|1084,1086,1091
C-6211|U-0592|Bankura Unnayani Institute of Engineering|Bankura|affiliated|private|http://www.buie.ac.in|1998|College code at MAKAUT: 105.|
C-6251|U-0592|BCDA College of Pharmacy and Technology|North 24 Parganas|affiliated|private|http://www.bcdapt.com/hridaypur|2006|College code at MAKAUT: 201.|1104
C-6154|U-0592|Bengal College of Engg. and Technology|Purba Bardhaman|affiliated|university|http://www.bcetdgp.ac.in|2002|College code at MAKAUT: 324.|1084,1090
C-6245|U-0592|Bengal College of Engineering and Technology|Purba Bardhaman|affiliated|private|http://www.bcetdgp.ac.in|2001|College code at MAKAUT: 125.|
C-6150|U-0592|Bengal College of Pharmaceutical Sciences and Research|Purba Bardhaman|affiliated|aided|http://www.bcpsr.ac.in|2008|College code at MAKAUT: 242.|1104
C-64936|U-0592|Bengal College of Pharmaceutical Technology|Birbhum|affiliated|private||2019|College code at MAKAUT: 376.|1104
C-6294|U-0592|Bengal Institute of Technology|South 24 Parganas|affiliated|private|http://www.bitcollege.in|2000|College code at MAKAUT: 121.|1084,1090
C-6318|U-0592|Bengal Institute of Technology and Management|Birbhum|affiliated|private|http://www.bitm.org.in|2003|College code at MAKAUT: 163, 329.|1086,1091,1098
C-6179|U-0592|Bengal School of Technology|Hooghly|affiliated|private|https://www.bstpharmacy.in/|2006|College code at MAKAUT: 193.|1104
C-6221|U-0592|Bengal School of Technology and Management|Hooghly|affiliated|private|https://bstmanagement.in|2007|College code at MAKAUT: 266.|1084,1090,1096
C-67872|U-0592|Berhampore Science and Management College|Murshidabad|affiliated|private|https://berhamporesmc.org|2022||
C-6142|U-0592|Bharat Technology|Howrah|affiliated|private|http://www.bharattechnology.in|2006|College code at MAKAUT: 208.|1104
C-6271|U-0592|Bhartiya Vidya Bhavan Institute of Management Science|North 24 Parganas|affiliated|private|http://www.bimskol.org|2000|College code at MAKAUT: 129.|1086
C-6217|U-0592|Bhawanipur College of Creative Arts & Applied Sciences|Kolkata|affiliated|private|http://www.bhawanipurglobal.edu.in|2008||1084-1086,1090,1092,1102,1105,1107,1109,1115-1118,1125
C-6269|U-0592|Bhawanipur Global Campus|South 24 Parganas|affiliated|private|https://bhawanipurgc.com/|2005||1104
C-6162|U-0592|Bholananda National Academy|North 24 Parganas|affiliated|private|http://www.bholananda.org.in|2001|College code at MAKAUT: 132.|1084,1090
C-6215|U-0592|Birbhum Institute of Engineering and Technology|Birbhum|affiliated|private|http://www.bietsuri.ac.in|1999|College code at MAKAUT: 118.|
C-58883|U-0592|Birbhum Pharmacy School|Birbhum|affiliated|private|http://www.birbhumpharmacyschool.in|2017|College code at MAKAUT: 353.|1104
C-6239|U-0592|Budge Budge Institute of Technology|South 24 Parganas|affiliated|aided|http://www.bbit.edu.in|2009|College code at MAKAUT: 276.|
C-6144|U-0592|Calcutta Institute of Engineering and Management|Kolkata|affiliated|private|http://www.ciem.co.in|2003|College code at MAKAUT: 165.|1086,1091
C-6312|U-0592|Calcutta Institute of Pharmaceutical Technology and Allied Health Sciences|Howrah|affiliated|private|http://www.ciptulb.in|2002|College code at MAKAUT: 159.|1104
C-6279|U-0592|Calcutta Institute of Science and Management|South 24 Parganas|affiliated|private|http://www.ciem.co.in|2003|College code at MAKAUT: 299.|1084,1090,1100,1109
C-6193|U-0592|Calcutta Institute of Technology|Howrah|affiliated|private|http://www.cit.urschard.in|2004|College code at MAKAUT: 177.|
C-6148|U-0592|Camellia Institute of Engineering and Technology|Purba Bardhaman|affiliated|private|http://www.ciet.net.in|2010|College code at MAKAUT: 271.|
C-6151|U-0592|Camellia Institute of Technology|North 24 Parganas|affiliated|private|http://www.camelliait.ac.in|2007|College code at MAKAUT: 230.|
C-6207|U-0592|Camellia Institute of Technology and Management|Hooghly|affiliated|private|http://www.citm.org.in|2009|College code at MAKAUT: 257.|
C-6197|U-0592|Camellia School of Engineering and Technology|North 24 Parganas|affiliated|private|http://www.cset.org.in|2008|College code at MAKAUT: 238.|
C-6270|U-0592|College of Engineering and Management, Kolaghat|Purba Medinipur|affiliated|private|http://www.cemkolaghat.in|1998|College code at MAKAUT: 107.|
C-6147|U-0592|College of Science and Management (Formerly Dumkal Institute of Engineering & Technology)|Murshidabad|affiliated|private|http://www.bescsm.in|2001||1086,1091
C-48481|U-0592|Contai College of Learning and Management Science|Purba Medinipur|affiliated|aided|http://www.cclms.org|2013|College code at MAKAUT: 340.|1084,1090,1096
C-55633|U-0592|Cooch Behar Government Engineering College|Cooch Behar|affiliated|state|http://www.cgec.org.in|2016|College code at MAKAUT: 349.|
C-75846|U-0592|Darjeeling Hill Institute of Technology and Management|Darjeeling|affiliated|private|http://www.dhitm.co.in|2025||
C-6230|U-0592|Dinabandhu Andrews Inst. of Tech. and Mgmt.|South 24 Parganas|affiliated|private|http://www.daitm.org.in|2002|College code at MAKAUT: 154.|1084,1090,1094,1121
C-65203|U-0592|DMBH Institute of Medical Science|Hooghly|affiliated|private|http://www.dmbhims.in|2019||1104
C-65818|U-0592|DMBH Institute of Medical Seience|Hooghly|affiliated|private|http://www.dmbhims.in|2019|College code at MAKAUT: 382.|1104
C-6290|U-0592|Dolphin School of Hotel Management|Nadia|affiliated|private|http://www.dshmindia.com|2003|College code at MAKAUT: 265.|1096,1118
C-6341|U-0592|Dooars Academy of Technology and Management|Alipurduar|affiliated|private|http://www.datmapd.org|2006|College code at MAKAUT: 199.|1084,1090,1096,1105,1118
C-6229|U-0592|Dr. B. C. Roy Academy of Professional Courses|Paschim Bardhaman|affiliated|private|http://www.bcrecapc.ac.in|2005||1084,1088,1090,1102,1105-1107
C-6178|U-0592|Dr. B. C. Roy College of Pharmacy and Allied Health Sciences|Paschim Bardhaman|affiliated|private|http://www.bcrcp.ac.in|2005|College code at MAKAUT: 189.|1104
C-6176|U-0592|Dr. B. C. Roy Engineering College, Durgapur|Paschim Bardhaman|affiliated|private|http://www.bcrec.ac.in|2000|College code at MAKAUT: 120.|
C-6175|U-0592|Dr. Sudhir Chandra Sur Institute of Technology and Sports Complex|North 24 Parganas|affiliated|private|http://www.surtech.edu.in|2009|College code at MAKAUT: 255.|1084,1090
C-6304|U-0592|Dream Institute of Technology|South 24 Parganas|affiliated|private|http://www.dreaminstituteonline.edu.in|2006|College code at MAKAUT: 209.|
C-6241|U-0592|Dumkal Institute of Engineering and Technology|Murshidabad|affiliated|private|http://www.dumkaliet.ac.in|2001|College code at MAKAUT: 131.|
C-6163|U-0592|Durgapur Institute of Advanced Technology and Management|Purba Bardhaman|affiliated|private|http://www.diatm.rahul.ac.in|2002|College code at MAKAUT: 155.|
C-52868|U-0592|Elitte College of Engineering|North 24 Parganas|affiliated|private|https://www.ece.ac.in|2015|College code at MAKAUT: 346.|
C-52647|U-0592|Eminent College of Management and Technology|North 24 Parganas|affiliated|private|http://www.ecmt.in|2015|College code at MAKAUT: 348.|1084,1090,1094,1102,1121
C-60530|U-0592|Eminent College of Pharmaceutical Technology|North 24 Parganas|affiliated|private|http://www.ecpt.in|2017|College code at MAKAUT: 354.|1104
C-6248|U-0592|Future Institute of Engg. and Management|South 24 Parganas|affiliated|private|http://www.teamfuture.in|2004|College code at MAKAUT: 294.|1084,1090,1094,1096
C-6242|U-0592|Future Institute of Engineering and Management|South 24 Parganas|affiliated|private|http://www.futureeducation.in/fiem|2002|College code at MAKAUT: 148.|1086,1091
C-49704|U-0592|Future Institute of Technology|South 24 Parganas|affiliated|private|http://www.futureeducation.in|2014|College code at MAKAUT: 342.|1091
C-6233|U-0592|Gargi Memorial Institute of Technology Campus|South 24 Parganas|affiliated|private|http://www.gmitkolkata.org|2011|College code at MAKAUT: 281.|
C-6338|U-0592|George College|Kolkata|affiliated|private|http://www.georgecollege.org|2001|College code at MAKAUT: 133.|1084,1090,1099-1101,1130
C-6276|U-0592|George College of Management and Science|South 24 Parganas|affiliated|private|http://www.georgecollege.org|2003|College code at MAKAUT: 164.|1084,1090,1095,1102
C-64913|U-0592|George College under the Gayatri Chetna Foundation|South 24 Parganas|centre|private|http://www.georgecollege.org|2020||1105,1121
C-61411|U-0592|Gitanjali College of Pharmacy|Birbhum|affiliated|private|http://www.gitanjalicollegegroup.org|2019|College code at MAKAUT: 362.|1104
C-6278|U-0592|Gitaram Institute of Management|Murshidabad|affiliated|private|http://www.gitaraminst.net|2001|College code at MAKAUT: 134.|1086,1091,1095
C-60538|U-0592|Global College of Pharmaceutical Technology|Nadia|affiliated|private|http://www.gcptnadia.org|2018|College code at MAKAUT: 356.|1104
C-52844|U-0592|Global College of Science and Technology|Nadia|affiliated|private|http://www.gcstnadia.org|2015|College code at MAKAUT: 345.|1084,1090,1118,1121
C-48492|U-0592|Global Group of Institutions|Purba Medinipur|affiliated|private|http://www.ggihaldia.com|2013|College code at MAKAUT: 337.|1084,1090,1094,1118
C-6240|U-0592|Global Institute of Management and Technology|Nadia|affiliated|private|http://www.gimt-india.com|2009|College code at MAKAUT: 259.|1084,1090
C-6184|U-0592|Global Institute of Science and Technology|Purba Medinipur|affiliated|private|http://www.gisthaldia.org|2006|College code at MAKAUT: 192.|1090,1120
C-6335|U-0592|Govt. College of Engg. and Textile Technology, Serampur|Hooghly|affiliated|state|http://www.gcetts.ac.in|1908|College code at MAKAUT: 110.|
C-6134|U-0592|Govt. College of Engineering and Ceramic Technology|Kolkata|affiliated|state|http://www.gcect.ac.in|1941|College code at MAKAUT: 113.|
C-6322|U-0592|Govt. College of Engineering and Leather Technology|North 24 Parganas|affiliated|state|http://www.gcelt.gov.in|1919|College code at MAKAUT: 112.|
C-6329|U-0592|Govt. College of Engineering and Textile Technology, Berhampur|Murshidabad|affiliated|state|http://www.gcettb.ac.in|1927|College code at MAKAUT: 111.|
C-6185|U-0592|Greater Kolkata College of Engineering and Management|South 24 Parganas|affiliated|private|http://www.gkcem.ac.in|2008|College code at MAKAUT: 236.|1086,1090
C-6138|U-0592|Gupta College of Technological Sciences|Paschim Bardhaman|affiliated|private|http://www.gctsindia.in|2000|College code at MAKAUT: 124.|1104
C-6253|U-0592|Gurukul Management Studies|North 24 Parganas|affiliated|private|http://www.gurukulstudy.com|2004|College code at MAKAUT: 221.|
C-6330|U-0592|Gurunanak Institute of Hotel Management|North 24 Parganas|affiliated|private|http://www.gnihmbhmct.org/|2005|College code at MAKAUT: 185, 312.|1097,1119
C-6323|U-0592|Gurunanak Institute of Pharmaceutical Science and Technology|North 24 Parganas|affiliated|private|http://www.gnipst.ac.in|2005|College code at MAKAUT: 186.|1104
C-6166|U-0592|Gurunanak Institute of Technology|North 24 Parganas|affiliated|private|http://www.gnit.ac.in|2003|College code at MAKAUT: 143, 311.|1084,1086,1087,1090,1109
C-6267|U-0592|Gurunank Institute of Pharmaceutical Science and Technology|North 24 Parganas|affiliated|aided|http://www.gnipst.ac.in|2008|College code at MAKAUT: 313.|1105
C-6320|U-0592|Haldia Institute of Management|Purba Medinipur|affiliated|private|http://www.himhaldia.edu.in|2004|College code at MAKAUT: 175.|1084,1102,1109
C-6238|U-0592|Haldia Institute of Technology|Purba Medinipur|affiliated|private|http://www.hithaldia.ac.in|1996|College code at MAKAUT: 103.|
C-49705|U-0592|Hemnalini Mamorial College of Engineering|South 24 Parganas|affiliated|private|http://www.hmcekalyani.org|2014|College code at MAKAUT: 343.|
C-6170|U-0592|Heritage Business School|North 24 Parganas|affiliated|private|https://www.hbs.edu.in|2003|College code at MAKAUT: 304.|
C-6202|U-0592|Heritage Institute of Technology|North 24 Parganas|affiliated|private|http://www.heritageit.edu|2001|College code at MAKAUT: 126.|
C-6308|U-0592|Hooghly Engineering and Technology College|Hooghly|affiliated|aided|http://www.hetc.ac.in|2004|College code at MAKAUT: 176.|
C-6153|U-0592|Ideal Institute of Engineering|Nadia|affiliated|private|http://www.iiekalyani.com|2010|College code at MAKAUT: 279.|1086
C-48477|U-0592|IIAS School of Management, Siliguri|Darjeeling|affiliated|private|http://iias.org.in|2013|College code at MAKAUT: 338.|1084,1096
C-46452|U-0592|iLEAD Institute of Leadership Entrepreneurship and Development|Kolkata|affiliated|private|http://www.ilead.net.in|2009|College code at MAKAUT: 289.|1084,1086,1091,1102,1105,1109,1115,1122
C-6135|U-0592|IMPS College of Engineering and Technology|Malda|affiliated|private|http://www.impscet.net|2003|College code at MAKAUT: 170.|
C-46455|U-0592|IMS Business School|South 24 Parganas|affiliated|private|https://imsbizschool.com/|2012|College code at MAKAUT: 333.|
C-53001|U-0592|Inspiria Knowledge Campus|Darjeeling|affiliated|private|http://www.inspiria.edu.in|2015|College code at MAKAUT: 344.|1084,1090,1105,1114,1115,1118,1124
C-46450|U-0592|Institute of Advance Education and Research|South 24 Parganas|affiliated|private|http://www.iaer.ac.in|2012|College code at MAKAUT: 288.|1084,1090,1094,1100,1109,1118
C-55857|U-0592|Institute of Business Management and Research|Kolkata|affiliated|private|http://www.ibmrkolkata.ac.in|1976||1086
C-46453|U-0592|Institute of Hotel and Restaurant Management|Kolkata|affiliated|private|http://www.ihrmedu.org|1994|College code at MAKAUT: 290.|1084,1090,1095,1096
C-6156|U-0592|Institute of Management Study|South 24 Parganas|affiliated|private|http://www.ims-cal.org|2006|College code at MAKAUT: 194.|1084,1090,1100,1105,1111,1112,1118,1125-1127
C-6218|U-0592|Institute of Science and Technology|Paschim Medinipur|affiliated|private|http://www.istonline.org.in|2005|College code at MAKAUT: 182.|
C-6325|U-0592|Institute of Science and Technology - Management|Paschim Medinipur|affiliated|private|http://www.istonline.org.in|2005||1084,1088,1090
C-6199|U-0592|International Institute of Management Sciences|Howrah|affiliated|private|http://iimskol.ac.in|2004|College code at MAKAUT: 178.|
C-6168|U-0592|Jalpaiguri Govt. Engineering College|Jalpaiguri|affiliated|state|http://www.jgec.ac.in|1961|College code at MAKAUT: 101.|
C-6231|U-0592|JIS College of Engg.|Nadia|affiliated|private|http://www.jiscollege.ac.in|2001|College code at MAKAUT: 318.|1084,1090,1118
C-6260|U-0592|JIS College of Engineering|Nadia|affiliated|private|https://www.jiscollege.ac.in|2000|College code at MAKAUT: 123.|1084,1090
C-53002|U-0592|JLD Engineering and Management College|South 24 Parganas|affiliated|private|http://www.jldemc.in|2015||
C-6287|U-0592|Kalyani Government Engineering College|Nadia|affiliated|state|http://www.kgec.edu.in|1995|College code at MAKAUT: 102.|
C-77472|U-0592|Kingston College of Advanced Engineering and Management|North 24 Parganas|affiliated|private||2026||
C-6177|U-0592|Kingston School of Management and Science|North 24 Parganas|affiliated|private|http://www.ksmscal.edu.in|2004|College code at MAKAUT: 173.|1084,1090,1097,1100
C-6145|U-0592|Kotibarsha Institute of Technology and Management|Dakshin Dinajpur|affiliated|private|http://www.kitm.ac.in|2006|College code at MAKAUT: 202.|1084,1090,1094,1119
C-61410|U-0592|M R College of Pharmaceutical Sciences and Research|North 24 Parganas|affiliated|private|http://www.mrknowledgecity.org|2019|College code at MAKAUT: 363.|1104
C-6265|U-0592|Mallabhum Institute of Technology|Bankura|affiliated|private|http://www.mitbishnupur.ac.in|2002|College code at MAKAUT: 158.|
C-6243|U-0592|Management Institute of Durgapur|Purba Bardhaman|affiliated|private|http://www.mid.rahul.ac.in|2003|College code at MAKAUT: 326.|1084,1090,1095,1122
C-6266|U-0592|MCKV Institute of Engineering|Howrah|affiliated|private|http://www.mckvie.edu.in|1999|College code at MAKAUT: 116.|1130
C-6286|U-0592|Meghnad Saha Institute of Technology|North 24 Parganas|affiliated|private|http://www.msit.edu.in|2001|College code at MAKAUT: 142, 310.|1086,1095,1105,1109,1129
C-6259|U-0592|Murshidabad College of Engg. and Technology|Murshidabad|affiliated|private|http://www.mcetsm.org.in|2001|College code at MAKAUT: 330.|1084,1090,1093
C-6246|U-0592|Murshidabad College of Engineering and Technology|Murshidabad|affiliated|aided|http://www.mcetbhb.net|1998|College code at MAKAUT: 106.|
C-6257|U-0592|Narula Institute of Technology|North 24 Parganas|affiliated|aided|http://www.nit.ac.in|2001|College code at MAKAUT: 127.|1084,1090,1095,1131,1132
C-6157|U-0592|Netaji Subhas Chandra Bose Institute of Pharmacy|Nadia|affiliated|private|http://www.nscbip.org|2004|College code at MAKAUT: 174.|1104
C-6139|U-0592|Netaji Subhash Engineering College|South 24 Parganas|affiliated|private|http://www.nsec.ac.in|1998|College code at MAKAUT: 109, 291.|1086,1090
C-6264|U-0592|Nimas|North 24 Parganas|affiliated|private|http://www.nimas.in|1999|College code at MAKAUT: 215.|1084,1090,1100,1102,1109,1119,1120,1123
C-6182|U-0592|NIPS School of Hotel Management|North 24 Parganas|affiliated|private|http://www.nipsgroup.in|1993|College code at MAKAUT: 180.|1105
C-6244|U-0592|Nopany Institute of Management Studies|South 24 Parganas|affiliated|private|http://www.nims.ac.in|2002|College code at MAKAUT: 150.|1086,1087,1091
C-6255|U-0592|NSHM College of Management and Technology|Paschim Bardhaman|affiliated|private|http://www.nshm.com|2002|College code at MAKAUT: 149.|1084,1090,1102,1105,1111,1118,1121,1123
C-6143|U-0592|NSHM Knowledge Campus Durgapur Group of Institutions|Paschim Bardhaman|affiliated|private|http://www.nshm.com|2010|College code at MAKAUT: 273.|1084,1090,1097
C-6209|U-0592|Omdayal Group of Institutions|Howrah|affiliated|private|http://www.omdayal.com|2010|College code at MAKAUT: 275.|1083,1086,1091
C-58781|U-0592|P.G. Institute of Medical Sciences|Paschim Medinipur|affiliated|private|http://www.pgimsonline.org.in|2017|College code at MAKAUT: 352.|1104,1121
C-6295|U-0592|Pailan College of Management and Technology|South 24 Parganas|affiliated|private|http://www.pcmt-india.net|2008|College code at MAKAUT: 156, 296, 297.|1084,1086,1089-1091,1094,1102
C-66155|U-0592|Pandaveswar School of Pharmacy|Paschim Bardhaman|affiliated|private|http://www.pspharmacy.in|2019|College code at MAKAUT: 384.|1104
C-6313|U-0592|Paramedical College, Durgapur|Purba Bardhaman|affiliated|local|https://www.paramedicalcollege.org|2003|College code at MAKAUT: 161.|1084,1102,1121
C-6249|U-0592|Post Graduate Institute of Hospital Administration|South 24 Parganas|affiliated|private|http://www.pgiha.in|2006|College code at MAKAUT: 211.|1084
C-6210|U-0592|Prajnanananda Institute of Technology and Management|Kolkata|affiliated|private|http://www.pitmkol.org|2007|College code at MAKAUT: 220.|1084,1090
C-55634|U-0592|Ramkrishna Mahato Government Engineering College Purulia|Purulia|affiliated|state|https://rkmgec.ac.in|2016|College code at MAKAUT: 350.|
C-6159|U-0592|RCC Institute of Information Technology|Kolkata|affiliated|aided|http://www.rcciit.edu.in|1999|College code at MAKAUT: 117.|1091
C-69310|U-0592|RCC Institute of Information Technology (Non AICTE)|Kolkata|affiliated|aided|http://www.rccinstitute.org|2020||
C-6300|U-0592|Regent Education and Research Foundation Group of Institutions|North 24 Parganas|affiliated|private|https://www.regent.ac.in/|2009|College code at MAKAUT: 263.|
C-46451|U-0592|Rockvale Management College|Kalimpong|affiliated|local|http://rmckalimpong.co.in|2012||1084,1096
C-6220|U-0592|Sanaka Educational Trusts Group of Institutions|Paschim Bardhaman|affiliated|private|http://www.icampus.setgoi.ac.in|2008|College code at MAKAUT: 278.|1083,1104
C-73797|U-0592|Sankara Nethralaya Elite School of Optometry|North 24 Parganas|affiliated|private|https://snesokolkata.org/|2024||
C-6181|U-0592|Sarojmohan Institute of Technology|Hooghly|affiliated|private|http://www.smitgp.edu.in|2003|College code at MAKAUT: 168.|1084,1090
C-48480|U-0592|SBIHM School of Management|North 24 Parganas|affiliated|private|http://www.sbihmit.com|2013|College code at MAKAUT: 341.|1084,1090,1094,1096,1098
C-6298|U-0592|Seacom Engineering College|Howrah|affiliated|aided|http://www.seacomengineering.org|2006|College code at MAKAUT: 206.|
C-6293|U-0592|Seacom Management College|Howrah|affiliated|aided|http://www.seacommanagement.org|2007|College code at MAKAUT: 214.|1084,1090,1094
C-6196|U-0592|Seacom Marine College|Howrah|affiliated|private|http://seacommarinecollege.org|2009|College code at MAKAUT: 235.|1105
C-6216|U-0592|Siliguri Institute of Technology|Darjeeling|affiliated|private|http://www.sittechno.org|1999|College code at MAKAUT: 119, 334.|1084,1086,1090,1105,1108,1109
C-6297|U-0592|Siliguri Institute of Technology (HMCT)|Darjeeling|affiliated|private|http://www.sittechno.org|2004|College code at MAKAUT: 335.|
C-6225|U-0592|Siliguri Institute of Technology (MCA)|Darjeeling|affiliated|private|http://www.sittechno.org|2001|College code at MAKAUT: 336.|
C-44838|U-0592|St. Thomas College of Engineering & Technology|South 24 Parganas|affiliated|private|http://www.stcet.ac.in|2000|College code at MAKAUT: 122.|
C-65206|U-0592|Subhas Bose Institute of Hotel Management|North 24 Parganas|affiliated|private|http://www.sbihm.in|2018||1096,1113
C-61404|U-0592|Supreme Institute of Management and Technology|Hooghly|affiliated|private|http://www.skf.edu.in|2019|College code at MAKAUT: 364.|1084,1090,1102,1105,1122,1123
C-6204|U-0592|Supreme Knowledge Foundation Group of Institutions|Hooghly|affiliated|private|http://www.skf.edu.in|2009|College code at MAKAUT: 253.|1084,1090
C-63218|U-0592|Susrut Eye Foundation and Research Centre|North 24 Parganas|affiliated|private|http://www.susrut.org|1998||
C-6277|U-0592|Swami Vivekananda Institute of Management and Computer Science|South 24 Parganas|affiliated|private|http://www.svimcs.org|2008|College code at MAKAUT: 250.|
C-6214|U-0592|Swami Vivekananda Institute of Modern Science|South 24 Parganas|affiliated|private|http://www.svims.in|2009|College code at MAKAUT: 264.|1084,1090,1098,1128
C-55635|U-0592|Swami Vivekananda Institute of Modern Studies|North 24 Parganas|affiliated|private|http://www.svims.co.in|2016|College code at MAKAUT: 351.|1084,1090
C-6280|U-0592|Swami Vivekananda Institute of Science and Technology|South 24 Parganas|affiliated|private|http://www.svist.org|2008|College code at MAKAUT: 241.|1130
C-6174|U-0592|Syamaprasad Inst. of Tech. and Management|South 24 Parganas|affiliated|private|http://www.sitmcollege.com|2002|College code at MAKAUT: 153.|1086,1095
C-6146|U-0592|Tamralipta Institute of Management and Technology|Purba Medinipur|affiliated|private|http://www.timt.org.in|2007|College code at MAKAUT: 212.|
C-6228|U-0592|Techno College Hooghly|Hooghly|affiliated|private|http://www.technocollegehooghly.org|2005|College code at MAKAUT: 188.|1086,1091
C-6200|U-0592|Techno Engineering College Banipur|North 24 Parganas|affiliated|private|http://www.tecb.edu.in|2008|College code at MAKAUT: 244.|
C-6332|U-0592|Techno India|North 24 Parganas|affiliated|private|http://www.ticollege.ac.in|2007|College code at MAKAUT: 309.|1084,1090,1103
C-6201|U-0592|Techno India College of Technology|North 24 Parganas|affiliated|private|http://www.tict.edu.in|2008|College code at MAKAUT: 314.|
C-46454|U-0592|Techno International Batanagar|South 24 Parganas|affiliated|private|https://tib.edu.in|2012|College code at MAKAUT: 332.|1084,1090
C-6198|U-0592|Techno International New Town|North 24 Parganas|affiliated|private|https://tint.edu.in|2005|College code at MAKAUT: 187.|
C-6133|U-0592|Techno Main Salt Lake|North 24 Parganas|affiliated|private|http://www.ticollege.ac.in|2001|College code at MAKAUT: 130.|1086,1090
C-6254|U-0592|The Calcutta Anglo Gujarati College|Kolkata|affiliated|private|https://cagcollege.edu.in|2006|College code at MAKAUT: 195.|
C-6289|U-0592|The Heritage Academy|North 24 Parganas|affiliated|private|http://www.tha.edu.in|2007|College code at MAKAUT: 213.|1084,1090,1099,1109
C-6321|U-0592|Vidyasagar College of Optometry and Vision Science|South 24 Parganas|affiliated|private|http://www.vcovs.org|1998|College code at MAKAUT: 139.|1102
C-44774|U-0718|Asansol Girls' College|Paschim Bardhaman|affiliated|state|http://www.asansolgirlscollege.ac.in|1950||1147,1168,1176
C-44735|U-0718|Banwarilal Bhalotia College|Purba Bardhaman|constituent|state|http://www.bbcollege.ac.in|1944||1147,1149-1155,1157,1158,1160,1162,1164,1166,1168,1169,1176,1177,1184,1185,1191-1193,1196
C-44750|U-0718|Bidhan Chandra College|Paschim Bardhaman|affiliated|state|http://www.bccollegeasansol.ac.in|1961||1147,1149,1153,1155,1156,1158-1160,1162,1166,1169,1185,1186,1188,1191,1193,1196
C-68200|U-0718|Binoda Law College|Paschim Bardhaman|affiliated|private|http://www.binodalawcollege.in|2021||1172,1200
C-44638|U-0718|Deshbandhu Mahavidyalaya|Paschim Bardhaman|affiliated|state|http://www.dbmcrj.ac.in|1973||1147,1149,1153,1155,1156,1158-1160,1164,1166,1169,1176,1185,1186,1188,1191,1193
C-44711|U-0718|DS M S College of Tourism and Management|Paschim Bardhaman|affiliated|private|http://www.dsmsindia.org|2003||1164,1166,1171
C-44764|U-0718|Durgapur Government College|Paschim Bardhaman|constituent|state|http://www.durgapurgovtcollege.ac.in|1969||1147,1149,1153,1156,1158-1160,1168,1176,1184,1185,1189,1191,1193,1196
C-44649|U-0718|Durgapur Institute of Legal Studies|Paschim Bardhaman|affiliated|private|https://dils.edu.in|2006||1163,1200
C-44686|U-0718|Durgapur Institute of Science & Technology|Purba Bardhaman|affiliated|private|http://www.distgroup.in|2002||1181,1183
C-44702|U-0718|Durgapur Women's College|Paschim Bardhaman|affiliated|aided|http://www.durgapurwomenscollege.ac.in|1980||1147,1168,1176
C-44773|U-0718|Kazi Nazrul Islam Mahavidyalaya|Paschim Bardhaman|affiliated|state|http://www.knimchurulia.in|1982||1147,1149,1153,1155,1156,1159,1160,1168,1169,1176,1188
C-44769|U-0718|Khandra College|Paschim Bardhaman|affiliated|state|http://www.khandracollege.ac.in|1981||1149,1153,1155,1156,1158-1160,1169,1176,1178,1185,1186,1188,1196
C-44731|U-0718|Kulti College|Paschim Bardhaman|affiliated|aided|http://www.kulticollege.org|1986||1147,1164,1166,1168,1176
C-44718|U-0718|Law College, Durgapur|Paschim Bardhaman|affiliated|private|http://www.lcd.rahul.ac.in|2004||
C-44665|U-0718|Michael Madhusudan Memorial College|Paschim Bardhaman|affiliated|state|https://michaelmadhusudancollege.ac.in/|1996||1147,1168
C-44738|U-0718|Pandaveswar College|Paschim Bardhaman|affiliated|state|http://www.pandaveswarcollege.ac.in|2005||1147,1149,1152,1153,1155,1156,1158-1161,1176
C-44708|U-0718|Raniganj Girls' College|Paschim Bardhaman|affiliated|aided|http://www.raniganjgirlscollege.com|1980||1147,1156,1158,1159,1162,1168,1176,1184-1186,1190,1191,1193,1194,1196
C-44734|U-0718|Raniganj Institute of Computer & Information Science|Purba Bardhaman|affiliated|private|http://www.ricis.ac.in|2001||1165,1167
C-44747|U-0718|Raniganj Institute of Information Technology|Purba Bardhaman|affiliated|private|http://www.riitraniganj.org|2001||1164,1166
C-57290|U-0718|St. Xaviers College, Asansol|Paschim Bardhaman|affiliated|private|http://sxcasansol.org|2015||1147,1153,1164,1168,1169
C-44660|U-0718|Triveni Debi Bhalotia College|Paschim Bardhaman|affiliated|state|http://www.tdbcollege.ac.in|1957||1147,1148,1164,1168,1176,1182,1184,1185,1187,1189-1191,1193,1195,1196
C-45351|U-0766|A C Training College, Jalpaiguri|Jalpaiguri|affiliated|aided|https://www.actrainingcollege.org|1958||
C-57106|U-0766|A M Teachers Training Institute|Murshidabad|affiliated|aided|http://www.amttided.org|2013||1220
C-57979|U-0766|Abdul Jabbar College of Education|Murshidabad|affiliated|private|http://www.abduljabbarcollege.org|2017||
C-58026|U-0766|Abdul Saheb B.Ed. College|Murshidabad|affiliated|aided|http://www.abdulsahebbedcollege.org|2017||1220
C-54275|U-0766|Abdur Rahim Panchanan Pal Institution|Murshidabad|affiliated|private|http://www.arppinstitution.org|2014||1220
C-48708|U-0766|Abdus Sattar Memorial College of Education|Murshidabad|affiliated|private|http://www.asmce.com|2008||1220
C-60563|U-0766|Abodh Institution|Bankura|affiliated|private|http://www.abodhinstitution.org|2012||1220
C-44712|U-0766|ABS Academy|Paschim Bardhaman|affiliated|private|http://www.absacademy.org.in|2008||1220
C-44667|U-0766|ACC Jain College of Education|Birbhum|affiliated|private|http://www.accjce.co.in|2009||1220
C-48645|U-0766|Acharya Jagadish Chandra Academy B.Ed. College|Nadia|affiliated|private|http://www.ajcacollege.in|2013||1220
C-44616|U-0766|Adamas Institute of Teacher Education|North 24 Parganas|affiliated|private|http://www.adamas.co.in|2012||1220
C-48784|U-0766|Adarsha College of Education|North 24 Parganas|affiliated|aided|http://www.adarshacollege.in|2011||1220
C-50265|U-0766|Adarshabani Teacher Training College|Malda|affiliated|private|https://adarshabanittcollege.in/|2012||1220
C-73744|U-0766|Adhir Saraswati College of Education|Nadia|affiliated|private|http://eduversia.in|2023||1220
C-53287|U-0766|Adyapeath Annada B.Ed. College|North 24 Parganas|affiliated|private|http://www.adyapeathannadabedcollege.com|2013||1220
C-56167|U-0766|Agnibina School of Education|Birbhum|affiliated|private|http://www.agnibinase.org|2016||1220
C-61220|U-0766|Ainel College of Education(B.Ed.)|Hooghly|affiliated|private|http://www.ainelbed.com|2017||1220
C-57102|U-0766|Ajijur Rahaman College of Education|Murshidabad|affiliated|private|http://www.arcollege.org|2016||1220
C-60211|U-0766|Al Ameen College of Education, Papuri|Birbhum|affiliated|private|https://alameenbedcollege.org/|2018||1220
C-53283|U-0766|Al Hera College of Education|North 24 Parganas|affiliated|private|http://alheracollegeofedu.in|2015||1220
C-48709|U-0766|Al Hilal Mission Teachers Training Institute|Murshidabad|affiliated|private|http://www.ahmtti.org|2012||
C-58166|U-0766|Al-Ameen Memorial Minority College (B.Ed.)|South 24 Parganas|affiliated|private|http://www.ammcbed.in|2012||1220
C-57098|U-0766|Al-Rashid College of Education|Purba Bardhaman|affiliated|private|http://www.alrashidcollege.org|2015||1220
C-57807|U-0766|Alinagar Teachers Training College|Murshidabad|affiliated|private|http://www.alinagarttc.org|2016||
C-59355|U-0766|Alipurduar Ashutosh B.Ed. College|Jalpaiguri|affiliated|private|http://www.alipurduarashutoshbedcollege.net|2017||1220
C-59352|U-0766|Altab Hossain Primary Teachers Training Institute|Murshidabad|affiliated|private|http://www.altabhossainptti.org|2012||1220
C-58406|U-0766|Amdanga Adarsha Teachers Training College|North 24 Parganas|affiliated|private|http://www.amdangaattcollege.co.in|2016||1220
C-59412|U-0766|Aminpur College of Education|Dakshin Dinajpur|affiliated|private|http://amcoe.org.in|2016||1220
C-59249|U-0766|Amrity College of Education|Malda|affiliated|private|http://www.amritycollege.org.in|2014||1220
C-58140|U-0766|Anand College of Education|Paschim Medinipur|affiliated|private||2016||1220,1224
C-50003|U-0766|Ananda Marga Gurukula Teachers Training College|Purulia|affiliated|private|http://www.amgttc.com|2014||1220
C-52649|U-0766|Anindita College for Teacher Education|Paschim Medinipur|affiliated|private|http://www.aninditaonline.org.in|2014||1220
C-45922|U-0766|Annapurna Memorial College of Education|South 24 Parganas|affiliated|private|http://www.amcebm.com|2012||1220
C-61204|U-0766|Anp Teachers Training B.Ed. College|Dakshin Dinajpur|affiliated|private|http://www.anpttc.org|2016||1220
C-48638|U-0766|Antony B.Ed. College|Murshidabad|affiliated|private|http://www.antonybedcollege.org|2013||1220
C-57998|U-0766|Apex Teachers Training College|North 24 Parganas|affiliated|private|http://www.apexgroup.org.in|2017||1220
C-59247|U-0766|Ar Memorial Teachers Training Institute|Murshidabad|affiliated|local|http://www.armemotti.org|2012||1220
C-58376|U-0766|Arkaduyti College of Education|Birbhum|affiliated|aided|http://www.arkaduyti.in|2012||1220
C-57118|U-0766|Arya Bharat Sikshya Pratisthan|North 24 Parganas|affiliated|university|http://www.absp.org.in|2016||1220
C-57117|U-0766|Aryan College of Education|Bankura|affiliated|private|http://www.aryancollegeofeducation.com|2016||1220
C-56800|U-0766|Aryan Education and Research Institute|Murshidabad|affiliated|private|http://www.aryaneducation.co.in|2016||
C-58159|U-0766|Ashalata Teachers Training Institute|Purba Medinipur|affiliated|private|http://www.atti.org.in|2016||1220
C-57129|U-0766|Ashok Nilay Nivedita College of Education|South 24 Parganas|affiliated|private|http://annce.org.in|2015||1220
C-57278|U-0766|Asp College of Education|South 24 Parganas|affiliated|private|http://www.aspedu.org|2016||1220
C-44780|U-0766|Athena B.Ed. College|Bankura|affiliated|private|http://www.athenabedcollege.org|2004||1220
C-59411|U-0766|Atryee College of Education|Dakshin Dinajpur|affiliated|private|http://www.aceducation.org.in|2017||1220
C-7104|U-0766|Aurangabad B.Ed. College|Murshidabad|constituent|aided|http://www.aurangabadptti.com|2008||1220
C-54390|U-0766|Aurangabad B.Ed. Training College|Murshidabad|affiliated|private|http://www.abtcollege.in|2007||1220
C-56714|U-0766|Avimanyu College of Education|Malda|affiliated|private|http://www.avimanyuce.org|2016||
C-50762|U-0766|Ayan Arnab Sikshan Sanstha|Paschim Bardhaman|affiliated|private|http://www.ayanarnab.org|2014||1220
C-58398|U-0766|Azad D.Ed. Training College|Dakshin Dinajpur|affiliated|private|http://www.adtcollege.org|2016||1220
C-48639|U-0766|Azad Mission Teachers Training College|Murshidabad|affiliated|local|http://www.azadmissioncollege.org|2013||1220
C-59351|U-0766|B L Educational Teachers Training College|Cooch Behar|affiliated|aided|http://www.blettc.com|2014||1220
C-48378|U-0766|Babu Jagjivan Ram Memorial College, Chopa|Hooghly|affiliated|private|http://www.bjrmc.org|2012||1220
C-57069|U-0766|Badla Vivekananda B.Ed. College|Purba Bardhaman|affiliated|private|http://www.badlavivekananda.org|2015||1220
C-7068|U-0766|Bagchi Jamsherpur Namita-Sankar B.Ed. College|Nadia|affiliated|private|http://www.bjnsbed.education|2009||
C-11903|U-0766|Bagnan Teachers Training College|Howrah|affiliated|private|http://www.bagnanttc.com|2007||1220
C-58152|U-0766|Baikuntha College of Education|Jalpaiguri|affiliated|private|http://www.baikunthacollege.org|2016||1220
C-53251|U-0766|Bakreswar College of Education|Birbhum|affiliated|private|http://www.bakreswarbed.in|2015||1220
C-57337|U-0766|Balai Charan Secondary Teachers Training Institute|Paschim Medinipur|affiliated|aided|http://www.bcstti.org|2016||1220
C-59361|U-0766|Baliadanga Sarif B.Ed. College|Nadia|affiliated|private|http://www.sarifbed.org|2015||1220
C-58782|U-0766|Balipukur Teachers Training College|Dakshin Dinajpur|affiliated|private|http://www.bpttc.org|2017||1220
C-42680|U-0766|Balurghat B.Ed. College|Dakshin Dinajpur|affiliated|private|http://balurghatbedcollege.ac.in|2004||1220
C-50760|U-0766|Bam Vivekananda B.Ed. College|Purba Bardhaman|affiliated|private|http://www.bvbedcollege.org|2014||1220
C-62306|U-0766|Bangabhumi B.Ed.|Birbhum|affiliated|aided|http://www.bangabhumiptti.org|2017||1220
C-61430|U-0766|Bangashree Teachers Training Institute|Nadia|affiliated|aided|http://www.bangashreetti.org|2014||1220
C-55944|U-0766|Bangharh Scholar Teachers Training Institute|Dakshin Dinajpur|affiliated|private|http://bstti.org.in|2015||1220
C-66157|U-0766|Bangiyo Gurukul Ashram|North 24 Parganas|affiliated|private||2019||1220
C-57114|U-0766|Bankim Behari Teachers Training Institute|Paschim Medinipur|affiliated|aided|http://www.bbtti.in|2016||1220
C-44695|U-0766|Bankura College of Education|Bankura|affiliated|private|http://www.bankceducation.org|2007||1220
C-45925|U-0766|Banuali and Ajiran Teachers Training Institute (B.Ed. College)|South 24 Parganas|affiliated|private|http://www.banuali-ajiran-bed.com|2012||1220
C-61203|U-0766|Bara Andulia P T T I|Nadia|affiliated|private|http://baraanduliaptti.org|2016||1220
C-58382|U-0766|Barasat College of Teacher Education|North 24 Parganas|affiliated|private|https://barasat-ttc.org/|2014||1220
C-57104|U-0766|Barasat Subhas Chandra College of Education|North 24 Parganas|affiliated|local|http://www.bscce.org|2016||
C-60840|U-0766|Basantika College of Education|Birbhum|affiliated|private|http://www.basantikace.com|2018||1220
C-43383|U-0766|Basirhat Mahabodhi College of Education|North 24 Parganas|affiliated|private|http://www.bmce.net.in|2012||1220
C-57982|U-0766|Bejpura Primary Teachers Training Institute|Malda|affiliated|private|http://www.bejpurappti.in|2013||
C-57122|U-0766|Belayat Munsi Primary Teachers Training Institute|Murshidabad|affiliated|private|http://www.bmttc.net.in|2015||1220
C-57981|U-0766|Beldanga Humayan Kabir Memorial B.Ed. College|Murshidabad|affiliated|private|http://www.bhkmcollege.org|2016||1220
C-48640|U-0766|Bengal College of Education|Murshidabad|affiliated|aided|https://bengalcollegeedu.in/|2011||1220
C-19073|U-0766|Bengal College of Teacher Education|Paschim Medinipur|affiliated|private|http://www.bcte.org.in|2007||1220
C-58138|U-0766|Bengal Educational College|Howrah|affiliated|aided|http://www.bengaleducationalcollege.com|2016||1220
C-50939|U-0766|Berhampore B.Ed. College, Saidabad|Murshidabad|affiliated|private|http://www.berhamporebed.org|2014||1220
C-57833|U-0766|Beta College of Education|Hooghly|affiliated|private|http://www.betacedu.com|2017||1220
C-57492|U-0766|Bhagirathi Primary Teachers Training Institute|Murshidabad|affiliated|private|http://www.bhagirathiptti.org|2016||1220
C-48646|U-0766|Bhaktabala B.Ed. College|Nadia|affiliated|private|http://www.bhaktabalacollege.org|2009||1220
C-57543|U-0766|Bhimpur B.Ed. College|Nadia|affiliated|private|http://bhimpurbedcollege.com|2015||1220
C-48717|U-0766|Bhimpur Mohananada College of Education|Nadia|affiliated|aided|http://bhimpurmce.org|2012||
C-51614|U-0766|Bhujanga Bhusan Ushangini B.Ed. Institution|Murshidabad|affiliated|private|http://www.bbubed.org|2014||
C-57534|U-0766|Bibhutibhushan B.Ed. College|North 24 Parganas|affiliated|private|http://www.bbce.in|2016||1220
C-44746|U-0766|Bijoy Pal Memorial B.Ed. College|Paschim Bardhaman|affiliated|private|http://www.bijoypalmemorialbedcollege.org|2007||1220
C-48377|U-0766|Binita Mahanta College of Education, Bhonpur|Hooghly|affiliated|private|https://bmcollegeofedu.com/|2012||1220
C-59242|U-0766|Binoy Sadan B.Ed. College of Women in Social Action|Jhargram|affiliated|private|http://www.binoysadanbedcollege.com|2013||1220
C-58134|U-0766|Birbhum Educational Institute|Birbhum|affiliated|private|http://beinstitute.in|2016||1220
C-58141|U-0766|Birbhum National Institute of Higher Education|Birbhum|affiliated|private|http://www.birbhumnationalinstitutte.org|2016||
C-55943|U-0766|Birendranath Sasmal Primary Teachers Training Institute|Purba Medinipur|affiliated|private|http://www.bnsptti.org|2012||
C-57108|U-0766|Birhambir Teachers Training Institute|Bankura|affiliated|private|http://www.birhambirinstitute.com|2016||1220
C-58162|U-0766|Birnagar Kabi Nabin Chandra Sen Teachers Training Institute|Nadia|affiliated|private|http://www.birnagarcollege.in|2016||1220
C-55941|U-0766|Birosthali Teachers Training College|Malda|affiliated|private|http://www.birosthalittc.in|2014||1220
C-57120|U-0766|Bishnupada Primary Teachers Training College|Paschim Medinipur|affiliated|private|http://www.bishnupadattc.org|2013||1220
C-66152|U-0766|Bishnupada Sarkar College of Education|Hooghly|affiliated|aided|http://www.bishnupadasce.org|2017||1220
C-53284|U-0766|Bishnupriya College of Education|North 24 Parganas|affiliated|private|https://www.bmtrust.org.in/|2014||1220
C-59246|U-0766|Biswanath Institute of B.Ed. College|South 24 Parganas|affiliated|private|http://www.biswanathbedcollege.com|2017||1220
C-57493|U-0766|BKJK School of Education|Nadia|affiliated|private|http://www.bkjkse.org|2015||1220
C-54078|U-0766|BKM College of Education|Purulia|affiliated|private|http://www.bkmcollege.in|2014||1220
C-57115|U-0766|Bogchari Primary Teachers Training Institute|Paschim Medinipur|affiliated|private|http://bogchariptti.org|2016||1220
C-50782|U-0766|Boinchee College of Education|Hooghly|affiliated|private|http://www.boincheecollege.org|2014||1220
C-58379|U-0766|Bratindra Latika B.Ed. and D.El.Ed. College|Nadia|affiliated|private|http://www.blcollege.in|2015||
C-63221|U-0766|Buniadpur Teachers Training College|Dakshin Dinajpur|affiliated|private|http://www.bttc.org.in|2013||1220
C-54984|U-0766|C K R Institution of Education|Nadia|affiliated|private|http://www.ckrie.org|2015||1220
C-11899|U-0766|Calcutta Girls B.T College|Kolkata|affiliated|state|http://www.cgbtcollege.ac.in|1965||
C-57292|U-0766|Calcutta Institute of Education|Howrah|affiliated|private|http://www.calcuttaedu.in|2015||1220
C-57382|U-0766|Central Modern College of Education|North 24 Parganas|affiliated|private|http://www.cmce.in|2016||
C-57096|U-0766|Centre for Teachers Training and Research Institute|Dakshin Dinajpur|affiliated|private|http://cttri.org|2013||1220
C-7071|U-0766|Chaitanya College of Education|Nadia|constituent|private|http://www.chaitanyacollege.org|2009||1220
C-53280|U-0766|Chakra Teachers Training College|North 24 Parganas|affiliated|private|http://www.cttc.org.in|2014||1220
C-46603|U-0766|Chanchal B.Ed. College, Malda|Malda|affiliated|private|https://www.cbcedu.org/|2009||1220
C-55928|U-0766|Chanchal Teachers Training College|Malda|affiliated|private|http://www.thecttc.org|2013||1220
C-54280|U-0766|Chandradweep College of Education, B.Ed.|Murshidabad|affiliated|private|http://www.cceducation.org|2015||1220
C-60649|U-0766|Chhaya Ghosh Mahila B.Ed. College|Murshidabad|affiliated|private|http://www.chhayaghoshmbed.com|2011||1220
C-48376|U-0766|Chinsurah College of Education, Sugandhya|Hooghly|affiliated|private|http://www.chinsurahcollegeofeducation.org|2012||1220
C-58155|U-0766|Chuyapara Shree Ramakrishna Teachers Training College and Research (B.Ed.)|Murshidabad|affiliated|private|https://chuyaparasrttcr.org/|2017||1220
C-50763|U-0766|Coalfield College of Education|Paschim Bardhaman|affiliated|private|http://www.coalfieldcollegeofeducation.com|2014||1220
C-45318|U-0766|Cooch Behar B.Ed. College, Coochbehar|Cooch Behar|affiliated|private|http://www.coochbeharbed.in|2004||1220
C-62500|U-0766|Coochbehar Advancement and Prosperity College of Education|Cooch Behar|affiliated|private|http://www.capc.org.in|2019||1220
C-50267|U-0766|Dakshin Dinajpur B.Ed. College|Dakshin Dinajpur|affiliated|aided|http://www.ddbedcollege.org.in|2013||1220
C-60379|U-0766|Darjeeling Universal Campus, College of Education|Darjeeling|affiliated|private|http://www.duc.edu.in|2018||1220
C-46604|U-0766|David Hare Teachers Training College, Malda|Malda|affiliated|private|http://www.dhttc.org.in|2012||1220
C-44749|U-0766|Deben Mahato Teachers' Training College|Purulia|affiliated|private|http://www.dmttiprl.org.in|2008||1220
C-49869|U-0766|Debnarayan Shiksha Sansthan(B.Ed. College)|South 24 Parganas|affiliated|private|https://www.dnssb-edcollege.org|2013||1220
C-59359|U-0766|Debra Institute of Education and Technology|Paschim Medinipur|affiliated|private|http://www.trydebra.in|2015||1220
C-58147|U-0766|Deshbandhu B.Ed. College|Murshidabad|affiliated|aided|http://www.deshbandhubed.org|2017||1220
C-19099|U-0766|Deshpran College of Teacher Education|Purba Medinipur|affiliated|private|http://www.deshapranctedu.com|2009||1220
C-56794|U-0766|Dhali Institute of Teacher Education|North 24 Parganas|affiliated|private|http://www.diteindia.org|2016||1220
C-56712|U-0766|Dhamait Sikshak Shikshan Mahavidyalaya|Purba Medinipur|affiliated|aided|http://www.dssm-edu.org|2014||1220
C-55853|U-0766|Dhupguri College of Education|Jalpaiguri|affiliated|private|http://www.dhupguricollegeofeducation.com|2008||1220
C-48385|U-0766|Dinabandhu B.Ed. College, Paligram|Purba Bardhaman|affiliated|private|http://www.dinabandhubed.com|2012||1220
C-57725|U-0766|Dinajpur B.Ed. College|Uttar Dinajpur|affiliated|private|http://www.domohanaknidedcollege.org|2017||1220
C-49861|U-0766|Disha Educational Institute|Howrah|affiliated|aided|http://www.dishabedcollege.org|2014||1220
C-48384|U-0766|Dishari College of Education, Burdwan|Purba Bardhaman|affiliated|private|http://www.bardhamandishari.com|2012||1220
C-56799|U-0766|Domkal B.Ed. College|Murshidabad|affiliated|private|http://www.domkalbedcollege.com|2015||1220
C-63216|U-0766|Domkal Sabkat Mandal PTTI Ded Educational Institute|Murshidabad|affiliated|private|http://www.domkalsmptti.org|2013||1220
C-46605|U-0766|DR Sarvapalli Radhakrishnan B.Ed. College, Malda|Malda|affiliated|aided|http://www.drsrkbedcollege.com|2009||1220
C-47695|U-0766|DR Sarvepalli Radhakrishnan Teachers Training College, Murshidabad|Murshidabad|constituent|private|http://www.dsrttc.org|2012||1220
C-60457|U-0766|DR Shahidullah Institute of Eucation|North 24 Parganas|affiliated|private|http://www.dsie.in|2018||1220
C-57429|U-0766|Dr. Ambedkar B.Ed. College|Nadia|affiliated|private|http://www.drambedkarbed.ac.in|2016||1220
C-58076|U-0766|DR. B. C. Roy Teachers Training Institute|Murshidabad|affiliated|private|http://www.bcroytti.org|2017||1220
C-19096|U-0766|Dr. B.R.Ambedkar College|Paschim Medinipur|affiliated|private|http://www.bracollege.org|2005||1220
C-49868|U-0766|DR. B.R.Ambedkar Institute of Education|South 24 Parganas|affiliated|local|http://www.braie.org.in|2013||1220
C-58139|U-0766|DR. Mathura Mohan Sil D.El.Ed. College|Nadia|affiliated|private|http://www.dmmscollege.in|2016||1220
C-58042|U-0766|Dr.B.C.Roy College of Education|Paschim Medinipur|affiliated|private|http://www.drbcroycollege.com|2017||1220
C-47577|U-0766|Durgapur Anandamoy B.Ed. College|Nadia|constituent|private|http://www.anandamoybed.org|2012||1220
C-48383|U-0766|Durgapur B.Ed. College, Bidhannagar|Paschim Bardhaman|affiliated|private|http://www.durgapurbedcollege.net|2012||1220
C-58562|U-0766|Durgapur Institute of Management and Science|Purba Bardhaman|affiliated|private|http://www.dims.ac.in|2017||
C-68717|U-0766|East Malda B.Ed. College|Malda|affiliated|private|http://embc.org.in|2021||1220
C-49454|U-0766|East West Education Institute, Burdwan|Purba Bardhaman|affiliated|private|http://www.eastwestedu.org.in|2013||1220,1224,1226
C-57134|U-0766|Eastern Dooars B.Ed. Training College|Jalpaiguri|affiliated|private|http://www.easterndooarscollege.org|2006||1220
C-7090|U-0766|Education College|Murshidabad|constituent|private|http://www.educationcollege.in|2007||1220
C-58383|U-0766|Educity College of Education|Dakshin Dinajpur|affiliated|private|https://www.educitycollege.org|2015||1220
C-56165|U-0766|Edugate Teachers Training Institute|Paschim Medinipur|affiliated|private|http://www.edugatetti.org|2012||1220
C-44704|U-0766|Ehiapur B.Ed. College|Purba Bardhaman|affiliated|private|http://www.ehiapurbedcollege.org|2008||
C-11910|U-0766|El-Bethel College (for B.Ed.)|Kolkata|affiliated|private|http://www.el-bethel.org.in|2008||
C-57206|U-0766|Elias Chowdhury Academy|Murshidabad|affiliated|private|http://www.ec-academy.org|2015||
C-44696|U-0766|Elite B.Ed. College|Hooghly|affiliated|private|http://www.elitebedcollege.com|2009||1220
C-52650|U-0766|Excellent Model College for Teacher Education|Paschim Medinipur|affiliated|private|http://www.excellentonline.org.in|2014||1220
C-43386|U-0766|Frontpage College of Education|North 24 Parganas|affiliated|private|http://www.fpfedu.org|2012||1220
C-58878|U-0766|Fundamental Institute of Teachers Training|Dakshin Dinajpur|affiliated|aided|http://www.dhet.in|2016||1220
C-44709|U-0766|Galsi Rabindra Nazrul College of Education|Purba Bardhaman|affiliated|private|http://www.grnce.org/|2006||1220
C-58498|U-0766|Gandhari College|Purba Medinipur|affiliated|private|http://www.gandharicollege.org|2016||1220,1221,1223,1224
C-43387|U-0766|Gandhi Centenary B.T College|North 24 Parganas|affiliated|state|http://www.gcbtcollege.in|1968||1220
C-11870|U-0766|Gangadharpur Sikshan Mandir|Howrah|affiliated|private|https://gsmbed.org|2005||1220
C-57099|U-0766|Gangapada Memorial Institute of D.Ed|Murshidabad|affiliated|private|http://www.gmided.com|2013||1220
C-42678|U-0766|Gangarampur B.Ed. College|Dakshin Dinajpur|affiliated|private|http://www.gmpbedcollege.in|2005||1220
C-49862|U-0766|Garhchumuk Kolia Teachers' Training College|Howrah|affiliated|private|http://www.gkttc.org|2012||1220
C-58610|U-0766|Gazole College of Education|Malda|affiliated|private|http://www.gced.info|2016||1220
C-50783|U-0766|Genex B.Ed. College|Hooghly|affiliated|private|http://www.genexbedcollege.org|2014||1220
C-57103|U-0766|George College (Department of Education)|Kolkata|affiliated|private|http://www.georgecollege.org|2015||1220
C-57133|U-0766|Ghatal College of Education|Paschim Medinipur|affiliated|private|http://ghatalgollegeofeducation.com|2016||1220
C-45927|U-0766|Gholdigrui Siksshan Mandir|Hooghly|affiliated|private|http://www.mygsm.in|2008||1220
C-58503|U-0766|Gita Teachers Training College|Bankura|affiliated|private|http://www.gitattc.org|2017||1220
C-50774|U-0766|Gita Teachers Training College|Birbhum|affiliated|private|http://www.gttc.edu.in|2014||1220
C-48641|U-0766|Gitanjali B.Ed. College|Murshidabad|affiliated|aided|http://www.gitanjalibedcollege.com|2013||1220
C-50775|U-0766|Gitanjali College of Education|Birbhum|affiliated|private|http://www.gitanjalicollegeedu.org|2013||1220
C-56792|U-0766|Gitanjali Teachers Training College|Murshidabad|affiliated|local|http://www.gttc.org.in|2012||1220
C-58377|U-0766|Global Institute of Education|Nadia|affiliated|private|http://www.gienadia.org|2017||1220
C-56793|U-0766|Glorious College of Education|Birbhum|affiliated|private|http://www.glorioustrust.org|2015||1220
C-51910|U-0766|Gokhurapota B.Ed. College|Nadia|affiliated|private|http://www.gokhurapotabedcollege.org|2014||1220
C-43369|U-0766|Gopal Chandra MemorialCollege of Education|North 24 Parganas|affiliated|aided|http://www.gcmcollege.in|1967||1220
C-50495|U-0766|Gour Malda College of Education (B.Ed.)|Malda|affiliated|private|http://www.gmce.org.in|2010||1220
C-48613|U-0766|Gourangdi B.Ed. College|Paschim Bardhaman|affiliated|private|http://www.gourangdibedcollege.org|2013||1220
C-43371|U-0766|Government College of Education, Banipur|North 24 Parganas|affiliated|state|http://www.banipurbedcollege.org|1948||1220
C-44691|U-0766|Government College of Education, Burdwan|Purba Bardhaman|affiliated|state|http://www.gceburdwan.in|1964||
C-44632|U-0766|Government Training College Hooghly|Hooghly|affiliated|state|http://www.gtchooghly.ac.in|1955||1220
C-42694|U-0766|Govt. Teachers' Training College|Malda|affiliated|state|http://www.maldagttc.com|1964||1220
C-55884|U-0766|Gurukul Teacher Training Institute|Purulia|constituent|private|http://www.gurukultti.org|2016||1220
C-56707|U-0766|Gurukul Teachers Training Centre|Birbhum|affiliated|private|http://www.gurukulttc.edu.in|2012||1220
C-57110|U-0766|Gurukul. the. Teaching Institute|Murshidabad|affiliated|private|http://www.gurukulinstitute.co.in|2016||1220
C-59241|U-0766|Gurukulcollege of Education|Uttar Dinajpur|affiliated|private|http://www.gkwt.org.in|2014||1220
C-63219|U-0766|Habibpur Teachers Training College D.El.Ed.|Malda|affiliated|private|http://www.habibpurttcollege.org.in|2017||1220
C-48642|U-0766|Hadechha Lachhimuddin B.Ed. College|Murshidabad|affiliated|private|http://www.hlbedcollege.org|2013||1220
C-58499|U-0766|Haji Saheb Teachers Training College|Malda|affiliated|private|http://www.hsttc.org.in|2017||1220
C-60634|U-0766|Haji Sayed Progressive Teachers Training Institute|Murshidabad|affiliated|private|http://www.hajisayedinstitute.org|2017||1220
C-50002|U-0766|Haladhar Mahato Teachers Training Institute|Purulia|affiliated|local|http://www.hmtti.org|2012||1220
C-57279|U-0766|Hazi Ebrahim Memorial Teachers Training College|Murshidabad|affiliated|private|http://www.abeswt.org|2014||
C-59405|U-0766|Hazi Rustam Mallick Memorial College of Education|Murshidabad|affiliated|private|http://www.hrmmcollege.com|2016||1220
C-50758|U-0766|Helal Teachers Training College|Birbhum|affiliated|private|http://www.helalbedcollege.org|2012||
C-49859|U-0766|Heritage College of Education|Howrah|affiliated|private|http://www.bagnanheritagecollege.com|2014||1220
C-60106|U-0766|Hetampur Rajbati B.Ed. College|Birbhum|affiliated|private|http://www.hetampurrajbatiptti.org|2008||1220
C-57132|U-0766|Hilful Fuzulcollege of Education and Research (Higher)|Howrah|affiliated|aided|http://www.hifcer.org.in|2016||1220
C-58405|U-0766|Hingalganj Ambition College of Education|North 24 Parganas|affiliated|aided|http://www.hingalganjace.com/Public/Default.aspx|2017||
C-46606|U-0766|Holy Child B.Ed. College, Malda|Malda|affiliated|aided|http://www.holychildbedcollege.in.org|2007||1220
C-48375|U-0766|Hooghly B. C. Roy Institute, Boinchigram|Hooghly|affiliated|private|http://www.hbcri.org|2012||1220
C-60398|U-0766|Hooghly College of Education|Hooghly|affiliated|private|http://www.hooghlycoe.org|2018||
C-12003|U-0766|Hope Institute of Bengal (B.Ed. Section)|Howrah|affiliated|private|http://www.hopeinstituteofbengal.org|2009||1220
C-55949|U-0766|Idan Teachers Training College|Purba Medinipur|affiliated|aided|http://www.idanttc.in|2016||
C-49867|U-0766|Imperial Institute of Education & Training (B.Ed.)|Kolkata|affiliated|private|http://www.imperialbed.org|2012||1220
C-61219|U-0766|Indian Academy of Teachers Education|North 24 Parganas|affiliated|private|http://www.indianacadianacademykolkata.org|2014||1220
C-62307|U-0766|Indian Institute of Education|Howrah|affiliated|private|http://www.indianinstituteofeducation.in|2019||1220
C-45928|U-0766|Indira Gandhi Memorial B.Ed. College|Howrah|affiliated|private|http://www.igmcollege.org|2012||
C-48711|U-0766|Indira Gandhi Teachers Training Institute|Murshidabad|affiliated|private|http://www.igtti.co.in|2012||1220
C-48374|U-0766|Indrani Devi Institute of Education, Bhandarhati|Hooghly|affiliated|private|http://www.indranideviie.com|2012||1220
C-52905|U-0766|Institute for Teacher Education|Paschim Medinipur|affiliated|private|http://www.iteonline.org.in|2014||1220
C-19097|U-0766|Institute of Education|Purba Medinipur|affiliated|private|http://www.instituteofeducation-haldia.org|2004||1220
C-44753|U-0766|Institute of Education (PG) for Women, Chandernagore Hooghly|Hooghly|affiliated|state|http://www.bedchanw.in|1965||
C-11847|U-0766|Institute of Education for Women|Kolkata|affiliated|state|http://www.iewhastings.in|1954||1220
C-59704|U-0766|Institute OF Human Excellence D.El.Ed.|Murshidabad|affiliated|private|http://www.instituteofhumanexcellence-india.org|2014||1220
C-55939|U-0766|Islampur College of Education|Uttar Dinajpur|affiliated|private|http://www.iced.org.in|2013||
C-58157|U-0766|Itahar Ideal Teachers Training College|Uttar Dinajpur|affiliated|aided|http://www.iittc.org.in|2016||1220
C-61725|U-0766|J B Memorial College of Education|Jhargram|affiliated|private|http://www.jbmce.in|2015||1220
C-49455|U-0766|J.C. Bose Institute of Education & Research, Burdwan|Purba Bardhaman|affiliated|private|http://www.jcboseedu.org|2013||1220
C-48785|U-0766|J.N.Koner B.Ed. College, Bhatar|Purba Bardhaman|affiliated|private|http://www.jnkcollege.in|2013||1220
C-7052|U-0766|J.R.S.E.T. College of Education|Nadia|affiliated|private|http://www.jrsbedcollege.com|2008||1220
C-11908|U-0766|Jagadish chandra Basu Sikshak sikshan Mahavidyalaya|Howrah|affiliated|private|http://www.jcbssm.org.in|2005||1220,1222
C-58396|U-0766|Jagadish Chandra Mandal Institute of Education|South 24 Parganas|affiliated|private|http://www.jcmie.com|2016||1220
C-7102|U-0766|Jakir Hossain B.Ed. College|Murshidabad|constituent|private|http://www.jakirhossainbed.com|2009||1220
C-57107|U-0766|Jaladhar Dey Institute of Education|Birbhum|affiliated|private|https://jaladharmetie.in/|2016||1220
C-7080|U-0766|Jalangi B.Ed. College|Murshidabad|constituent|private|http://www.jalangibedcollege.com|2007||
C-53128|U-0766|Janardan College of Education (B.Ed.)|Malda|affiliated|private|http://www.jced.in|2015||1220
C-58131|U-0766|Jangipur College of Education|Murshidabad|affiliated|private|http://www.jangipurced.in|2017||1220
C-58666|U-0766|Jatindra Mohan College of Education|Nadia|affiliated|aided|http://www.jatindramohance.org.in|2017||1220
C-44052|U-0766|Jiaganj Institute of Education and Training|Murshidabad|constituent|private|http://www.jiaganjiet.org|2009||1220
C-58143|U-0766|JNP College of Education|North 24 Parganas|affiliated|aided|http://www.jnpcollegeofeducation.com|2016||1220
C-57384|U-0766|Jogendra Rajkrishna College of Teachers Education|North 24 Parganas|affiliated|aided|http://www.jrcte.org|2016||1220
C-58407|U-0766|Joteghanashyam Mohan Kartick Teachers Training College|Paschim Medinipur|affiliated|aided|http://www.jmkttc.org|2015||1220
C-50768|U-0766|Joypur B.Ed. College|Bankura|affiliated|aided|http://www.joypurbedcollege.org|2014||1220
C-58127|U-0766|Joypur College of Education|Howrah|affiliated|private|http://www.jcedu.co.in|2016||
C-45923|U-0766|Jyotirmoy School of Education|South 24 Parganas|affiliated|private|http://jse.org.in|2012||1220
C-54454|U-0766|Kabi Krittibas B.Ed. College|Nadia|affiliated|private|http://www.kabikrittibasbedcollege.com|2015||1220
C-50764|U-0766|Kabi Nazrul Islam Teachers Training College|Purba Bardhaman|affiliated|private|http://www.knittc.in|2012||1220
C-19038|U-0766|Kabi Sukanta Secondary Teachers' Traning Institute|Purba Medinipur|affiliated|private|http://www.ksstti.org/main/|2005||1220
C-57385|U-0766|Kabiguru College of Education|Nadia|affiliated|private|http://www.kgce.in|2014||1220
C-56169|U-0766|Kabiguru Institute of Education|Purba Bardhaman|affiliated|private|http://www.kabiguruinsofedu.in|2015||
C-62502|U-0766|Kabiguru Primary Teachers Training Institute|Murshidabad|affiliated|private|http://www.kabiguruded.org|2014||1220
C-61537|U-0766|Kabiguru Rabindranath College of Education|Purba Medinipur|affiliated|aided|http://www.kgrcedu.org|2016||1220
C-45835|U-0766|Kabiguru Rabindranath College of Education, Coochbehar|Cooch Behar|affiliated|private|http://www.krceindia.org|2012||1220
C-19083|U-0766|Kadambini Women's College of Education|Purba Medinipur|affiliated|private|http://www.vidyasagaredu.org|2007||1219,1220,1225
C-56111|U-0766|Kaji Najrul Minority College of Education|Paschim Medinipur|affiliated|local|http://www.knmce.ac.in|2016||1220
C-56706|U-0766|Kaleswar Academy|Birbhum|affiliated|private|http://www.kaleswaracademy.org|2016||
C-46653|U-0766|Kaliachak Sultana College of Education, Malda|Malda|affiliated|private|http://www.ksce.org.in|2012||1220
C-58133|U-0766|Kaliyaganj College of Education|Uttar Dinajpur|affiliated|private|http://www.kdce.org.in|2012||1220
C-50765|U-0766|Kalna Surendranath B.Ed. College|Purba Bardhaman|affiliated|private|http://www.ksbedcollege.org|2014||1220
C-11865|U-0766|Kamala Devi Sohanraj Singhvi Jain College of Education|Kolkata|affiliated|private|http://www.kssjaincollegeofedu.in|2008||1220
C-57123|U-0766|Kamarsha Teachers Training College|Paschim Medinipur|affiliated|private|http://www.kamarshattc.org.in|2016||1220
C-56716|U-0766|Kaniska College of Education|Bankura|affiliated|private|http://www.kaniskacedu.org|2014||1220
C-58164|U-0766|Karimpur Anita Primary Teachers Training Institute|Nadia|affiliated|aided|http://www.kaptti.com|2015||1220
C-56112|U-0766|Karnajora College of Education|Uttar Dinajpur|affiliated|private|http://kceducation.org.in|2016||1220
C-53164|U-0766|Kaviguru Nobel Centenary Training College|Murshidabad|affiliated|private|http://www.kabigurunctc.org|2015||
C-59824|U-0766|Kazi Najrul Islam Teachers Training Institute|Murshidabad|affiliated|aided|http://www.knitti.org|2012||
C-58135|U-0766|Kazi Nazrul Islam B.Ed. College|Nadia|affiliated|private|http://www.nswrdt.co.in|2017||1220
C-63215|U-0766|Kazi Nazrul Islam College of Education|Paschim Medinipur|affiliated|aided|http://knicoe.org|2019||1220
C-57994|U-0766|Kazi Nazrul Islam Teachers Training College|Murshidabad|affiliated|aided|http://www.knittc.org|2017||1220
C-58380|U-0766|Kazigram College of Education|Malda|affiliated|aided|http://www.kgcemalda.com|2017||1220
C-66926|U-0766|Khalisani Basanti Teachers Academy|Hooghly|affiliated|private|http://www.kbtachandannagar.com|2018||1220
C-44740|U-0766|Khamargachi B.Ed. College|Hooghly|affiliated|private|http://www.kbs.org.in|2009||1220
C-48328|U-0766|Kharagpur Tribal B.Ed. Traning College|Paschim Medinipur|affiliated|private|http://www.kdest.org|2012||1220
C-56889|U-0766|Kharagpur Vision Academy|Paschim Medinipur|affiliated|private|http://www.kharagpurva.org|2016||1220
C-58045|U-0766|Khargram College of Education|Murshidabad|affiliated|aided|http://www.kcoedu.org|2016||1220
C-59973|U-0766|Kingston Tecahers Training College|North 24 Parganas|affiliated|private|http://www.kttc.edu.in|2018||1220
C-56164|U-0766|Knowledge Valley College of Education|Malda|affiliated|university|http://www.kvce.co.in|2010||1220
C-43345|U-0766|Kolkata Teachers Training College|North 24 Parganas|affiliated|private|http://www.kolkatattcollege.org|2004||1220
C-59822|U-0766|Kotalpur Vidyasagar Teachers Training College|Hooghly|affiliated|private|http://kotalpurvttc.org.in|2016||1220
C-59707|U-0766|Krishna Prasad Pal Memorial Teachers Training College|Hooghly|affiliated|private|http://www.kppmttc.org.in|2017||1220
C-7076|U-0766|Krishnagar B.Ed. College|Nadia|constituent|private|http://www.kbed.in|2005||
C-50776|U-0766|Krishnapur Teachers Taining Institute|Birbhum|affiliated|private|http://www.krishnapurtti.in|2014||1220
C-61409|U-0766|Kshudiram Bose College of Education|Purba Medinipur|affiliated|private|http://www.kbce.in|2015||1220
C-59348|U-0766|Kultikri Teacher Training Institute of Higher Studies|Jhargram|affiliated|private|http://www.kttihs.com|2014||1220
C-58137|U-0766|Kumri Vivekananda P.T.T.I.|Nadia|affiliated|aided|http://www.kvptti.com|2012||
C-65823|U-0766|Kuntala Das College of Education|Howrah|affiliated|private|http://www.kdce.org|2011||1220
C-59597|U-0766|Lalgola Madan Mohan Roy Teachers Training College|Murshidabad|affiliated|private|http://www.lalgolamadanmohanroyttc.org|2014||
C-58374|U-0766|Lalgola Teachers Training Academy|Murshidabad|affiliated|aided|http://www.lalgola-tta.org|2017||1220
C-56797|U-0766|Lalit Mohan Memorial College of Education|Nadia|affiliated|private|http://lalitmohanmemorialcollege.com|2016||1220
C-45924|U-0766|Lieutenant Abhishek Raychaudhuri T.T.College|South 24 Parganas|affiliated|private|http://www.bedabhicollege.in|2012||1220
C-56719|U-0766|Lokenath B.Ed. College|North 24 Parganas|affiliated|private|http://www.lokenathbedcollege.org|2016||1220
C-58324|U-0766|M Hossain Teachers Training Institute|South 24 Parganas|affiliated|aided|http://mhossaintti.in|2017||1220
C-58400|U-0766|M N Academic Trust|Purba Bardhaman|affiliated|private|http://www.mnaca.org|2017||1220
C-56711|U-0766|M.M.Ali and S.M. Teachers Training Institute|Birbhum|affiliated|private|http://www.mmalitti.com|2013||1220
C-59341|U-0766|Maa Gouri Devi College of Education|Paschim Medinipur|affiliated|private|http://www.maagouridevicollege.in|2016||1220
C-43361|U-0766|Madhyamgram B.Ed. College|North 24 Parganas|affiliated|private|http://www.madhyamgrambedcollege.org|2008||1220
C-63220|U-0766|Mahabhaskar Teachers Training College|Bankura|affiliated|private|http://www.mahabhaskarttc.org|2013||1220
C-58145|U-0766|Mahananda College of Education|Uttar Dinajpur|affiliated|private|http://www.mceducation.in|2016||1220
C-65566|U-0766|Maharaja College of Education|Malda|affiliated|private|http://www.maharajacollege.org|2015||1220
C-52948|U-0766|Maharaja Manindra Chandra B.Ed. College|Murshidabad|affiliated|private|http://www.mmcbedcollege.co.in|2014||1220
C-57126|U-0766|Mahasin B.Ed. College|Birbhum|affiliated|private|http://www.mbedcollege.org|2015||1220
C-61201|U-0766|Mahatma Gandhi Academic Institute|Murshidabad|affiliated|private|http://www.mgainstitute.org|2017||1220
C-60539|U-0766|Mahatma Rural Development Society|Paschim Medinipur|affiliated|aided|http://www.mrdstti.in|2015||
C-44678|U-0766|Mahula Sri Ramkrishna Teachers' Training Institute|Birbhum|affiliated|private|http://www.msrktti.com|2009||1220
C-44681|U-0766|Manbhum Institute of Education & Social Science|Purulia|affiliated|private|http://www.manbhumedu.org|2007||1220
C-58151|U-0766|Mandal Teachers Training College|Uttar Dinajpur|affiliated|private|http://www.mttc.org.in|2014||1220
C-63358|U-0766|Manikchak College of Education Ded|Malda|affiliated|private|http://www.mcoe.org|2014||1220
C-50766|U-0766|Mankar Institute of Education and Research|Purba Bardhaman|affiliated|private|http://www.miereducation.in|2012||1220
C-48373|U-0766|Mankundu B.Ed. College, Mankundu|Hooghly|affiliated|private|https://www.mankundubedcollege.org|2011||
C-57130|U-0766|Manoranjan Saha Memorial B.Ed. College|Jalpaiguri|affiliated|private|http://msmbec.in|2010||1220
C-49864|U-0766|Mass Education Teachers Training Institute|South 24 Parganas|affiliated|private|http://www.masseducationbed.org/mathurapurmasstti.org|2013||
C-58375|U-0766|Matangini Teachers Training Institute|Purba Medinipur|affiliated|aided|http://www.matanginitti.com|2016||1220
C-48718|U-0766|Matiari B.Ed. College|Nadia|affiliated|private|http://www.matiaribedcollege.org.in|2011||1220
C-42692|U-0766|Maulana Abul Kalam Azad Teachers Training College|Uttar Dinajpur|affiliated|private|https://www.makattc.org.in|2005||1220
C-59828|U-0766|Mazidia Academy|Hooghly|affiliated|private|http://www.mazidiaacademy.org|2017||1220
C-19055|U-0766|Midnapore Institute of Education|Paschim Medinipur|affiliated|private|http://www.midnapurinstituteofeducation.com|2004||
C-57100|U-0766|Minakhan Dr.B.R.Ambedkar College of Education|North 24 Parganas|affiliated|local|http://www.brace-siksha.in|2016||1220
C-59413|U-0766|Minerva Academy B.Ed. College|Purba Medinipur|affiliated|private|http://www.minervabedcollege.org|2012||1220
C-60535|U-0766|Minerva Academy B.Ed. College|Murshidabad|affiliated|private|http://www.mabed.org|2015||1220
C-60630|U-0766|Mirza Noor Mahammad College of Education|Paschim Medinipur|affiliated|private|http://mnmced.org|2016||1220
C-57111|U-0766|Mirzapur B.Ed.College|Murshidabad|affiliated|private|http://www.mirzapurbc.com|2013||1220
C-60632|U-0766|MNM Teachers Training College|Paschim Medinipur|affiliated|private|http://www.mnmttc.org|2015||1220
C-51912|U-0766|Model Education College|Birbhum|affiliated|private|http://modeleducationcollege.com|2015||1220
C-44758|U-0766|Mohanananda College|Purba Bardhaman|affiliated|private|http://www.mohananandacollege.org|2003||1220
C-57995|U-0766|Mohiniganj Ideal Teachers Training College|Uttar Dinajpur|affiliated|aided|http://www.mohiniganjittcollege.org.in|2017||1220
C-57336|U-0766|Monalisa B.Ed. college and higher Education|North 24 Parganas|affiliated|private|http://monalisaedu.in|2016||1220
C-48707|U-0766|Monarch College of Education|Murshidabad|affiliated|private|http://www.monarchbed.in|2012||1220
C-55952|U-0766|Mother Teresa College of Education|Uttar Dinajpur|affiliated|aided|http://mtce.org.in|2015||1220
C-60638|U-0766|Mother Teresa Institute of Education and Research|North 24 Parganas|affiliated|private|http://www.mtier.in|2018||1220
C-57978|U-0766|Mother Teresa Teacher Training College|Murshidabad|affiliated|private|http://www.motherteresattc.org|2014||1220
C-48382|U-0766|Moulana Abdul Kalam Ajad Teacherâs Training Institute, Bhedia|Purba Bardhaman|affiliated|private|http://www.makatti.org|2012||1220
C-48643|U-0766|Moulana Abul Kalam Azad College of Education|Murshidabad|affiliated|private|http://www.makace-bed.co.in|2013||1220
C-53244|U-0766|MR College|North 24 Parganas|affiliated|private|http://www.mrctrust.org|2014||1218
C-49997|U-0766|MR College of Education|North 24 Parganas|affiliated|private|http://www.mrctrust.org|2013||1220
C-58609|U-0766|Mrinmoyee Institute of Education|Murshidabad|affiliated|private|http://www.mie.org.in|2015||
C-58128|U-0766|Muktir Shiksha College of Education|North 24 Parganas|affiliated|private|http://www.muktirshikshacollege.org.in|2016||1220
C-44045|U-0766|Murshidabad Minority B.Ed. College|Murshidabad|constituent|aided|http://murshidabadminoritybedcollege.in|2008||1220
C-56717|U-0766|N. S. B.Ed. College|Purba Bardhaman|affiliated|private|http://www.nsbed.com|2015||
C-55425|U-0766|N.B.S. College of Education|Jalpaiguri|affiliated|private|http://www.nbsce.org|2014||
C-58501|U-0766|Nabadiganta College of Education|Murshidabad|affiliated|private|http://www.nceded.org|2017||1220
C-57105|U-0766|Nabipur Nabajagaran College of Education|Murshidabad|affiliated|private|http://www.nabipurnabajagaran.in|2016||1220
C-43364|U-0766|Nandalal Ghosh B.T.College|North 24 Parganas|affiliated|state|http://www.ngbtc.org|1968||
C-19094|U-0766|Nandanpur Teachers Training Institute|Paschim Medinipur|affiliated|aided|http://nandanpurtti.org|2010||1220
C-59436|U-0766|National College of Education|North 24 Parganas|affiliated|private|http://www.ncekolkata.org|2016||1220
C-56795|U-0766|Natural College of Education|Birbhum|affiliated|private|https://naturalcollege.org/|2013||1219,1220,1225
C-58384|U-0766|Nazrul Islam College of Education|Nadia|affiliated|private|http://www.nicecollegeofeducation|2016||1220
C-48644|U-0766|Netaji B.Ed. Training College|Murshidabad|affiliated|aided|http://www.netajibedcollege.com|2013||1220
C-54931|U-0766|Netaji Subash College of Education|Nadia|affiliated|aided|https://palashiparansce.org/|2016||1220
C-46607|U-0766|Netaji Subhas Chandra Bose Teachers Training Collge, Uttar Dijnapur|Uttar Dinajpur|affiliated|private|http://www.nscbttc.org|2010||1220
C-58158|U-0766|Netaji Teachers Training Institute|Bankura|affiliated|private|http://nttieducation.wordpress.com|2014||1220
C-48712|U-0766|Nibedita Teachers Training College|Murshidabad|affiliated|private|http://www.nttccollege.com|2012||
C-44672|U-0766|Nikhil Banga Sikshan Mahavidyalaya|Bankura|affiliated|university|http://www.nbsmahavidyalaya.ac.in|1969||1220,1222
C-65817|U-0766|Nirmala Chitta Teachers Training Institute|Purulia|affiliated|aided|http://nctti.org.in|2019||
C-49990|U-0766|North Bengal Teachers Training College|Uttar Dinajpur|affiliated|private|http://www.nbttc.co.in|2014||1220
C-42693|U-0766|North Malda Teachears' Education College|Malda|affiliated|private|http://www.nmtec.org|2008||1220
C-48381|U-0766|Nutanhat Teachers Training Institute, Nutanhat|Purba Bardhaman|affiliated|private|http://www.ntti.in|2012||1220
C-59248|U-0766|Odalchua PTTI and B.Ed.|Purba Medinipur|affiliated|private|http://www.odalchuapttiandbed.org|2015||
C-57112|U-0766|Olive. Academy|Murshidabad|affiliated|private|https://www.oliveacademy.org|2016||1220
C-11985|U-0766|Pailan College of Education|Kolkata|affiliated|private|http://www.pailancollegeofeducation.com|2009||1220
C-58038|U-0766|Pajhrapara Minority B.Ed. College|Murshidabad|affiliated|aided|http://www.pmbedc.org|2017||1220
C-46654|U-0766|Pakuahat Teachers Education College, Malda|Malda|affiliated|private|http://www.pkesbedcollege.in|2012||1220
C-56709|U-0766|Palaspai Raja Rammohan College of Education|Hooghly|affiliated|private|http://www.palaspairrmbedcollege.org|2016||1220
C-58028|U-0766|Pandit Dindayal Upadhyay Academy|Murshidabad|affiliated|private|http://www.raipurbedinstitute.org|2017||1220
C-7112|U-0766|Pandit Raghunath Murmu Teachers' Training College|Murshidabad|constituent|private|http://www.panditrmttc.org|2007||1220
C-44720|U-0766|Pandua College of Education|Hooghly|affiliated|private|http://www.panduacollege.org|2008||
C-55942|U-0766|Pandua Ideal Teachers Training College|Malda|affiliated|private|http://www.panduaittc.com|2014||1220
C-19093|U-0766|Panskura Teachers Traning Institute|Purba Medinipur|affiliated|private|http://www.rstti.in|2007||1220
C-49456|U-0766|Parama B.Ed. College, Burdwan|Purba Bardhaman|affiliated|private|http://www.paramacollege.com|2013||
C-11915|U-0766|Parameswar Mahavidyalaya|South 24 Parganas|affiliated|private|http://www.parameswarmv.org|2007||1220
C-50759|U-0766|Parbati Teachers Training Institute|Purba Bardhaman|affiliated|private|https://ptti-india.in/|2013||1220
C-66147|U-0766|Pathak College of Education|Purulia|affiliated|private|http://www.pathakcollege.com|2019||
C-59245|U-0766|Phansidewa Primary Teachers Training Institute|Darjeeling|affiliated|private|http://www.phansidewaptti.org.in/|2013||1220
C-53121|U-0766|Plassey Teacher Training Institute|Nadia|affiliated|private|http://www.pttibed.org|2014||1220
C-44048|U-0766|Prabhanani Institute of Education (B.Ed. College)|Murshidabad|affiliated|private|http://www.praabharaniinstitutebed.in|2010||1220
C-7098|U-0766|Prabharani B.Ed. College|Murshidabad|constituent|private|http://www.prabharanibedcollege.in|2004||1220
C-50777|U-0766|Prabhat Jyotirmoyee Educational Research Institute|Birbhum|affiliated|private|http://www.pjeri.co.in|2014||1219,1220,1225
C-52704|U-0766|Pragati College of Education|Darjeeling|affiliated|private|http://www.pcoe.org.in|2012||1220
C-58668|U-0766|Pragati Educational Institute|Howrah|affiliated|private|http://www.pbedc.org.in|2016||1220
C-50767|U-0766|Prasanta Dasgupta College of Education|Purba Bardhaman|affiliated|private|http://www.prasantdasguptacollegeofeducation.com|2014||1220
C-48329|U-0766|Pratap Chandra College of Education|Paschim Medinipur|affiliated|private|http://www.pratapchandracollege.com|2012||1220
C-66156|U-0766|Pravakaran B.Ed. College|South 24 Parganas|affiliated|private|https://www.pravakaranbedcollege.com|2015||1220
C-58055|U-0766|Prodyumna Institute of Higher Education|Bankura|affiliated|private|http://www.prodyumnaedu.in|2017||1220
C-59240|U-0766|PT. Iswar Chandra Vidyasagar P.T.T and B.Ed. College|Paschim Medinipur|affiliated|private|http://www.picvcollege.org|2017||1220
C-19065|U-0766|Purba Medinipur B.Ed. College|Purba Medinipur|affiliated|private|http://www.pmbedcollege.com|2009||1220
C-55951|U-0766|Purba Medinipur G.K. College of Education|Purba Medinipur|affiliated|private|https://gkcollegeofeducation.co.in|2016||
C-55775|U-0766|Purbanchal B.Ed. College|Murshidabad|affiliated|private|http://www.purbanchalbed.org|2015||1220
C-59239|U-0766|Purbayan Educational Institution|Howrah|affiliated|local|http://www.purbayancollege.net|2017||1220
C-56713|U-0766|Purna Chandra College of Education|Paschim Medinipur|affiliated|private|http://www.purnachandracollege.org|2014||1220
C-58136|U-0766|Purnadisha Joychandi Teacher Training College|Purulia|affiliated|private|http://www.purnadishaeduhub.com|2013||1220
C-50769|U-0766|R N Tagore B.Ed. College|Bankura|affiliated|private|http://www.rntagorebedcollege.org|2014||1220
C-57814|U-0766|Rabindra Najrul Smriti Teachers Training College|Uttar Dinajpur|affiliated|aided|http://www.rnsttc.org.in|2017||1220
C-44748|U-0766|Rabindra Nazrul Smriti B.Ed. Educational Institute|Birbhum|affiliated|private|http://www.rnsbedcollege.com|2007||1220
C-49457|U-0766|Radhagobinda B.Ed. Teacher Training College|Purba Bardhaman|affiliated|private|http://www.radhagobindabedcollege.com|2011||
C-50770|U-0766|Radharani Educational Institute|Bankura|affiliated|private|http://www.radhaedu.org|2014||1220
C-49988|U-0766|Rahamania B.Ed. College|Malda|affiliated|private|http://www.rewt.in|2014||1220
C-11875|U-0766|Raidighi B.Ed. College|South 24 Parganas|affiliated|private|http://www.raidighibedcollege.in|2005||1220
C-42676|U-0766|Raiganj B.Ed. College|Uttar Dinajpur|affiliated|aided|http://www.raiganjbedcol.org|1981||1220
C-59244|U-0766|Raiganj Educare Teachers Training College|Uttar Dinajpur|affiliated|private|http://rettc.co.in|2017||1220
C-59343|U-0766|Raiganj Teachers Training College|Uttar Dinajpur|affiliated|private||2014||1220
C-44703|U-0766|Raipur B.Ed. College|Bankura|affiliated|private|http://www.raipurbedcollege.in|2008||1220
C-61450|U-0766|Raipur Rabindra Vivek B.Ed. College|Purba Bardhaman|affiliated|private|http://www.rrvbedcollege.com|2019||
C-58399|U-0766|Raja Ram Mohan Roy College of Education|Purba Bardhaman|affiliated|private|http://www.rrmrcollegeofeducation.co.in|2017||1220
C-59928|U-0766|Raja Rammohan College of Education|Hooghly|affiliated|private|http://rajarammohancollege.org|2017||
C-58569|U-0766|Rajbina B.Ed. College|Birbhum|affiliated|private|http://www.rbcolleges.in|2017||1220
C-44782|U-0766|Rajendra Academy for Teacher Education|Purba Bardhaman|affiliated|private|http://www.rajendraacademy.com|2009||1220
C-43339|U-0766|Ramakrishna Mission Brahmananda College of Education|North 24 Parganas|affiliated|aided|http://www.rkmbcrahara.org|1961||1220
C-58504|U-0766|Ramakrishna Vedanta Mission Teachers Academy|Howrah|affiliated|private|https://crvm.co.in/|2013||1220
C-58132|U-0766|Ramkrishna College of Education|Nadia|affiliated|aided|http://www.ramkrishnacollege.org|2017||1220
C-53414|U-0766|Ramkrishna Mahato Memorial Teachers Training College|Purulia|affiliated|private|http://www.rmmttcollege.org.in|2015||1220
C-49860|U-0766|Ramkrishna Mandal Institute of Education|Howrah|affiliated|private|http://www.rkmie.org|2014||1220
C-55910|U-0766|Ramnagar B.Ed. College|Purba Medinipur|affiliated|private|http://ramnagarbedcollege.org|2014||1220
C-60108|U-0766|Rampur Adarsha College of Education|North 24 Parganas|affiliated|private|http://raceedu.org|2015||1220
C-58153|U-0766|Rampurhat Teachers Training College|Birbhum|affiliated|private|http://www.rphttc.in|2017||
C-56168|U-0766|Rangamati Shikshan Ashram|Birbhum|affiliated|private|http://www.rangamaticollege.org|2016||1220
C-58161|U-0766|Rani Primary Teachers Training Institute|Dakshin Dinajpur|affiliated|private|http://www.rani-ptti.org|2017||1220
C-57426|U-0766|Rashbehari College of Education|Purba Medinipur|affiliated|private|http://www.rashbeharibedcollege.org|2014||1220
C-58390|U-0766|Rasulpur Protik|Bankura|affiliated|private|http://www.rasulpurprotik.org|2015||1220
C-58393|U-0766|Rasulpur Shikshak Shikshan Mahavidyalaya|Bankura|affiliated|private|http://www.rasulpurded.org|2013||1220
C-7118|U-0766|Renuka Debi B.Ed. College|Nadia|constituent|private|http://renukadebibedcollege.org|2008||1220
C-58124|U-0766|Riagin Roushonara Teachers Training College|Murshidabad|affiliated|private|http://www.rrttc.org|2017||1220
C-60308|U-0766|Rishi Arabindo College of Education|Nadia|affiliated|private|http://www.raceducation.in|2017||1220
C-55950|U-0766|Rishi Aurobindo Institute of Teacher Education|Paschim Medinipur|affiliated|private|http://www.rabedc.com|2015||1220
C-53282|U-0766|Rizia Bibi Academy of Teachers Education|North 24 Parganas|affiliated|private|http://www.rizeducation.org|2014||1220
C-53112|U-0766|Rosomoyee Vivekananda Topoban Pathagar B.Ed. College|Murshidabad|affiliated|aided|http://www.rvtpbedcollege.in|2015||1220
C-49865|U-0766|Sabuj B.Ed. College|South 24 Parganas|affiliated|private|http://www.sabujbedcollege.in|2014||
C-7122|U-0766|Sagardighi Teachers Training College|Murshidabad|affiliated|private|http://www.sttc.co.in|2009||1220
C-57383|U-0766|Sagarpara Education College|Murshidabad|affiliated|aided|http://www.sagarparaeducationcollege.com|2016||1220
C-58149|U-0766|Sagarpara Teachers Training Institute|Murshidabad|affiliated|private|http://sagarparaptti.org.in|2012||1220
C-56791|U-0766|Saha Alimuddin College of Education|Nadia|affiliated|private|http://sace.com.in|2016||
C-57428|U-0766|Sahajpath|North 24 Parganas|affiliated|private|http://www.sahajpath.org.in|2016||1220
C-58387|U-0766|Sahid Khudiram College of Education|Purba Medinipur|affiliated|private|http://www.skce-mechogram.org|2017||1220
C-44786|U-0766|Saltora B.Ed. College|Bankura|affiliated|private|http://www.saltorabedcollege.com|2005||1220
C-53159|U-0766|Sambhunath Memorial College of Education B.Ed.|Murshidabad|affiliated|local|http://www.smcebedcollege.com|2014||1220
C-11973|U-0766|Sammilani Teachers' Training college|Kolkata|affiliated|private|http://www.sammilanittc.net|2005||
C-55776|U-0766|Samya Samaj Teachers Training College|Purba Medinipur|affiliated|private|http://www.samyasamajttc.org.in|2016||1220
C-55879|U-0766|Sanjoy College of Education|Purba Medinipur|affiliated|private|http://www.sanjoycollegeofeducation.com|2016||
C-51612|U-0766|Santiniketan B.Ed. College|Birbhum|affiliated|private|http://www.santiniketanbed.com|2015||1220
C-44717|U-0766|Santiniketan Boniad B.Ed. Training Institute|Birbhum|affiliated|private|http://www.sbbti.org|2005||1220
C-48716|U-0766|Santipur B.Ed. College|Nadia|affiliated|private|http://www.santipurbedcollege.org|2012||1220
C-60647|U-0766|Santipur Primary Teachers Training Institute|Nadia|affiliated|private|http://www.santipurptti.com|2010||1220
C-59345|U-0766|Sarada Devi College of Education|Uttar Dinajpur|affiliated|private|http://www.sdce.org.in|2017||1220
C-63357|U-0766|Saradamoyee College of Education|Paschim Medinipur|affiliated|private|http://www.saradamoyeecollege.org|2013||1220
C-69312|U-0766|Sarat Chandra Teacher Training Institute|Hooghly|affiliated|private|http://www.scttirosna.org|2018||1220
C-66927|U-0766|Sarat Chandra Teacher Training Institute|Purba Bardhaman|affiliated|private|http://scttilaskarpur.org|2018||1220
C-59360|U-0766|Sarif B.Ed. College|Nadia|affiliated|private|http://www.sarifbed.org|2012||1220
C-59243|U-0766|Sarif College of Education|Jalpaiguri|affiliated|private|http://www.sarifce.org.in|2017||1220
C-50771|U-0766|Sarojini Academy|Bankura|affiliated|private|http://www.sarojiniacademy.com|2014||
C-42669|U-0766|Satish B.Ed. College|Malda|affiliated|private|http://www.satishbed.org|2005||
C-56715|U-0766|Satya Kinkar Dey Academy|Birbhum|affiliated|private|http://www.skdacademy.org|2016||
C-43366|U-0766|Satyapriya Roy College of Education|North 24 Parganas|affiliated|state|http://www.satyapriyaroycollege.in|1967||1220
C-62501|U-0766|Satyendranath Basu D.El.Ed. and B.Ed. College|Nadia|affiliated|private|http://www.snbdeledandbedcollege.org|2019||1220
C-49863|U-0766|Seacom B.Ed. College|Howrah|affiliated|private|http://www.seacomeducation.co.in|2014||
C-48713|U-0766|Seva Varati B.Ed. College|Murshidabad|affiliated|private|http://www.sevavaratibed.org|2012||1220
C-59913|U-0766|Shibnath Saha Teachers Training College|Purba Bardhaman|affiliated|private|http://www.ssttc.org|2014||1220
C-57604|U-0766|Shilbhadra Teachers Training Institute|Paschim Medinipur|affiliated|aided|http://www.stti.ac.in|2015||1220
C-7084|U-0766|Shimurali Sachinandan College of Education|Nadia|constituent|aided|http://www.ssce.ac.in|1976||1220
C-48714|U-0766|Shyamangini Kundu College of Education|Murshidabad|affiliated|private|http://www.skunduce.in|2012||1220
C-56710|U-0766|Shyamapada Das College of Education|Birbhum|affiliated|private|http://www.sdcedu.org|2012||
C-12013|U-0766|Shyamaprasad Institute of Education & Training|Kolkata|affiliated|private|http://www.sietcollege.com|2007||1220
C-56888|U-0766|Siddhartha College of Education|South 24 Parganas|affiliated|local|http://www.siddharthace.com|2015||1220
C-57335|U-0766|Siddhivinayak B.Ed. College|Paschim Medinipur|affiliated|private|http://www.siddhivinayakcollege.in|2016||1220
C-49989|U-0766|Sidra B.Ed. College|Malda|affiliated|private|http://www.nsdwm.org|2008||1219
C-50757|U-0766|Siksha Bikash Seba Foundation B.Ed. College, Nudipur More|Purba Bardhaman|affiliated|private|http://www.sbsfbedcollege.in|2013||1220
C-45343|U-0766|Siliguri B.Ed. College, Darjeeling|Darjeeling|affiliated|aided|http://www.siliguribedcollege.com|1989||1220
C-59724|U-0766|Siliguri Terai B.Ed. College|Darjeeling|affiliated|aided|http://www.slgttc.com|2017||
C-63694|U-0766|Simanta Manbhum Teachers Training College|Purulia|affiliated|private|http://www.smttchelyama.org|2018||1220
C-48388|U-0766|Simlapal College of Education, Simlapal|Bankura|affiliated|private|http://simlapalcoe.in|2009||1220
C-11888|U-0766|Sishu Bikash College of Education|South 24 Parganas|affiliated|private|http://www.sishubikashcollegeofeducation.org|2010||1220
C-67964|U-0766|Sister Nivedita D Ed Training Institute|Alipurduar|affiliated|aided|http://www.sisterniveditaptti.org|2014||1220
C-57136|U-0766|Sofia Memorial B.Ed. College|Murshidabad|affiliated|private|http://www.bsemission.org|2015||1220
C-50268|U-0766|Sonar Tari College of Education, Balutia, Banwaribad|Purba Bardhaman|affiliated|private|http://www.stce.in|2013||1220
C-67781|U-0766|South Sundarban Institute of Higher Education|North 24 Parganas|affiliated|private|http://www.jgvktrust.org|2021||1220
C-68184|U-0766|Sova Rani College of Education|Malda|affiliated|private|http://srced.co.in|2020||1220
C-58395|U-0766|Sova Rani D.Ed College|Malda|affiliated|private|http://www.sreducation.in|2017||1220
C-57097|U-0766|Spandan College of Education|Bankura|affiliated|private|http://www.spandancedu.org|2016||1220
C-44641|U-0766|Sponsored Teachers' Training college|Purulia|affiliated|state|http://www.sttcollege.org|1964||1220
C-58497|U-0766|Sree Ramkrishna College of Education|Birbhum|affiliated|private|https://www.sretrust.in|2017||1220
C-11906|U-0766|Sree Sree Ramakrishna B.Ed. College|South 24 Parganas|affiliated|aided|http://www.rkb-edcollege.com|2006||1220
C-45348|U-0766|Sri R K B T College, Darjeeling|Darjeeling|affiliated|state|http://www.srbtcdarjeeling.com|1957||1220
C-50778|U-0766|Srijoni College of Education|Birbhum|affiliated|private|http://srijonicollegeofeducation.com|2014||
C-48379|U-0766|Steel City College of Education, Durgapur|Paschim Bardhaman|affiliated|private|https://steelcitycollege.edu.in|2012||1220
C-57427|U-0766|Subhadra Pal PTTI|Murshidabad|affiliated|aided|http://www.subhadrapalptti.org|2011||1220
C-19100|U-0766|Subhas Chandra Basu B.Ed. Traning College|Purba Medinipur|affiliated|private|http://www.scbbtc.com|2007||1220
C-63355|U-0766|Sudhir Karmakar College of Education|North 24 Parganas|affiliated|aided|http://sudhirkarmakarce.org.on|2016||1220
C-63217|U-0766|Sukdev Brahmachari Institute of Education|Nadia|affiliated|private|http://www.sbinstedu.org|2018||1220
C-50779|U-0766|Sukla Devi Academy for B.Ed.|Birbhum|affiliated|private|http://www.shukladeviacademy.org|2013||1220
C-49462|U-0766|Sundarban Anil Krishna Mahavidyalaya (B.Ed.)|North 24 Parganas|affiliated|aided|http://www.anilkrishnabed.com|2012||1220
C-56796|U-0766|Sundarban B.Ed. College|South 24 Parganas|affiliated|private|http://www.sundarbanbedptti.org.in|2015||1220
C-57224|U-0766|Sundarban Minority B.Ed. College|North 24 Parganas|affiliated|private|http://www.sundarbanminoritybedcollege.in|2014||1220
C-11932|U-0766|Sunderban Ashutosh B.Ed. College for Women|South 24 Parganas|affiliated|private|http://www.sabedcg.org|2008||1220
C-48720|U-0766|Suniti Educational Trust|Nadia|affiliated|private|http://www.sunitiedu.in|2012||1220
C-11853|U-0766|Surendra Lal Das Teachers Training College|Howrah|affiliated|private|http://www.sldttc.org|2005||1220
C-57127|U-0766|Susmita College of Education|Nadia|affiliated|aided|http://susmitacedu.org|2016||1220
C-59199|U-0766|Swami Vibekananda College of Education|Paschim Medinipur|affiliated|private|http://www.svcoledu.net.in|2017||1220
C-50780|U-0766|Swami Vivekananda B.Ed. College|Birbhum|affiliated|private|http://www.swamivivekanandabedcollege.org|2014||1220
C-43348|U-0766|Swami Vivekananda College of Education|North 24 Parganas|affiliated|private|http://www.rkvmbedcollege.org|2005||
C-58403|U-0766|Swami Vivekananda College of Education|Hooghly|affiliated|private|http://www.swamivivekanandacollege.org|2015||1220
C-69311|U-0766|Swami Vivekananda College of Education|Uttar Dinajpur|affiliated|private|http://www.svce.org.in|2012||
C-58401|U-0766|Swami Vivekananda College of Education for Women|North 24 Parganas|affiliated|private|http://www.rkvmbedcollege.org|2016||1220
C-59929|U-0766|Swami Vivekananda Institution for Teachers Training|Purba Bardhaman|affiliated|private|http://www.sviftt.com|2017||1220
C-59238|U-0766|Swami Vivekananda Primary Teachers Training Institute|Murshidabad|affiliated|private|http://www.svptti.org.in|2015||1220
C-59347|U-0766|Swami Vivekananda Tribal College of Teachers Education|Paschim Medinipur|affiliated|private|http://www.meudipurswapneel.org|2014||1220
C-56798|U-0766|Swami Vivekananda Universal College of Education|Birbhum|affiliated|private|http://www.svucollege.in|2013||1219,1220,1225
C-44698|U-0766|SwarajnagarTeachers' Training College (B.Ed.)|Bankura|affiliated|private|http://www.snttc.in|2005||1220
C-49460|U-0766|Tagore Institute of Art & Education, Birbhum|Birbhum|affiliated|private|http://www.tagoreart.in|2009||1220
C-58394|U-0766|Tagore Mrinalini Devi Teachers Training College|Birbhum|affiliated|private|http://www.tmdttc.in|2017||1220
C-66928|U-0766|Talandu M.R. and N.C. Mohanta College|Hooghly|affiliated|private|http://talandu.in|2017||1220
C-53286|U-0766|Tanmoy College of Higher Education B.Ed.|North 24 Parganas|affiliated|private|http://www.tanmoycollege.in|2011||1220
C-59349|U-0766|Tara Maa Primary Teachers Training Institute|Paschim Medinipur|affiliated|private|http://www.taramaaptti.in|2015||1220
C-76401|U-0766|Taraknath College of Education|Hooghly|affiliated|private|https://taraknathcollege.org/|2022||
C-63214|U-0766|Tarapada Dey Educational Institution|Purba Bardhaman|affiliated|private|http://tarapadadeyeduinstitute.org|2019||1220
C-44666|U-0766|Tarapith College of B.Ed.|Birbhum|affiliated|private|http://www.tarapithbed.org.in|2009||1220
C-44671|U-0766|Tarasankar Bandyopadhyay B.Ed. Institution|Birbhum|affiliated|private|http://www.tarasankarbed.org|2007||1220
C-57991|U-0766|Tarifa Memorial Teachers Training College|Murshidabad|affiliated|private|http://www.tarifamemorialttc.org|2016||1220
C-59221|U-0766|Tebhaga Teachers Training College|Dakshin Dinajpur|affiliated|private|http://www.tttcollege.org|2016||1220
C-59342|U-0766|Techno India Teachers Training Institute|Alipurduar|affiliated|private|http://www.tittifkt.org|2017||1220
C-60413|U-0766|Techno India Teachers Training Institute, Tapshikhata Alipurduar|Alipurduar|affiliated|aided|http://www.tittiapd.org|2015||1220
C-59969|U-0766|Tehatta Institute of Education|Nadia|affiliated|private|http://www.tioe.org|2014||1220
C-59409|U-0766|Tehatta Sri Sri Krishnaray College of Education|Nadia|affiliated|private|http://www.tehattasskce.org.in|2016||1220
C-50781|U-0766|Thakur Anukul Chandra Satsang Mission Sadhanpith|Birbhum|affiliated|private|http://www.tacsms.org|2014||1220
C-68877|U-0766|Thakur Anukul Chandra Tapavan Vidyalaya|Birbhum|affiliated|aided|http://tactv.org.in|2014||1220
C-48327|U-0766|The Institute for Academic Excellence|Paschim Medinipur|affiliated|private|http://www.iaebed.org|2012||1220
C-53269|U-0766|Toshani College of Education|Birbhum|affiliated|private|http://www.toshanicollege.co.in|2015||1220
C-57832|U-0766|Totsol Educational Academy|North 24 Parganas|affiliated|private|http://totsolacademy.org.in|2015||1220
C-59708|U-0766|Trinity B.Ed. College|Darjeeling|affiliated|private|http://www.trinitybedcollege.in|2016||1220
C-69309|U-0766|Tufanganj College of Education|Cooch Behar|affiliated|private|http://tufanganjptti.com|2017||1220
C-48387|U-0766|Udyog College of Education|Bankura|affiliated|private|http://www.udyogcollege-org|2009||1220
C-7051|U-0766|Union Christian Training College|Murshidabad|constituent|state|http://www.uctcollege.org|1938||1220,1222
C-53234|U-0766|Universal College of Education|Malda|affiliated|aided|http://www.universalcollege.org.in|2015||1220
C-64934|U-0766|Usha Hiranmaye Teachers Training Institute D.El.Ed. and B.Ed.|Murshidabad|affiliated|aided|http://www.uhptti.org/|2020||1220
C-57121|U-0766|Usha Rani College of Education|Paschim Medinipur|affiliated|private|http://www.usharanicedu.org|2016||1220
C-42685|U-0766|Uttar Banga Womens' B.Ed. College|Malda|affiliated|private|http://www.uwwbed.org.in|2008||1220
C-58502|U-0766|Uttar Dinajpur P.T.T.I|Uttar Dinajpur|affiliated|private|http://www.udptti.org.in|2016||1220
C-62972|U-0766|Uttar Dinajpur Primary Teacher Training Institute Raiganj|Uttar Dinajpur|affiliated|private|http://www.udptti.com|2003||1220
C-44643|U-0766|Uttaran College of Education|Purba Bardhaman|affiliated|private|http://www.uce.co.in|2008||1220
C-66153|U-0766|Uttaran College of Education|Bankura|affiliated|private|http://educationunderuce-wb.org|2009||1220
C-57135|U-0766|Uttarayan College of Education|Cooch Behar|affiliated|private|http://www.uttarayancedu.org|2016||1220
C-42683|U-0766|Vibekananda Teacher Training College|Malda|affiliated|aided|http://www.whpes.org.in|2007||1220
C-44644|U-0766|Vidyapati Bachelor Education College|Purba Bardhaman|affiliated|private|http://www.vidyapatib-edcollege.org|2004||1220
C-58378|U-0766|Vidyasagar B.Ed. College|Nadia|affiliated|private|http://www.vidyasagarbedcollege.com|2017||1220
C-54586|U-0766|Vidyasagar College of Education for B.Ed. Addi.Course|Dakshin Dinajpur|affiliated|private|http://www.gmpvptti.org|2015||1220
C-45783|U-0766|Vidyasagar College of Education, Darjiling|Darjeeling|affiliated|private|http://www.vidyasagarcollegeofedu.org|2008||1220
C-44677|U-0766|Vidyasagar Foundation School of Education & Training|Purulia|affiliated|private|https://vfset.vidyasagar-foundation.org/|2008||
C-50266|U-0766|Vidyasagar Primary Teachers Training College B.Ed.|Malda|affiliated|private|http://www.vidyasagar-ptti.org|2012||1220
C-60529|U-0766|Vidyasagar Primary Teachers Training Institute, Dhamait|Purba Medinipur|affiliated|aided|http://www.vptti-dhamait.org.in|2016||1220
C-42688|U-0766|Vidyasagar Teacher Training College|Malda|affiliated|aided||2010||1220
C-44656|U-0766|Vidyasagar Teacher Training College|Purba Bardhaman|affiliated|private|http://www.vidyasagarttcollege.in|2008||1220
C-57116|U-0766|Vidyasagar Teachers Training Institute|Paschim Medinipur|affiliated|aided|http://www.vtti.ac.in|2012||1220
C-58156|U-0766|Vidyasagar Teachers Training Institute|South 24 Parganas|affiliated|private|http://vidyasagartti.com|2017||1220
C-19043|U-0766|Vidyasagar Teachers' Training College|Paschim Medinipur|affiliated|aided|http://www.vttcollege.org.in|1968||1220
C-57207|U-0766|Vivekananda B.Ed. and D.El.Ed. College|Murshidabad|affiliated|private|http://www.vbdcollege.org|2016||1220
C-50772|U-0766|Vivekananda College|Bankura|affiliated|private|http://www.vcollegebankura.org.in|2008||
C-52451|U-0766|Vivekananda College of Education|Purba Medinipur|affiliated|private|http://www.vced.org.in|2015||1220
C-57113|U-0766|Vivekananda College of Education|Paschim Medinipur|affiliated|private|http://www.vivekanandace.co.in|2016||1220
C-58500|U-0766|Vivekananda Institute of Education|Hooghly|affiliated|private|http://www.vbie.org|2015||1220
C-11941|U-0766|Vivekananda R. K. Mission B.Ed. College|Howrah|affiliated|private|https://vrkm.co.in/|2007||1220
C-19044|U-0766|Vivekjyoti College|Purba Medinipur|affiliated|private|http://www.vivekjyoticollege.edu.in|2008||1220
C-53285|U-0766|Vivodhananda Saraswati Teachers Training College|North 24 Parganas|affiliated|private|http://www.vsttc.org|2012||1220
C-53281|U-0766|Wali Institute of Teachers Education|North 24 Parganas|affiliated|private|http://www.witeducation.org|2010||1220
C-64892|U-0766|West Bengal Educational Institute Wbei|Bankura|affiliated|private|http://www.wbeit.org|2020||1220
C-50773|U-0766|West Point School of Education|Bankura|affiliated|private|http://wpse.in|2014||1220
C-58125|U-0766|Yeaqub Ali B.Ed. College|South 24 Parganas|affiliated|private|http://wwww.yeaqubalibedcollege.in|2017||1220
C-49987|U-0766|Yunush B.Ed. College|Malda|affiliated|private|http://www.yunushbed.in|2013||
C-55945|U-0772|Akui Kamalabala Womens College|Bankura|affiliated|local|https://www.akuiwomenscollege.org|2015||1244,1248,1251,1253,1254
C-44742|U-0772|Bankura Christian College|Bankura|constituent|aided|http://www.bankurachristiancollege.in|1903||1244,1251,1253-1257,1270,1271,1273,1274,1276,1278-1280
C-44723|U-0772|Bankura Sammilani College|Bankura|affiliated|local|http://www.bankurasammilanicollege.net|1948||1244,1261,1267
C-44730|U-0772|Bankura Zilla Saradamani Mahila Mahavidyapith|Bankura|affiliated|state|http://www.bzsmcollege.ac.in|1973||1244,1278,1279
C-44668|U-0772|Barjora College|Bankura|affiliated|university|http://www.barjoracollege.org|1985||1244,1248,1251-1256
C-44725|U-0772|Birsha Munda Memorial College|Bankura|affiliated|aided|http://www.bmmcollege.org|2010||1244,1247,1248,1253
C-44775|U-0772|Chatra Ramai Pandit Mahavidyalaya|Bankura|affiliated|state|http://crpmahavidyalaya.in|2000||1244
C-44761|U-0772|Chhatna Chandidas Mahavidyalaya|Bankura|affiliated|state|https://ccmv.in/|2007||1244,1248,1251,1253,1255,1257
C-44776|U-0772|Gobinda Prasad Mahavidyalaya|Bankura|affiliated|aided|http://www.gpm.ac.in|1985||1244,1267
C-53264|U-0772|Government General Degree College, Ranibandh|Bankura|affiliated|state|http://ranibandhgovtcollege.org|2013||1244,1248,1250,1251,1253,1256,1279
C-44653|U-0772|Indas Mahavidyalaya|Bankura|affiliated|state|http://indasmahavidyalaya.in|2006||1244,1248,1251,1253-1256,1265,1267,1270-1272,1275,1278-1280
C-44676|U-0772|Institute of Computer & Information Sciences|Bankura|affiliated|private|http://www.iciscollege.org.in|2001||1260
C-44759|U-0772|Jamini Roy College|Bankura|affiliated|university|http://jaminiroycollege.org|1986||1244
C-56708|U-0772|Jangal Mahal Teachers Training Institute|Bankura|affiliated|aided|http://www.khatrajtti.in|2015||1264
C-52646|U-0772|Kabi Jagadram Roy Government General Degree College|Bankura|affiliated|state|http://www.kjrggdc.ac.in|2015||1248,1251,1253,1254,1263,1267,1273,1277
C-44631|U-0772|Khatra Adibasi Mahavidyalaya|Bankura|affiliated|state|https://www.kamv.ac.in/|1979||1244-1247,1261,1262,1267,1269
C-6299|U-0772|National School of Management Studies Durgapur Chapter|Purba Bardhaman|affiliated|private|http://www.nsmsindia.in|2002||1258-1260
C-44726|U-0772|Onda Thana Mahavidyalaya|Bankura|affiliated|aided|http://www.ondathanamahavidyalaya.in|2007||1244,1248,1250,1251,1253-1256,1265,1276
C-44683|U-0772|Panchmura Mahavidyalaya|Bankura|affiliated|local|http://www.panchmuramahavidyalaya.org|1965||1244,1248,1250,1251,1253-1256,1261,1265,1271-1273,1275,1278,1279
C-44670|U-0772|Pandit Raghunath Murmu Smriti Mahavidyalaya|Bankura|constituent|state|http://www.prmsmahavidyalaya.ac.in|1986||1244-1247,1267,1268,1278
C-44768|U-0772|Patrasayer Mahavidyalaya|Bankura|affiliated|university|http://www.patrasayermahavidyalaya.in|2005||1244
C-44772|U-0772|Raipur Block Mahavidyalaya|Bankura|affiliated|university|http://raipurblockmahavidyalaya.net|2010||1244,1248,1250,1251,1253,1256,1266
C-44757|U-0772|Ramananda College|Bankura|constituent|state|https://ramanandacollege.ac.in/|1945||1244,1245,1249-1256,1261,1267,1270-1272,1279,1280
C-44675|U-0772|Saldiha College|Bankura|affiliated|state|http://www.saldihacollege.ac.in|1966||1244,1248-1251,1256,1261,1267
C-44779|U-0772|Saltora Netaji Centenary College|Bankura|affiliated|local|http://www.saltoranccollege.org|2000||1248,1251,1253-1256,1276
C-44762|U-0772|Sonamukhi College|Bankura|affiliated|local|http://sonamukhicollege.ac.in|1966||1244,1261,1267
C-44741|U-0772|Swami Dhananjay Das Kathiababa Mahavidyalaya|Bankura|affiliated|state|http://www.sddkm.in|2009||1244,1245,1247,1253,1256,1276
C-45314|U-0787|Acharya Brojendra Nath Seal College|Cooch Behar|affiliated|state|http://www.abnsealcollege.ac.in|1888||1396,1398-1406,1415-1421
C-45315|U-0787|Bakshirhat Mahavidyalaya|Cooch Behar|affiliated|university|http://www.bakshirhatmahavidyalaya.org|2006||1396
C-45786|U-0787|Baneswar Sarathibala Mahavidyalaya|Cooch Behar|affiliated|aided|https://bsm.ac.in|2009||1396,1398,1400-1404
C-45321|U-0787|Coochbehar College, Coochbehar|Cooch Behar|affiliated|aided|https://coochbeharcollege.ac.in|1970||1396,1398,1399,1401-1406,1417,1419,1420
C-45322|U-0787|Dewanhat Mahavidyalaya, Coochbehar|Cooch Behar|affiliated|state|https://dewanhatmahavidyalaya.ac.in/|2007||1396,1398,1400-1406
C-45323|U-0787|Dinhata College, Coochbehar|Cooch Behar|affiliated|aided|http://www.dinhatacollege.ac.in|1956||1396,1398,1399,1401-1407,1410,1411,1413,1415-1417,1419-1421
C-45787|U-0787|Ghoksadanga Birendra Mahavidyalaya, Coochbehar|Cooch Behar|affiliated|state|https://ghoksadangacollege.ac.in/|2010||1396,1398,1400,1401,1405,1406
C-45327|U-0787|Govt. College of Physical Education for Women, Coochbehar|Cooch Behar|affiliated|state|http://www.gcpew.ac.in|1985||1414
C-64708|U-0787|Indian Institution of Legal Studies Cooch Behar|Cooch Behar|affiliated|private|http://www.iilsindia.com/coochbehar/|2020||1409,1422
C-45788|U-0787|Madhusudan Hore Mahavidyalaya, Coochbehar|Cooch Behar|affiliated|private|http://www.mhm.ac.in|2011||1396-1398,1400-1404,1406
C-45324|U-0787|Mathabhanga College|Cooch Behar|affiliated|state|http://mtbcollege.ac.in|1969||1396
C-45325|U-0787|Mekhliganj College, Coochbehar|Cooch Behar|affiliated|state|http://www.mekliganjcollege.org|1996||1396,1398,1400,1401,1406
C-45326|U-0787|Netaji Subhas Mahavidyalaya, Coochbehar|Cooch Behar|affiliated|aided|http://www.nsmahavidyalaya.org.in|1985||1398,1399,1402-1405
C-45328|U-0787|Sitalkuchi College, Coochbehar|Cooch Behar|affiliated|aided|http://www.sitalkuchicollege.ac.in|1999||1398,1400-1407,1413
C-45329|U-0787|Thakur Panchanan Mahila Mahavidyalaya, Coochbehar|Cooch Behar|affiliated|state|http://www.tpmm.org.in|1981||1396,1398,1400-1406
C-45330|U-0787|Tufunganj Mahavidyalaya, Coochbehar|Cooch Behar|affiliated|aided|http://www.tufanganjmahavidyalaya.net|1971||1396,1399,1402-1405,1407
C-64582|U-0787|Uttarayan College of Law|Cooch Behar|affiliated|private|https://uclawindia.com/|2019||1408,1422
C-6192|U-0823|Institute of Engineering & Management|North 24 Parganas|constituent|private|http://www.iem.edu.in|1997||1446-1448,1450,1451
C-72081|U-0861|JIS School of Medical Science and Research|Howrah|constituent|university|https://jismsr.org|2024||1591
C-63842|U-0901|Durgapur Womens College Raiganj|Uttar Dinajpur|affiliated|private|http://www.durgapurwomencollege.com|2018||1663,1679,1680
C-65748|U-0901|Gourav Institute of Management Science|Paschim Medinipur|affiliated|private|http://www.gimshm.in|2018||$records$, E'\n') line
  join public.universities u on u.directory_code = split_part(line, '|', 2);

insert into public.programmes (university_id, degree, branch, level, term_kind, regulator, notes, semesters,
    source_name, source_url, source_checked_on, verification)
  select university_id, degree, branch, level, term_kind, regulator, notes, null, 'AISHE, national directory of higher education', 'https://dashboard.aishe.gov.in/hedirectory/', date '2026-12-23', 'imported'
  from listed_courses order by number
  on conflict (university_id, degree, branch) do nothing;
create temporary table course_numbers as
  select l.number, p.id from listed_courses l join public.programmes p using (university_id, degree, branch);
create unique index on course_numbers (number);
analyze course_numbers;
insert into public.institutions (directory_code, university_id, name, district, kind, management, website,
    founded, notes, source_name, source_url, source_checked_on, verification)
  select code, university_id, name, district, kind, management, website, founded, notes, 'AISHE, national directory of higher education', 'https://dashboard.aishe.gov.in/hedirectory/', date '2026-12-23', 'imported'
  from listed_colleges
  on conflict do nothing;
insert into public.institution_programmes (institution_id, programme_id)
  select i.id, p.id
  from listed_colleges c
  join public.institutions i on i.directory_code = c.code
  cross join lateral regexp_split_to_table(c.courses, ',') part
  cross join lateral generate_series(split_part(part, '-', 1)::int,
    coalesce(nullif(split_part(part, '-', 2), ''), split_part(part, '-', 1))::int) n
  join course_numbers p on p.number = n
  where c.courses <> ''
  on conflict do nothing;
