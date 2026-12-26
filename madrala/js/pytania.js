// Baza pytań. Wiersz: poziom|pytanie|dobra odpowiedź|zła|zła|zła (poziom 1 = także dla siedmiolatka, 3 = dla mądrali).
// Tylko fakty, które się nie starzeją: bez rekordów, urzędów i „obecnie”.
const RAW = {
  przyroda: ['Zwierzęta i przyroda', `
1|Ile nóg ma pająk?|8|6|10|4
1|Które zwierzę ma trąbę?|Słoń|Żyrafa|Hipopotam|Nosorożec
1|Jak nazywa się dziecko krowy?|Cielę|Źrebię|Jagnię|Prosię
1|Co robią pszczoły?|Miód|Dżem|Mleko|Syrop klonowy
1|Które zwierzę zmienia kolor skóry?|Kameleon|Krokodyl|Żółw|Bóbr
1|Z czego bóbr buduje tamę?|Z gałęzi i mułu|Z kamieni i śniegu|Z liści i miodu|Z piór i trawy
1|Które drzewo ma żołędzie?|Dąb|Brzoza|Sosna|Klon
1|Który ptak nie potrafi latać?|Pingwin|Bocian|Sowa|Wróbel
1|Jak nazywa się dom mrówek?|Mrowisko|Ul|Nora|Gniazdo
1|Które zwierzę jest najwyższe na świecie?|Żyrafa|Słoń|Wielbłąd|Łoś
1|Co najchętniej je koala?|Liście eukaliptusa|Ryby|Orzechy|Mrówki
1|W co zamienia się gąsienica?|W motyla|W biedronkę|W pająka|W ślimaka
2|Które zwierzę lądowe biega najszybciej?|Gepard|Lew|Antylopa|Struś
2|Do jakiej grupy zwierząt należy delfin?|Do ssaków|Do ryb|Do płazów|Do gadów
2|Ile ramion ma ośmiornica?|8|10|6|12
2|Które drzewo iglaste w Polsce gubi igły na zimę?|Modrzew|Świerk|Sosna|Jodła
2|Co je panda wielka?|Głównie bambus|Głównie ryby|Głównie banany|Głównie orzechy
2|Jak nazywa się samica psa?|Suka|Locha|Klacz|Klępa
2|Który grzyb jest śmiertelnie trujący?|Muchomor sromotnikowy|Borowik szlachetny|Pieprznik jadalny|Maślak zwyczajny
2|Ile nóg ma każdy owad?|6|8|4|10
2|Jakie zwierzę jest największe na Ziemi?|Płetwal błękitny|Słoń afrykański|Rekin wielorybi|Żyrafa
2|Jak nazywa się samica łosia?|Klępa|Łania|Locha|Klacz
2|Które zwierzę śpi, wisząc głową w dół?|Nietoperz|Wiewiórka|Kuna|Dzięcioł
2|Które drzewo ma białą korę?|Brzoza|Dąb|Świerk|Kasztanowiec
3|Ile serc ma ośmiornica?|3|1|2|8
3|Które ssaki składają jaja?|Dziobak i kolczatka|Kangur i koala|Leniwiec i pancernik|Wydra i bóbr
3|Jak nazywa się nauka o ptakach?|Ornitologia|Entomologia|Ichtiologia|Herpetologia
3|Który pierwiastek nadaje krwi człowieka czerwony kolor?|Żelazo|Miedź|Cynk|Magnez
3|Jak nazywa się zielony barwnik roślin?|Chlorofil|Karoten|Melanina|Hemoglobina
3|Które drzewo jest symbolem Libanu?|Cedr|Cyprys|Palma|Oliwka`],
  polska: ['Polska', `
1|Jakie kolory ma flaga Polski?|Biały i czerwony|Biały i niebieski|Czerwony i żółty|Czerwony i zielony
1|Jak nazywa się stolica Polski?|Warszawa|Kraków|Gdańsk|Poznań
1|Jaki ptak jest w godle Polski?|Orzeł|Bocian|Sokół|Łabędź
1|Nad jakim morzem leży Polska?|Nad Bałtyckim|Nad Czarnym|Nad Północnym|Nad Śródziemnym
1|Który smok mieszkał według legendy w Krakowie?|Smok Wawelski|Smok Bałtycki|Smok Mazurski|Smok Tatrzański
1|Która rzeka płynie przez Warszawę?|Wisła|Odra|Warta|Bug
1|W jakim mieście hejnał gra się z wieży kościoła Mariackiego?|W Krakowie|We Wrocławiu|W Lublinie|W Szczecinie
1|Kto według legendy pokonał Smoka Wawelskiego?|Szewczyk|Kowal|Młynarz|Rybak
1|Jak nazywają się najwyższe góry w Polsce?|Tatry|Bieszczady|Sudety|Góry Świętokrzyskie
1|Z czego słynie Toruń?|Z pierników|Z oscypków|Z obwarzanków|Z rogali
1|Kto jest na pomniku na warszawskim Rynku Starego Miasta?|Syrenka|Smok|Koziołek|Lajkonik
1|Jakie zwierzęta trykają się na poznańskim ratuszu?|Koziołki|Barany|Niedźwiedzie|Jelenie
2|Jak nazywa się najwyższy szczyt Polski?|Rysy|Śnieżka|Giewont|Babia Góra
2|Które miasto było stolicą Polski przed Warszawą?|Kraków|Poznań|Łódź|Katowice
2|W którym mieście jest Neptun z fontanną na Długim Targu?|W Gdańsku|W Gdyni|W Sopocie|W Szczecinie
2|Które jezioro jest największe w Polsce?|Śniardwy|Mamry|Hańcza|Gopło
2|W której puszczy żyją dzikie żubry?|W Białowieskiej|W Kampinoskiej|W Noteckiej|W Niepołomickiej
2|Z czego słynie Wieliczka?|Z kopalni soli|Z huty szkła|Z zamku krzyżackiego|Z ruchomych wydm
2|Które miasto słynie z krasnali na ulicach?|Wrocław|Opole|Kielce|Olsztyn
2|Gdzie w Polsce są ruchome wydmy?|Koło Łeby|Koło Ustronia|Koło Zamościa|Koło Przemyśla
2|Z czego robi się prawdziwy oscypek?|Głównie z owczego mleka|Głównie z sojowego mleka|Z mąki i jajek|Z ziemniaków
2|Z ilu województw składa się Polska?|Z 16|Z 14|Z 17|Z 49
2|Które miasto słynie z rogali świętomarcińskich?|Poznań|Kraków|Białystok|Rzeszów
2|Jak nazywa się hymn Polski?|Mazurek Dąbrowskiego|Rota|Bogurodzica|Warszawianka
3|Które jezioro jest najgłębsze w Polsce?|Hańcza|Śniardwy|Wigry|Drawsko
3|Jak nazywa się najwyższy szczyt Sudetów?|Śnieżka|Ślęża|Tarnica|Turbacz
3|W którym mieście urodził się Mikołaj Kopernik?|W Toruniu|We Fromborku|W Krakowie|W Olsztynie
3|Które miasto jest nazywane „Perłą Renesansu”?|Zamość|Łódź|Gdynia|Radom
3|Do którego morza lub zatoki uchodzi Wisła?|Do Zatoki Gdańskiej|Do Zalewu Szczecińskiego|Do Zatoki Pomorskiej|Do Zatoki Ryskiej
3|Jak nazywa się najwyższy szczyt Bieszczadów w Polsce?|Tarnica|Łysica|Pilsko|Szrenica`],
  swiat: ['Dookoła świata', `
1|W którym kraju stoi wieża Eiffla?|We Francji|We Włoszech|W Hiszpanii|W Anglii
1|W którym kraju są piramidy w Gizie?|W Egipcie|W Grecji|W Indiach|W Chinach
1|W którym kraju żyją dziko kangury?|W Australii|W Kanadzie|W Brazylii|W Japonii
1|Z którego kraju pochodzi pizza?|Z Włoch|Z Francji|Z Turcji|Z Niemiec
1|Jak nazywa się stolica Włoch?|Rzym|Mediolan|Wenecja|Neapol
1|W którym mieście pływa się gondolami po kanałach?|W Wenecji|W Madrycie|W Berlinie|W Wiedniu
1|Na którym kontynencie leży Polska?|W Europie|W Azji|W Afryce|W Ameryce Północnej
1|Jaki kształt ma Ziemia?|Zbliżony do kuli|Zbliżony do sześcianu|Zbliżony do stożka|Zbliżony do walca
1|Który ocean oddziela Europę od Ameryki?|Atlantycki|Spokojny|Indyjski|Arktyczny
1|W którym mieście bije dzwon Big Ben?|W Londynie|W Paryżu|W Pradze|W Rzymie
1|Co jest na fladze Japonii?|Czerwone koło|Żółta gwiazda|Zielony smok|Niebieski krzyż
1|Gdzie żyją dziko pingwiny cesarskie?|Na Antarktydzie|Na Grenlandii|Na Alasce|W Norwegii
2|Jak nazywa się stolica Hiszpanii?|Madryt|Barcelona|Sewilla|Lizbona
2|Jak nazywa się stolica Australii?|Canberra|Sydney|Melbourne|Perth
2|Jak nazywa się stolica Kanady?|Ottawa|Toronto|Montreal|Vancouver
2|Który ocean jest największy?|Spokojny|Atlantycki|Indyjski|Arktyczny
2|Jak nazywa się najwyższa góra świata nad poziomem morza?|Mount Everest|K2|Mont Blanc|Kilimandżaro
2|W którym kraju leży Machu Picchu?|W Peru|W Meksyku|W Chile|W Kolumbii
2|Co jest na fladze Kanady?|Liść klonu|Niedźwiedź|Bóbr|Świerk
2|Z którym krajem Polska graniczy na południu?|Z Czechami|Z Węgrami|Z Austrią|Z Rumunią
2|Jak nazywa się stolica Grecji?|Ateny|Saloniki|Sparta|Sofia
2|Jak nazywa się największa gorąca pustynia świata?|Sahara|Gobi|Kalahari|Atakama
2|W którym mieście stoi Koloseum?|W Rzymie|W Atenach|W Mediolanie|W Stambule
2|Które państwo ma kształt podobny do buta?|Włochy|Grecja|Hiszpania|Norwegia
3|Jak nazywa się stolica Nowej Zelandii?|Wellington|Auckland|Christchurch|Canberra
3|Jak nazywa się stolica Turcji?|Ankara|Stambuł|Izmir|Antalya
3|Jak nazywa się najgłębsze jezioro świata?|Bajkał|Tanganika|Wiktorii|Górne
3|Które państwo jest najmniejsze na świecie pod względem powierzchni?|Watykan|Monako|San Marino|Malta
3|W którym państwie leży miasto Marrakesz?|W Maroku|W Tunezji|W Egipcie|W Algierii
3|Które miasto leży na dwóch kontynentach?|Stambuł|Kair|Ateny|Moskwa`],
  historia: ['Dawno, dawno temu', `
1|W czym mieszkał król?|W zamku|W igloo|W namiocie|W stodole
1|Co nosił na głowie król?|Koronę|Beret|Czepek|Turban
1|Jak nazywał się wojownik w zbroi i na koniu?|Rycerz|Marynarz|Szewc|Kucharz
1|Czym pisano dawniej, zanim powstały długopisy?|Gęsim piórem|Flamastrem|Szminką|Patykiem po wodzie
1|Czym jeżdżono, zanim wymyślono samochody?|Powozem|Tramwajem elektrycznym|Metrem|Skuterem
1|Na czym pływali wikingowie?|Na drewnianych łodziach|Na parowcach|Na motorówkach|Na pontonach
1|Kto rządził w starożytnym Egipcie?|Faraon|Car|Prezydent|Szeryf
1|Jak nazywały się wielkie gady, które wyginęły miliony lat temu?|Dinozaury|Mamuty|Smoki|Krokodyle
1|Czym oświetlano dawniej domy bez prądu?|Świecami|Neonami|Latarkami|Lampkami na baterie
1|Kto był pierwszym koronowanym królem Polski?|Bolesław Chrobry|Zygmunt Stary|Jan Sobieski|Stefan Batory
1|Kto w opowieściach o skarbach napada na statki?|Pirat|Rycerz|Kowboj|Sułtan
1|Jak nazywa się miejsce, gdzie ogląda się stare przedmioty?|Muzeum|Apteka|Lotnisko|Stadion
2|W którym roku odbyła się bitwa pod Grunwaldem?|W 1410|W 1610|W 1310|W 1510
2|W którym roku był chrzest Polski?|W 966|W 1025|W 866|W 1066
2|Kto był pierwszym historycznym władcą Polski?|Mieszko I|Bolesław Chrobry|Kazimierz Wielki|Władysław Łokietek
2|Który król „zastał Polskę drewnianą, a zostawił murowaną”?|Kazimierz Wielki|Zygmunt August|Jan Sobieski|Mieszko I
2|Kto dopłynął do Ameryki w 1492 roku?|Krzysztof Kolumb|Ferdynand Magellan|Marco Polo|Vasco da Gama
2|Który król pokonał Turków pod Wiedniem?|Jan III Sobieski|Stefan Batory|Zygmunt III Waza|Władysław Jagiełło
2|Która uczona jako pierwsza kobieta dostała Nagrodę Nobla?|Maria Skłodowska-Curie|Ada Lovelace|Rosalind Franklin|Jane Goodall
2|W którym roku wybuchła II wojna światowa?|W 1939|W 1914|W 1945|W 1918
2|W którym roku Polska odzyskała niepodległość po zaborach?|W 1918|W 1920|W 1905|W 1945
2|Który statek zatonął w 1912 roku po zderzeniu z górą lodową?|Titanic|Batory|Santa Maria|Bismarck
2|Kto namalował „Mona Lisę”?|Leonardo da Vinci|Michał Anioł|Vincent van Gogh|Rembrandt
2|Kto namalował „Bitwę pod Grunwaldem”?|Jan Matejko|Józef Chełmoński|Jacek Malczewski|Wojciech Kossak
3|W którym roku uchwalono Konstytucję 3 maja?|W 1791|W 1772|W 1795|W 1830
3|Który król był ostatnim władcą Polski?|Stanisław August Poniatowski|August III Sas|Stanisław Leszczyński|Jan Kazimierz
3|Kto dowodził wojskami krzyżackimi pod Grunwaldem?|Ulrich von Jungingen|Konrad von Jungingen|Hermann von Salza|Winrich von Kniprode
3|W którym roku runął mur berliński?|W 1989|W 1981|W 1991|W 1979
3|Jak miała na imię żona Mieszka I, czeska księżniczka?|Dobrawa|Jadwiga|Bona|Kinga
3|Kto opracował ruchomą czcionkę i drukował Biblię w Moguncji?|Jan Gutenberg|Marcin Luter|Albrecht Dürer|Jan Hus`],
  kuchnia: ['Przy garach', `
1|Z czego robi się frytki?|Z ziemniaków|Z marchwi|Z jabłek|Z sera
1|Z czego robi się dżem truskawkowy?|Z truskawek|Z buraków|Z malin|Z pomidorów
1|Co daje kura?|Jajka|Mleko|Miód|Wełnę
1|Jaki kolor ma dojrzały banan?|Żółty|Niebieski|Fioletowy|Czerwony
1|Z czego robi się chleb?|Z mąki|Z kaszy manny i cukru|Z makaronu|Z ryżu i mleka
1|Która zupa jest czerwona?|Barszcz z buraków|Rosół|Żurek|Zupa ogórkowa
1|Z jakiego mleka najczęściej robi się twaróg w Polsce?|Z krowiego|Z kokosowego|Z migdałowego|Z wielbłądziego
1|Co dodaje się do ciasta drożdżowego, żeby rosło?|Drożdże|Sól|Pieprz|Ocet
1|Z czego robi się czekoladę?|Z ziaren kakaowca|Z ziaren kawy|Z orzechów kokosowych|Z kasztanów
1|Jaki owoc jest najważniejszy w szarlotce?|Jabłko|Gruszka|Śliwka|Banan
1|Jak nazywa się suszone winogrono?|Rodzynka|Żurawina|Daktyl|Morela
1|Z jakiego sera robi się sernik?|Z twarogu|Z oscypka|Z sera pleśniowego|Z żółtego sera
2|Z jakiego warzywa robi się kapustę kiszoną?|Z kapusty białej|Z sałaty lodowej|Z brukselki|Z jarmużu
2|Z czego robi się humus?|Z ciecierzycy|Z soczewicy|Z fasoli|Z grochu
2|Z czego robi się guacamole?|Z awokado|Z ogórka|Z groszku|Z cukinii
2|Z czego robi się mąkę żytnią?|Z żyta|Z pszenicy|Z owsa|Z gryki
2|Z jakiego kraju pochodzi sushi?|Z Japonii|Z Chin|Z Tajlandii|Z Wietnamu
2|Z jakiego kraju pochodzi gulasz?|Z Węgier|Z Hiszpanii|Z Włoch|Ze Szwecji
2|Co jest głównym składnikiem placków ziemniaczanych?|Ziemniaki|Kapusta|Ser|Ryż
2|Jak nazywa się makaron w kształcie długich, cienkich nitek?|Spaghetti|Penne|Farfalle|Lasagne
2|Który ser ze Szwajcarii ma duże dziury?|Ementaler|Feta|Mozzarella|Brie
2|Jak nazywa się suszona śliwka lekko wędzona dymem?|Śliwka suska|Śliwka mirabelka|Śliwka renkloda|Śliwka węgierka
2|Co to jest al dente?|Makaron lekko twardy|Mięso bardzo krwiste|Ciasto bez cukru|Zupa podana na zimno
2|Z jakiego kraju pochodzi ser feta?|Z Grecji|Ze Szwajcarii|Z Holandii|Z Portugalii
3|Jaka przyprawa powstaje ze znamion krokusa?|Szafran|Kurkuma|Kardamon|Imbir
3|Z czego robi się tofu?|Z soi|Z ryżu|Z ciecierzycy|Z kukurydzy
3|Z mleka jakiego zwierzęcia robi się tradycyjną mozzarellę z Kampanii?|Z bawolego|Z koziego|Z owczego|Z oślego
3|Z jakiego zboża robi się kaszę jaglaną?|Z prosa|Z jęczmienia|Z gryki|Z pszenicy
3|Z jakiego zboża robi się kaszę pęczak?|Z jęczmienia|Z prosa|Z owsa|Z kukurydzy
3|Jaka przyprawa nadaje żółty kolor mieszance curry?|Kurkuma|Kolendra|Cynamon|Goździki`],
  bajki: ['Bajki, książki i filmy', `
1|Kto zgubił pantofelek na balu?|Kopciuszek|Królewna Śnieżka|Roszpunka|Calineczka
1|Ilu krasnoludków spotkała Królewna Śnieżka?|Siedmiu|Pięciu|Dziewięciu|Trzech
1|Komu rósł nos, gdy kłamał?|Pinokiowi|Piotrusiowi Panowi|Koziołkowi Matołkowi|Kubusiowi Puchatkowi
1|Co najbardziej lubi jeść Kubuś Puchatek?|Miód|Marchewki|Ser|Naleśniki
1|Kogo spotkał Czerwony Kapturek w lesie?|Wilka|Smoka|Niedźwiedzia|Lisa
1|Z czego zbudował dom najmądrzejszy z trzech prosiaczków?|Z cegieł|Ze słomy|Z patyków|Z kartonu
1|Dokąd wędrował Koziołek Matołek?|Do Pacanowa|Do Krakowa|Do Sopotu|Do Zakopanego
1|Jak mają na imię dwaj bracia ze starej polskiej kreskówki?|Bolek i Lolek|Jacek i Agatka|Jaś i Małgosia|Flip i Flap
1|Jak nazywa się lokomotywa z bajkowej serii, niebieska z numerem 1?|Tomek|Franek|Bolek|Staś
1|Jakim zwierzęciem jest Reksio?|Psem|Kotem|Królikiem|Kogutem
1|Kto mieszkał w chatce z piernika?|Baba Jaga|Śpiąca Królewna|Dziadek Mróz|Kot w Butach
1|Jak ma na imię lwiątko z „Króla Lwa”?|Simba|Baloo|Bambi|Dumbo
2|Kto napisał „Pana Tadeusza”?|Adam Mickiewicz|Juliusz Słowacki|Henryk Sienkiewicz|Bolesław Prus
2|Kto napisał wiersz „Lokomotywa”?|Julian Tuwim|Jan Brzechwa|Maria Konopnicka|Aleksander Fredro
2|Kto stworzył Akademię Pana Kleksa?|Jan Brzechwa|Julian Tuwim|Janusz Korczak|Kornel Makuszyński
2|Do którego domu w Hogwarcie trafił Harry Potter?|Do Gryffindoru|Do Slytherinu|Do Ravenclawu|Do Hufflepuffu
2|Kto napisał baśń „Brzydkie kaczątko”?|Hans Christian Andersen|Bracia Grimm|Charles Perrault|Jan Brzechwa
2|Jak nazywał się pies z serialu „Czterej pancerni i pies”?|Szarik|Reksio|Cywil|Burek
2|Jaki numer ma agent James Bond?|007|008|707|100
2|Jak nazywał się czołg z serialu „Czterej pancerni i pies”?|Rudy|Biały|Zawisza|Piorun
2|Kto napisał trylogię z „Potopem”?|Henryk Sienkiewicz|Stefan Żeromski|Władysław Reymont|Eliza Orzeszkowa
2|Jak miała na imię dziewczynka z Zielonego Wzgórza?|Ania|Pippi|Heidi|Alicja
2|Kto gonił białego królika do Krainy Czarów?|Alicja|Wendy|Gerda|Małgosia
2|Komu służył kot w butach z baśni?|Młynarczykowi|Rycerzowi|Czarownicy|Kupcowi z Bagdadu
3|Kto napisał powieść „Lalka”?|Bolesław Prus|Stefan Żeromski|Eliza Orzeszkowa|Zofia Nałkowska
3|Jak nazywał się koń Don Kichota?|Rosynant|Bucefał|Pegaz|Kasztanka
3|Kto wyreżyserował „Seksmisję”?|Juliusz Machulski|Stanisław Bareja|Andrzej Wajda|Sylwester Chęciński
3|Kto wyreżyserował „Misia”?|Stanisław Bareja|Juliusz Machulski|Marek Piwowski|Roman Polański
3|Kto napisał „Solaris”?|Stanisław Lem|Janusz Zajdel|Andrzej Sapkowski|Isaac Asimov
3|Kto napisał „Hamleta”?|William Szekspir|Molier|Johann Goethe|Oscar Wilde`],
  muzyka: ['Muzyka i taniec', `
1|Na czym gra perkusista?|Na bębnach i talerzach|Na skrzypcach|Na flecie|Na harfie
1|Który instrument ma czarne i białe klawisze?|Pianino|Gitara|Trąbka|Bęben
1|Ile strun ma zwykła gitara klasyczna?|6|4|8|12
1|Czym gra się na skrzypcach?|Smyczkiem|Pałeczkami|Młotkiem|Łyżką
1|Kto macha batutą przed orkiestrą?|Dyrygent|Perkusista|Tenor|Suflerka
1|Co śpiewa się na urodzinach w Polsce?|Sto lat|Wlazł kotek na płotek|Mazurek Dąbrowskiego|Panie Janie
1|Kto wlazł na płotek i mruga w piosence?|Kotek|Kogut|Bocian|Piesek
1|Do jakiej grupy instrumentów należy trąbka?|Do dętych|Do strunowych|Do smyczkowych|Do perkusyjnych
1|Kto w piosence „Panie Janie” ma wstać?|Pan Jan|Pan Kleks|Pan Hilary|Pan Tadeusz
1|W co dmucha się, żeby zagrać?|W flet|W bęben|W harfę|W pianino
1|Ile osób śpiewa w duecie?|2|3|4|5
1|Jak nazywają się piosenki śpiewane w Boże Narodzenie?|Kolędy|Szanty|Marsze|Serenady
2|Który kompozytor urodził się w Żelazowej Woli?|Fryderyk Chopin|Stanisław Moniuszko|Ignacy Jan Paderewski|Karol Szymanowski
2|Na jakim instrumencie zasłynął Fryderyk Chopin?|Na fortepianie|Na skrzypcach|Na organach|Na wiolonczeli
2|Jak nazywają się piosenki żeglarskie?|Szanty|Kolędy|Psalmy|Arie
2|Z jakiego kraju pochodził zespół ABBA?|Ze Szwecji|Z Norwegii|Z Danii|Z Holandii
2|Z jakiego miasta pochodził zespół The Beatles?|Z Liverpoolu|Z Londynu|Z Manchesteru|Z Dublina
2|Z jakiego kraju pochodzi tango?|Z Argentyny|Z Kuby|Z Portugalii|Z Meksyku
2|Kogo nazywano królem rock and rolla?|Elvisa Presleya|Michaela Jacksona|Franka Sinatrę|Boba Dylana
2|Ile linii ma pięciolinia?|5|4|6|7
2|Z jakiego regionu Hiszpanii pochodzi flamenco?|Z Andaluzji|Z Katalonii|Z Galicji|Z Kraju Basków
2|Kto śpiewał „Dziwny jest ten świat”?|Czesław Niemen|Marek Grechuta|Krzysztof Krawczyk|Zbigniew Wodecki
2|Który instrument ma pedały i ogromne piszczałki w kościele?|Organy|Akordeon|Klarnet|Cymbały
2|Kto śpiewał „Małgośkę”?|Maryla Rodowicz|Irena Santor|Zdzisława Sośnicka|Anna Jantar
3|Kto skomponował operę „Halka”?|Stanisław Moniuszko|Fryderyk Chopin|Karol Szymanowski|Henryk Wieniawski
3|Kto skomponował „Cztery pory roku”?|Antonio Vivaldi|Jan Sebastian Bach|Wolfgang Amadeusz Mozart|Józef Haydn
3|Kto skomponował „Odę do radości” z IX symfonii?|Ludwig van Beethoven|Franz Schubert|Johannes Brahms|Ryszard Wagner
3|Jak nazywa się najwyższy głos żeński?|Sopran|Alt|Tenor|Mezzosopran
3|W jakim metrum tańczy się walca?|Na trzy|Na dwa|Na pięć|Na cztery
3|Kto skomponował balet „Jezioro łabędzie”?|Piotr Czajkowski|Igor Strawiński|Sergiusz Prokofiew|Claude Debussy`],
  sport: ['Sport i zabawa', `
1|Ile bramek stoi na boisku do piłki nożnej?|2|1|4|3
1|Czym odbija się piłkę w tenisie?|Rakietą|Kijem|Stopą|Pałką
1|Jaki kolor ma medal za pierwsze miejsce?|Złoty|Srebrny|Brązowy|Zielony
1|Co zakłada się na nogi, żeby jeździć po lodzie?|Łyżwy|Rolki|Narty wodne|Kalosze
1|Ilu zawodników jednej drużyny gra na boisku w piłkę nożną?|11|9|7|6
1|Jaką kartkę pokazuje sędzia, gdy wyrzuca piłkarza z boiska?|Czerwoną|Niebieską|Zieloną|Białą
1|Która figura w szachach skacze?|Skoczek|Wieża|Goniec|Pion
1|Ile oczek jest najwięcej na jednej ściance zwykłej kostki?|6|5|8|10
1|W czym skacze się ze skoczni zimą?|Na nartach|Na sankach|Na łyżwach|Na hulajnodze
1|Do czego wrzuca się piłkę w koszykówce?|Do kosza|Do bramki|Do dołka|Do siatki na motyle
1|Ile kółek jest na fladze olimpijskiej?|5|4|6|7
1|Kto w zabawie w chowanego liczy z zamkniętymi oczami?|Ten, kto szuka|Ten, kto się chowa|Sędzia|Nikt
2|Ilu zawodników jednej drużyny gra na boisku w siatkówkę?|6|5|7|11
2|Ilu zawodników jednej drużyny gra na boisku w koszykówkę?|5|6|7|4
2|Co ile lat odbywają się letnie igrzyska olimpijskie?|Co 4 lata|Co 2 lata|Co 5 lat|Co 3 lata
2|Jaką dyscyplinę uprawiał Adam Małysz?|Skoki narciarskie|Biegi narciarskie|Łyżwiarstwo szybkie|Bobsleje
2|Ile pól ma szachownica?|64|100|49|81
2|Ile minut trwa mecz piłki nożnej bez dogrywki i doliczonego czasu?|90|60|80|120
2|Z jakiego kraju pochodzi judo?|Z Japonii|Z Chin|Z Korei|Z Tajlandii
2|Jaką dyscyplinę uprawiała Irena Szewińska?|Lekkoatletykę|Pływanie|Tenis|Gimnastykę
2|Jaką dyscyplinę uprawiał Robert Kubica?|Wyścigi samochodowe|Kolarstwo|Żeglarstwo|Boks
2|Ile kart ma talia do gry bez jokerów?|52|48|54|60
2|Gdzie odbywały się starożytne igrzyska olimpijskie?|W Olimpii|W Rzymie|W Troi|W Aleksandrii
2|Jak nazywa się pierwsze pole startowe w Formule 1?|Pole position|Fair play|Hat trick|Match point
3|Ile kilometrów ma maraton, w zaokrągleniu?|42|40|45|50
3|Ile konkurencji ma dziesięciobój?|10|7|12|5
3|Jak nazywa się trzy gole jednego piłkarza w meczu?|Hat trick|Dublet|Rzut rożny|Spalony
3|W którym mieście odbyły się pierwsze nowożytne igrzyska w 1896 roku?|W Atenach|W Paryżu|W Londynie|W Sztokholmie
3|Ile punktów daje w szachach umownie hetman?|9|5|3|10
3|Kto został królem strzelców mundialu w 1974 roku?|Grzegorz Lato|Zbigniew Boniek|Kazimierz Deyna|Andrzej Szarmach`],
  nauka: ['Nauka i kosmos', `
1|Wokół czego krąży Ziemia?|Wokół Słońca|Wokół Księżyca|Wokół Marsa|Wokół Jowisza
1|Ile to jest 7 dodać 8?|15|14|16|13
1|W co zamienia się woda na mrozie?|W lód|W parę|W piasek|W olej
1|Ile dni ma tydzień?|7|5|10|6
1|Co świeci w nocy na niebie światłem odbitym od Słońca?|Księżyc|Latarnia|Gwiazda polarna|Chmura
1|Ile boków ma trójkąt?|3|4|5|6
1|Która planeta słynie z pierścieni?|Saturn|Mars|Wenus|Merkury
1|Czym oddychamy?|Powietrzem|Wodą|Dymem|Piaskiem
1|Ile godzin ma doba?|24|12|20|48
1|Jaki kolor powstaje ze zmieszania żółtej i niebieskiej farby?|Zielony|Fioletowy|Pomarańczowy|Brązowy
1|Co przyciąga magnes?|Żelazo|Drewno|Papier|Szkło
1|Ile minut ma godzina?|60|100|30|90
2|Jaki jest chemiczny wzór wody?|H₂O|CO₂|O₂|NaCl
2|Która planeta jest największa w Układzie Słonecznym?|Jowisz|Saturn|Neptun|Ziemia
2|Która planeta jest nazywana Czerwoną?|Mars|Wenus|Jowisz|Uran
2|Kto jako pierwszy stanął na Księżycu?|Neil Armstrong|Jurij Gagarin|Buzz Aldrin|Mirosław Hermaszewski
2|W ilu stopniach Celsjusza wrze woda na poziomie morza?|100|90|120|80
2|Ile planet jest w Układzie Słonecznym?|8|9|7|10
2|Kto „wstrzymał Słońce, ruszył Ziemię”?|Mikołaj Kopernik|Galileusz|Isaac Newton|Jan Heweliusz
2|Czym mierzy się temperaturę?|Termometrem|Barometrem|Wagą|Kompasem
2|Jaki gaz rośliny pobierają do fotosyntezy?|Dwutlenek węgla|Azot|Hel|Wodór
2|Który narząd pompuje krew?|Serce|Wątroba|Płuca|Nerka
2|Ile stopni ma kąt prosty?|90|45|180|60
2|Kto był pierwszym Polakiem w kosmosie?|Mirosław Hermaszewski|Jan Heweliusz|Zenon Jankowski|Stefan Banach
3|Jaki jest symbol chemiczny złota?|Au|Ag|Zł|Fe
3|Która planeta leży najbliżej Słońca?|Merkury|Wenus|Mars|Ziemia
3|Jaki gaz stanowi większość powietrza?|Azot|Tlen|Dwutlenek węgla|Argon
3|Jakie dwa pierwiastki odkryli Maria Skłodowska-Curie i jej mąż Piotr?|Polon i rad|Uran i tor|Hel i neon|Złoto i srebro
3|Kto sformułował teorię względności?|Albert Einstein|Isaac Newton|Niels Bohr|Thomas Edison
3|Ile kości ma zwykle dorosły człowiek?|206|106|306|156`],
  slowa: ['Słowa i przysłowia', `
1|Dokończ: „Gdzie kucharek sześć, tam…”|nie ma co jeść|jest co jeść|jest wesoło|sześć garnków
1|Dokończ: „Kto pod kim dołki kopie, ten…”|sam w nie wpada|ma łopatę|szuka skarbu|sadzi drzewa
1|Dokończ: „Bez pracy nie ma…”|kołaczy|pieniędzy|wakacji|obiadu
1|Jaka jest pierwsza litera polskiego alfabetu?|A|Ą|B|Z
1|Co znaczy „mieć muchy w nosie”?|Być w złym humorze|Mieć katar|Lubić owady|Być głodnym
1|Dokończ: „Nie chwal dnia przed…”|zachodem słońca|śniadaniem|deszczem|niedzielą
1|Które słowo znaczy to samo co „auto”?|Samochód|Rower|Pociąg|Samolot
1|Które słowo jest przeciwieństwem słowa „wysoki”?|Niski|Chudy|Długi|Szybki
1|Dokończ: „Kwiecień plecień, bo przeplata trochę zimy…”|trochę lata|trochę maja|trochę kwiatów|trochę deszczu
1|Co znaczy „rzucać grochem o ścianę”?|Mówić na próżno|Gotować zupę|Robić bałagan|Grać w piłkę
1|Które słowo rymuje się z „kotek”?|Płotek|Pies|Ogon|Mleko
1|Dokończ: „Mądry Polak po…”|szkodzie|szkole|obiedzie|wodzie
2|Co znaczy „kupić kota w worku”?|Kupić coś w ciemno|Kupić coś tanio|Adoptować zwierzę|Zgubić zakupy
2|Które słowo jest napisane poprawnie?|Pszczoła|Przczoła|Pszczuła|Prszczoła
2|Które słowo jest napisane poprawnie?|Żółw|Rzółw|Żułw|Rzułw
2|Dokończ: „Nie dziel skóry na…”|niedźwiedziu|wilku|baranie|kanapie
2|Co znaczy „spocząć na laurach”?|Przestać się starać|Położyć się w ogrodzie|Zebrać liście|Wygrać na loterii
2|Kto to jest „meloman”?|Miłośnik muzyki|Hodowca melonów|Sprzedawca kapeluszy|Znawca win
2|Które słowo czyta się tak samo od przodu i od tyłu?|Kajak|Rower|Okno|Szafa
2|Dokończ: „Jaka praca, taka…”|płaca|taca|racja|głowa
2|Co znaczy „wyjść na swoje”?|Nie stracić|Wrócić do domu|Obrazić się|Pójść na spacer
2|Ile głosek ma słowo „szum”?|3|4|2|5
2|Jak inaczej nazywa się ziemniaki w Wielkopolsce?|Pyry|Bulwy|Grule|Kasztany
2|Które słowo jest napisane poprawnie?|Na pewno|Napewno|Na pefno|Napefno
3|Jak nazywa się słowo o znaczeniu przeciwnym?|Antonim|Synonim|Homonim|Akronim
3|Co to jest „puszka Pandory”?|Źródło wielu kłopotów|Skrzynia ze złotem|Zapas na zimę|Prezent bez okazji
3|Co znaczy łacińskie „carpe diem”?|Chwytaj dzień|Przez trudy do gwiazd|Poznaj samego siebie|Kości zostały rzucone
3|Ile przypadków ma język polski?|7|6|5|8
3|Kto to jest „filatelista”?|Zbieracz znaczków|Zbieracz monet|Zbieracz motyli|Zbieracz książek
3|Co to jest „pięta achillesowa”?|Słaby punkt|Szybki bieg|Bolesny but|Rodzaj węzła`],
};

export const CATEGORIES = Object.fromEntries(Object.entries(RAW).map(([k, [name]]) => [k, name]));
/** Pytanie: { id, cat, level, text, options }, gdzie options[0] jest dobrą odpowiedzią (gra ją tasuje). */
export const QUESTIONS = Object.entries(RAW).flatMap(([cat, [, rows]]) => rows.trim().split('\n').map((row) => {
  const [level, text, ...options] = row.split('|');
  return { id: `${cat}:${text}${options[0]}`, cat, level: Number(level), text, options };
}));

/** Łączenie w pary: pięć par [lewa, prawa]. */
export const PAIRS = [
  ['Połącz państwo ze stolicą', [['Czechy', 'Praga'], ['Węgry', 'Budapeszt'], ['Austria', 'Wiedeń'], ['Portugalia', 'Lizbona'], ['Norwegia', 'Oslo']]],
  ['Połącz zwierzę z jego dzieckiem', [['Krowa', 'Cielę'], ['Klacz', 'Źrebię'], ['Owca', 'Jagnię'], ['Świnia', 'Prosię'], ['Kura', 'Kurczę']]],
  ['Połącz miasto z jego specjałem lub symbolem', [['Toruń', 'Pierniki'], ['Kraków', 'Obwarzanki'], ['Zakopane', 'Oscypki'], ['Poznań', 'Koziołki'], ['Wrocław', 'Krasnale']]],
  ['Połącz potrawę z krajem', [['Pizza', 'Włochy'], ['Sushi', 'Japonia'], ['Paella', 'Hiszpania'], ['Tacos', 'Meksyk'], ['Gulasz', 'Węgry']]],
  ['Połącz zawód z narzędziem', [['Fryzjer', 'Nożyczki'], ['Malarz', 'Pędzel'], ['Kucharz', 'Chochla'], ['Drwal', 'Siekiera'], ['Krawcowa', 'Igła']]],
  ['Połącz postać z jej rzeczą', [['Kopciuszek', 'Pantofelek'], ['Aladyn', 'Lampa'], ['Baba Jaga', 'Miotła'], ['Śnieżka', 'Jabłko'], ['Kot z baśni', 'Buty']]],
  ['Połącz zwierzę z jego domem', [['Pszczoła', 'Ul'], ['Mrówka', 'Mrowisko'], ['Bocian', 'Gniazdo'], ['Lis', 'Nora'], ['Pies', 'Buda']]],
  ['Połącz autora z dziełem', [['Adam Mickiewicz', 'Pan Tadeusz'], ['Henryk Sienkiewicz', 'Potop'], ['Bolesław Prus', 'Lalka'], ['Julian Tuwim', 'Lokomotywa'], ['Stanisław Lem', 'Solaris']]],
  ['Połącz liczbę z tym, co ją ma', [['3', 'Trójkąt'], ['5', 'Dłoń (palce)'], ['7', 'Tydzień (dni)'], ['8', 'Pająk (nogi)'], ['12', 'Rok (miesiące)']]],
  ['Połącz dyscyplinę ze sprzętem', [['Tenis', 'Rakieta'], ['Hokej', 'Krążek'], ['Łucznictwo', 'Strzała'], ['Szermierka', 'Szpada'], ['Kręgle', 'Kula']]],
  ['Połącz drzewo z tym, co na nim rośnie', [['Dąb', 'Żołędzie'], ['Sosna', 'Szyszki'], ['Kasztanowiec', 'Kasztany'], ['Leszczyna', 'Orzechy laskowe'], ['Jarzębina', 'Czerwone korale']]],
  ['Połącz przyrząd z tym, co mierzy', [['Termometr', 'Temperatura'], ['Zegar', 'Czas'], ['Waga', 'Masa'], ['Linijka', 'Długość'], ['Barometr', 'Ciśnienie']]],
];
/** Układanie po kolei: pięć rzeczy w dobrej kolejności. */
export const ORDERS = [
  ['Ustaw od najmniejszego do największego', ['Mrówka', 'Mysz', 'Kot', 'Koń', 'Słoń']],
  ['Ustaw posiłki i pory dnia od rana', ['Pobudka', 'Śniadanie', 'Obiad', 'Kolacja', 'Dobranoc']],
  ['Ustaw miesiące po kolei', ['Luty', 'Kwiecień', 'Lipiec', 'Wrzesień', 'Grudzień']],
  ['Ustaw planety od najbliższej Słońcu', ['Merkury', 'Wenus', 'Ziemia', 'Mars', 'Jowisz']],
  ['Ustaw wydarzenia od najdawniejszego', ['Chrzest Polski', 'Bitwa pod Grunwaldem', 'Odsiecz wiedeńska', 'Konstytucja 3 maja', 'Lądowanie na Księżycu']],
  ['Ustaw wynalazki od najstarszego', ['Koło', 'Druk', 'Telefon', 'Telewizor', 'Smartfon']],
  ['Ustaw, jak rośnie chleb: od ziarna do kanapki', ['Ziarno', 'Kłos', 'Mąka', 'Bochenek', 'Kanapka']],
  ['Ustaw od najlżejszego do najcięższego', ['Piórko', 'Jabłko', 'Cegła', 'Rower', 'Samochód']],
  ['Ustaw góry od najniższej', ['Giewont', 'Rysy', 'Mont Blanc', 'Kilimandżaro', 'Mount Everest']],
  ['Ustaw liczby od najmniejszej', ['Para', 'Pięć', 'Tuzin', 'Kopa', 'Sto']],
  ['Ustaw monety i banknoty od najmniejszej wartości', ['5 groszy', '50 groszy', '2 złote', '20 złotych', '200 złotych']],
  ['Ustaw od najwolniejszego do najszybszego', ['Ślimak', 'Człowiek pieszo', 'Rower', 'Pociąg', 'Samolot odrzutowy']],
];
