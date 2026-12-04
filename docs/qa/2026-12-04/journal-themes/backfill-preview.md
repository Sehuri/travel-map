# 68 篇公开手记主题回填对照

2026-12-04 · 从公开接口读取当前手记与发布版本，在隔离 PostgreSQL 中执行预览和两次回填。

68 个 UUID 全部公开且唯一。逐行匹配附录，主主题 68 个，副主题 30 个，38 个空副主题保存为 SQL NULL。当前公开版本共关联 464 张照片，68 篇有封面，3 篇置顶。照片核对读取了公开媒体元数据。

隔离预览返回 68 条可写候选。首次执行写入 68 条主题映射，再次执行写入 0 条。手记、版本、地点、图片引用、封面、时间和置顶字段的回填前后快照一致。初始定稿的两条版本差异另列如下。

## 与定稿时版本的差异

| 手记 | 定稿时版本 | 回填候选绑定的当前版本 | 核对结果 |
| --- | --- | --- | --- |
| 绝景在三清 | `2010cf8b-0a36-4118-930a-6c919fdf06a3` | `6e61d1da-183f-47cb-826e-d0ab838eafc5` | 已关联上饶。可对照的标题、正文、自由标签、照片引用与顺序、封面均一致。 |
| 在皖南，把脚步交给山路 | `158462f5-6145-46ea-94f0-9eedf9da771b` | `bdcfe215-7c71-4585-b0b9-95d06de45153` | 已关联宣城。可对照的标题、正文、自由标签、照片引用与顺序、封面均一致。 |

候选保留附录定稿主题，使用已核对的当前版本作为写入条件。城市关联属于已公开的数据。回填只写独立主题表。

## 逐篇回填预览

「已核对」表示该行对照了定稿主副主题和当前公开版本，并在隔离回放中通过。版本列显示 UUID 前 8 位，批准的完整 UUID 见回填 SQL。

| # | 手记直链 UUID 与标题 | 当前关联城市 | 主主题 | 副主题 | 当前公开版本 | 照片数 | 置顶 | 预览 |
| ---: | --- | --- | --- | --- | --- | ---: | --- | --- |
| 01 | [绝景在三清](https://sehuri.github.io/travel-map/journal.html?id=c30edb74-aacd-44e2-851d-3f01917631ba) · `c30edb74-aacd-44e2-851d-3f01917631ba` | 上饶 | 山野 | — | `6e61d1da` | 18 | — | 已核对 |
| 02 | [在皖南，把脚步交给山路](https://sehuri.github.io/travel-map/journal.html?id=5f6477a6-8b3c-482d-95f9-376deb68b150) · `5f6477a6-8b3c-482d-95f9-376deb68b150` | 宣城 | 山野 | 川流 | `bdcfe215` | 17 | — | 已核对 |
| 03 | [海浪捎来异国私语](https://sehuri.github.io/travel-map/journal.html?id=7f1546bf-28e6-4173-92b2-524173304ed8) · `7f1546bf-28e6-4173-92b2-524173304ed8` | 三亚 | 听海 | — | `79f42607` | 15 | — | 已核对 |
| 04 | [云低时抵达海岸尽头](https://sehuri.github.io/travel-map/journal.html?id=12621df4-e96a-4aff-8590-dc2458174ee0) · `12621df4-e96a-4aff-8590-dc2458174ee0` | 三亚 | 听海 | — | `48a43314` | 7 | — | 已核对 |
| 05 | [日光停在椰影之间](https://sehuri.github.io/travel-map/journal.html?id=6bfabfb8-2656-4d04-9d26-07b54faa5fd1) · `6bfabfb8-2656-4d04-9d26-07b54faa5fd1` | 三亚 | 听海 | — | `6465c138` | 11 | — | 已核对 |
| 06 | [人声里的一场焰色盛宴](https://sehuri.github.io/travel-map/journal.html?id=9dccb979-17e6-4129-a5fc-5f4c40fbb2e1) · `9dccb979-17e6-4129-a5fc-5f4c40fbb2e1` | 上饶 | 夜色 | 旧城 | `7425e121` | 11 | — | 已核对 |
| 07 | [晴日古村，满目晒秋](https://sehuri.github.io/travel-map/journal.html?id=e8783783-42bd-4532-81c4-961e7c7434d2) · `e8783783-42bd-4532-81c4-961e7c7434d2` | 上饶 | 田园 | 旧城 | `a7526083` | 5 | — | 已核对 |
| 08 | [从日落，看到东京亮灯](https://sehuri.github.io/travel-map/journal.html?id=d5061ec2-5476-45a6-ade9-14b3164e6d60) · `d5061ec2-5476-45a6-ade9-14b3164e6d60` | 东京 | 天际 | 夜色 | `b0a1e838` | 10 | — | 已核对 |
| 09 | [落雪的那道丁目](https://sehuri.github.io/travel-map/journal.html?id=58fea798-4eb8-43fc-a4e4-e472639ddfe0) · `58fea798-4eb8-43fc-a4e4-e472639ddfe0` | 东京 | 雪境 | 街巷 | `cce9a8db` | 11 | 是 | 已核对 |
| 10 | [香火漫过檐下](https://sehuri.github.io/travel-map/journal.html?id=081c2a5b-feaf-4fcb-ab98-06040a54efbd) · `081c2a5b-feaf-4fcb-ab98-06040a54efbd` | 东京 | 古迹 | — | `5b90fd49` | 2 | — | 已核对 |
| 11 | [阶梯之上，等候相逢](https://sehuri.github.io/travel-map/journal.html?id=3b09a323-1ce1-4ae5-bd44-378a2ead9e3d) · `3b09a323-1ce1-4ae5-bd44-378a2ead9e3d` | 东京 | 街巷 | 古迹 | `aaddaaec` | 6 | — | 已核对 |
| 12 | [沿着鸟居，往山间慢慢走](https://sehuri.github.io/travel-map/journal.html?id=c217eea1-60b0-4f10-a260-31e95bf21a24) · `c217eea1-60b0-4f10-a260-31e95bf21a24` | 京都 | 林间 | 古迹 | `645db972` | 6 | — | 已核对 |
| 13 | [在护城河畔，遥望天守阁](https://sehuri.github.io/travel-map/journal.html?id=c762d981-70bc-4e50-a01f-3683a6284a3d) · `c762d981-70bc-4e50-a01f-3683a6284a3d` | 大阪 | 古迹 | — | `04561909` | 4 | — | 已核对 |
| 14 | [在这里，快乐没有倒计时](https://sehuri.github.io/travel-map/journal.html?id=828fb048-d896-4d2a-870e-34d5d2e4c605) · `828fb048-d896-4d2a-870e-34d5d2e4c605` | 大阪 | 乐园 | — | `afd0961d` | 7 | — | 已核对 |
| 15 | [在霓虹里接住大阪的烟火](https://sehuri.github.io/travel-map/journal.html?id=c73be002-619a-4f98-aa7c-291bd8bb1799) · `c73be002-619a-4f98-aa7c-291bd8bb1799` | 大阪 | 夜色 | 街巷 | `7d5e688b` | 4 | — | 已核对 |
| 16 | [借一方画框，收纳整片威海湾](https://sehuri.github.io/travel-map/journal.html?id=7435319c-5321-4f91-b23c-38fcf0698e17) · `7435319c-5321-4f91-b23c-38fcf0698e17` | 威海 | 听海 | — | `a8fbb3ae` | 4 | — | 已核对 |
| 17 | [等一场沉入海里的落日](https://sehuri.github.io/travel-map/journal.html?id=1e1786e2-4c2b-43ba-9457-eae0a11c9b2a) · `1e1786e2-4c2b-43ba-9457-eae0a11c9b2a` | 威海 | 听海 | — | `68f843e6` | 3 | — | 已核对 |
| 18 | [大海留住了一艘远行的船](https://sehuri.github.io/travel-map/journal.html?id=15fdf04e-af72-4ba5-b530-153f21fa0e53) · `15fdf04e-af72-4ba5-b530-153f21fa0e53` | 威海 | 听海 | — | `e3442f70` | 4 | — | 已核对 |
| 19 | [风雪替日出赴约](https://sehuri.github.io/travel-map/journal.html?id=4480245c-afeb-4644-a5b9-d16654466c9c) · `4480245c-afeb-4644-a5b9-d16654466c9c` | 威海 | 雪境 | 听海 | `8ad5da2c` | 9 | — | 已核对 |
| 20 | [往海的方向走](https://sehuri.github.io/travel-map/journal.html?id=991cb373-b9ac-4315-9d43-c15c4fadd569) · `991cb373-b9ac-4315-9d43-c15c4fadd569` | 威海 | 听海 | — | `f96949c8` | 3 | — | 已核对 |
| 21 | [在小岛，把时间交给海浪](https://sehuri.github.io/travel-map/journal.html?id=b8d1f3ab-068c-4005-b54f-6c33ca1c7797) · `b8d1f3ab-068c-4005-b54f-6c33ca1c7797` | 威海 | 离岛 | 听海 | `468841fa` | 6 | — | 已核对 |
| 22 | [珠江边望细腰](https://sehuri.github.io/travel-map/journal.html?id=921b790a-acc9-4f3d-af5c-17b41f474b1d) · `921b790a-acc9-4f3d-af5c-17b41f474b1d` | 广州 | 天际 | — | `dcef80c1` | 2 | — | 已核对 |
| 23 | [午后走过校园与江堤](https://sehuri.github.io/travel-map/journal.html?id=368418f7-aa37-4b40-9e3c-bbce4839ee43) · `368418f7-aa37-4b40-9e3c-bbce4839ee43` | 广州 | 川流 | 林间 | `c62746d6` | 3 | — | 已核对 |
| 24 | [细看檐下雕花](https://sehuri.github.io/travel-map/journal.html?id=42b3f398-b445-49fb-b3a8-8f1a7d602afd) · `42b3f398-b445-49fb-b3a8-8f1a7d602afd` | 广州 | 古迹 | — | `04706971` | 1 | — | 已核对 |
| 25 | [晨光落向河仓](https://sehuri.github.io/travel-map/journal.html?id=c0bf8f89-fbd5-46c2-8625-0c25d256ab1c) · `c0bf8f89-fbd5-46c2-8625-0c25d256ab1c` | 新加坡 | 川流 | 旧城 | `869117a2` | 5 | — | 已核对 |
| 26 | [风漫过南岸的浪](https://sehuri.github.io/travel-map/journal.html?id=ca9cc5bf-a102-4010-90f0-58fb811db950) · `ca9cc5bf-a102-4010-90f0-58fb811db950` | 新加坡 | 离岛 | 听海 | `b532e307` | 8 | — | 已核对 |
| 27 | [路过这一片斑斓](https://sehuri.github.io/travel-map/journal.html?id=86396133-c281-403e-9119-f44c501e0a10) · `86396133-c281-403e-9119-f44c501e0a10` | 新加坡 | 古迹 | — | `0dd87044` | 1 | — | 已核对 |
| 28 | [登机之前，再逛一座花园](https://sehuri.github.io/travel-map/journal.html?id=0092a15f-6995-42a7-ada1-27c8dd77ca1c) · `0092a15f-6995-42a7-ada1-27c8dd77ca1c` | 新加坡 | 绿境 | 川流 | `b82fc378` | 3 | — | 已核对 |
| 29 | [穹顶之内，藏着异乡草木](https://sehuri.github.io/travel-map/journal.html?id=bdd8f56a-2581-433f-9cfd-596b66ef22fa) · `bdd8f56a-2581-433f-9cfd-596b66ef22fa` | 新加坡 | 绿境 | — | `f4b8ee47` | 2 | — | 已核对 |
| 30 | [食阁寻南洋滋味](https://sehuri.github.io/travel-map/journal.html?id=a8109992-bc05-47e5-8fa6-5c280b06607d) · `a8109992-bc05-47e5-8fa6-5c280b06607d` | 新加坡 | 街巷 | — | `3b32cd65` | 3 | — | 已核对 |
| 31 | [晨光里的螺旋树洞](https://sehuri.github.io/travel-map/journal.html?id=07d5da04-f9b5-4860-a22b-c52d83ce399e) · `07d5da04-f9b5-4860-a22b-c52d83ce399e` | 新加坡 | 林间 | — | `cd2a3b20` | 1 | — | 已核对 |
| 32 | [在滨海湾，等城市慢慢亮起来](https://sehuri.github.io/travel-map/journal.html?id=1ad1a6b3-1e23-4d56-b555-bc0b95c2a20a) · `1ad1a6b3-1e23-4d56-b555-bc0b95c2a20a` | 新加坡 | 夜色 | 天际 | `ffe9d083` | 4 | — | 已核对 |
| 33 | [天亮以后，像走进另一颗星球](https://sehuri.github.io/travel-map/journal.html?id=a04eb1a2-9a0e-4ecd-a684-b8823552afa4) · `a04eb1a2-9a0e-4ecd-a684-b8823552afa4` | 泗水 | 火山 | 山野 | `28b0455b` | 35 | 是 | 已核对 |
| 34 | [在滨海长道慢慢走](https://sehuri.github.io/travel-map/journal.html?id=38c8c014-8a24-4759-a463-17b51e205ad5) · `38c8c014-8a24-4759-a463-17b51e205ad5` | 深圳 | 听海 | — | `a1efd854` | 4 | — | 已核对 |
| 35 | [自古一条路，云下过长空](https://sehuri.github.io/travel-map/journal.html?id=0322cc28-99a1-4d3a-9841-a3fe968212c9) · `0322cc28-99a1-4d3a-9841-a3fe968212c9` | 渭南 | 山野 | — | `c9e42865` | 21 | — | 已核对 |
| 36 | [凭岸听长江低声](https://sehuri.github.io/travel-map/journal.html?id=cc557551-3831-4b59-bf4e-4949e73ed1fd) · `cc557551-3831-4b59-bf4e-4949e73ed1fd` | 芜湖 | 川流 | — | `5a0831a0` | 2 | — | 已核对 |
| 37 | [于城隅寻一片山林](https://sehuri.github.io/travel-map/journal.html?id=b1915535-464c-4f7b-a483-8951da691064) · `b1915535-464c-4f7b-a483-8951da691064` | 芜湖 | 林间 | — | `3a2cb945` | 4 | — | 已核对 |
| 38 | [旧巷藏住半城烟火](https://sehuri.github.io/travel-map/journal.html?id=a5fd8852-bd03-4c4c-8b6e-4367b938ba24) · `a5fd8852-bd03-4c4c-8b6e-4367b938ba24` | 芜湖 | 旧城 | 街巷 | `81acf694` | 9 | — | 已核对 |
| 39 | [白公堤上，灯火落满河湾](https://sehuri.github.io/travel-map/journal.html?id=400dfd7d-5ca5-4627-9527-3e75c7c3d32a) · `400dfd7d-5ca5-4627-9527-3e75c7c3d32a` | 苏州 | 旧城 | 川流 | `c3b04be4` | 2 | — | 已核对 |
| 40 | [从苏州中心，望向夜色之门](https://sehuri.github.io/travel-map/journal.html?id=7fc428e2-1d89-4b32-8eea-ef612e5c0860) · `7fc428e2-1d89-4b32-8eea-ef612e5c0860` | 苏州 | 夜色 | 天际 | `4e529b4a` | 3 | — | 已核对 |
| 41 | [水巷悠长，慢读姑苏旧时光](https://sehuri.github.io/travel-map/journal.html?id=b708ae73-5e04-4c8e-9ae9-91bd850bf8c5) · `b708ae73-5e04-4c8e-9ae9-91bd850bf8c5` | 苏州 | 旧城 | 川流 | `5d35c38e` | 7 | — | 已核对 |
| 42 | [黄墙之下，腊梅与猫同栖](https://sehuri.github.io/travel-map/journal.html?id=afde7bbb-e7e7-4d48-af0e-bcb3fa873264) · `afde7bbb-e7e7-4d48-af0e-bcb3fa873264` | 苏州 | 古迹 | — | `f31a7e90` | 4 | — | 已核对 |
| 43 | [书海之间，遥看湖上风物](https://sehuri.github.io/travel-map/journal.html?id=62e567de-106b-49a0-b602-f9b9d27d83e7) · `62e567de-106b-49a0-b602-f9b9d27d83e7` | 苏州 | 博览 | 湖畔 | `315c5382` | 3 | — | 已核对 |
| 44 | [一湖烟雨，半城楼台](https://sehuri.github.io/travel-map/journal.html?id=e1c864a3-9b05-4df2-adce-b0958c2f1f35) · `e1c864a3-9b05-4df2-adce-b0958c2f1f35` | 苏州 | 湖畔 | — | `16a2f896` | 2 | — | 已核对 |
| 45 | [华灯起处，一眼见盛唐](https://sehuri.github.io/travel-map/journal.html?id=51f9cbf9-e6b3-4328-93a3-b05839bf1d52) · `51f9cbf9-e6b3-4328-93a3-b05839bf1d52` | 西安 | 夜色 | 街巷 | `87b60da8` | 6 | — | 已核对 |
| 46 | [晨光落古塔，静听千年回响](https://sehuri.github.io/travel-map/journal.html?id=612a705f-722e-4ed2-aa53-cb2741c78373) · `612a705f-722e-4ed2-aa53-cb2741c78373` | 西安 | 古迹 | — | `72a9305c` | 3 | — | 已核对 |
| 47 | [沉默兵俑，藏尽岁月](https://sehuri.github.io/travel-map/journal.html?id=d48e9d68-8a57-4c2f-a960-afb27a47f994) · `d48e9d68-8a57-4c2f-a960-afb27a47f994` | 西安 | 古迹 | 博览 | `720184f0` | 6 | — | 已核对 |
| 48 | [城墙根下，看尽朝暮长安](https://sehuri.github.io/travel-map/journal.html?id=484b40a8-a430-42aa-963e-4f8c261dcad5) · `484b40a8-a430-42aa-963e-4f8c261dcad5` | 西安 | 旧城 | 夜色 | `5123f9da` | 4 | — | 已核对 |
| 49 | [榜眼旧宅里，听一曲皮影腔](https://sehuri.github.io/travel-map/journal.html?id=fc9b5f2d-0b58-4916-a296-16706e962cbf) · `fc9b5f2d-0b58-4916-a296-16706e962cbf` | 西安 | 古迹 | — | `847ff5a9` | 5 | — | 已核对 |
| 50 | [江风漫过坡巷](https://sehuri.github.io/travel-map/journal.html?id=07da9e8f-f746-45c8-9a8b-66efbb9544be) · `07da9e8f-f746-45c8-9a8b-66efbb9544be` | 重庆 | 旧城 | — | `a6d080cc` | 5 | — | 已核对 |
| 51 | [一面向湖，一面望贺兰](https://sehuri.github.io/travel-map/journal.html?id=320d6fd8-1168-40f6-bbc8-7ce3ecb57781) · `320d6fd8-1168-40f6-bbc8-7ce3ecb57781` | 银川 | 湖畔 | — | `67d3a54e` | 3 | — | 已核对 |
| 52 | [古堡尽头，望见贺兰](https://sehuri.github.io/travel-map/journal.html?id=ae3d1f26-921d-48e0-92b2-d3d849d1c46c) · `ae3d1f26-921d-48e0-92b2-d3d849d1c46c` | 银川 | 古迹 | — | `74ad1650` | 11 | — | 已核对 |
| 53 | [在湘南的海风里，多待一会儿](https://sehuri.github.io/travel-map/journal.html?id=0083a38c-bb1d-45d6-9163-76e8c19eb884) · `0083a38c-bb1d-45d6-9163-76e8c19eb884` | 镰仓 | 听海 | — | `72b1f1ed` | 17 | 是 | 已核对 |
| 54 | [初见无垠沙海](https://sehuri.github.io/travel-map/journal.html?id=e0ff350c-a6d0-4cc3-b3b7-d1284aec36ec) · `e0ff350c-a6d0-4cc3-b3b7-d1284aec36ec` | 阿拉善盟 | 大漠 | — | `6f7af1a6` | 8 | — | 已核对 |
| 55 | [笼里的野生生灵](https://sehuri.github.io/travel-map/journal.html?id=492144d6-2046-4e32-aadb-54b12ec4714d) · `492144d6-2046-4e32-aadb-54b12ec4714d` | 雅加达 | 街巷 | — | `bc333992` | 5 | — | 已核对 |
| 56 | [云下，雅加达入夜](https://sehuri.github.io/travel-map/journal.html?id=80ceec22-b38f-4be6-9164-faec8aac9f82) · `80ceec22-b38f-4be6-9164-faec8aac9f82` | 雅加达 | 天际 | 夜色 | `4d122fea` | 6 | — | 已核对 |
| 57 | [隔街相望，未曾踏入](https://sehuri.github.io/travel-map/journal.html?id=eb7427eb-440b-4ff8-8fab-672913755500) · `eb7427eb-440b-4ff8-8fab-672913755500` | 雅加达 | 古迹 | — | `ea580897` | 1 | — | 已核对 |
| 58 | [城市切开的两面](https://sehuri.github.io/travel-map/journal.html?id=b0bdc8d1-7181-45be-87ed-14176e482fa4) · `b0bdc8d1-7181-45be-87ed-14176e482fa4` | 雅加达 | 街巷 | — | `b78de102` | 3 | — | 已核对 |
| 59 | [广场外的一眼](https://sehuri.github.io/travel-map/journal.html?id=d0fb508b-85ea-4b96-80ce-c6afa87ab2ee) · `d0fb508b-85ea-4b96-80ce-c6afa87ab2ee` | 雅加达 | 古迹 | — | `78e4ff1a` | 1 | — | 已核对 |
| 60 | [石拱底下的安静](https://sehuri.github.io/travel-map/journal.html?id=6e8e431e-c11f-40d1-b2f6-2c1acf4bee5c) · `6e8e431e-c11f-40d1-b2f6-2c1acf4bee5c` | 雅加达 | 古迹 | — | `2f7a4c9e` | 4 | — | 已核对 |
| 61 | [在雅加达看见了城市的裂缝](https://sehuri.github.io/travel-map/journal.html?id=d4b97b4c-bb1d-4b0b-b591-512dd9134447) · `d4b97b4c-bb1d-4b0b-b591-512dd9134447` | 雅加达 | 旧城 | 街巷 | `916ff95c` | 29 | — | 已核对 |
| 62 | [高楼之下，旧梦未淡](https://sehuri.github.io/travel-map/journal.html?id=e02e9eab-ba97-4d84-a429-f11f27f8fa2e) · `e02e9eab-ba97-4d84-a429-f11f27f8fa2e` | 香港 | 街巷 | 旧城 | `1c4d8f7f` | 9 | — | 已核对 |
| 63 | [西边尽头，海风未停](https://sehuri.github.io/travel-map/journal.html?id=f04d3191-4769-4cb7-abde-cb8f7dbeb7ea) · `f04d3191-4769-4cb7-abde-cb8f7dbeb7ea` | 香港 | 听海 | 街巷 | `b77229c8` | 4 | — | 已核对 |
| 64 | [弥敦道旁，听海港低语](https://sehuri.github.io/travel-map/journal.html?id=3b3c550d-3f74-4802-9c24-dc63eac5f02e) · `3b3c550d-3f74-4802-9c24-dc63eac5f02e` | 香港 | 听海 | 天际 | `d75ca004` | 6 | — | 已核对 |
| 65 | [繁城深处，巨厦无言](https://sehuri.github.io/travel-map/journal.html?id=021377f9-bfc8-4ecb-99b6-12b7f7e35cac) · `021377f9-bfc8-4ecb-99b6-12b7f7e35cac` | 香港 | 街巷 | — | `a5dc78bd` | 3 | — | 已核对 |
| 66 | [天桥之上，暂借半日欢](https://sehuri.github.io/travel-map/journal.html?id=6fa2baab-7ede-4161-b893-358529c44654) · `6fa2baab-7ede-4161-b893-358529c44654` | 香港 | 街巷 | — | `37cb5466` | 10 | — | 已核对 |
| 67 | [湾仔街角，旋律留低回忆](https://sehuri.github.io/travel-map/journal.html?id=6f79d86c-9116-4adb-bb6c-0ef4dc2acd00) · `6f79d86c-9116-4adb-bb6c-0ef4dc2acd00` | 香港 | 街巷 | 博览 | `06be0e90` | 13 | — | 已核对 |
| 68 | [黄山 · 2026-04-18](https://sehuri.github.io/travel-map/journal.html?id=20965f50-dbe3-47c5-bd46-d368f573daac) · `20965f50-dbe3-47c5-bd46-d368f573daac` | 黄山 | 山野 | — | `98fcc55f` | 10 | — | 已核对 |
