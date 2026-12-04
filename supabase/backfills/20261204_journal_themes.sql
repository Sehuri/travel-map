-- Preview by default. Only the release operator should set apply_changes to true.
begin;

create temporary table theme_import_mode (apply_changes boolean not null) on commit drop;
insert into theme_import_mode values (false);

create temporary table theme_import_approved (
  number integer primary key,
  journal_id uuid not null unique,
  expected_version uuid not null unique,
  primary_theme text not null,
  secondary_theme text,
  check (primary_theme <> secondary_theme)
) on commit drop;

insert into theme_import_approved (number,journal_id,expected_version,primary_theme,secondary_theme) values
 (1,'c30edb74-aacd-44e2-851d-3f01917631ba','6e61d1da-183f-47cb-826e-d0ab838eafc5','mountain',null),
 (2,'5f6477a6-8b3c-482d-95f9-376deb68b150','bdcfe215-7c71-4585-b0b9-95d06de45153','mountain','river'),
 (3,'7f1546bf-28e6-4173-92b2-524173304ed8','79f42607-c72a-46e0-aab0-d2a7636a1add','sea',null),
 (4,'12621df4-e96a-4aff-8590-dc2458174ee0','48a43314-fb94-4143-805c-313d48781db1','sea',null),
 (5,'6bfabfb8-2656-4d04-9d26-07b54faa5fd1','6465c138-177a-403a-ab2a-8606de183cc7','sea',null),
 (6,'9dccb979-17e6-4129-a5fc-5f4c40fbb2e1','7425e121-7912-405f-9cd9-f44d6b858501','night','old-town'),
 (7,'e8783783-42bd-4532-81c4-961e7c7434d2','a7526083-77a1-483e-a2d0-c36f265c7d63','countryside','old-town'),
 (8,'d5061ec2-5476-45a6-ade9-14b3164e6d60','b0a1e838-6267-43ab-8922-79bb11e30820','skyline','night'),
 (9,'58fea798-4eb8-43fc-a4e4-e472639ddfe0','cce9a8db-f93d-4eb8-be6b-14896f272a17','snow','streets'),
 (10,'081c2a5b-feaf-4fcb-ab98-06040a54efbd','5b90fd49-da6a-4971-8598-a5e11786d4af','heritage',null),
 (11,'3b09a323-1ce1-4ae5-bd44-378a2ead9e3d','aaddaaec-afcf-4f70-9470-2bf02768b86c','streets','heritage'),
 (12,'c217eea1-60b0-4f10-a260-31e95bf21a24','645db972-19fa-4d52-a07b-5c8351929f70','forest','heritage'),
 (13,'c762d981-70bc-4e50-a01f-3683a6284a3d','04561909-8220-44a8-b114-9b22cc141d48','heritage',null),
 (14,'828fb048-d896-4d2a-870e-34d5d2e4c605','afd0961d-adc8-4d87-b2ec-c2ae20ef21e7','amusement',null),
 (15,'c73be002-619a-4f98-aa7c-291bd8bb1799','7d5e688b-e303-49ba-abcb-1c293eb4888e','night','streets'),
 (16,'7435319c-5321-4f91-b23c-38fcf0698e17','a8fbb3ae-b0dc-461a-bb0c-ded20b803cb1','sea',null),
 (17,'1e1786e2-4c2b-43ba-9457-eae0a11c9b2a','68f843e6-9abf-4950-839d-6da1e03fcb1c','sea',null),
 (18,'15fdf04e-af72-4ba5-b530-153f21fa0e53','e3442f70-f319-4ad2-8c92-764f784b64ba','sea',null),
 (19,'4480245c-afeb-4644-a5b9-d16654466c9c','8ad5da2c-c572-4a2a-9656-1295fd1af6b9','snow','sea'),
 (20,'991cb373-b9ac-4315-9d43-c15c4fadd569','f96949c8-7959-4539-82f0-1dd77dc0df75','sea',null),
 (21,'b8d1f3ab-068c-4005-b54f-6c33ca1c7797','468841fa-2971-42b5-8160-9f02434b3cae','island','sea'),
 (22,'921b790a-acc9-4f3d-af5c-17b41f474b1d','dcef80c1-e7f4-48aa-912b-1ddff549afc0','skyline',null),
 (23,'368418f7-aa37-4b40-9e3c-bbce4839ee43','c62746d6-8cd1-465d-9aa1-66f2b1824458','river','forest'),
 (24,'42b3f398-b445-49fb-b3a8-8f1a7d602afd','04706971-71d1-4e17-946b-3c4d834e67a4','heritage',null),
 (25,'c0bf8f89-fbd5-46c2-8625-0c25d256ab1c','869117a2-3361-4b2e-b836-60d387d5d170','river','old-town'),
 (26,'ca9cc5bf-a102-4010-90f0-58fb811db950','b532e307-fc8a-4f12-9905-44896f3affba','island','sea'),
 (27,'86396133-c281-403e-9119-f44c501e0a10','0dd87044-5199-49b0-9dd8-3ea07beecfa4','heritage',null),
 (28,'0092a15f-6995-42a7-ada1-27c8dd77ca1c','b82fc378-d65b-4983-bcb6-e8ec2a68141a','greenery','river'),
 (29,'bdd8f56a-2581-433f-9cfd-596b66ef22fa','f4b8ee47-8317-4f8f-a9d5-b016cf738472','greenery',null),
 (30,'a8109992-bc05-47e5-8fa6-5c280b06607d','3b32cd65-581f-4951-928a-8449b92f46cd','streets',null),
 (31,'07d5da04-f9b5-4860-a22b-c52d83ce399e','cd2a3b20-048e-426c-98f9-7adfd8ff495a','forest',null),
 (32,'1ad1a6b3-1e23-4d56-b555-bc0b95c2a20a','ffe9d083-c1cc-41d5-8d90-7d8dab86d1d3','night','skyline'),
 (33,'a04eb1a2-9a0e-4ecd-a684-b8823552afa4','28b0455b-a111-4f53-b3e9-197777eda8f1','volcano','mountain'),
 (34,'38c8c014-8a24-4759-a463-17b51e205ad5','a1efd854-95d1-49ff-a3a1-e3af03079159','sea',null),
 (35,'0322cc28-99a1-4d3a-9841-a3fe968212c9','c9e42865-aa92-459a-b39b-08862a431879','mountain',null),
 (36,'cc557551-3831-4b59-bf4e-4949e73ed1fd','5a0831a0-0110-4f68-bb6f-ead965cb7b09','river',null),
 (37,'b1915535-464c-4f7b-a483-8951da691064','3a2cb945-b6d7-47da-9fac-6e6a8cb93953','forest',null),
 (38,'a5fd8852-bd03-4c4c-8b6e-4367b938ba24','81acf694-9c24-452a-abe5-acfa524d6a6c','old-town','streets'),
 (39,'400dfd7d-5ca5-4627-9527-3e75c7c3d32a','c3b04be4-c592-4321-991f-1be3287babc7','old-town','river'),
 (40,'7fc428e2-1d89-4b32-8eea-ef612e5c0860','4e529b4a-0576-4fe8-8874-8921a459187c','night','skyline'),
 (41,'b708ae73-5e04-4c8e-9ae9-91bd850bf8c5','5d35c38e-f166-464d-a52b-10a38d20dc39','old-town','river'),
 (42,'afde7bbb-e7e7-4d48-af0e-bcb3fa873264','f31a7e90-7186-4e91-ac4b-1bb9057abf77','heritage',null),
 (43,'62e567de-106b-49a0-b602-f9b9d27d83e7','315c5382-a386-46e8-9493-c39bd5632729','exhibitions','lake'),
 (44,'e1c864a3-9b05-4df2-adce-b0958c2f1f35','16a2f896-86f6-4ae3-b445-f07dff2f2868','lake',null),
 (45,'51f9cbf9-e6b3-4328-93a3-b05839bf1d52','87b60da8-9d34-4248-ad4b-06897a337c8c','night','streets'),
 (46,'612a705f-722e-4ed2-aa53-cb2741c78373','72a9305c-0ceb-4bd0-995a-701f11daed9b','heritage',null),
 (47,'d48e9d68-8a57-4c2f-a960-afb27a47f994','720184f0-785b-48cd-8df3-4e89cdf53cb8','heritage','exhibitions'),
 (48,'484b40a8-a430-42aa-963e-4f8c261dcad5','5123f9da-3695-4a3f-92a2-c3b8ea4fd110','old-town','night'),
 (49,'fc9b5f2d-0b58-4916-a296-16706e962cbf','847ff5a9-d67e-44ba-b072-743fa25efdf0','heritage',null),
 (50,'07da9e8f-f746-45c8-9a8b-66efbb9544be','a6d080cc-8089-4dac-ad79-1cfc832b5d71','old-town',null),
 (51,'320d6fd8-1168-40f6-bbc8-7ce3ecb57781','67d3a54e-561c-41cd-b5c4-82a6a0a32ffe','lake',null),
 (52,'ae3d1f26-921d-48e0-92b2-d3d849d1c46c','74ad1650-8ed5-4b8b-92e9-41ea8ddaed5f','heritage',null),
 (53,'0083a38c-bb1d-45d6-9163-76e8c19eb884','72b1f1ed-fa26-46a8-b79b-94c2c7ecb047','sea',null),
 (54,'e0ff350c-a6d0-4cc3-b3b7-d1284aec36ec','6f7af1a6-5d27-4092-ad89-b19e09bf26ad','desert',null),
 (55,'492144d6-2046-4e32-aadb-54b12ec4714d','bc333992-41c6-4ad9-86bb-00dffb008463','streets',null),
 (56,'80ceec22-b38f-4be6-9164-faec8aac9f82','4d122fea-051a-40e5-b85e-61bed12402e6','skyline','night'),
 (57,'eb7427eb-440b-4ff8-8fab-672913755500','ea580897-4ce4-4651-8fb1-72caa623dd43','heritage',null),
 (58,'b0bdc8d1-7181-45be-87ed-14176e482fa4','b78de102-96b0-4514-a5e9-aec8bd451232','streets',null),
 (59,'d0fb508b-85ea-4b96-80ce-c6afa87ab2ee','78e4ff1a-1471-4ba2-a0f6-5b66c99ee7ed','heritage',null),
 (60,'6e8e431e-c11f-40d1-b2f6-2c1acf4bee5c','2f7a4c9e-28ab-47b3-9d54-fb558c3d983b','heritage',null),
 (61,'d4b97b4c-bb1d-4b0b-b591-512dd9134447','916ff95c-868a-44ef-954f-f6bca5c0260b','old-town','streets'),
 (62,'e02e9eab-ba97-4d84-a429-f11f27f8fa2e','1c4d8f7f-3825-419d-8bb6-00fcc56468f7','streets','old-town'),
 (63,'f04d3191-4769-4cb7-abde-cb8f7dbeb7ea','b77229c8-2364-4d7f-8ff6-27b0af50170d','sea','streets'),
 (64,'3b3c550d-3f74-4802-9c24-dc63eac5f02e','d75ca004-3312-4c00-8d73-527539c55808','sea','skyline'),
 (65,'021377f9-bfc8-4ecb-99b6-12b7f7e35cac','a5dc78bd-6e60-4872-a586-80124bfe1de9','streets',null),
 (66,'6fa2baab-7ede-4161-b893-358529c44654','37cb5466-4d02-4b0b-9978-bebb0728b365','streets',null),
 (67,'6f79d86c-9116-4adb-bb6c-0ef4dc2acd00','06be0e90-77b1-4f54-b55b-43eeb91ea651','streets','exhibitions'),
 (68,'20965f50-dbe3-47c5-bd46-d368f573daac','98fcc55f-6103-42fe-af58-4d91f9198fd6','mountain',null);

-- Lock only approved entries in apply mode. Publication uses the same entry lock.
do $$
begin
  if (select apply_changes from theme_import_mode) then
    perform e.id from public.journal_entries e join theme_import_approved a on a.journal_id=e.id
    order by e.id for update of e;
  end if;
end
$$;

create temporary table theme_import_review on commit drop as
select a.*, e.published_version_id as current_version, e.status, e.visibility,
  e.published_at,e.updated_at,e.pinned_at, v.content->>'title' as current_title,
  p.city_name, jsonb_array_length(v.content->'photos') as photo_count,
  v.content->>'cover_id' as cover_id,
  case when v.content ?| array['primary_theme','secondary_theme']
    then v.content->>'primary_theme' else b.primary_theme end as current_primary,
  case when v.content ?| array['primary_theme','secondary_theme']
    then v.content->>'secondary_theme' else b.secondary_theme end as current_secondary,
  case
    when e.id is null then 'missing'
    when e.status<>'published' or e.visibility<>'public' or e.published_version_id is null then 'not_public'
    when e.published_version_id<>a.expected_version then 'version_changed'
    when main.id is null or (a.secondary_theme is not null and extra.id is null) then 'invalid_theme'
    when v.content ?| array['primary_theme','secondary_theme'] then
      case when (v.content->>'primary_theme',v.content->>'secondary_theme')
        is not distinct from (a.primary_theme,a.secondary_theme) then 'unchanged' else 'theme_conflict' end
    when b.entry_id is not null then
      case when (b.version_id,b.primary_theme,b.secondary_theme)
        is not distinct from (a.expected_version,a.primary_theme,a.secondary_theme)
        then 'unchanged' else 'theme_conflict' end
    else 'ready'
  end as result
from theme_import_approved a
left join public.journal_entries e on e.id=a.journal_id
left join public.journal_versions v on v.entry_id=e.id and v.id=e.published_version_id
left join public.journal_places p on p.id=v.place_id
left join public.journal_theme_backfill b on b.entry_id=e.id
left join public.journal_theme_catalog main on main.id=a.primary_theme
left join public.journal_theme_catalog extra on extra.id=a.secondary_theme;

do $$
begin
  if (select count(*) from theme_import_review) <> 68
    or (select count(secondary_theme) from theme_import_review) <> 30 then
    raise exception 'Expected 68 unique approved entries and 30 secondary themes';
  end if;
  if (select apply_changes from theme_import_mode) then
    if exists (select 1 from theme_import_review where result not in ('ready','unchanged')) then
      raise exception 'Import refused. Run the preview and review all differences before applying.';
    end if;
    insert into public.journal_theme_backfill (entry_id,version_id,primary_theme,secondary_theme)
    select journal_id,expected_version,primary_theme,secondary_theme from theme_import_review where result='ready';
  end if;
end
$$;

select r.*,case when m.apply_changes and r.result='ready' then 'inserted' else r.result end as outcome
from theme_import_review r cross join theme_import_mode m order by r.number;

commit;
