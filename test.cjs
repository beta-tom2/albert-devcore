const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const expected={"X112":{"baseline":[61.32670432781478,2618,2120,3118],"q":3519,"n":441,"regular":[61.359825024200795,2622,2121,3122],"repowise":[59.40521044701613,1961,1491,2602],"projects":12,"2":{"baseline":[277,215,421],"q":446,"n":223,"regular":[277,213,422],"repowise":[270,207,421]},"5":{"baseline":[268,171,388],"q":449,"n":123,"regular":[268,169,388],"repowise":[247,163,409]},"10":{"baseline":[235,140,337],"q":409,"n":54,"regular":[236,139,337],"repowise":[249,160,382]},"24":{"baseline":[274,172,348],"q":422,"n":28,"regular":[274,173,348],"repowise":[291,183,398]},"96":{"baseline":[268,173,326],"q":444,"n":11,"regular":[268,175,326],"repowise":[292,172,378]},"large":{"baseline":[1296,1249,1298],"q":1349,"n":2,"regular":[1299,1252,1301],"repowise":[612,606,614]},"small":{"baseline":[545,386,809],"q":895,"n":346,"regular":[545,382,810],"repowise":[517,370,830]},"rare":{"baseline":[1508,1346,1656],"q":1709,"n":null,"regular":[1512,1349,1659],"repowise":[728,635,828]}},"Y112":{"baseline":[61.751526754561326,3935,2949,5323],"q":5603,"n":804,"regular":[61.751526754561326,3935,2981,5323],"repowise":[57.21865108814609,3603,2575,4938],"projects":12,"2":{"baseline":[399,312,652],"q":674,"n":337,"regular":[399,315,652],"repowise":[364,247,613]},"5":{"baseline":[564,407,886],"q":921,"n":245,"regular":[564,406,886],"repowise":[527,376,798]},"10":{"baseline":[646,468,875],"q":966,"n":130,"regular":[646,471,875],"repowise":[599,456,801]},"24":{"baseline":[683,509,936],"q":1036,"n":69,"regular":[683,513,936],"repowise":[672,486,928]},"96":{"baseline":[593,403,843],"q":869,"n":19,"regular":[593,411,843],"repowise":[509,300,772]},"large":{"baseline":[1050,850,1131],"q":1137,"n":4,"regular":[1050,865,1131],"repowise":[932,710,1026]},"small":{"baseline":[963,719,1538],"q":1595,"n":582,"regular":[963,721,1538],"repowise":[891,623,1411]},"rare":{"baseline":[1164,859,1665],"q":1692,"n":null,"regular":[1164,859,1665],"repowise":[726,468,1073]}},"XY112":{"baseline":[61.60104748532821,6553,5069,8441],"q":9122,"n":1245,"regular":[61.612779394650495,6557,5102,8445],"repowise":[57.99316729478199,5564,4066,7540],"projects":24,"2":{"baseline":[676,527,1073],"q":1120,"n":560,"regular":[676,528,1074],"repowise":[634,454,1034]},"5":{"baseline":[832,578,1274],"q":1370,"n":368,"regular":[832,575,1274],"repowise":[774,539,1207]},"10":{"baseline":[881,608,1212],"q":1375,"n":184,"regular":[882,610,1212],"repowise":[848,616,1183]},"24":{"baseline":[957,681,1284],"q":1458,"n":97,"regular":[957,686,1284],"repowise":[963,669,1326]},"96":{"baseline":[861,576,1169],"q":1313,"n":30,"regular":[861,586,1169],"repowise":[801,472,1150]},"large":{"baseline":[2346,2099,2429],"q":2486,"n":6,"regular":[2349,2117,2432],"repowise":[1544,1316,1640]},"small":{"baseline":[1508,1105,2347],"q":2490,"n":928,"regular":[1508,1103,2348],"repowise":[1408,993,2241]},"rare":{"baseline":[2672,2205,3321],"q":3401,"n":null,"regular":[2676,2208,3324],"repowise":[1454,1103,1901]}},"VW112":{"baseline":[58.976583227606035,8887,6930,11378],"q":12624,"n":1766,"regular":[58.97716699195205,8888,6944,11378],"repowise":[61.844866120024804,8683,6716,11078],"projects":24,"2":{"baseline":[668,545,1182],"q":1316,"n":658,"regular":[668,546,1182],"repowise":[752,593,1226]},"5":{"baseline":[1307,911,2029],"q":2243,"n":596,"regular":[1307,916,2029],"repowise":[1330,914,2055]},"10":{"baseline":[1601,1223,2024],"q":2282,"n":304,"regular":[1601,1223,2024],"repowise":[1621,1238,2069]},"24":{"baseline":[1704,1225,2113],"q":2361,"n":155,"regular":[1704,1229,2113],"repowise":[1755,1259,2146]},"96":{"baseline":[1491,1077,1853],"q":1999,"n":46,"regular":[1491,1084,1853],"repowise":[1413,1059,1726]},"large":{"baseline":[2116,1949,2177],"q":2423,"n":7,"regular":[2117,1946,2177],"repowise":[1812,1653,1856]},"small":{"baseline":[1975,1456,3211],"q":3559,"n":1254,"regular":[1975,1462,3211],"repowise":[2082,1507,3281]},"rare":{"baseline":[2363,1904,3148],"q":3185,"n":null,"regular":[2364,1908,3148],"repowise":[1343,1055,1774]}},"TU112":{"baseline":[59.71523148859642,6897,5383,8787],"q":9431,"n":1286,"regular":[59.71523148859642,6897,5391,8789],"repowise":[58.39045173320909,6382,4832,8361],"projects":24,"2":{"baseline":[529,404,836],"q":968,"n":484,"regular":[529,410,838],"repowise":[565,411,898]},"5":{"baseline":[956,662,1534],"q":1668,"n":431,"regular":[956,663,1534],"repowise":[872,629,1472]},"10":{"baseline":[801,541,1182],"q":1290,"n":175,"regular":[801,542,1182],"repowise":[745,488,1127]},"24":{"baseline":[1727,1413,2089],"q":2188,"n":145,"regular":[1727,1415,2089],"repowise":[1648,1293,2001]},"96":{"baseline":[1468,1116,1677],"q":1808,"n":44,"regular":[1468,1115,1677],"repowise":[1362,1021,1609]},"large":{"baseline":[1416,1247,1469],"q":1509,"n":7,"regular":[1416,1246,1469],"repowise":[1190,990,1254]},"small":{"baseline":[1485,1066,2370],"q":2636,"n":915,"regular":[1485,1073,2372],"repowise":[1437,1040,2370]},"rare":{"baseline":[1865,1448,2522],"q":2538,"n":null,"regular":[1865,1450,2522],"repowise":[1124,798,1601]}},"RS112":{"baseline":[57.41919274772773,7155,5430,9022],"q":9691,"n":985,"regular":[57.41919274772773,7155,5439,9022],"repowise":[57.649073618938566,5820,4396,7488],"projects":24,"2":{"baseline":[367,261,680],"q":758,"n":379,"regular":[367,265,680],"repowise":[411,279,683]},"5":{"baseline":[788,519,1189],"q":1302,"n":353,"regular":[788,520,1189],"repowise":[761,515,1143]},"10":{"baseline":[658,447,925],"q":996,"n":135,"regular":[658,451,925],"repowise":[610,401,851]},"24":{"baseline":[670,473,980],"q":1035,"n":69,"regular":[670,469,980],"repowise":[652,416,920]},"96":{"baseline":[1193,783,1579],"q":1691,"n":38,"regular":[1193,788,1579],"repowise":[1109,808,1451]},"large":{"baseline":[3479,2947,3669],"q":3909,"n":11,"regular":[3479,2946,3669],"repowise":[2277,1977,2440]},"small":{"baseline":[1155,780,1869],"q":2060,"n":732,"regular":[1155,785,1869],"repowise":[1172,794,1826]},"rare":{"baseline":[3304,2575,4040],"q":4135,"n":null,"regular":[3304,2584,4040],"repowise":[1726,1333,2126]}},"PQ112":{"baseline":[59.14204060385674,6460,4545,8642],"q":9443,"n":1310,"regular":[59.14204060385674,6460,4560,8642],"repowise":[59.60952592819344,6171,4482,8242],"projects":24,"2":{"baseline":[608,446,1036],"q":1072,"n":536,"regular":[608,448,1036],"repowise":[579,409,979]},"5":{"baseline":[928,626,1399],"q":1504,"n":408,"regular":[928,629,1399],"repowise":[902,623,1348]},"10":{"baseline":[787,553,1088],"q":1463,"n":209,"regular":[787,556,1088],"repowise":[1035,823,1315]},"24":{"baseline":[935,596,1271],"q":1316,"n":86,"regular":[935,597,1271],"repowise":[813,582,1116]},"96":{"baseline":[2150,1578,2634],"q":2810,"n":61,"regular":[2150,1580,2634],"repowise":[1909,1374,2407]},"large":{"baseline":[1052,746,1214],"q":1278,"n":10,"regular":[1052,750,1214],"repowise":[933,671,1077]},"small":{"baseline":[1536,1072,2435],"q":2576,"n":944,"regular":[1536,1077,2435],"repowise":[1481,1032,2327]},"rare":{"baseline":[1849,1290,2640],"q":2680,"n":null,"regular":[1849,1293,2640],"repowise":[1099,800,1622]}},"MASS112":{"baseline":[53.960571539493785,8010,5865,10163],"q":11039,"n":781,"regular":[53.960571539493785,8010,5867,10163],"repowise":[50.70072839209153,6337,4697,8151],"projects":12,"2":{"baseline":[307,241,590],"q":646,"n":323,"regular":[307,239,590],"repowise":[282,223,570]},"5":{"baseline":[519,373,825],"q":905,"n":245,"regular":[519,374,825],"repowise":[497,347,803]},"10":{"baseline":[473,323,733],"q":795,"n":106,"regular":[473,322,733],"repowise":[433,289,677]},"24":{"baseline":[369,234,600],"q":727,"n":46,"regular":[369,235,600],"repowise":[388,252,637]},"96":{"baseline":[793,493,1048],"q":1162,"n":29,"regular":[793,496,1048],"repowise":[718,456,995]},"large":{"baseline":[5549,4201,6367],"q":6804,"n":32,"regular":[5549,4201,6367],"repowise":[4019,3130,4469]},"small":{"baseline":[826,614,1415],"q":1551,"n":568,"regular":[826,613,1415],"repowise":[779,570,1373]},"rare":{"baseline":[3659,2710,4737],"q":4760,"n":null,"regular":[3659,2708,4737],"repowise":[1620,1311,2033]}},"V112":{"baseline":[66.20788813243638,6270,4999,7772],"q":7971,"n":949,"regular":[66.20788813243638,6270,4942,7772],"repowise":[62.15263806363517,5494,4308,6849],"projects":12,"2":{"baseline":[415,340,672],"q":680,"n":340,"regular":[415,347,672],"repowise":[387,317,635]},"5":{"baseline":[738,537,1150],"q":1193,"n":314,"regular":[738,529,1150],"repowise":[706,474,1098]},"10":{"baseline":[890,679,1114],"q":1160,"n":160,"regular":[890,667,1114],"repowise":[835,632,1047]},"24":{"baseline":[1218,881,1487],"q":1504,"n":97,"regular":[1218,860,1487],"repowise":[1133,822,1359]},"96":{"baseline":[1089,778,1401],"q":1458,"n":33,"regular":[1089,762,1401],"repowise":[998,737,1251]},"large":{"baseline":[1920,1784,1948],"q":1976,"n":5,"regular":[1920,1777,1948],"repowise":[1435,1326,1459]},"small":{"baseline":[1153,877,1822],"q":1873,"n":654,"regular":[1153,876,1822],"repowise":[1093,791,1733]},"rare":{"baseline":[1890,1571,2406],"q":2440,"n":null,"regular":[1890,1572,2406],"repowise":[1082,879,1371]}},"W112":{"baseline":[50.57694019861706,2617,1931,3606],"q":4653,"n":817,"regular":[50.5782020441924,2618,1901,3606],"repowise":[61.48736847683481,3189,2408,4229],"projects":12,"2":{"baseline":[253,205,510],"q":636,"n":318,"regular":[253,197,510],"repowise":[365,276,591]},"5":{"baseline":[569,374,879],"q":1050,"n":282,"regular":[569,378,879],"repowise":[624,440,957]},"10":{"baseline":[711,544,910],"q":1122,"n":144,"regular":[711,541,910],"repowise":[786,606,1022]},"24":{"baseline":[486,344,626],"q":857,"n":58,"regular":[486,330,626],"repowise":[622,437,787]},"96":{"baseline":[402,299,452],"q":541,"n":13,"regular":[402,291,452],"repowise":[415,322,475]},"large":{"baseline":[196,165,229],"q":447,"n":2,"regular":[197,164,229],"repowise":[377,327,397]},"small":{"baseline":[822,579,1389],"q":1686,"n":600,"regular":[822,575,1389],"repowise":[989,716,1548]},"rare":{"baseline":[473,333,742],"q":745,"n":null,"regular":[474,336,742],"repowise":[261,176,403]}},"VW":{"baseline":[58.976583227606035,8887,6930,11378],"q":12624,"n":1766,"regular":[58.97716699195205,8888,6843,11378],"repowise":[61.844866120024804,8683,6716,11078],"projects":24,"2":{"baseline":[668,545,1182],"q":1316,"n":658,"regular":[668,544,1182],"repowise":[752,593,1226]},"5":{"baseline":[1307,911,2029],"q":2243,"n":596,"regular":[1307,907,2029],"repowise":[1330,914,2055]},"10":{"baseline":[1601,1223,2024],"q":2282,"n":304,"regular":[1601,1208,2024],"repowise":[1621,1238,2069]},"24":{"baseline":[1704,1225,2113],"q":2361,"n":155,"regular":[1704,1190,2113],"repowise":[1755,1259,2146]},"96":{"baseline":[1491,1077,1853],"q":1999,"n":46,"regular":[1491,1053,1853],"repowise":[1413,1059,1726]},"large":{"baseline":[2116,1949,2177],"q":2423,"n":7,"regular":[2117,1941,2177],"repowise":[1812,1653,1856]},"small":{"baseline":[1975,1456,3211],"q":3559,"n":1254,"regular":[1975,1451,3211],"repowise":[2082,1507,3281]},"rare":{"baseline":[2363,1904,3148],"q":3185,"n":null,"regular":[2364,1908,3148],"repowise":[1343,1055,1774]}},"TUrc":{"baseline":[59.71523148859642,6897,5383,8787],"q":9431,"n":1286,"regular":[59.71523148859642,6897,5438,8789],"repowise":[58.39045173320909,6382,4832,8361],"projects":24,"2":{"baseline":[529,404,836],"q":968,"n":484,"regular":[529,449,838],"repowise":[565,411,898]},"5":{"baseline":[956,662,1534],"q":1668,"n":431,"regular":[956,673,1534],"repowise":[872,629,1472]},"10":{"baseline":[801,541,1182],"q":1290,"n":175,"regular":[801,539,1182],"repowise":[745,488,1127]},"24":{"baseline":[1727,1413,2089],"q":2188,"n":145,"regular":[1727,1418,2089],"repowise":[1648,1293,2001]},"96":{"baseline":[1468,1116,1677],"q":1808,"n":44,"regular":[1468,1115,1677],"repowise":[1362,1021,1609]},"large":{"baseline":[1416,1247,1469],"q":1509,"n":7,"regular":[1416,1244,1469],"repowise":[1190,990,1254]},"small":{"baseline":[1485,1066,2370],"q":2636,"n":915,"regular":[1485,1122,2372],"repowise":[1437,1040,2370]},"rare":{"baseline":[1865,1448,2522],"q":2538,"n":null,"regular":[1865,1451,2522],"repowise":[1124,798,1601]}},"RSrc":{"baseline":[57.41919274772773,7155,5430,9022],"q":9691,"n":985,"regular":[57.41919274772773,7155,5461,9022],"repowise":[57.649073618938566,5820,4396,7488],"projects":24,"2":{"baseline":[367,261,680],"q":758,"n":379,"regular":[367,275,680],"repowise":[411,279,683]},"5":{"baseline":[788,519,1189],"q":1302,"n":353,"regular":[788,537,1189],"repowise":[761,515,1143]},"10":{"baseline":[658,447,925],"q":996,"n":135,"regular":[658,455,925],"repowise":[610,401,851]},"24":{"baseline":[670,473,980],"q":1035,"n":69,"regular":[670,458,980],"repowise":[652,416,920]},"96":{"baseline":[1193,783,1579],"q":1691,"n":38,"regular":[1193,783,1579],"repowise":[1109,808,1451]},"large":{"baseline":[3479,2947,3669],"q":3909,"n":11,"regular":[3479,2953,3669],"repowise":[2277,1977,2440]},"small":{"baseline":[1155,780,1869],"q":2060,"n":732,"regular":[1155,812,1869],"repowise":[1172,794,1826]},"rare":{"baseline":[3304,2575,4040],"q":4135,"n":null,"regular":[3304,2606,4040],"repowise":[1726,1333,2126]}},"PQrc":{"baseline":[59.14204060385674,6460,4545,8642],"q":9443,"n":1310,"regular":[59.14204060385674,6460,4562,8642],"repowise":[59.60952592819344,6171,4482,8242],"projects":24,"2":{"baseline":[608,446,1036],"q":1072,"n":536,"regular":[608,456,1036],"repowise":[579,409,979]},"5":{"baseline":[928,626,1399],"q":1504,"n":408,"regular":[928,629,1399],"repowise":[902,623,1348]},"10":{"baseline":[787,553,1088],"q":1463,"n":209,"regular":[787,553,1088],"repowise":[1035,823,1315]},"24":{"baseline":[935,596,1271],"q":1316,"n":86,"regular":[935,600,1271],"repowise":[813,582,1116]},"96":{"baseline":[2150,1578,2634],"q":2810,"n":61,"regular":[2150,1570,2634],"repowise":[1909,1374,2407]},"large":{"baseline":[1052,746,1214],"q":1278,"n":10,"regular":[1052,754,1214],"repowise":[933,671,1077]},"small":{"baseline":[1536,1072,2435],"q":2576,"n":944,"regular":[1536,1085,2435],"repowise":[1481,1032,2327]},"rare":{"baseline":[1849,1290,2640],"q":2680,"n":null,"regular":[1849,1296,2640],"repowise":[1099,800,1622]}},"MASSrc":{"baseline":[53.960571539493785,8010,5865,10163],"q":11039,"n":781,"regular":[53.960571539493785,8010,5851,10163],"repowise":[50.70072839209153,6337,4697,8151],"projects":12,"2":{"baseline":[307,241,590],"q":646,"n":323,"regular":[307,244,590],"repowise":[282,223,570]},"5":{"baseline":[519,373,825],"q":905,"n":245,"regular":[519,372,825],"repowise":[497,347,803]},"10":{"baseline":[473,323,733],"q":795,"n":106,"regular":[473,324,733],"repowise":[433,289,677]},"24":{"baseline":[369,234,600],"q":727,"n":46,"regular":[369,232,600],"repowise":[388,252,637]},"96":{"baseline":[793,493,1048],"q":1162,"n":29,"regular":[793,495,1048],"repowise":[718,456,995]},"large":{"baseline":[5549,4201,6367],"q":6804,"n":32,"regular":[5549,4184,6367],"repowise":[4019,3130,4469]},"small":{"baseline":[826,614,1415],"q":1551,"n":568,"regular":[826,616,1415],"repowise":[779,570,1373]},"rare":{"baseline":[3659,2710,4737],"q":4760,"n":null,"regular":[3659,2708,4737],"repowise":[1620,1311,2033]}},"R111":{"baseline":[55.42995518040627,3686,3179,4350],"q":4946,"n":450,"regular":[56.27620852051507,3820,3262,4487],"repowise":[58.35371244984463,2760,2229,3370],"projects":12,"2":{"baseline":[166,132,304],"q":366,"n":183,"regular":[168,132,309],"repowise":[207,151,330]},"5":{"baseline":[356,249,520],"q":597,"n":167,"regular":[360,249,522],"repowise":[354,247,519]},"10":{"baseline":[286,197,400],"q":459,"n":61,"regular":[296,202,413],"repowise":[261,167,388]},"24":{"baseline":[218,166,272],"q":318,"n":21,"regular":[220,167,274],"repowise":[208,146,268]},"96":{"baseline":[351,254,456],"q":500,"n":12,"regular":[359,255,463],"repowise":[353,258,435]},"large":{"baseline":[2309,2181,2398],"q":2706,"n":6,"regular":[2417,2257,2506],"repowise":[1377,1260,1430]},"small":{"baseline":[522,381,824],"q":963,"n":350,"regular":[528,381,831],"repowise":[561,398,849]},"rare":{"baseline":[1959,1762,2215],"q":2373,"n":null,"regular":[2080,1834,2337],"repowise":[786,639,925]}},"S111":{"baseline":[57.240086747326764,3177,2082,4378],"q":4745,"n":535,"regular":[58.16766855541179,3309,2163,4524],"repowise":[57.05638675182132,3060,2167,4118],"projects":12,"2":{"baseline":[197,129,360],"q":392,"n":196,"regular":[198,129,371],"repowise":[204,128,353]},"5":{"baseline":[424,267,647],"q":705,"n":186,"regular":[428,270,666],"repowise":[407,268,624]},"10":{"baseline":[353,242,501],"q":537,"n":74,"regular":[361,245,510],"repowise":[349,234,463]},"24":{"baseline":[434,301,691],"q":717,"n":48,"regular":[446,305,705],"repowise":[444,270,652]},"96":{"baseline":[766,484,1052],"q":1191,"n":26,"regular":[830,527,1113],"repowise":[756,550,1016]},"large":{"baseline":[1003,659,1127],"q":1203,"n":5,"regular":[1046,687,1159],"repowise":[900,717,1010]},"small":{"baseline":[621,396,1007],"q":1097,"n":382,"regular":[626,399,1037],"repowise":[611,396,977]},"rare":{"baseline":[1085,658,1553],"q":1762,"n":null,"regular":[1200,737,1695],"repowise":[940,694,1201]}},"RS":{"baseline":[56.41312308731232,6863,5261,8728],"q":9691,"n":985,"regular":[57.303549757743234,7129,5425,9011],"repowise":[57.649073618938566,5820,4396,7488],"projects":24,"2":{"baseline":[363,261,664],"q":758,"n":379,"regular":[366,261,680],"repowise":[411,279,683]},"5":{"baseline":[780,516,1167],"q":1302,"n":353,"regular":[788,519,1188],"repowise":[761,515,1143]},"10":{"baseline":[639,439,901],"q":996,"n":135,"regular":[657,447,923],"repowise":[610,401,851]},"24":{"baseline":[652,467,963],"q":1035,"n":69,"regular":[666,472,979],"repowise":[652,416,920]},"96":{"baseline":[1117,738,1508],"q":1691,"n":38,"regular":[1189,782,1576],"repowise":[1109,808,1451]},"large":{"baseline":[3312,2840,3525],"q":3909,"n":11,"regular":[3463,2944,3665],"repowise":[2277,1977,2440]},"small":{"baseline":[1143,777,1831],"q":2060,"n":732,"regular":[1154,780,1868],"repowise":[1172,794,1826]},"rare":{"baseline":[3044,2420,3768],"q":4135,"n":null,"regular":[3280,2571,4032],"repowise":[1726,1333,2126]}},"PQ111":{"baseline":[58.408458891756105,6351,4494,8479],"q":9443,"n":1310,"regular":[59.104464430487155,6452,4541,8614],"repowise":[59.60952592819344,6171,4482,8242],"projects":24,"2":{"baseline":[603,445,1023],"q":1072,"n":536,"regular":[608,446,1035],"repowise":[579,409,979]},"5":{"baseline":[920,625,1377],"q":1504,"n":408,"regular":[928,626,1395],"repowise":[902,623,1348]},"10":{"baseline":[769,548,1052],"q":1463,"n":209,"regular":[784,553,1075],"repowise":[1035,823,1315]},"24":{"baseline":[917,588,1246],"q":1316,"n":86,"regular":[933,594,1269],"repowise":[813,582,1116]},"96":{"baseline":[2106,1552,2582],"q":2810,"n":61,"regular":[2148,1577,2627],"repowise":[1909,1374,2407]},"large":{"baseline":[1036,736,1199],"q":1278,"n":10,"regular":[1051,745,1213],"repowise":[933,671,1077]},"small":{"baseline":[1523,1070,2400],"q":2576,"n":944,"regular":[1536,1072,2430],"repowise":[1481,1032,2327]},"rare":{"baseline":[1745,1241,2483],"q":2680,"n":null,"regular":[1842,1286,2612],"repowise":[1099,800,1622]}},"MASS111":{"baseline":[53.47787848196096,7819,5826,10050],"q":11039,"n":781,"regular":[53.85236830538202,7974,5858,10127],"repowise":[50.70072839209153,6337,4697,8151],"projects":12,"2":{"baseline":[306,241,582],"q":646,"n":323,"regular":[306,241,590],"repowise":[282,223,570]},"5":{"baseline":[515,372,816],"q":905,"n":245,"regular":[519,373,821],"repowise":[497,347,803]},"10":{"baseline":[470,321,725],"q":795,"n":106,"regular":[473,323,731],"repowise":[433,289,677]},"24":{"baseline":[364,234,594],"q":727,"n":46,"regular":[368,234,599],"repowise":[388,252,637]},"96":{"baseline":[766,490,1034],"q":1162,"n":29,"regular":[789,493,1044],"repowise":[718,456,995]},"large":{"baseline":[5398,4168,6299],"q":6804,"n":32,"regular":[5519,4194,6342],"repowise":[4019,3130,4469]},"small":{"baseline":[821,613,1398],"q":1551,"n":568,"regular":[825,614,1411],"repowise":[779,570,1373]},"rare":{"baseline":[3483,2675,4631],"q":4760,"n":null,"regular":[3624,2703,4701],"repowise":[1620,1311,2033]}},"T111":{"baseline":[60.61381844983298,3500,2704,4558],"q":5073,"n":755,"regular":[60.81993994690653,3543,2732,4615],"repowise":[62.26041702522943,3392,2548,4424],"projects":12,"2":{"baseline":[342,269,489],"q":604,"n":302,"regular":[342,269,490],"repowise":[403,294,560]},"5":{"baseline":[611,452,910],"q":988,"n":247,"regular":[612,452,918],"repowise":[549,431,844]},"10":{"baseline":[427,300,650],"q":733,"n":97,"regular":[429,300,653],"repowise":[416,273,624]},"24":{"baseline":[964,817,1168],"q":1257,"n":83,"regular":[978,828,1186],"repowise":[954,774,1141]},"96":{"baseline":[704,472,876],"q":984,"n":23,"regular":[713,475,887],"repowise":[638,414,806]},"large":{"baseline":[452,394,465],"q":507,"n":3,"regular":[469,408,481],"repowise":[432,362,449]},"small":{"baseline":[953,721,1399],"q":1592,"n":549,"regular":[954,721,1408],"repowise":[952,725,1404]},"rare":{"baseline":[931,695,1387],"q":1450,"n":null,"regular":[974,723,1443],"repowise":[599,394,891]}},"U111":{"baseline":[57.83223158230539,3297,2624,4113],"q":4358,"n":531,"regular":[58.14450665615928,3354,2651,4172],"repowise":[52.887958709715015,2990,2284,3937],"projects":12,"2":{"baseline":[187,135,341],"q":364,"n":182,"regular":[187,135,346],"repowise":[162,117,338]},"5":{"baseline":[341,208,611],"q":680,"n":184,"regular":[344,210,616],"repowise":[323,198,628]},"10":{"baseline":[369,239,523],"q":557,"n":78,"regular":[372,241,529],"repowise":[329,215,503]},"24":{"baseline":[744,582,892],"q":931,"n":62,"regular":[749,585,903],"repowise":[694,519,860]},"96":{"baseline":[753,640,788],"q":824,"n":21,"regular":[755,641,790],"repowise":[724,607,803]},"large":{"baseline":[903,820,958],"q":1002,"n":4,"regular":[947,839,988],"repowise":[758,628,805]},"small":{"baseline":[528,343,952],"q":1044,"n":366,"regular":[531,345,962],"repowise":[485,315,966]},"rare":{"baseline":[836,699,1024],"q":1088,"n":null,"regular":[891,725,1079],"repowise":[525,404,710]}},"TU":{"baseline":[59.46527830468745,6797,5328,8671],"q":9431,"n":1286,"regular":[59.71523148859642,6897,5383,8787],"repowise":[58.39045173320909,6382,4832,8361],"projects":24,"2":{"baseline":[529,404,830],"q":968,"n":484,"regular":[529,404,836],"repowise":[565,411,898]},"5":{"baseline":[952,660,1521],"q":1668,"n":431,"regular":[956,662,1534],"repowise":[872,629,1472]},"10":{"baseline":[796,539,1173],"q":1290,"n":175,"regular":[801,541,1182],"repowise":[745,488,1127]},"24":{"baseline":[1708,1399,2060],"q":2188,"n":145,"regular":[1727,1413,2089],"repowise":[1648,1293,2001]},"96":{"baseline":[1457,1112,1664],"q":1808,"n":44,"regular":[1468,1116,1677],"repowise":[1362,1021,1609]},"large":{"baseline":[1355,1214,1423],"q":1509,"n":7,"regular":[1416,1247,1469],"repowise":[1190,990,1254]},"small":{"baseline":[1481,1064,2351],"q":2636,"n":915,"regular":[1485,1066,2370],"repowise":[1437,1040,2370]},"rare":{"baseline":[1767,1394,2411],"q":2538,"n":null,"regular":[1865,1448,2522],"repowise":[1124,798,1601]}},"RS2":{"baseline":[56.41312308731232,6863,5261,8728],"q":9691,"n":985,"regular":[57.41919274772773,7155,5430,9022],"repowise":[57.649073618938566,5820,4396,7488],"projects":24,"2":{"baseline":[363,261,664],"q":758,"n":379,"regular":[367,261,680],"repowise":[411,279,683]},"5":{"baseline":[780,516,1167],"q":1302,"n":353,"regular":[788,519,1189],"repowise":[761,515,1143]},"10":{"baseline":[639,439,901],"q":996,"n":135,"regular":[658,447,925],"repowise":[610,401,851]},"24":{"baseline":[652,467,963],"q":1035,"n":69,"regular":[670,473,980],"repowise":[652,416,920]},"96":{"baseline":[1117,738,1508],"q":1691,"n":38,"regular":[1193,783,1579],"repowise":[1109,808,1451]},"large":{"baseline":[3312,2840,3525],"q":3909,"n":11,"regular":[3479,2947,3669],"repowise":[2277,1977,2440]},"small":{"baseline":[1143,777,1831],"q":2060,"n":732,"regular":[1155,780,1869],"repowise":[1172,794,1826]},"rare":{"baseline":[3044,2420,3768],"q":4135,"n":null,"regular":[3304,2575,4040],"repowise":[1726,1333,2126]}},"PQ2":{"baseline":[58.408458891756105,6351,4494,8479],"q":9443,"n":1310,"regular":[59.14204060385674,6460,4545,8642],"repowise":[59.60952592819344,6171,4482,8242],"projects":24,"2":{"baseline":[603,445,1023],"q":1072,"n":536,"regular":[608,446,1036],"repowise":[579,409,979]},"5":{"baseline":[920,625,1377],"q":1504,"n":408,"regular":[928,626,1399],"repowise":[902,623,1348]},"10":{"baseline":[769,548,1052],"q":1463,"n":209,"regular":[787,553,1088],"repowise":[1035,823,1315]},"24":{"baseline":[917,588,1246],"q":1316,"n":86,"regular":[935,596,1271],"repowise":[813,582,1116]},"96":{"baseline":[2106,1552,2582],"q":2810,"n":61,"regular":[2150,1578,2634],"repowise":[1909,1374,2407]},"large":{"baseline":[1036,736,1199],"q":1278,"n":10,"regular":[1052,746,1214],"repowise":[933,671,1077]},"small":{"baseline":[1523,1070,2400],"q":2576,"n":944,"regular":[1536,1072,2435],"repowise":[1481,1032,2327]},"rare":{"baseline":[1745,1241,2483],"q":2680,"n":null,"regular":[1849,1290,2640],"repowise":[1099,800,1622]}},"MASS2":{"baseline":[53.47787848196096,7819,5826,10050],"q":11039,"n":781,"regular":[53.960571539493785,8010,5865,10163],"repowise":[50.70072839209153,6337,4697,8151],"projects":12,"2":{"baseline":[306,241,582],"q":646,"n":323,"regular":[307,241,590],"repowise":[282,223,570]},"5":{"baseline":[515,372,816],"q":905,"n":245,"regular":[519,373,825],"repowise":[497,347,803]},"10":{"baseline":[470,321,725],"q":795,"n":106,"regular":[473,323,733],"repowise":[433,289,677]},"24":{"baseline":[364,234,594],"q":727,"n":46,"regular":[369,234,600],"repowise":[388,252,637]},"96":{"baseline":[766,490,1034],"q":1162,"n":29,"regular":[793,493,1048],"repowise":[718,456,995]},"large":{"baseline":[5398,4168,6299],"q":6804,"n":32,"regular":[5549,4201,6367],"repowise":[4019,3130,4469]},"small":{"baseline":[821,613,1398],"q":1551,"n":568,"regular":[826,614,1415],"repowise":[779,570,1373]},"rare":{"baseline":[3483,2675,4631],"q":4760,"n":null,"regular":[3659,2710,4737],"repowise":[1620,1311,2033]}},"PQ":{"projects":24,"n":1310,"q":9443,"baseline":[58.38684184439369,6332,4423,8427],"regular":[58.408458891756105,6351,4494,8479],"moves":[59.2109150049086,6487,4616,8529],"expanded":[60.30576331238282,6604,4710,8699],"repowise":[59.60952592819344,6171,4482,8242],"outputs":[64.36075536389994,6809,4924,8930],"rare":{"q":2680,"baseline":[1726,1215,2431],"regular":[1745,1241,2483],"moves":[1829,1304,2532],"expanded":[1838,1311,2538],"repowise":[1099,800,1622],"outputs":[1746,1242,2483]},"small":{"baseline":[1523,1075,2394],"q":2576,"n":944,"regular":[1523,1070,2400],"moves":[1529,1071,2411],"expanded":[1556,1094,2445],"repowise":[1481,1032,2327],"outputs":[1609,1135,2485]},"large":{"baseline":[1029,705,1190],"q":1278,"n":10,"regular":[1036,736,1199],"moves":[1042,746,1200],"expanded":[1068,765,1235],"repowise":[933,671,1077],"outputs":[1036,736,1199]}},"P":{"projects":12,"n":743,"q":5150,"baseline":[65.30843104607548,3485,2259,4789],"regular":[65.33442092826206,3494,2309,4833],"moves":[66.13625198468075,3551,2334,4846],"expanded":[66.87649971345158,3617,2382,4950],"repowise":[61.028561878608784,3202,2152,4512],"outputs":[65.26712617725263,3493,2309,4833],"rare":{"q":1649,"baseline":[1002,693,1500],"regular":[1011,717,1544],"moves":[1055,733,1557],"expanded":[1061,739,1562],"repowise":[723,523,1124],"outputs":[1011,717,1544]},"small":{"baseline":[973,705,1439],"q":1488,"n":553,"regular":[973,706,1444],"moves":[976,706,1447],"expanded":[984,711,1460],"repowise":[903,632,1364],"outputs":[972,706,1444]},"large":{"baseline":[412,160,541],"q":590,"n":4,"regular":[413,180,544],"moves":[418,187,544],"expanded":[438,202,571],"repowise":[395,228,507],"outputs":[413,180,544]}},"Q":{"projects":12,"n":567,"q":4293,"baseline":[49.3167522908671,2847,2164,3638],"regular":[49.3326391507968,2857,2185,3646],"moves":[50.13591434182092,2936,2282,3683],"expanded":[51.69543324890117,2987,2328,3749],"repowise":[57.750013210100676,2969,2330,3730],"outputs":[63.17304193476229,3316,2615,4097],"rare":{"q":1031,"baseline":[724,522,931],"regular":[734,524,939],"moves":[774,571,975],"expanded":[777,572,976],"repowise":[376,277,498],"outputs":[735,525,939]},"small":{"baseline":[550,370,955],"q":1088,"n":391,"regular":[550,364,956],"moves":[553,365,964],"expanded":[572,383,985],"repowise":[578,400,963],"outputs":[637,429,1041]},"large":{"baseline":[617,545,649],"q":688,"n":6,"regular":[623,556,655],"moves":[624,559,656],"expanded":[630,563,664],"repowise":[538,443,570],"outputs":[623,556,655]}},"MASS":{"projects":12,"n":781,"q":11039,"baseline":[53.2635855708544,7448,5348,9689],"regular":[53.47787848196096,7819,5826,10050],"moves":[54.515745765672335,7883,5869,10057],"expanded":[58.81589892079061,8153,6031,10450],"repowise":[50.70072839209153,6337,4697,8151],"outputs":[53.489789613820705,7834,5840,10065],"rare":{"q":4760,"baseline":[3112,2276,4270],"regular":[3483,2675,4631],"moves":[3526,2695,4638],"expanded":[3528,2692,4643],"repowise":[1620,1311,2033],"outputs":[3486,2678,4631]},"small":{"baseline":[820,614,1396],"q":1551,"n":568,"regular":[821,613,1398],"moves":[840,622,1399],"expanded":[909,663,1504],"repowise":[779,570,1373],"outputs":[821,613,1398]},"large":{"baseline":[5048,3710,5956],"q":6804,"n":32,"regular":[5398,4168,6299],"moves":[5438,4198,6304],"expanded":[5532,4253,6442],"repowise":[4019,3130,4469],"outputs":[5414,4182,6314]}},"NO110":{"projects":24,"n":1423,"q":8438,"baseline":[59.01308358443858,5212,3724,6966],"regular":[59.02862357409534,5220,3736,6980],"moves":[59.248919484206866,5244,3742,6988],"expanded":[60.037143257769145,5321,3797,7142],"repowise":[61.98876774976124,5742,4447,7561],"outputs":[65.5505675325222,5970,4470,7706],"rare":{"q":1561,"baseline":[1029,647,1459],"regular":[1036,666,1473],"moves":[1055,681,1478],"expanded":[1055,680,1485],"repowise":[606,426,857],"outputs":[1046,671,1475]},"small":{"baseline":[1766,1336,2669],"q":2944,"n":1119,"regular":[1766,1312,2674],"moves":[1776,1303,2677],"expanded":[1793,1317,2735],"repowise":[1759,1347,2760],"outputs":[1879,1417,2786]},"large":{"baseline":[1283,877,1438],"q":1677,"n":8,"regular":[1286,870,1444],"moves":[1289,876,1446],"expanded":[1299,888,1464],"repowise":[1195,943,1305],"outputs":[1312,894,1472]}}};
const archive=false;
const pairSamples=["X112","Y112","XY112","VW112","TU112","RS112","PQ112","MASS112","V112","W112","VW","TUrc","RSrc","PQrc","MASSrc"];
const currentSamples=[...pairSamples,'TU','T111','U111','RS2','PQ2','MASS2','RS','R111','S111','PQ111','MASS111'];
(async()=>{
 const executablePath=process.env.CHROME_BIN||['/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>fs.existsSync(p));
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
 for(const [w,lang] of [[390,'ru'],[320,'ru'],[1280,'en'],[768,'ru']]){
 const page=await browser.newPage({viewport:{width:w,height:820}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/*',route=>route.request().url().startsWith('file:')?route.continue():route.abort());
 await page.goto(pathToFileURL(process.cwd()+'/roadmap/index.html').href+'#'+lang);
 const read=id=>page.locator('#'+id).innerText();
 const choose=(id,value)=>page.selectOption('#'+id,value);
 const number=s=>Number(s.replace(',','.').replace('%',''));
 const width=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=w,'page overflows '+w);
 assert.equal(await read('current'),'450 / 450');
 assert.equal(await read('reference'),'440 / 450');
 assert.equal(await read('previous'),'165 / 450');
 for(const k of ['js','ts','tsx','py','java','cs','go','rs','kt']){
   await choose('langset',k);
   assert.equal(await read('current'),'50 / 50');
   assert.equal(await read('reference'),k==='go'?'40 / 50':'50 / 50');
 }
 const all='XY112';
 const limits95={"X112":[-4.350169793561917,-8.542298153761367,-7.082630691399663,-22.971854304635762],"Y112":[-2.236931349540273,-2.6307448494453247,-1.2137359384251036,-1.4958734525447042],"XY112":[-1.1655074893853559,-1.9124678190511217,-0.6384814495254529,-5.818109610802224]};
 assert.equal(await page.inputValue('#cohort'),all);
 assert.ok((await read('gitversion')).includes('1.12.0'));
 await page.click('#criteria summary');
 await width();
 const limits=page.locator('#criteria tbody tr');
 assert.equal(await limits.count(),4);
 for(const i of [0,1,2,3]){
  for(const [j,key] of ['X112','Y112','XY112'].entries()){
   const snapshot=expected[key];
   const diff=(snapshot.regular[i]-snapshot.repowise[i])*(i?100/snapshot.q:1);
   const value=await limits.nth(i).locator('td b').nth(j).innerText();
   assert.ok(Math.abs(number(value.replace('−','-'))-diff)<0.005001);
   const lower=await limits.nth(i).locator('td small').nth(j).innerText();
   assert.ok(Math.abs(number(lower.replace('−','-'))-limits95[key][i])<0.005001);
  }
 }
 await page.click('#criteria summary');
 await page.click('#trial summary');
 assert.match(await read('trial'),/1\.11/);
 await width();
 const sliceRows=page.locator('#trial tbody tr');
 for(const [index,[sample,which,metric]] of [[all,'2',1],[all,'5',1],[all,'small',1],[all,'rare',1],[all,'large',1]].entries()){
   const stats=expected[sample][which];
   const cells=await sliceRows.nth(index).locator('td').allTextContents();
   for(const [i,key] of ['baseline','regular','repowise'].entries()){
     if(!stats.q)assert.equal(cells[i],'—');
     else assert.ok(Math.abs(number(cells[i])-100*stats[key][metric]/stats.q)<0.005001);
   }
 }
 await page.click('#trial summary');
 await page.click('#regression > summary');
 assert.match(await read('regression'),/T .* U/);
 assert.match(await read('regression'),/113.*200/);
 assert.match(await read('regression'),/544.*545.*593/);
 assert.match(await read('regression'),/P .* Q/);
 const earlierRows=page.locator('#regression > table tbody tr');
 for(const [index,[sample,which]] of [['VW112','2'],['TU112','2'],['RS112','2'],['PQ112','2'],['MASS112','large']].entries()){
   const stats=expected[sample][which];
   const cells=await earlierRows.nth(index).locator('td').allTextContents();
   for(const [i,key] of ['baseline','regular','repowise'].entries()){
     assert.ok(Math.abs(number(cells[i])-100*stats[key][1]/stats.q)<0.005001);
   }
 }
 await width();
 await page.click('#prior111 > summary');
 assert.ok((await read('regression')).includes('--tracked-outputs'));
 const oldRows=page.locator('#prior111 > table tbody tr');
 for(const [index,[sample,which,first]] of [['RS2','small','RS'],['PQ2','small','PQ111'],['MASS2','large','MASS111']].entries()){
   const stats={...expected[sample][which],baseline:expected[first][which].regular};
   const cells=await oldRows.nth(index).locator('td').allTextContents();
   for(const [i,key] of ['baseline','regular','repowise'].entries()){
     assert.ok(Math.abs(number(cells[i])-100*stats[key][1]/stats.q)<0.005001);
   }
 }
 await width();
 await page.click('#earlier summary');
 assert.match(await read('regression'),/N .* O/);
 assert.ok((await read('regression')).includes('webpack-cli'));
 assert.ok((await read('regression')).includes('DOMPurify'));
 assert.equal(await page.locator('#earlier tbody tr').count(),5);
 await width();
 await page.click('#regression > summary');
 await page.click('#jumpgit');
 await width();
 if(w===390||w===1280)await page.screenshot({path:'test'+w+'.png',fullPage:true});
 for(const [sample,exp] of Object.entries(expected)){
   await choose('cohort',sample);
   if(sample==='NO110')assert.match(await read('caution'),/Puppeteer/);
   if(['MASS','MASS111','MASS2','MASS112','MASSrc'].includes(sample))assert.equal(await page.inputValue('#band'),'97');
   await choose('band','all');
   assert.equal(await page.locator('.bars').count(),exp.projects);
   const current=currentSamples.includes(sample);
   const pairs=pairSamples.includes(sample);
   const comparison=pairs?'1.11':current?'1.10':'1.9';
   const modes=current?['regular','baseline']:['regular','baseline','expanded','moves','outputs'];
   for(const k of ['expanded','moves','outputs']){
     assert.equal(await page.locator('#mode option[value="'+k+'"]').evaluate(el=>el.disabled&&el.hidden),current);
   }
   if(current){
     const isReplay=['PQ111','MASS111','RS2','PQ2','MASS2','TU112','RS112','PQ112','MASS112','VW112','TUrc','RSrc','PQrc','MASSrc'].includes(sample);
     const wording=lang==='ru'?'Алгоритм зафиксировали':'The ranking was fixed';
     assert.equal((await read('caution')).includes(wording),!isReplay);
     const firstAttempt=['RS','R111','S111','PQ111','MASS111','V112','W112','VW','TUrc','RSrc','PQrc','MASSrc'].includes(sample);
     assert.equal((await read('caution')).includes('RC1'),firstAttempt);
   }
   for(const mode of modes){
     await choose('mode',mode);
     const early=['RS','R111','S111','PQ111','MASS111','V112','W112','VW','TUrc','RSrc','PQrc','MASSrc'].includes(sample);
     assert.equal((await read('gitversion')).includes('RC1'),early&&mode==='regular');
     assert.equal((await read('versus')).includes('DevCore '+comparison),mode!=='baseline');
     assert.equal((await read('same')).includes('DevCore 1.10'),!['baseline','regular'].includes(mode));
     assert.equal((await read('caution')).includes('--tracked-outputs'),mode==='outputs');
     for(const i of [0,1,2,3]){
       await choose('metric',String(i));
       for(const [k,id] of [[mode,'a'],['repowise','b']]){
         const target=exp[k][i];
         if(i){
           assert.equal(await read(id),target+' / '+exp.q);
           assert.ok(Math.abs(number(await read(id+'Rate'))-100*target/exp.q)<0.005001);
         }else assert.ok(Math.abs(number(await read(id))-target)<0.005001);
       }
       assert.equal(/ 95%[ -]/.test(await read('versus')),i===2&&mode==='regular');
       assert.ok((await read('interval')).includes('95%'));
       const rechecked=['RS2','PQ2','MASS2'].includes(sample);
       assert.equal((await read('same')).includes('RC1'),rechecked&&mode==='regular'&&i===2);
     }
   }
   if(current){
     await choose('mode','regular');
     await choose('band','small');
     await choose('metric','2');
     assert.ok(/ 95%[ -]/.test(await read('versus')));
     assert.equal(await read('interval'),'');
     for(const [which,band] of [['small','small'],['2','2'],['5','5']]){
       await choose('band',band);
       const subset=exp[which];
       assert.equal(await read('a'),subset.q?subset.regular[1]+' / '+subset.q:'—');
       assert.equal(await read('b'),subset.q?subset.repowise[1]+' / '+subset.q:'—');
       assert.equal(/ 95%[ -]/.test(await read('versus')),band==='small'||pairs&&band==='2');
       assert.equal((await read('same')).includes('1.11'),pairs&&band!=='5');
       assert.equal((await read('interval')).includes('95%'),pairs&&band==='2');
       assert.equal((await read('same')).includes('RC1'),['RS2','PQ2','MASS2'].includes(sample)&&band==='small');
     }
     await choose('band','all');
   }
   await width();
 }
 await choose('cohort',all);
 assert.equal(await page.inputValue('#mode'),'regular');
 await choose('mode','regular');
 await choose('group','single');
 assert.equal(await page.locator('.bars').count(),12);
 assert.equal(await read('interval'),'');
 await choose('group','all');
 await choose('metric','1');
 let total=0,hits=0;
 for(const band of ['2','5','10','24','96','97']){
   await choose('band',band);
   assert.equal((await read('interval')).includes('95%'),band==='2');
   const pair=await read('a');
   if(pair==='—'){assert.equal(await page.locator('.bars').count(),0);continue;}
   const [n,d]=pair.split(' / ').map(Number);total+=d;hits+=n;
   assert.ok(d>=n&&n>=0);await width();
 }
 assert.equal(total,expected[all].q);assert.equal(hits,expected[all].regular[1]);
 await choose('band','all');
 await choose('metric','0');
 for(const [preset,cohort,which,band,metric] of [
      ['pair',all,'2','2',2],['small',all,'small','small',2],['mass','MASS112','large','97',2],['recheck','VW112','2','2',2],['rare',all,'rare','rare',2]]){
   await page.click('#'+preset);
   const v=expected[cohort][which];
   assert.equal(await page.inputValue('#cohort'),cohort);
   assert.equal(await page.inputValue('#band'),band);
   assert.equal(await page.inputValue('#metric'),String(metric));
   assert.equal(await read('a'),v.regular[metric-1]+' / '+v.q);
   assert.equal(await read('b'),v.repowise[metric-1]+' / '+v.q);
   assert.equal((await read('interval')).includes('95%'),band==='2');
   assert.equal(await page.locator('#'+preset).getAttribute('aria-pressed'),'true');
   await width();
 }
 await choose('cohort','NO110');
 await choose('band','all');
 await choose('metric','2');
 await choose('mode','outputs');
 assert.equal(await page.inputValue('#cohort'),'NO110');
 assert.equal(await page.inputValue('#mode'),'outputs');
 assert.equal(await page.inputValue('#metric'),'2');
 assert.equal(await read('a'),expected.NO110.outputs[2]+' / '+expected.NO110.q);
 assert.match(await read('same'),/1\.10/);
 await width();
 await choose('cohort','NO');
 assert.equal(await page.inputValue('#mode'),'regular');
 assert.equal(await page.locator('#mode option[value="outputs"]').evaluate(el=>el.disabled&&el.hidden),true);
 assert.match(await read('caution'),/Puppeteer/);
 await choose('metric','0');
 assert.equal((await read('a')).replace(',','.'),'58.57%');
 await choose('cohort','Q18');
 await choose('metric','1');
 assert.equal(await read('a'),'5048 / 6804');
 await page.click('#pooled');
 await choose('cohort','W');
 assert.ok((await read('caution')).includes(lang==='ru'?'Повторная':'Replay'));
 await choose('mode','baseline');
 assert.equal((await read('versus')),'');
 assert.ok((await read('gitversion')).includes('1.8.0'));
 if(!archive)assert.equal((await read('a')).replace(',','.'),'57.12%');
 await choose('cohort','JK');await choose('mode','regular');
 assert.equal((await read('a')).replace(',','.'),'57.12%');
 assert.ok((await read('gitversion')).includes('1.8.0'));
 await choose('cohort','V');
 assert.ok((await read('caution')).includes(lang==='ru'?'Повторная':'Replay'));
 await choose('mode','baseline');
 if(!archive)assert.equal((await read('a')).replace(',','.'),'62.13%');
 await choose('cohort','FG');await choose('mode','regular');
 assert.equal((await read('a')).replace(',','.'),'62.13%');
 assert.ok((await read('gitversion')).includes('1.7.0'));
 await page.click('#pooled');
 {
   await choose('band','rare');
   assert.equal(await page.inputValue('#metric'),'1');
   assert.equal(await page.locator('#metric option').nth(0).evaluate(option=>option.disabled),true);
   assert.equal(await read('interval'),'');
   const rare=expected.XY112.rare;
   for(const i of [1,2,3]){
     await choose('metric',String(i));
     assert.equal(await read('a'),rare.q?rare.regular[i-1]+' / '+rare.q:'—');
     assert.equal(await read('b'),rare.q?rare.repowise[i-1]+' / '+rare.q:'—');
   }
   await width();
   await choose('cohort','XY');
   assert.equal(await page.inputValue('#band'),'all');
   await choose('metric','0');
   assert.ok((await read('caution')).includes(lang==='ru'?'Повторная':'Replay'));
   await choose('mode','baseline');
   assert.equal((await read('a')).replace(',','.'),'57.51%');
   assert.ok((await read('gitversion')).includes('1.6.0'));
   await choose('band','97');
   await choose('metric','1');
   assert.equal(await read('a'),'1605 / 3708');
   assert.equal(await read('b'),'1999 / 3708');
   await choose('cohort','DE');
   assert.equal(await page.locator('#sizes').isVisible(),false);
   await choose('mode','regular');await choose('metric','0');
 }
 assert.equal((await read('a')).replace(',','.'),'57.51%');
 assert.equal((await read('b')).replace(',','.'),'56.88%');
 assert.equal(await page.locator('.bars').count(),24);
 await choose('mode','expanded');
 assert.equal((await read('a')).replace(',','.'),'59.42%');
 await choose('cohort','R');
 assert.equal((await read('a')).replace(',','.'),'56.39%');
 for(const k of ['D','E','C']){
   await choose('cohort',k);
   assert.equal(await page.locator('.bars').count(),12);
 }
 await choose('mode','regular');
 assert.ok((await read('gitversion')).includes('1.4.0'));
 assert.equal((await read('a')).replace(',','.'),'53.68%');assert.equal((await read('b')).replace(',','.'),'56.12%');
 await choose('metric','1');assert.equal(await read('a'),'1740 / 2937');
 await choose('mode','expanded');assert.equal(await read('a'),'1829 / 2937');
 await choose('cohort','AB');
 assert.equal(await read('a'),'4929 / 7792');
 await choose('mode','regular');
 assert.equal(await read('a'),'4595 / 7792');
 await choose('metric','0');
 assert.equal((await read('a')).replace(',','.'),'54.84%');
 assert.equal((await read('b')).replace(',','.'),'58.52%');
 await choose('group','mono');assert.equal(await page.locator('.bars').count(),12);
 await choose('group','all');await choose('cohort',all);await choose('band','all');
 for(let i=4;i>=0;i--){
   await page.locator('#steps button').nth(i).click();
   if(i===0||i===4)assert.match(await read('effort'),/1\.12/);
   if(i===2||i===3)assert.match(await read('effort'),/1\.9/);
   if(i===0)assert.match(await read('now'),/history/);
   if(i===2){
     const now=await read('now');
     for(const phrase of ['Vue','Svelte','Rust'])assert.ok(now.includes(phrase));
     assert.match(await page.getAttribute('#guide','href'),/v1\.12\.0\/docs\/GRAPH\.md$/);
   }
   if(i===3)assert.match(await read('now'),/Boltons/);
   await width();
 }
 for(const path of ['v1.12.0/bench/compare/IMPACT_19.md','v1.12.0/bench/compare/RELEASE_112.md','v1.12.0/bench/compare/PROTOCOL_112.md','v1.12.0/bench/compare/FINAL_112.md','v1.11.0/bench/compare/RELEASE_111.md','v1.11.0/bench/compare/PROTOCOL_111.md','v1.11.0/bench/compare/FINAL_111.md','v1.10.0/bench/compare/RELEASE_110.md','v1.9.0/bench/compare/RELEASE_19.md','v1.8.0/bench/compare/RELEASE_18.md']){
   assert.ok(await page.locator('a[href$="'+path+'"]').count());
 }
 await width();assert.deepEqual(errors,[]);
 await page.click('#language');assert.notEqual(await page.locator('html').getAttribute('lang'),lang);
 assert.equal(await page.inputValue('#cohort'),all);
 assert.ok(Math.abs(number(await read('a'))-expected[all].regular[0])<0.005001);
 await width();
 await page.goto(pathToFileURL(process.cwd()+'/index.html').href+'#'+lang);
 assert.equal(await page.locator('a[href*="devcore-portable-1.12.0.zip"]').count(),1);
 assert.equal(await page.locator('a[href*="albert-devcore-1.12.0.vsix"]').count(),1);
 assert.equal(await page.locator('#comparison').getAttribute('href'),'./roadmap/#'+lang);
 assert.equal(await page.locator('#tree .row').count(),3);
 for(const hasLinks of [true,false]){
   await page.locator('#links').setChecked(hasLinks);
   for(const [index,count] of [1,2,3].entries()){
     await page.locator('#budgets button').nth(index).click();
     assert.equal(await page.locator('#tree .row:not(.off)').count(),hasLinks?count:1);
   }
 }
 await width();assert.deepEqual(errors,[]);
 console.log('Verified',w,lang,'sample',all,'queries',total,'hits',hits);
 await page.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
