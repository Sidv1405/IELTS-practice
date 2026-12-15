/*
 * Bài ngữ pháp tiếng Anh giải thích bằng tiếng Việt.
 * Nội dung do dự án IELTS-practice (bản tiếng Việt) tự biên soạn, phát hành theo GPL-3.0
 * cùng với mã nguồn. Không sao chép từ sách hay ngân hàng đề có bản quyền.
 * Xem docs/GRAMMAR_LESSONS.md để biết cách bổ sung bài mới.
 */
(function registerGrammarLessonsVi(global) {
    'use strict';

    global.__GRAMMAR_LESSONS__ = global.__GRAMMAR_LESSONS__ || {};
    global.__GRAMMAR_LESSONS__['vi-VN'] = {
        version: 1,
        locale: 'vi-VN',
        source: {
            name: 'IELTS-practice VN (tự biên soạn)',
            license: 'GPL-3.0',
            note: 'Nội dung tự viết cho dự án, ví dụ câu do người biên soạn đặt.'
        },
        lessons: [
            {
                id: 'present-simple-continuous',
                level: 'A2',
                skill: 'Tất cả kỹ năng',
                title: 'Hiện tại đơn và hiện tại tiếp diễn',
                summary: 'Phân biệt thói quen, sự thật chung với hành động đang diễn ra.',
                sections: [
                    {
                        heading: 'Hiện tại đơn',
                        body: 'Dùng cho thói quen, lịch trình cố định và sự thật hiển nhiên. Với chủ ngữ ngôi thứ ba số ít (he, she, it, danh từ số ít), động từ thêm -s hoặc -es.',
                        examples: [
                            { en: 'She works at a hospital.', vi: 'Cô ấy làm việc ở bệnh viện.' },
                            { en: 'Water boils at 100 degrees Celsius.', vi: 'Nước sôi ở 100 độ C.' },
                            { en: 'The train leaves at 7 a.m.', vi: 'Tàu khởi hành lúc 7 giờ sáng.' }
                        ]
                    },
                    {
                        heading: 'Hiện tại tiếp diễn',
                        body: 'Cấu trúc am/is/are + V-ing. Dùng cho việc đang xảy ra lúc nói, tình huống tạm thời, hoặc kế hoạch đã sắp xếp trong tương lai gần.',
                        examples: [
                            { en: 'I am reading an article about climate change.', vi: 'Tôi đang đọc một bài báo về biến đổi khí hậu.' },
                            { en: 'He is staying with his aunt this month.', vi: 'Tháng này anh ấy ở tạm nhà dì.' },
                            { en: 'We are meeting the tutor on Friday.', vi: 'Chúng tôi đã hẹn gặp gia sư vào thứ Sáu.' }
                        ]
                    },
                    {
                        heading: 'Động từ trạng thái',
                        body: 'Các động từ chỉ trạng thái như know, believe, own, belong, prefer thường không dùng ở dạng tiếp diễn.',
                        examples: [
                            { en: 'I know the answer.', vi: 'Tôi biết đáp án.' }
                        ]
                    }
                ],
                mistakes: [
                    { wrong: 'He go to school by bus.', right: 'He goes to school by bus.', note: 'Chủ ngữ ngôi thứ ba số ít cần động từ thêm -es.' },
                    { wrong: 'I am knowing the answer.', right: 'I know the answer.', note: 'know là động từ trạng thái.' }
                ],
                quiz: [
                    { question: 'Every morning, my father ___ the newspaper.', options: ['reads', 'is reading', 'read'], answer: 0, explain: 'Every morning chỉ thói quen, chủ ngữ số ít nên dùng reads.' },
                    { question: 'Look! The children ___ in the garden.', options: ['play', 'are playing', 'plays'], answer: 1, explain: 'Look! cho thấy việc đang diễn ra lúc nói.' },
                    { question: 'This bag ___ to my sister.', options: ['is belonging', 'belong', 'belongs'], answer: 2, explain: 'belong là động từ trạng thái, chủ ngữ số ít.' }
                ]
            },
            {
                id: 'past-simple-present-perfect',
                level: 'B1',
                skill: 'Writing, Speaking',
                title: 'Quá khứ đơn và hiện tại hoàn thành',
                summary: 'Khi nào thời điểm đã xác định, khi nào kết quả còn liên quan đến hiện tại.',
                sections: [
                    {
                        heading: 'Quá khứ đơn',
                        body: 'Dùng khi hành động đã kết thúc tại một thời điểm xác định trong quá khứ (yesterday, in 2019, last week, ago).',
                        examples: [
                            { en: 'The government introduced the policy in 2015.', vi: 'Chính phủ đưa ra chính sách này vào năm 2015.' },
                            { en: 'I visited Hue two years ago.', vi: 'Tôi đã đến Huế hai năm trước.' }
                        ]
                    },
                    {
                        heading: 'Hiện tại hoàn thành',
                        body: 'Cấu trúc have/has + V3. Dùng khi không nêu thời điểm, khi hành động kéo dài đến hiện tại (for, since), hoặc khi kết quả còn ảnh hưởng đến bây giờ.',
                        examples: [
                            { en: 'The number of cars has risen sharply since 2000.', vi: 'Số lượng ô tô đã tăng mạnh kể từ năm 2000.' },
                            { en: 'She has lived in Da Nang for ten years.', vi: 'Cô ấy đã sống ở Đà Nẵng được mười năm.' },
                            { en: 'I have lost my keys.', vi: 'Tôi làm mất chìa khóa rồi (giờ vẫn chưa tìm thấy).' }
                        ]
                    },
                    {
                        heading: 'Mẹo cho IELTS Writing Task 1',
                        body: 'Nếu biểu đồ chỉ có số liệu quá khứ, dùng quá khứ đơn. Nếu số liệu kéo dài đến hiện tại, có thể dùng hiện tại hoàn thành để mô tả xu hướng.',
                        examples: []
                    }
                ],
                mistakes: [
                    { wrong: 'I have seen him yesterday.', right: 'I saw him yesterday.', note: 'yesterday là thời điểm xác định, dùng quá khứ đơn.' },
                    { wrong: 'I live here since 2020.', right: 'I have lived here since 2020.', note: 'since diễn tả việc kéo dài đến hiện tại.' }
                ],
                quiz: [
                    { question: 'We ___ this film last weekend.', options: ['have watched', 'watched', 'watch'], answer: 1, explain: 'last weekend là thời điểm xác định.' },
                    { question: 'Prices ___ steadily since the beginning of the year.', options: ['increased', 'have increased', 'increase'], answer: 1, explain: 'since + mốc thời gian, việc còn kéo dài đến nay.' },
                    { question: '___ you ever ___ to Singapore?', options: ['Did / go', 'Have / been', 'Are / going'], answer: 1, explain: 'ever hỏi về trải nghiệm, không có thời điểm cụ thể.' }
                ]
            },
            {
                id: 'passive-voice',
                level: 'B1',
                skill: 'Writing Task 1, Reading',
                title: 'Câu bị động',
                summary: 'Nhấn mạnh hành động hoặc đối tượng chịu tác động, rất hay gặp khi mô tả quy trình.',
                sections: [
                    {
                        heading: 'Cấu trúc',
                        body: 'be (chia theo thì) + V3. Người thực hiện hành động có thể thêm bằng by + tác nhân, nhưng thường được lược bỏ khi không quan trọng.',
                        examples: [
                            { en: 'The leaves are dried and then crushed.', vi: 'Lá được phơi khô rồi nghiền nhỏ.' },
                            { en: 'The bridge was built in 1990.', vi: 'Cây cầu được xây vào năm 1990.' },
                            { en: 'A new library will be opened next year.', vi: 'Một thư viện mới sẽ được mở vào năm sau.' }
                        ]
                    },
                    {
                        heading: 'Khi nào nên dùng',
                        body: 'Dùng trong bài mô tả quy trình (process), báo cáo khoa học, hoặc khi không biết hay không cần nói ai làm.',
                        examples: [
                            { en: 'The glass is collected and sorted by colour.', vi: 'Thủy tinh được thu gom và phân loại theo màu.' }
                        ]
                    }
                ],
                mistakes: [
                    { wrong: 'The water is heat to 80 degrees.', right: 'The water is heated to 80 degrees.', note: 'Sau be phải là V3 (heated).' },
                    { wrong: 'The report was wrote by students.', right: 'The report was written by students.', note: 'V3 của write là written.' }
                ],
                quiz: [
                    { question: 'The products ___ to shops by lorry.', options: ['deliver', 'are delivered', 'delivered'], answer: 1, explain: 'Sản phẩm chịu tác động, dùng bị động hiện tại.' },
                    { question: 'This house ___ in the 19th century.', options: ['was built', 'built', 'is building'], answer: 0, explain: 'Bị động quá khứ đơn.' },
                    { question: 'The results ___ next week.', options: ['will announce', 'will be announced', 'are announcing'], answer: 1, explain: 'Bị động tương lai: will be + V3.' }
                ]
            },
            {
                id: 'conditionals',
                level: 'B1',
                skill: 'Writing Task 2, Speaking',
                title: 'Câu điều kiện loại 0, 1, 2, 3',
                summary: 'Diễn đạt sự thật, khả năng thật, giả định và điều đã không xảy ra.',
                sections: [
                    {
                        heading: 'Loại 0 và loại 1',
                        body: 'Loại 0: If + hiện tại đơn, hiện tại đơn (sự thật chung). Loại 1: If + hiện tại đơn, will + V (khả năng có thật ở tương lai).',
                        examples: [
                            { en: 'If you heat ice, it melts.', vi: 'Nếu đun nóng đá, nó tan.' },
                            { en: 'If it rains tomorrow, we will stay at home.', vi: 'Nếu mai trời mưa, chúng ta sẽ ở nhà.' }
                        ]
                    },
                    {
                        heading: 'Loại 2',
                        body: 'If + quá khứ đơn, would + V. Dùng cho tình huống giả định, khó xảy ra ở hiện tại. Với be, văn trang trọng dùng were cho mọi ngôi.',
                        examples: [
                            { en: 'If governments invested more in public transport, traffic would improve.', vi: 'Nếu chính phủ đầu tư nhiều hơn vào giao thông công cộng, tình trạng giao thông sẽ được cải thiện.' },
                            { en: 'If I were you, I would practise speaking every day.', vi: 'Nếu tôi là bạn, tôi sẽ luyện nói mỗi ngày.' }
                        ]
                    },
                    {
                        heading: 'Loại 3',
                        body: 'If + quá khứ hoàn thành, would have + V3. Nói về điều đã không xảy ra trong quá khứ và kết quả giả định của nó.',
                        examples: [
                            { en: 'If she had studied harder, she would have passed the exam.', vi: 'Nếu cô ấy đã học chăm hơn thì cô ấy đã đỗ kỳ thi.' }
                        ]
                    }
                ],
                mistakes: [
                    { wrong: 'If it will rain, we will cancel the trip.', right: 'If it rains, we will cancel the trip.', note: 'Mệnh đề if của loại 1 không dùng will.' },
                    { wrong: 'If I would have money, I would buy a house.', right: 'If I had money, I would buy a house.', note: 'Mệnh đề if của loại 2 dùng quá khứ đơn.' }
                ],
                quiz: [
                    { question: 'If you ___ hard, you will improve quickly.', options: ['practise', 'will practise', 'practised'], answer: 0, explain: 'Loại 1: mệnh đề if dùng hiện tại đơn.' },
                    { question: 'If cities ___ more green space, people would be healthier.', options: ['have', 'had', 'will have'], answer: 1, explain: 'Loại 2: mệnh đề if dùng quá khứ đơn.' },
                    { question: 'If we had left earlier, we ___ the bus.', options: ['would catch', 'will catch', 'would have caught'], answer: 2, explain: 'Loại 3: would have + V3.' }
                ]
            },
            {
                id: 'relative-clauses',
                level: 'B1',
                skill: 'Writing, Reading',
                title: 'Mệnh đề quan hệ',
                summary: 'Dùng who, which, that, where, whose để nối ý và viết câu phức.',
                sections: [
                    {
                        heading: 'Đại từ quan hệ',
                        body: 'who thay cho người, which thay cho vật, that thay cho cả người và vật (chỉ trong mệnh đề xác định), whose chỉ sở hữu, where chỉ nơi chốn.',
                        examples: [
                            { en: 'Students who sleep well tend to perform better.', vi: 'Học sinh ngủ đủ giấc thường học tốt hơn.' },
                            { en: 'The city where I grew up has changed a lot.', vi: 'Thành phố nơi tôi lớn lên đã thay đổi nhiều.' },
                            { en: 'That is the author whose book won the prize.', vi: 'Đó là tác giả có cuốn sách đoạt giải.' }
                        ]
                    },
                    {
                        heading: 'Xác định và không xác định',
                        body: 'Mệnh đề không xác định bổ sung thông tin phụ, đặt giữa hai dấu phẩy và không dùng that.',
                        examples: [
                            { en: 'Hanoi, which is the capital of Vietnam, attracts many tourists.', vi: 'Hà Nội, thủ đô của Việt Nam, thu hút nhiều khách du lịch.' }
                        ]
                    }
                ],
                mistakes: [
                    { wrong: 'My brother, that lives in Hue, is a doctor.', right: 'My brother, who lives in Hue, is a doctor.', note: 'Mệnh đề không xác định không dùng that.' },
                    { wrong: 'The book which I bought it is useful.', right: 'The book which I bought is useful.', note: 'Không lặp lại tân ngữ it.' }
                ],
                quiz: [
                    { question: 'The teacher ___ helped me is very kind.', options: ['which', 'who', 'where'], answer: 1, explain: 'Thay cho người, làm chủ ngữ.' },
                    { question: 'This is the village ___ my grandparents live.', options: ['where', 'which', 'whose'], answer: 0, explain: 'Chỉ nơi chốn.' },
                    { question: 'Da Lat, ___ is famous for flowers, is cool all year round.', options: ['that', 'which', 'who'], answer: 1, explain: 'Mệnh đề không xác định, thay cho vật, không dùng that.' }
                ]
            },
            {
                id: 'comparatives',
                level: 'A2',
                skill: 'Writing Task 1',
                title: 'So sánh hơn và so sánh nhất',
                summary: 'Cách so sánh số liệu chính xác trong biểu đồ và bảng.',
                sections: [
                    {
                        heading: 'Tính từ ngắn và dài',
                        body: 'Tính từ một âm tiết thêm -er/-est (cheap, cheaper, the cheapest). Tính từ từ hai âm tiết trở lên thường dùng more/the most (expensive, more expensive, the most expensive). Tính từ hai âm tiết tận cùng -y đổi thành -ier/-iest (busy, busier).',
                        examples: [
                            { en: 'Rice production was higher in 2010 than in 2000.', vi: 'Sản lượng lúa năm 2010 cao hơn năm 2000.' },
                            { en: 'Cycling is the most popular form of transport in this city.', vi: 'Đi xe đạp là phương tiện phổ biến nhất ở thành phố này.' }
                        ]
                    },
                    {
                        heading: 'Mức độ chênh lệch',
                        body: 'Thêm much, far, slightly, twice as ... as để nói rõ mức chênh lệch.',
                        examples: [
                            { en: 'Exports were twice as high as imports.', vi: 'Xuất khẩu cao gấp đôi nhập khẩu.' },
                            { en: 'The figure for women was slightly lower.', vi: 'Số liệu của nữ thấp hơn một chút.' }
                        ]
                    }
                ],
                mistakes: [
                    { wrong: 'This option is more cheaper.', right: 'This option is cheaper.', note: 'Không dùng more cùng -er.' },
                    { wrong: 'It is the most big city.', right: 'It is the biggest city.', note: 'big là tính từ ngắn.' }
                ],
                quiz: [
                    { question: 'Train tickets are ___ than plane tickets.', options: ['cheaper', 'more cheap', 'cheapest'], answer: 0, explain: 'cheap là tính từ ngắn.' },
                    { question: 'This is ___ difficult question in the test.', options: ['the more', 'the most', 'most'], answer: 1, explain: 'So sánh nhất với tính từ dài: the most.' },
                    { question: 'Sales in July were ___ higher than in June.', options: ['very', 'much', 'more'], answer: 1, explain: 'Dùng much để nhấn mạnh so sánh hơn.' }
                ]
            },
            {
                id: 'articles',
                level: 'A2',
                skill: 'Tất cả kỹ năng',
                title: 'Mạo từ a, an, the',
                summary: 'Tiếng Việt không có mạo từ nên đây là lỗi rất phổ biến.',
                sections: [
                    {
                        heading: 'a và an',
                        body: 'Dùng trước danh từ đếm được số ít khi nhắc đến lần đầu hoặc không xác định. Chọn an khi từ sau bắt đầu bằng nguyên âm theo cách phát âm (an hour, a university).',
                        examples: [
                            { en: 'She is an engineer.', vi: 'Cô ấy là kỹ sư.' },
                            { en: 'It takes an hour to get there.', vi: 'Mất một tiếng để đến đó.' }
                        ]
                    },
                    {
                        heading: 'the',
                        body: 'Dùng khi người nghe đã biết đối tượng nào, khi chỉ có duy nhất một (the sun, the internet), với so sánh nhất và với số liệu đã được xác định trong biểu đồ.',
                        examples: [
                            { en: 'The chart shows the number of visitors.', vi: 'Biểu đồ cho thấy số lượng du khách.' }
                        ]
                    },
                    {
                        heading: 'Không dùng mạo từ',
                        body: 'Không dùng the với danh từ số nhiều hoặc không đếm được khi nói chung chung.',
                        examples: [
                            { en: 'Education is important for every child.', vi: 'Giáo dục quan trọng với mọi trẻ em.' }
                        ]
                    }
                ],
                mistakes: [
                    { wrong: 'The technology changes our lives.', right: 'Technology changes our lives.', note: 'Nói chung chung, không dùng the.' },
                    { wrong: 'He is a honest man.', right: 'He is an honest man.', note: 'honest phát âm bắt đầu bằng nguyên âm.' }
                ],
                quiz: [
                    { question: 'I want to study at ___ university in Australia.', options: ['a', 'an', 'the'], answer: 0, explain: 'university phát âm bắt đầu bằng phụ âm /j/.' },
                    { question: '___ moon goes around the Earth.', options: ['A', 'The', '(không dùng)'], answer: 1, explain: 'Chỉ có duy nhất một.' },
                    { question: '___ pollution is a serious problem in big cities.', options: ['The', 'A', '(không dùng)'], answer: 2, explain: 'Danh từ không đếm được, nói chung chung.' }
                ]
            },
            {
                id: 'countable-uncountable',
                level: 'A2',
                skill: 'Writing, Speaking',
                title: 'Danh từ đếm được và không đếm được',
                summary: 'many/much, few/little và các danh từ không đếm được hay dùng sai.',
                sections: [
                    {
                        heading: 'Quy tắc chung',
                        body: 'Danh từ đếm được có dạng số nhiều và đi với many, a few, a number of. Danh từ không đếm được không có dạng số nhiều và đi với much, a little, an amount of.',
                        examples: [
                            { en: 'There are many students in the library.', vi: 'Có nhiều sinh viên trong thư viện.' },
                            { en: 'We do not have much time.', vi: 'Chúng ta không có nhiều thời gian.' }
                        ]
                    },
                    {
                        heading: 'Những từ dễ nhầm',
                        body: 'information, advice, research, equipment, furniture, homework, news là danh từ không đếm được.',
                        examples: [
                            { en: 'She gave me some useful advice.', vi: 'Cô ấy cho tôi vài lời khuyên hữu ích.' },
                            { en: 'This website provides a lot of information.', vi: 'Trang web này cung cấp nhiều thông tin.' }
                        ]
                    }
                ],
                mistakes: [
                    { wrong: 'I need some informations.', right: 'I need some information.', note: 'information không có dạng số nhiều.' },
                    { wrong: 'The amount of people increased.', right: 'The number of people increased.', note: 'people đếm được, dùng number.' }
                ],
                quiz: [
                    { question: 'How ___ money do you spend on books?', options: ['many', 'much', 'few'], answer: 1, explain: 'money không đếm được.' },
                    { question: 'There were only a ___ cars on the road.', options: ['few', 'little', 'much'], answer: 0, explain: 'cars đếm được.' },
                    { question: 'Which sentence is correct?', options: ['He did many researches.', 'He did a lot of research.', 'He did a research.'], answer: 1, explain: 'research thường là danh từ không đếm được.' }
                ]
            },
            {
                id: 'modal-verbs',
                level: 'B1',
                skill: 'Writing Task 2, Speaking',
                title: 'Động từ khuyết thiếu',
                summary: 'can, could, should, must, might để nêu khả năng, lời khuyên và mức độ chắc chắn.',
                sections: [
                    {
                        heading: 'Nghĩa chính',
                        body: 'can/could: khả năng. should: lời khuyên. must/have to: bắt buộc. may/might/could: điều có thể xảy ra. Sau động từ khuyết thiếu là động từ nguyên mẫu không to.',
                        examples: [
                            { en: 'Students should read widely to improve their vocabulary.', vi: 'Học sinh nên đọc nhiều để mở rộng vốn từ.' },
                            { en: 'This policy might reduce traffic congestion.', vi: 'Chính sách này có thể làm giảm ùn tắc giao thông.' }
                        ]
                    },
                    {
                        heading: 'Viết thận trọng (hedging)',
                        body: 'Trong Writing Task 2, dùng may, might, could để tránh khẳng định tuyệt đối khi chưa đủ bằng chứng.',
                        examples: [
                            { en: 'Online learning could be less effective for young children.', vi: 'Học trực tuyến có thể kém hiệu quả hơn với trẻ nhỏ.' }
                        ]
                    }
                ],
                mistakes: [
                    { wrong: 'You should to see a doctor.', right: 'You should see a doctor.', note: 'Sau should không dùng to.' },
                    { wrong: 'She can speaks French.', right: 'She can speak French.', note: 'Động từ sau can giữ nguyên mẫu.' }
                ],
                quiz: [
                    { question: 'You ___ wear a seat belt in a car. It is the law.', options: ['must', 'might', 'could'], answer: 0, explain: 'Bắt buộc theo luật.' },
                    { question: 'Take an umbrella. It ___ rain later.', options: ['must', 'might', 'should to'], answer: 1, explain: 'Khả năng có thể xảy ra.' },
                    { question: 'I think governments ___ invest more in education.', options: ['should', 'can to', 'musts'], answer: 0, explain: 'Đưa ra ý kiến, lời khuyên.' }
                ]
            },
            {
                id: 'linking-words',
                level: 'B1',
                skill: 'Writing Task 2',
                title: 'Từ nối và cách liên kết ý',
                summary: 'however, although, therefore, in addition và cách đặt dấu câu đúng.',
                sections: [
                    {
                        heading: 'Đối lập',
                        body: 'although/even though + mệnh đề. despite/in spite of + danh từ hoặc V-ing. however đứng đầu câu, sau nó là dấu phẩy.',
                        examples: [
                            { en: 'Although the course is expensive, many people take it.', vi: 'Mặc dù khóa học đắt, nhiều người vẫn đăng ký.' },
                            { en: 'Despite the rain, the event went ahead.', vi: 'Dù trời mưa, sự kiện vẫn diễn ra.' },
                            { en: 'Cars are convenient. However, they cause pollution.', vi: 'Ô tô tiện lợi. Tuy nhiên, chúng gây ô nhiễm.' }
                        ]
                    },
                    {
                        heading: 'Bổ sung và kết quả',
                        body: 'in addition, moreover, furthermore để thêm ý. therefore, as a result, consequently để nêu kết quả.',
                        examples: [
                            { en: 'Public transport is cheap. In addition, it reduces emissions.', vi: 'Giao thông công cộng rẻ. Ngoài ra, nó còn giảm khí thải.' },
                            { en: 'The factory closed. As a result, many people lost their jobs.', vi: 'Nhà máy đóng cửa. Kết quả là nhiều người mất việc.' }
                        ]
                    }
                ],
                mistakes: [
                    { wrong: 'Although it was late but we continued.', right: 'Although it was late, we continued.', note: 'Không dùng although và but trong cùng một câu.' },
                    { wrong: 'Despite it rained, we went out.', right: 'Despite the rain, we went out.', note: 'despite đi với danh từ, không đi với mệnh đề.' }
                ],
                quiz: [
                    { question: '___ he was tired, he finished the essay.', options: ['Despite', 'Although', 'However'], answer: 1, explain: 'Theo sau là mệnh đề (he was tired).' },
                    { question: 'Prices rose sharply. ___, demand fell.', options: ['As a result', 'Although', 'Despite'], answer: 0, explain: 'Nêu kết quả.' },
                    { question: '___ the high cost, the project was approved.', options: ['Although', 'In spite of', 'Therefore'], answer: 1, explain: 'Theo sau là cụm danh từ.' }
                ]
            }
        ]
    };
})(typeof window !== 'undefined' ? window : globalThis);
